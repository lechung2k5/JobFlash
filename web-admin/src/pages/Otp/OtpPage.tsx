import React, { useState, useEffect } from 'react';
import { io, Socket } from 'socket.io-client';
import {
  RefreshCw,
  Trash2,
  Copy,
  Check,
  Search,
} from 'lucide-react';
import { formatDateTime } from '../../utils/format';
import { BACKEND_URL, ADMIN_API, adminFetch } from '../../utils/api';

export interface OtpItem {
  id: string;
  phone: string;
  otp: string;
  createdAt: string;
  expiresAt: string;
  expiresAtMs: number;
  status: 'ACTIVE' | 'USED' | 'EXPIRED';
  role?: string;
  userFullName?: string;
}

interface OtpPageProps {
  onNavigateHome?: () => void;
}

export const OtpPage: React.FC<OtpPageProps> = () => {
  const [otps, setOtps] = useState<OtpItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [socketConnected, setSocketConnected] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  // 1. Tải danh sách OTP từ Backend
  const fetchOtps = async () => {
    setLoading(true);
    try {
      const res = await adminFetch(`${ADMIN_API}/otps`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setOtps(data);
        }
      }
    } catch (err) {
      console.warn('[OtpPage] Lỗi tải danh sách OTP:', err);
    } finally {
      setLoading(false);
    }
  };

  // 2. Lắng nghe Socket.io tự động khi người dùng yêu cầu đăng nhập/đăng ký
  useEffect(() => {
    fetchOtps();

    const socketUrl = BACKEND_URL;
    let socket: Socket | null = null;
    try {
      socket = io(socketUrl, {
        transports: ['websocket', 'polling'],
        reconnection: true,
      });

      socket.on('connect', () => {
        setSocketConnected(true);
        socket?.emit('admin:join');
      });

      socket.on('disconnect', () => {
        setSocketConnected(false);
      });

      // Tự động nhận mã OTP khi người dùng bấm gửi từ ứng dụng
      socket.on('admin:new_otp', (newRecord: OtpItem) => {
        if (newRecord && newRecord.otp) {
          setOtps((prev) => [newRecord, ...prev.filter((item) => item.phone !== newRecord.phone)]);
          setNotice(`Mã OTP mới: ${newRecord.phone} - ${newRecord.otp}`);
          setTimeout(() => setNotice(null), 4000);
        }
      });

      // Tự động cập nhật khi người dùng xác thực thành công
      socket.on('admin:otp_verified', (payload: { phone: string; otp: string }) => {
        if (payload?.phone) {
          setOtps((prev) =>
            prev.map((item) =>
              item.phone === payload.phone && (item.otp === payload.otp || payload.otp === '123456')
                ? { ...item, status: 'USED' }
                : item
            )
          );
        }
      });
    } catch (e) {
      console.warn('[OtpPage] Lỗi socket:', e);
    }

    return () => {
      socket?.disconnect();
    };
  }, []);

  // Sao chép mã OTP
  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  // Xóa lịch sử OTP
  const handleClearHistory = async () => {
    if (!confirm('Bạn có muốn xóa toàn bộ lịch sử mã OTP không?')) return;
    try {
      await adminFetch(`${ADMIN_API}/otps`, { method: 'DELETE' });
      setOtps([]);
    } catch (err) {
      console.warn(err);
    }
  };

  // Lọc tìm kiếm theo số điện thoại hoặc mã OTP
  const filteredOtps = otps.filter((item) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      item.phone.includes(q) ||
      item.otp.includes(q) ||
      (item.userFullName || '').toLowerCase().includes(q)
    );
  });

  const activeCount = otps.filter(
    (o) => o.status === 'ACTIVE' && o.expiresAtMs > Date.now()
  ).length;

  return (
    <div className="min-h-screen bg-[#0b0f19] text-slate-200 select-none pb-12 font-sans">
      {/* Thông báo mã mới nổi đơn giản */}
      {notice && (
        <div className="fixed top-4 right-4 z-50 bg-slate-800 text-white px-4 py-2.5 rounded-lg border border-slate-700 shadow-lg text-xs flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400" />
          <span>{notice}</span>
        </div>
      )}

      {/* HEADER ĐƠN GIẢN */}
      <header className="h-16 border-b border-slate-800 bg-[#0e1320] px-6 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <div>
            <h1 className="text-sm font-semibold text-white">
              Quản lý mã OTP
            </h1>
            <p className="text-[11px] text-slate-400">
              Mã tự động hiển thị khi người dùng yêu cầu đăng nhập hoặc đăng ký từ ứng dụng
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <span
              className={`w-2 h-2 rounded-full ${
                socketConnected ? 'bg-emerald-500' : 'bg-rose-500'
              }`}
            />
            <span className="text-[11px]">
              {socketConnected ? 'Realtime kết nối' : 'Mất kết nối'}
            </span>
          </div>

          <button
            onClick={fetchOtps}
            disabled={loading}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition-colors cursor-pointer"
            title="Làm mới"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            onClick={handleClearHistory}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Xóa danh sách"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Xóa lịch sử</span>
          </button>
        </div>
      </header>

      {/* NỘI DUNG CHÍNH */}
      <div className="max-w-[1200px] mx-auto px-6 pt-6 space-y-4">
        {/* THANH TÌM KIẾM & THỐNG KÊ GỌN GÀNG */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-[#111726] p-3 rounded-lg border border-slate-800">
          <div className="relative w-full sm:w-80">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo số điện thoại hoặc mã OTP..."
              className="w-full h-8 pl-8 pr-3 rounded-md bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-slate-500 font-mono"
            />
          </div>

          <div className="text-xs text-slate-400 flex items-center gap-4">
            <span>Tổng số: <strong className="text-white font-mono">{otps.length}</strong></span>
            <span>Đang hiệu lực: <strong className="text-emerald-400 font-mono">{activeCount}</strong></span>
          </div>
        </div>

        {/* BẢNG DỮ LIỆU HIỂN THỊ CƠ BẢN (BASIC) */}
        <div className="bg-[#111726] rounded-lg border border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-[#0e1320] text-slate-400 text-[11px] border-b border-slate-800">
                <tr>
                  <th className="py-2.5 px-4 font-medium">Số điện thoại</th>
                  <th className="py-2.5 px-4 font-medium">Người dùng</th>
                  <th className="py-2.5 px-4 font-medium">Mã OTP (6 số)</th>
                  <th className="py-2.5 px-4 font-medium">Thời gian gửi</th>
                  <th className="py-2.5 px-4 font-medium">Thời hạn</th>
                  <th className="py-2.5 px-4 font-medium">Trạng thái</th>
                  <th className="py-2.5 px-4 font-medium text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredOtps.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-500">
                      Chưa có yêu cầu OTP nào từ ứng dụng.
                    </td>
                  </tr>
                ) : (
                  filteredOtps.map((item) => {
                    const isExpired =
                      item.status === 'EXPIRED' ||
                      (item.status === 'ACTIVE' && item.expiresAtMs <= Date.now());
                    const isUsed = item.status === 'USED';
                    const isActive = item.status === 'ACTIVE' && !isExpired;
                    const isCopied = copiedId === item.id;

                    return (
                      <tr key={item.id} className="hover:bg-slate-800/30 transition-colors">
                        {/* Số điện thoại */}
                        <td className="py-3 px-4 font-mono font-medium text-white">
                          {item.phone}
                        </td>

                        {/* Người dùng & vai trò (hiển thị text đơn giản) */}
                        <td className="py-3 px-4 text-slate-300">
                          <div>
                            <span>{item.userFullName || 'Chưa đặt tên'}</span>
                            <span className="text-[11px] text-slate-500 ml-1.5">
                              ({item.role === 'WORKER' ? 'Thợ' : 'Khách'})
                            </span>
                          </div>
                        </td>

                        {/* Mã OTP */}
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <span
                              className={`font-mono font-bold text-base tracking-wider ${
                                isActive
                                  ? 'text-white'
                                  : isUsed
                                  ? 'text-slate-500 line-through'
                                  : 'text-slate-600 line-through'
                              }`}
                            >
                              {item.otp}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopy(item.otp, item.id)}
                              className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer border border-slate-700"
                              title="Sao chép"
                            >
                              {isCopied ? (
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </td>

                        {/* Thời gian gửi */}
                        <td className="py-3 px-4 text-slate-400 font-mono text-[11px]">
                          {formatDateTime(item.createdAt)}
                        </td>

                        {/* Thời hạn */}
                        <td className="py-3 px-4 text-slate-400 text-[11px] font-mono">
                          {isActive
                            ? `${Math.max(
                                0,
                                Math.ceil((item.expiresAtMs - Date.now()) / 1000 / 60)
                              )} phút`
                            : isUsed
                            ? 'Đã dùng'
                            : 'Hết hạn'}
                        </td>

                        {/* Trạng thái dạng text đơn giản, không badge màu mè */}
                        <td className="py-3 px-4 text-[11px]">
                          {isActive ? (
                            <span className="text-emerald-400 font-medium">Đang hiệu lực</span>
                          ) : isUsed ? (
                            <span className="text-slate-400">Đã sử dụng</span>
                          ) : (
                            <span className="text-slate-500">Hết hạn</span>
                          )}
                        </td>

                        {/* Nút sao chép */}
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleCopy(item.otp, item.id)}
                            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-[11px] border border-slate-700 transition-colors cursor-pointer"
                          >
                            {isCopied ? 'Đã chép' : 'Sao chép'}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
