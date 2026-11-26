import { API_BASE_URL } from './apiClient';

// Lấy gốc URL máy chủ Socket.io (bỏ phần /api/v1)
const getSocketUrl = () => {
    return API_BASE_URL.replace(/\/api\/v1\/?$/, '');
};

let socketInstance: any = null;

/**
 * Kết nối an toàn tới Socket.io Server (tránh crash nếu chưa cài socket.io-client)
 */
export const SocketClient = {
    connect(): any {
        if (socketInstance?.connected) {
            return socketInstance;
        }

        try {
            // eslint-disable-next-line @typescript-eslint/no-var-requires
            const { io } = require('socket.io-client');
            const url = getSocketUrl();

            if (!socketInstance) {
                socketInstance = io(url, {
                    transports: ['websocket', 'polling'],
                    reconnection: true,
                    reconnectionAttempts: 10,
                    reconnectionDelay: 1500,
                });
            } else if (!socketInstance.connected) {
                socketInstance.connect();
            }

            return socketInstance;
        } catch (err) {
            console.warn('[SocketClient] Chưa cài đặt socket.io-client hoặc lỗi khởi tạo:', err);
            return null;
        }
    },

    getSocket(): any {
        return socketInstance;
    },

    disconnect() {
        if (socketInstance) {
            socketInstance.disconnect();
            socketInstance = null;
        }
    },

    emit(event: string, payload?: any) {
        const sock = this.connect();
        if (sock) {
            sock.emit(event, payload);
        }
    },

    on(event: string, handler: (...args: any[]) => void): () => void {
        const sock = this.connect();
        if (!sock) return () => {};
        sock.on(event, handler);
        return () => {
            sock.off(event, handler);
        };
    },
};
