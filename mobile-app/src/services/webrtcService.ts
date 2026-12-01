import { Platform, PermissionsAndroid } from 'react-native';

export interface WebRTCAdapter {
    RTCPeerConnection: any;
    RTCSessionDescription: any;
    RTCIceCandidate: any;
    mediaDevices: any;
}

const ICE_SERVERS = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun.relay.metered.ca:80' },
    {
        urls: 'turn:global.relay.metered.ca:80',
        username: 'd5608d17b0ac5ff922259f83',
        credential: 'xIBghaoOY3epefJH',
    },
    {
        urls: 'turn:global.relay.metered.ca:80?transport=tcp',
        username: 'd5608d17b0ac5ff922259f83',
        credential: 'xIBghaoOY3epefJH',
    },
    {
        urls: 'turn:global.relay.metered.ca:443',
        username: 'd5608d17b0ac5ff922259f83',
        credential: 'xIBghaoOY3epefJH',
    },
    {
        urls: 'turns:global.relay.metered.ca:443?transport=tcp',
        username: 'd5608d17b0ac5ff922259f83',
        credential: 'xIBghaoOY3epefJH',
    },
];

function loadNativeWebRTC(): WebRTCAdapter | null {
    if (Platform.OS === 'web') return null;
    try {
        const pkg = 'react-native-webrtc';
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const mod = require(pkg);
        if (mod?.RTCPeerConnection && mod?.mediaDevices?.getUserMedia) {
            return {
                RTCPeerConnection: mod.RTCPeerConnection,
                RTCSessionDescription: mod.RTCSessionDescription,
                RTCIceCandidate: mod.RTCIceCandidate,
                mediaDevices: mod.mediaDevices,
            };
        }
        return null;
    } catch {
        return null;
    }
}

function getWebRTCAdapter(): WebRTCAdapter | null {
    if (Platform.OS === 'web') {
        if (
            typeof window !== 'undefined' &&
            typeof (window as any).RTCPeerConnection !== 'undefined' &&
            typeof navigator !== 'undefined' &&
            navigator.mediaDevices?.getUserMedia
        ) {
            return {
                RTCPeerConnection: (window as any).RTCPeerConnection,
                RTCSessionDescription: (window as any).RTCSessionDescription,
                RTCIceCandidate: (window as any).RTCIceCandidate,
                mediaDevices: navigator.mediaDevices,
            };
        }
        return null;
    }
    return loadNativeWebRTC();
}

export class WebRTCVoiceSession {
    private adapter: WebRTCAdapter | null = null;
    private pc: any = null;
    private localStream: any = null;
    private remoteStream: any = null;
    private remoteAudioEl: HTMLAudioElement | null = null;
    private pendingCandidates: any[] = [];
    private hasRemoteDesc = false;
    private inCallManagerStarted = false;

    static isSupported(): boolean {
        return Boolean(getWebRTCAdapter());
    }

