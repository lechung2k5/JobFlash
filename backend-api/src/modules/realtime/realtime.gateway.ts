import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { PrismaService } from '../../prisma/prisma.service.js';

@WebSocketGateway({
  cors: {
    origin: '*',
  },
})
export class RealtimeGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  constructor(private readonly prisma: PrismaService) {}

  handleConnection(client: Socket) {
    // Client kết nối Socket
  }

  async handleDisconnect(client: Socket) {
    const workerId = client.data?.workerId;
    if (!workerId) return;
    try {
      const remaining = await this.server.in(`worker_${workerId}`).fetchSockets();
      if (remaining.length === 0) {
        await this.prisma.workerProfile.update({
          where: { userId: workerId },
          data: { isOnline: false },
        });
      }
    } catch {
      // bỏ qua nếu chưa có workerProfile
    }
  }

  // 1. Gia nhập phòng theo dõi công việc
  @SubscribeMessage('job:join_room')
  handleJoinJobRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody('jobId') jobId: string,
  ) {
    if (jobId) {
      client.join(`job_${jobId}`);
    }
    return { status: 'joined', room: `job_${jobId}` };
  }

  // 1a. Gia nhập kênh cá nhân của user (để nhận thông báo tin nhắn ở mọi màn hình)
  @SubscribeMessage('user:join')
  handleUserJoin(
    @ConnectedSocket() client: Socket,
    @MessageBody('userId') userId: string,
  ) {
    if (userId) {
      client.join(`user_${userId}`);
    }
    return { status: 'joined', room: `user_${userId}` };
  }

  // 1b. Thợ đăng ký trạng thái Sẵn sàng nhận việc & gia nhập kênh nhận đơn cá nhân
  @SubscribeMessage('worker:register_online')
  async handleWorkerOnline(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { workerId: string; lat?: number; lng?: number },
  ) {
    if (!data?.workerId) return { status: 'ignored' };
    client.data.workerId = data.workerId;
    client.join(`worker_${data.workerId}`);

    try {
      await this.prisma.workerProfile.update({
        where: { userId: data.workerId },
        data: {
          isOnline: true,
          ...(data.lat !== undefined && data.lng !== undefined
            ? { latitude: data.lat, longitude: data.lng }
            : {}),
        },
      });
    } catch {
      // bỏ qua nếu chưa có workerProfile
    }
    return { status: 'online', room: `worker_${data.workerId}` };
  }

  // 1c. Thợ tạm nghỉ nhận việc
  @SubscribeMessage('worker:go_offline')
  async handleWorkerOffline(
    @ConnectedSocket() client: Socket,
    @MessageBody('workerId') workerId: string,
  ) {
    if (!workerId) return { status: 'ignored' };
    client.data.workerId = null;
    client.leave(`worker_${workerId}`);
    try {
      await this.prisma.workerProfile.update({
        where: { userId: workerId },
        data: { isOnline: false },
      });
    } catch {
      // bỏ qua lỗi
    }
    return { status: 'offline' };
  }

  // Phát sóng đơn việc mới tới danh sách thợ gần nhất phù hợp
  notifyNearestWorkers(job: any, workers: Array<{ id: string; distanceMeters?: any }>) {
    for (const w of workers) {
      this.server.to(`worker_${w.id}`).emit('worker:new_job', {
        ...job,
        distanceMeters: w.distanceMeters ? Number(w.distanceMeters) : null,
      });
    }
    this.server.emit('jobs:updated', { jobId: job.id, category: job.category });
  }

  // Báo ngay cho Người thuê trong phòng Radar biết đã có Thợ nhận đơn
  notifyJobAccepted(jobId: string, payload: any) {
    this.server.to(`job_${jobId}`).emit('job:accepted', payload);
    this.server.emit('jobs:updated', { jobId });
  }

  // Báo hủy đơn (bắn cả vào phòng của đơn lẫn toàn bộ kênh thợ để đóng màn hình nổ đơn ngay lập tức)
  notifyJobCancelled(jobId: string) {
    this.server.emit('job:cancelled', { jobId });
    this.server.emit('jobs:updated', { jobId });
  }

  // Báo cập nhật trạng thái thực hiện (ARRIVED / IN_PROGRESS) tới phòng theo dõi của Người thuê
  notifyJobStatusUpdated(jobId: string, payload: any) {
    this.server.to(`job_${jobId}`).emit('job:status_updated', payload);
  }

  // Báo hoàn thành & gửi ảnh nghiệm thu sang Người thuê
  notifyJobCompleted(jobId: string, payload: any) {
    this.server.to(`job_${jobId}`).emit('job:completed', payload);
  }

  // Báo cho Người thuê biết Thợ vừa hủy nhận đơn kèm lý do
  notifyWorkerCancelled(jobId: string, payload: any) {
    this.server.to(`job_${jobId}`).emit('job:worker_cancelled', payload);
    this.server.emit('jobs:updated', { jobId });
  }

  // Thông báo cập nhật ví & tự động quyết toán rút tiền cuối ngày cho người dùng
  notifyWalletUpdate(userId: string, payload: any) {
    if (this.server) {
      this.server.to(`user_${userId}`).emit('wallet:update', payload);
      this.server.emit(`wallet_event_${userId}`, payload);
    }
  }

  // 2. Cập nhật vị trí thợ với Mini-Payload (Siêu tốc & Tiết kiệm byte)
  // Compact payload: [workerId, lat, lng, speed, heading]
  @SubscribeMessage('worker:location_update')
  async handleWorkerLocation(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: [string, number, number, number?, number?],
  ) {
    const [workerId, lat, lng, speed, heading] = payload;

    // Broadcast ngay lập tức cho client theo dõi với độ trễ thấp nhất
    this.server.emit(`worker_location_${workerId}`, {
      workerId,
      lat,
      lng,
      speed: speed || 0,
      heading: heading || 0,
      timestamp: Date.now(),
    });

    // Cập nhật vị trí thợ trong database ngầm
    try {
      await this.prisma.workerProfile.update({
        where: { userId: workerId },
        data: {
          latitude: lat,
          longitude: lng,
        },
      });
    } catch (e) {
      // bỏ qua lỗi cập nhật ngầm để đảm bảo tốc độ socket
    }
  }

  // 3. Nhắn tin Chat 1-1 thời gian thực (Chỉ gửi đúng giữa người gửi và người nhận)
  @SubscribeMessage('chat:send_message')
  async handleChatMessage(
    @MessageBody()
    data: {
      jobId: string;
      senderId: string;
      receiverId?: string;
      text?: string;
      imageUrl?: string;
    },
  ) {
    if (!data?.jobId || !data?.senderId) {
      return { status: 'ignored' };
    }

    const job = await this.prisma.job.findUnique({
      where: { id: data.jobId },
      select: {
        requesterId: true,
        assignments: { select: { workerId: true } },
      },
    });

    if (!job) {
      return { status: 'not_found' };
    }

    const assignedWorkerIds = job.assignments.map((a) => a.workerId);
    const isRequester = job.requesterId === data.senderId;
    const isAssignedWorker = assignedWorkerIds.includes(data.senderId);

    if (!isRequester && !isAssignedWorker) {
      return { status: 'forbidden' };
    }

    let targetReceiverId = data.receiverId;
    if (isRequester) {
      if (!targetReceiverId || !assignedWorkerIds.includes(targetReceiverId)) {
        targetReceiverId = assignedWorkerIds[0];
      }
    } else {
      targetReceiverId = job.requesterId;
    }

    if (!targetReceiverId || targetReceiverId === data.senderId) {
      return { status: 'ignored' };
    }

    const message = await this.prisma.message.create({
      data: {
        jobId: data.jobId,
        senderId: data.senderId,
        receiverId: targetReceiverId,
        text: data.text,
        imageUrl: data.imageUrl,
      },
      include: {
        sender: {
          select: { id: true, fullName: true, avatarUrl: true },
        },
      },
    });

    // Chỉ gửi cho đúng 2 người: người gửi và người nhận (không phát vào room chung job_ để tránh thợ khác đọc được)
    this.server
      .to(`user_${data.senderId}`)
      .to(`user_${targetReceiverId}`)
      .to(`worker_${targetReceiverId}`)
      .emit('chat:new_message', message);

    return message;
  }

  // 4. Signaling cuộc gọi trực tiếp qua App (Chỉ gửi đúng tới người nhận)
  @SubscribeMessage('call:signal')
  async handleCallSignal(
    @MessageBody()
    data: {
      toUserId?: string;
      fromUserId: string;
      jobId?: string;
      fromName?: string;
      fromRole?: string;
      fromPhone?: string;
      signal: any;
    },
  ) {
    if (!data?.fromUserId || !data?.signal) {
      return { status: 'ignored' };
    }

    let targetUserId = data.toUserId;

    // Fallback: nếu client chỉ truyền jobId, tự tìm người còn lại trong đơn hàng
    if (!targetUserId && data.jobId) {
      const job = await this.prisma.job.findUnique({
        where: { id: data.jobId },
        select: {
          requesterId: true,
          assignments: { select: { workerId: true } },
        },
      });
      if (job) {
        if (job.requesterId === data.fromUserId) {
          targetUserId = job.assignments?.[0]?.workerId;
        } else if (job.assignments.some((a) => a.workerId === data.fromUserId)) {
          targetUserId = job.requesterId;
        }
      }
    }

    if (!targetUserId || targetUserId === data.fromUserId) {
      return { status: 'ignored' };
    }

    this.server
      .to(`user_${targetUserId}`)
      .to(`worker_${targetUserId}`)
      .emit(`call_signal_${targetUserId}`, {
        fromUserId: data.fromUserId,
        toUserId: targetUserId,
        jobId: data.jobId,
        fromName: data.fromName,
        fromRole: data.fromRole,
        fromPhone: data.fromPhone,
        signal: data.signal,
      });

    return { status: 'sent', toUserId: targetUserId };
  }
}
