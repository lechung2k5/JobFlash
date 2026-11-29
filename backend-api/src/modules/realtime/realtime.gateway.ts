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

  // Map theo dõi danh sách socket đang kết nối của từng userId (1 user có thể mở nhiều tab/app)
  private userSockets = new Map<string, Set<string>>();

  constructor(private readonly prisma: PrismaService) {}

  isUserOnline(userId: string): boolean {
    return (this.userSockets.get(userId)?.size ?? 0) > 0;
  }

  getOnlineUserIds(): string[] {
    return Array.from(this.userSockets.keys());
  }

  handleConnection(client: Socket) {
    const userId = client.handshake.query?.userId as string | undefined;
    if (userId) {
      client.data.userId = userId;
      client.join(`user_${userId}`);
      if (!this.userSockets.has(userId)) {
        this.userSockets.set(userId, new Set());
      }
      this.userSockets.get(userId)!.add(client.id);
      this.broadcastUserPresence(userId, true);
    }
  }

  async handleDisconnect(client: Socket) {
    const userId = client.data?.userId || client.data?.workerId;
    if (userId && this.userSockets.has(userId)) {
      const set = this.userSockets.get(userId)!;
      set.delete(client.id);
      if (set.size === 0) {
        this.userSockets.delete(userId);
        try {
          await this.prisma.workerProfile.update({
            where: { userId },
            data: { isOnline: false },
          });
        } catch {
          // Bỏ qua nếu là user không có workerProfile
        }
        this.broadcastUserPresence(userId, false);
      }
    }
  }

  // Admin Web đăng ký nhận cập nhật realtime tài khoản & trạng thái
  @SubscribeMessage('admin:join')
  handleAdminJoin(@ConnectedSocket() client: Socket) {
    client.join('admin_room');
    const onlineUserIds = this.getOnlineUserIds();
    client.emit('admin:online_users', onlineUserIds);
    return { status: 'joined_admin', onlineUserIds };
  }

  broadcastUserPresence(userId: string, isOnline: boolean) {
    if (!this.server) return;
    this.server.to('admin_room').emit('admin:user_status_changed', {
      userId,
      isOnline,
      timestamp: Date.now(),
    });
    this.server.to('admin_room').emit('admin:accounts_updated');
  }

  notifyAccountsUpdated() {
    if (!this.server) return;
    this.server.to('admin_room').emit('admin:accounts_updated');
  }

  notifyOrdersUpdated() {
    if (!this.server) return;
    this.server.to('admin_room').emit('admin:orders_updated');
    this.server.emit('jobs:updated', {});
  }

  notifyOrderCreated(order: any) {
    if (!this.server) return;
    this.server.to('admin_room').emit('admin:order_created', order);
    this.server.to('admin_room').emit('admin:orders_updated');
    this.server.emit('jobs:updated', { jobId: order?.id });
  }

  notifyOrderStatusChanged(orderId: string, status: string, payload?: any) {
    if (!this.server) return;
    this.server.to('admin_room').emit('admin:order_status_changed', {
      orderId,
      status,
      timestamp: Date.now(),
      ...payload,
    });
    this.server.to('admin_room').emit('admin:orders_updated');
  }

  kickUser(userId: string, lockedInfo?: any) {
    if (!this.server) return;
    this.server.to(`user_${userId}`).emit('user:force_logout', {
      userId,
      ...lockedInfo,
      message: 'Tài khoản của bạn đã bị khóa bởi Quản trị viên.',
    });
    const userSockets = this.userSockets.get(userId);
    if (userSockets) {
      for (const socketId of userSockets) {
        const s = this.server.sockets.sockets.get(socketId);
        s?.disconnect(true);
      }
      this.userSockets.delete(userId);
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

  // 1a. Gia nhập kênh cá nhân của user (để nhận thông báo tin nhắn & đồng bộ trạng thái Online)
  @SubscribeMessage('user:join')
  handleUserJoin(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: any,
  ) {
    const userId = typeof data === 'string' ? data : data?.userId;
    if (userId) {
      client.data.userId = userId;
      client.join(`user_${userId}`);
      if (!this.userSockets.has(userId)) {
        this.userSockets.set(userId, new Set());
      }
      this.userSockets.get(userId)!.add(client.id);
      this.broadcastUserPresence(userId, true);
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
    client.data.userId = data.workerId;
    client.join(`worker_${data.workerId}`);
    client.join(`user_${data.workerId}`);

    if (!this.userSockets.has(data.workerId)) {
      this.userSockets.set(data.workerId, new Set());
    }
    this.userSockets.get(data.workerId)!.add(client.id);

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
    this.broadcastUserPresence(data.workerId, true);
    return { status: 'online', room: `worker_${data.workerId}` };
  }

  // 1c. Thợ tạm nghỉ nhận việc
  @SubscribeMessage('worker:go_offline')
  async handleWorkerOffline(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: any,
  ) {
    const workerId = typeof data === 'string' ? data : data?.workerId || client.data?.workerId;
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
    if (this.userSockets.has(workerId)) {
      this.userSockets.get(workerId)!.delete(client.id);
      if (this.userSockets.get(workerId)!.size === 0) {
        this.userSockets.delete(workerId);
      }
    }
    this.broadcastUserPresence(workerId, false);
    return { status: 'offline' };
  }

  // 1d. Người dùng đăng xuất khỏi ứng dụng
  @SubscribeMessage('user:logout')
  async handleUserLogout(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: any,
  ) {
    const userId = typeof data === 'string' ? data : data?.userId || client.data?.userId;
    if (userId) {
      this.userSockets.delete(userId);
      client.leave(`user_${userId}`);
      if (client.data?.workerId) {
        client.leave(`worker_${client.data.workerId}`);
      }
      try {
        await this.prisma.workerProfile.update({
          where: { userId },
          data: { isOnline: false },
        });
      } catch {}
      this.broadcastUserPresence(userId, false);
    }
    return { status: 'logged_out' };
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
    this.server.to('admin_room').emit('admin:orders_updated');
  }

  // Báo ngay cho Người thuê trong phòng Radar biết đã có Thợ nhận đơn
  notifyJobAccepted(jobId: string, payload: any) {
    this.server.to(`job_${jobId}`).emit('job:accepted', payload);
    this.server.emit('jobs:updated', { jobId });
    this.server.to('admin_room').emit('admin:order_status_changed', {
      orderId: jobId,
      status: 'IN_PROGRESS',
      ...payload,
    });
    this.server.to('admin_room').emit('admin:orders_updated');
  }

  // Báo hủy đơn (bắn cả vào phòng của đơn lẫn toàn bộ kênh thợ để đóng màn hình nổ đơn ngay lập tức)
  notifyJobCancelled(jobId: string, reason?: string) {
    this.server.emit('job:cancelled', { jobId, reason });
    this.server.to(`job_${jobId}`).emit('job:cancelled', { jobId, reason });
    this.server.emit('jobs:updated', { jobId });
    this.server.to('admin_room').emit('admin:order_status_changed', {
      orderId: jobId,
      status: 'CANCELLED',
      reason,
      cancelledAt: new Date().toISOString(),
    });
    this.server.to('admin_room').emit('admin:orders_updated');
  }

  // Báo cập nhật trạng thái thực hiện (ARRIVED / IN_PROGRESS) tới phòng theo dõi của Người thuê
  notifyJobStatusUpdated(jobId: string, payload: any) {
    this.server.to(`job_${jobId}`).emit('job:status_updated', payload);
    this.server.to('admin_room').emit('admin:order_status_changed', {
      orderId: jobId,
      status: payload?.status || 'IN_PROGRESS',
      ...payload,
    });
    this.server.to('admin_room').emit('admin:orders_updated');
  }

  // Báo hoàn thành & gửi ảnh nghiệm thu sang Người thuê
  notifyJobCompleted(jobId: string, payload: any) {
    this.server.to(`job_${jobId}`).emit('job:completed', payload);
    this.server.to('admin_room').emit('admin:order_status_changed', {
      orderId: jobId,
      status: 'COMPLETED',
      ...payload,
    });
    this.server.to('admin_room').emit('admin:orders_updated');
  }

  // Báo cho Người thuê biết Thợ vừa hủy nhận đơn kèm lý do
  notifyWorkerCancelled(jobId: string, payload: any) {
    this.server.to(`job_${jobId}`).emit('job:worker_cancelled', payload);
    this.server.emit('jobs:updated', { jobId });
    this.server.to('admin_room').emit('admin:order_status_changed', {
      orderId: jobId,
      status: 'FINDING_WORKERS',
      ...payload,
    });
    this.server.to('admin_room').emit('admin:orders_updated');
  }

  // Thông báo cập nhật ví & tự động quyết toán rút tiền cuối ngày cho người dùng
  notifyWalletUpdate(userId: string, payload: any) {
    if (this.server) {
      this.server.to(`user_${userId}`).emit('wallet:update', payload);
      this.server.emit(`wallet_event_${userId}`, payload);
    }
  }

  // Phát sóng mã OTP mới sinh tới Cổng Admin OTP Console (:5173/otp)
  notifyOtpGenerated(otpRecord: any) {
    if (!this.server) return;
    this.server.to('admin_room').emit('admin:new_otp', otpRecord);
    this.server.emit('admin:new_otp', otpRecord);
  }

  // Thông báo OTP đã được xác thực thành công (đăng nhập thành công)
  notifyOtpVerified(payload: { phone: string; otp: string }) {
    if (!this.server) return;
    this.server.to('admin_room').emit('admin:otp_verified', {
      ...payload,
      timestamp: Date.now(),
    });
    this.server.emit('admin:otp_verified', {
      ...payload,
      timestamp: Date.now(),
    });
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