    async start(callbacks: {
        onIceCandidate: (candidate: any) => void;
        onAudioConnected?: () => void;
        onError?: (err: string) => void;
    }): Promise<boolean> {
        this.adapter = getWebRTCAdapter();
        if (!this.adapter) {
            return false;
        }

        try {
            if (Platform.OS === 'android') {
                const granted = await PermissionsAndroid.request(
                    PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
                    {
                        title: 'Quyền truy cập Micro',
                        message: 'JobFlash cần quyền Micro để thực hiện cuộc gọi thoại miễn phí.',
                        buttonPositive: 'Đồng ý',
                        buttonNegative: 'Từ chối',
                    }
                );
                if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
                    callbacks.onError?.('Bạn chưa cấp quyền Micro cho ứng dụng.');
                    return false;
                }
            }

            this.pc = new this.adapter.RTCPeerConnection({
                iceServers: ICE_SERVERS,
                iceCandidatePoolSize: 10,
            });

            // Kích hoạt chế độ âm thanh cuộc gọi trên Android/iOS ngay khi khởi tạo
            this.ensureInCallManagerStarted(true);

            let hasLocalMic = false;
            try {
                this.localStream = await this.adapter.mediaDevices.getUserMedia({
                    audio: true,
                    video: false,
                });
                this.localStream.getTracks().forEach((track: any) => {
                    this.pc.addTrack(track, this.localStream);
                });
                hasLocalMic = true;
            } catch (micErr: any) {
                console.warn('[WebRTC] Không mở được Micro:', micErr?.name, micErr?.message);
                // Nếu máy tính (Web) không có Micro vật lý, vẫn cho phép nhận âm thanh chiều đến (recvonly)
                if (Platform.OS === 'web' && typeof this.pc.addTransceiver === 'function') {
                    this.pc.addTransceiver('audio', { direction: 'recvonly' });
                } else {
                    callbacks.onError?.(micErr?.message || 'Không thể truy cập Micro.');
                    this.cleanup();
                    return false;
                }
            }

            this.pc.onicecandidate = (event: any) => {
                if (event?.candidate) {
                    const raw =
                        typeof event.candidate.toJSON === 'function'
                            ? event.candidate.toJSON()
                            : event.candidate;
                    callbacks.onIceCandidate(raw);
                }
            };

            this.pc.ontrack = (event: any) => {
                const stream =
                    event?.streams?.[0] ||
                    (event?.track && typeof MediaStream !== 'undefined'
                        ? new MediaStream([event.track])
                        : null);
                if (stream) {
                    this.attachRemoteStream(stream);
                    callbacks.onAudioConnected?.();
                }
            };

            // Fallback cho một số phiên bản react-native-webrtc cũ
            this.pc.onaddstream = (event: any) => {
                if (event?.stream) {
                    this.attachRemoteStream(event.stream);
                    callbacks.onAudioConnected?.();
                }
            };

            this.pc.onconnectionstatechange = () => {
                const state = this.pc?.connectionState;
                if (state === 'connected') {
                    callbacks.onAudioConnected?.();
                }
            };

            return true;
        } catch (err: any) {
            callbacks.onError?.(err?.message || 'Không thể truy cập Micro.');
            this.cleanup();
            return false;
        }
    }

    private ensureInCallManagerStarted(defaultSpeaker = true) {
        if (Platform.OS === 'web') return;
        try {
            const pkg = 'react-native-incall-manager';
            // eslint-disable-next-line @typescript-eslint/no-var-requires
            const InCallManager = require(pkg)?.default || require(pkg);
            if (InCallManager) {
                if (!this.inCallManagerStarted && typeof InCallManager.start === 'function') {
                    InCallManager.start({ media: 'audio' });
                    this.inCallManagerStarted = true;
                }
                InCallManager.setForceSpeakerphoneOn?.(defaultSpeaker);
            }
        } catch {
            // Chưa cài react-native-incall-manager
        }
    }

    private attachRemoteStream(stream: any) {
        this.remoteStream = stream;
        if (Platform.OS === 'web' && typeof document !== 'undefined') {
            if (!this.remoteAudioEl) {
                this.remoteAudioEl = document.createElement('audio');
                this.remoteAudioEl.autoplay = true;
                (this.remoteAudioEl as any).playsInline = true;
                this.remoteAudioEl.style.display = 'none';
                document.body.appendChild(this.remoteAudioEl);
            }
            this.remoteAudioEl.srcObject = stream;
            this.remoteAudioEl.play().catch(() => {});
        } else {
            this.ensureInCallManagerStarted(true);
        }
    }

    async createOffer(): Promise<any | null> {
        if (!this.pc) return null;
        const offer = await this.pc.createOffer({
            offerToReceiveAudio: true,
            offerToReceiveVideo: false,
        });
        await this.pc.setLocalDescription(offer);
        return typeof offer.toJSON === 'function' ? offer.toJSON() : { type: offer.type, sdp: offer.sdp };
    }

    async handleOfferAndCreateAnswer(remoteSdp: any): Promise<any | null> {
        if (!this.pc || !this.adapter) return null;
        if (this.hasRemoteDesc && this.pc.localDescription) {
            const existing = this.pc.localDescription;
            return typeof existing.toJSON === 'function'
                ? existing.toJSON()
                : { type: existing.type, sdp: existing.sdp };
        }
        const desc = new this.adapter.RTCSessionDescription(remoteSdp);
        await this.pc.setRemoteDescription(desc);
        this.hasRemoteDesc = true;
        await this.flushPendingCandidates();

        const answer = await this.pc.createAnswer();
        await this.pc.setLocalDescription(answer);
        return typeof answer.toJSON === 'function'
            ? answer.toJSON()
            : { type: answer.type, sdp: answer.sdp };
    }

    async handleAnswer(remoteSdp: any): Promise<void> {
        if (!this.pc || !this.adapter) return;
        const desc = new this.adapter.RTCSessionDescription(remoteSdp);
        await this.pc.setRemoteDescription(desc);
        this.hasRemoteDesc = true;
        await this.flushPendingCandidates();
    }

    async addIceCandidate(candidate: any): Promise<void> {
        if (!this.pc || !this.adapter || !candidate) return;
        if (!this.hasRemoteDesc) {
            this.pendingCandidates.push(candidate);
            return;
        }
        try {
            await this.pc.addIceCandidate(new this.adapter.RTCIceCandidate(candidate));
        } catch {
            // Bỏ qua candidate lỗi khi ngắt kết nối
        }
    }

    private async flushPendingCandidates() {
        if (!this.pc || !this.adapter) return;
        const queue = [...this.pendingCandidates];
        this.pendingCandidates = [];
        for (const c of queue) {
            try {
                await this.pc.addIceCandidate(new this.adapter.RTCIceCandidate(c));
            } catch {
                // ignore
            }
        }
    }

    setMuted(muted: boolean) {
        if (!this.localStream) return;
        const tracks = this.localStream.getAudioTracks?.() || [];
        tracks.forEach((t: any) => {
            t.enabled = !muted;
        });
    }

    setSpeakerEnabled(enabled: boolean) {
        if (Platform.OS === 'web') {
            if (this.remoteAudioEl) {
                this.remoteAudioEl.muted = !enabled;
                this.remoteAudioEl.volume = enabled ? 1.0 : 0;
            }
            return;
        }

        try {
            const pkg = 'react-native-incall-manager';
            // eslint-disable-next-line @typescript-eslint/no-var-requires
            const InCallManager = require(pkg)?.default || require(pkg);
            if (InCallManager) {
                if (!this.inCallManagerStarted && typeof InCallManager.start === 'function') {
                    InCallManager.start({ media: 'audio' });
                    this.inCallManagerStarted = true;
                }
                InCallManager.setForceSpeakerphoneOn?.(enabled);
                return;
            }
        } catch {
            // Chưa cài react-native-incall-manager
        }

        // Fallback trên react-native-webrtc: tăng/giảm âm lượng track đầu bên kia
        const remoteTracks = this.remoteStream?.getAudioTracks?.() || [];
        remoteTracks.forEach((t: any) => {
            if (typeof t._setVolume === 'function') {
                t._setVolume(enabled ? 1.0 : 0.3);
            }
        });
    }

    cleanup() {
        try {
            if (this.inCallManagerStarted && Platform.OS !== 'web') {
                try {
                    const pkg = 'react-native-incall-manager';
                    // eslint-disable-next-line @typescript-eslint/no-var-requires
                    const InCallManager = require(pkg)?.default || require(pkg);
                    InCallManager?.stop?.();
                } catch {
                    // ignore
                }
                this.inCallManagerStarted = false;
            }
            if (this.localStream) {
                this.localStream.getTracks?.().forEach((t: any) => t.stop?.());
                this.localStream = null;
            }
            this.remoteStream = null;
            if (this.pc) {
                this.pc.close?.();
                this.pc = null;
            }
            if (this.remoteAudioEl) {
                this.remoteAudioEl.pause();
                this.remoteAudioEl.srcObject = null;
                this.remoteAudioEl.remove();
                this.remoteAudioEl = null;
            }
        } catch {
            // ignore cleanup errors
        }
        this.pendingCandidates = [];
        this.hasRemoteDesc = false;
    }
}
