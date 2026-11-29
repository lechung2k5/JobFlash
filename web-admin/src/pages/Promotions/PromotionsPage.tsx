import React, { useState, useRef, useEffect } from 'react';
import {
  TicketPercent,
  Plus,
  Calendar,
  CheckCircle,
  Layers,
  UploadCloud,
  Cloud,
  Loader2,
  Check,
  GripVertical,
  Search,
  X,
} from 'lucide-react';
import { Voucher } from '../../types';
import { formatCurrency } from '../../utils/format';
import { uploadImageToCloudinary, isCloudinaryUrl } from '../../utils/cloudinary';

interface PromotionsPageProps {
  vouchers: Voucher[];
  onToggleVoucher: (id: string) => void;
  onSaveVoucher: (voucher: Voucher) => void;
  onReorderVouchers?: (newVouchers: Voucher[]) => void;
}

// Hàm khởi tạo voucher trống cho form thêm mới
const createEmptyVoucher = (): Voucher => ({
  id: '',
  code: '',
  title: '',
  description: '',
  discountType: 'FIXED',
  discountValue: 0,
  minOrderAmount: 0,
  maxDiscount: 0,
  maxUses: 1000,
  maxUsesPerUser: 1,
  usedCount: 0,
  startDate: new Date().toISOString().split('T')[0],
  expiresAt: '',
  bannerUrl: '',
  targetCategory: 'ALL',
  ctaText: '',
  ctaTarget: '/order',
  isActive: true,
});

export const PromotionsPage: React.FC<PromotionsPageProps> = ({
  vouchers,
  onToggleVoucher,
  onSaveVoucher,
  onReorderVouchers,
}) => {
  // Mặc định để trống form thêm ưu đãi mới
  const [selectedVoucherId, setSelectedVoucherId] = useState<string | null>(null);
  const [formData, setFormData] = useState<Voucher>(() => createEmptyVoucher());
  const [searchQuery, setSearchQuery] = useState('');

  // Danh sách voucher nội bộ phục vụ kéo thả sắp xếp thứ tự bên cột phải
  const [voucherList, setVoucherList] = useState<Voucher[]>(() => [...vouchers]);
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  const [dropSlot, setDropSlot] = useState<number | null>(null);

  // Bộ lọc tìm kiếm theo tên hoặc mã voucher
  const filteredVouchers = voucherList.filter((v) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      v.code.toLowerCase().includes(q) ||
      v.title.toLowerCase().includes(q) ||
      (v.description && v.description.toLowerCase().includes(q))
    );
  });

  // Auto Scroll Ref cho khung danh sách kéo thả
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const autoScrollAnimRef = useRef<number | null>(null);

  const stopAutoScroll = () => {
    if (autoScrollAnimRef.current !== null) {
      cancelAnimationFrame(autoScrollAnimRef.current);
      autoScrollAnimRef.current = null;
    }
  };

  useEffect(() => {
    return () => stopAutoScroll();
  }, []);

  // Tự động cuộn khung khi kéo chạm mép trên hoặc mép dưới
  const checkAndAutoScroll = (clientY: number) => {
    const container = scrollContainerRef.current;
    if (!container || draggedIdx === null) {
      stopAutoScroll();
      return;
    }

    const rect = container.getBoundingClientRect();
    const threshold = 85; // Vùng kích hoạt cuộn 85px từ mép trên/dưới
    const distFromTop = clientY - rect.top;
    const distFromBottom = rect.bottom - clientY;

    stopAutoScroll();

    if (distFromTop < threshold && distFromTop >= -60) {
      // Đang kéo sát mép trên -> Tự động cuộn lên
      const intensity = Math.max(0.1, (threshold - Math.max(0, distFromTop)) / threshold);
      const speed = Math.max(4, Math.round(intensity * 16));

      const step = () => {
        if (container.scrollTop > 0) {
          container.scrollTop -= speed;
          if (clientY < 120 && window.scrollY > 0) {
            window.scrollBy(0, -speed);
          }
          autoScrollAnimRef.current = requestAnimationFrame(step);
        } else {
          stopAutoScroll();
        }
      };
      autoScrollAnimRef.current = requestAnimationFrame(step);
    } else if (distFromBottom < threshold && distFromBottom >= -60) {
      // Đang kéo sát mép dưới -> Tự động cuộn xuống
      const intensity = Math.max(0.1, (threshold - Math.max(0, distFromBottom)) / threshold);
      const speed = Math.max(4, Math.round(intensity * 16));

      const step = () => {
        const maxScroll = container.scrollHeight - container.clientHeight;
        if (container.scrollTop < maxScroll) {
          container.scrollTop += speed;
          if (window.innerHeight - clientY < 120) {
            window.scrollBy(0, speed);
          }
          autoScrollAnimRef.current = requestAnimationFrame(step);
        } else {
          stopAutoScroll();
        }
      };
      autoScrollAnimRef.current = requestAnimationFrame(step);
    }
  };

  // Đồng bộ khi vouchers từ component cha cập nhật
  useEffect(() => {
    setVoucherList([...vouchers]);
  }, [vouchers]);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Cloudinary Upload State
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isDragOver, setIsDragOver] = useState(false);

  const handleSelectVoucherToEdit = (v: Voucher) => {
    setSelectedVoucherId(v.id);
    setFormData({ ...v });
  };

  const handleCreateNew = () => {
    setSelectedVoucherId(null);
    setFormData(createEmptyVoucher());
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Kéo thả HTML5 Drag and Drop - Cơ chế Xen Giữa Vị Trí (Insert Between Items)
  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIdx(index);
    setDropSlot(null);
    e.dataTransfer.setData('text/plain', index.toString());
    e.dataTransfer.effectAllowed = 'move';
  };

  // Khi kéo qua thẻ: nhận diện nửa trên (xen trước) hoặc nửa dưới (xen sau) + Auto-scroll
  const handleCardDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const rect = e.currentTarget.getBoundingClientRect();
    const midY = rect.top + rect.height / 2;
    const targetSlot = e.clientY < midY ? index : index + 1;
    if (dropSlot !== targetSlot) {
      setDropSlot(targetSlot);
    }
    checkAndAutoScroll(e.clientY);
  };

  // Khi kéo trên khung chứa danh sách
  const handleContainerDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    checkAndAutoScroll(e.clientY);

    // Nếu kéo sát mép trên cùng -> đặt slot = 0 (vị trí #1)
    if (scrollContainerRef.current) {
      const containerRect = scrollContainerRef.current.getBoundingClientRect();
      if (e.clientY < containerRect.top + 30) {
        setDropSlot(0);
      } else if (e.clientY > containerRect.bottom - 30) {
        setDropSlot(voucherList.length);
      }
    }
  };

  const handleDragLeaveContainer = (e: React.DragEvent) => {
    const container = e.currentTarget;
    if (!container.contains(e.relatedTarget as Node)) {
      setDropSlot(null);
      stopAutoScroll();
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    stopAutoScroll();
    const slot = dropSlot;
    if (draggedIdx === null || slot === null) {
      setDraggedIdx(null);
      setDropSlot(null);
      return;
    }

    // Nếu thả vào vị trí hiện tại của chính nó thì không đổi
    if (slot === draggedIdx || slot === draggedIdx + 1) {
      setDraggedIdx(null);
      setDropSlot(null);
      return;
    }

    const currentList = filteredVouchers;
    const movedItem = currentList[draggedIdx];
    if (!movedItem) {
      setDraggedIdx(null);
      setDropSlot(null);
      return;
    }

    const targetIndex = slot > draggedIdx ? slot - 1 : slot;
    const targetItem = currentList[targetIndex];

    const updated = [...voucherList];
    const originalMovedIdx = updated.findIndex((v) => v.id === movedItem.id);
    if (originalMovedIdx === -1) return;

    updated.splice(originalMovedIdx, 1);
    const newTargetIdx = targetItem
      ? updated.findIndex((v) => v.id === targetItem.id)
      : updated.length;

    updated.splice(newTargetIdx === -1 ? updated.length : newTargetIdx, 0, movedItem);

    setVoucherList(updated);
    setDraggedIdx(null);
    setDropSlot(null);

    // Tự động lưu thứ tự mới sang App ngay lập tức
    if (onReorderVouchers) {
      onReorderVouchers(updated);
    }
    setToastMessage(`Đã xen ưu đãi "${movedItem.code}" vào vị trí mới và tự động lưu lên App!`);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleDragEnd = () => {
    setDraggedIdx(null);
    setDropSlot(null);
    stopAutoScroll();
  };

  // Upload file từ thiết bị lên Cloudinary
  const handleProcessUploadFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      alert('Vui lòng chọn tệp hình ảnh hợp lệ (PNG, JPG, WebP).');
      return;
    }

    try {
      setIsUploading(true);
      setUploadProgress(15);
      const res = await uploadImageToCloudinary(file, 'jobflash/vouchers', (pct) => {
        setUploadProgress(pct);
      });

      setFormData((prev) => ({
        ...prev,
        bannerUrl: res.url,
      }));

      const msg = res.isCloudinary
        ? 'Đã tải ảnh lên Cloudinary thành công!'
        : 'Đã nạp ảnh từ thiết bị thành công!';
      setToastMessage(msg);
      setTimeout(() => setToastMessage(null), 4000);
    } catch (err: any) {
      alert('Lỗi tải tệp: ' + (err?.message || 'Không thể tải ảnh'));
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleProcessUploadFile(file);
  };

  const handleDropFile = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleProcessUploadFile(file);
  };

  // Xử lý gửi Form
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.code.trim()) {
      alert('Vui lòng nhập Mã Voucher (VD: FLASH20K)!');
      return;
    }
    if (!formData.title.trim()) {
      alert('Vui lòng nhập Tiêu đề ưu đãi!');
      return;
    }
    if (!formData.expiresAt) {
      alert('Vui lòng chọn Hạn sử dụng (HSD) cho ưu đãi!');
      return;
    }

    const isNew = !selectedVoucherId;
    const voucherToSave: Voucher = {
      ...formData,
      id: formData.id || `promo-${Date.now()}`,
      code: formData.code.toUpperCase().trim(),
      maxUsesPerUser: Number(formData.maxUsesPerUser) > 0 ? Number(formData.maxUsesPerUser) : 1,
      startDate: formData.startDate || new Date().toISOString().split('T')[0],
      ctaText: formData.ctaText.trim() || 'Đăng việc áp dụng ưu đãi ngay',
    };

    onSaveVoucher(voucherToSave);
    setSelectedVoucherId(voucherToSave.id);
    setFormData(voucherToSave);
    setToastMessage(
      `Đã ${isNew ? 'tạo mới' : 'cập nhật'} và đồng bộ mã ${voucherToSave.code} lên hệ thống JobFlash thành công!`
    );
    setTimeout(() => setToastMessage(null), 3500);
  };

  const getCategoryLabel = (cat?: string) => {
    if (!cat || cat === 'ALL') return 'Tất cả ngành';
    const MAP: Record<string, string> = {
      'van-chuyen': 'Vận chuyển',
      'sua-chua': 'Sửa chữa',
      've-sinh-don-dep': 'Dọn dẹp',
      'viec-nang': 'Bốc vác',
      'phuc-vu': 'Phục vụ',
      'cham-soc': 'Chăm sóc',
      'chuyen-mon': 'Chuyên môn',
      'khac': 'Việc khác',
    };
    return MAP[cat] || cat;
  };

  return (
    <div className="space-y-6 pb-20 relative max-w-[1440px] mx-auto">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed top-20 right-6 z-50 bg-emerald-600/95 text-white px-5 py-3 rounded-2xl shadow-xl backdrop-blur-xl border border-white/20 flex items-center gap-2.5 text-xs font-semibold animate-in fade-in">
          <CheckCircle className="w-5 h-5 flex-shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white tracking-tight drop-shadow-sm">
            Quản lý Khuyến Mãi & Ưu Đãi App
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Cấu hình nội dung ưu đãi bên trái, kéo thả sắp xếp thứ tự hiển thị ưu đãi trên Mobile App bên phải
          </p>
        </div>

        {/* Tìm kiếm theo Tên hoặc Mã Khuyến Mãi */}
        <div className="relative w-full sm:w-72 md:w-80 self-start sm:self-auto">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm theo tên hoặc mã ưu đãi..."
            className="w-full pl-9 pr-9 py-2.5 rounded-xl text-xs bg-[#131827] border border-slate-800 text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-xs font-medium"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
              title="Xóa tìm kiếm"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Grid 2 Cột: Cột Trái = Form (7 cols), Cột Phải = Danh Sách Thứ Tự Kéo Thả (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* CỘT TRÁI (7/12): Form Cấu hình Ưu đãi */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-[#131827] border border-slate-800/80 rounded-3xl p-6 sm:p-7 space-y-6 shadow-sm">
            {/* Form Title & Mode Switch */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-white">
                    {selectedVoucherId ? 'Chỉnh Sửa Ưu Đãi' : 'Thêm Ưu Đãi Mới'}
                  </h2>
                  {formData.code && (
                    <span className="font-mono text-xs px-2.5 py-0.5 rounded-lg bg-blue-950/60 text-blue-400 border border-blue-500/30 font-bold">
                      {formData.code}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  {selectedVoucherId
                    ? 'Đang chỉnh sửa mã ưu đãi đã chọn. Bấm "Làm trống để tạo mới" nếu muốn tạo voucher khác.'
                    : 'Các trường nhập liệu đang để trống. Nhập thông tin và tải ảnh để tạo ưu đãi mới trên Mobile App.'}
                </p>
              </div>

              {selectedVoucherId && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCreateNew}
                    className="px-3.5 py-1.5 rounded-xl border border-slate-800 hover:bg-slate-800 text-xs font-semibold text-slate-300 flex items-center gap-1.5 transition-all shadow-xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Làm trống để tạo mới</span>
                  </button>
                </div>
              )}
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              {/* 1. Tải ảnh từ thiết bị lên Cloudinary (Dropzone trực quan) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                    1. Ảnh Banner Ưu đãi
                  </label>
                  {isCloudinaryUrl(formData.bannerUrl) && (
                    <span className="text-[11px] text-emerald-400 font-medium flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      <span>Đã lưu</span>
                    </span>
                  )}
                </div>

                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragOver(true);
                  }}
                  onDragLeave={() => setIsDragOver(false)}
                  onDrop={handleDropFile}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-2xl p-5 text-center cursor-pointer transition-all relative overflow-hidden group ${
                    isDragOver
                      ? 'border-blue-500 bg-blue-950/20 shadow-sm'
                      : 'border-slate-800 bg-[#0d111f] hover:bg-slate-800/50 hover:border-blue-500/50'
                  }`}
                >
                  {isUploading ? (
                    <div className="py-6 space-y-3">
                      <Loader2 className="w-8 h-8 text-blue-400 animate-spin mx-auto" />
                      <p className="text-xs font-bold text-slate-200">
                        Đang tải lên Cloudinary... {uploadProgress}%
                      </p>
                      <div className="w-64 h-1.5 bg-slate-800 rounded-full mx-auto overflow-hidden">
                        <div
                          className="h-full bg-blue-500 transition-all duration-300"
                          style={{ width: `${uploadProgress}%` }}
                        ></div>
                      </div>
                    </div>
                  ) : formData.bannerUrl ? (
                    /* Đã có ảnh: Hiển thị preview rộng kèm nút đổi ảnh */
                    <div className="relative w-full h-44 sm:h-52 rounded-xl overflow-hidden bg-slate-900">
                      <img
                        src={formData.bannerUrl}
                        alt={formData.title}
                        className="w-full h-full object-cover group-hover:scale-102 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-slate-950/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2 backdrop-blur-xs">
                        <div className="w-10 h-10 rounded-xl bg-slate-900/90 text-blue-400 flex items-center justify-center shadow-md border border-slate-700">
                          <UploadCloud className="w-5 h-5" />
                        </div>
                        <p className="text-xs font-bold text-white">
                          Nhấn hoặc kéo thả tệp mới để thay đổi ảnh
                        </p>
                      </div>
                    </div>
                  ) : (
                    /* Chưa có ảnh: Prompt tải tệp */
                    <div className="py-6 space-y-2.5">
                      <div className="w-12 h-12 rounded-2xl bg-blue-950/50 text-blue-400 flex items-center justify-center mx-auto border border-blue-500/30 shadow-xs">
                        <UploadCloud className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-200">
                          Nhấn để chọn tệp từ thiết bị hoặc kéo thả ảnh vào đây
                        </p>
                        <p className="text-[11px] text-slate-500 mt-1">
                          Hỗ trợ định dạng PNG, JPG, WebP
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* 2. Tiêu đề & Mô tả */}
              <div className="space-y-3">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                  2. Tiêu đề ưu đãi & Mô tả ngắn *
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="VD: Ưu đãi người thuê mới - Giảm ngay 20.000đ"
                  required
                  className="w-full bg-[#0d111f] border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-slate-100 placeholder-slate-500 font-medium focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20"
                />
                <textarea
                  rows={2}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Mô tả chi tiết điều kiện áp dụng hiển thị trên ứng dụng JobFlash..."
                  required
                  className="w-full bg-[#0d111f] border border-slate-800 rounded-xl p-3.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20"
                />
              </div>

              {/* 3. Mã Voucher & Thời hạn HSD */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                    3. Mã Voucher (In hoa) *
                  </label>
                  <input
                    type="text"
                    value={formData.code}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        code: e.target.value.toUpperCase().replace(/\s/g, ''),
                      })
                    }
                    placeholder="VD: FLASH20K"
                    required
                    className="w-full bg-[#0d111f] border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-slate-100 placeholder-slate-500 font-mono font-bold tracking-wider focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                    Hạn sử dụng (HSD) *
                  </label>
                  <input
                    type="date"
                    value={formData.expiresAt}
                    onChange={(e) => setFormData({ ...formData, expiresAt: e.target.value })}
                    required
                    className="w-full bg-[#0d111f] border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-slate-200 font-mono cursor-pointer focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20"
                  />
                </div>
              </div>

              {/* 4. Nhóm ngành áp dụng & Điều kiện giảm giá (Chia 2 hàng cân đối) */}
              <div className="space-y-4">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                  4. Mức giảm & Điều kiện áp dụng *
                </label>

                {/* Hàng 1: Áp dụng cho nhóm ngành (6 cols) + Loại giảm giá (3 cols) + Giá trị giảm (3 cols) */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-end">
                  {/* Dropdown Nhóm ngành áp dụng (Chiếm 50% hàng để tên ngành không bị cắt) */}
                  <div className="sm:col-span-6 flex flex-col justify-between">
                    <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-300 mb-1.5 whitespace-nowrap">
                      Áp dụng cho nhóm ngành
                    </label>
                    <select
                      value={formData.targetCategory || 'ALL'}
                      onChange={(e) => setFormData({ ...formData, targetCategory: e.target.value })}
                      className="w-full h-10 bg-[#0d111f] border border-slate-800 rounded-xl px-3 text-xs text-slate-200 cursor-pointer focus:outline-none focus:border-blue-500 font-semibold truncate"
                    >
                      <option value="ALL" className="bg-[#131827] text-slate-200">
                        Tất cả các nhóm ngành (Mặc định)
                      </option>
                      <option value="van-chuyen" className="bg-[#131827] text-slate-200">
                        Vận chuyển & Giao hàng
                      </option>
                      <option value="sua-chua" className="bg-[#131827] text-slate-200">
                        Sửa chữa & Cứu hộ
                      </option>
                      <option value="ve-sinh-don-dep" className="bg-[#131827] text-slate-200">
                        Vệ sinh dọn dẹp
                      </option>
                      <option value="viec-nang" className="bg-[#131827] text-slate-200">
                        Bốc vác & Việc nặng
                      </option>
                      <option value="phuc-vu" className="bg-[#131827] text-slate-200">
                        Phục vụ sự kiện
                      </option>
                      <option value="cham-soc" className="bg-[#131827] text-slate-200">
                        Chăm sóc người thân / thú cưng
                      </option>
                      <option value="chuyen-mon" className="bg-[#131827] text-slate-200">
                        Thợ kỹ thuật chuyên môn
                      </option>
                      <option value="khac" className="bg-[#131827] text-slate-200">
                        Việc khác / Lao động phổ thông
                      </option>
                    </select>
                  </div>

                  {/* Loại giảm giá (25% hàng) */}
                  <div className="sm:col-span-3 flex flex-col justify-between">
                    <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-300 mb-1.5 whitespace-nowrap">
                      Loại giảm giá
                    </label>
                    <select
                      value={formData.discountType}
                      onChange={(e) => setFormData({ ...formData, discountType: e.target.value as any })}
                      className="w-full h-10 bg-[#0d111f] border border-slate-800 rounded-xl px-3 text-xs text-slate-200 cursor-pointer focus:outline-none focus:border-blue-500 font-semibold"
                    >
                      <option value="FIXED" className="bg-[#131827] text-slate-200">
                        Cố định (VNĐ)
                      </option>
                      <option value="PERCENT" className="bg-[#131827] text-slate-200">
                        Phần trăm (%)
                      </option>
                    </select>
                  </div>

                  {/* Giá trị giảm (25% hàng) */}
                  <div className="sm:col-span-3 flex flex-col justify-between">
                    <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-300 mb-1.5 whitespace-nowrap">
                      Giá trị giảm *
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      onKeyDown={(e) => {
                        if (['-', '+', 'e', 'E', '.'].includes(e.key)) e.preventDefault();
                      }}
                      value={formData.discountValue || ''}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, '');
                        setFormData({
                          ...formData,
                          discountValue: val === '' ? 0 : parseInt(val, 10),
                        });
                      }}
                      placeholder={formData.discountType === 'FIXED' ? 'VD: 20000' : 'VD: 15 (%)'}
                      required
                      className="w-full h-10 bg-[#0d111f] border border-slate-800 rounded-xl px-3 text-xs text-slate-100 placeholder-slate-500 font-mono focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20"
                    />
                  </div>
                </div>

                {/* Hàng 2: Đơn tối thiểu + Giảm tối đa (nếu %) + Tổng lượt dùng + Số lần dùng/1 tài khoản */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 items-end">
                  {/* Đơn tối thiểu */}
                  <div className="flex flex-col justify-between">
                    <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-300 mb-1.5 whitespace-nowrap">
                      Đơn tối thiểu (VNĐ)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      onKeyDown={(e) => {
                        if (['-', '+', 'e', 'E', '.'].includes(e.key)) e.preventDefault();
                      }}
                      value={formData.minOrderAmount || ''}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, '');
                        setFormData({
                          ...formData,
                          minOrderAmount: val === '' ? 0 : parseInt(val, 10),
                        });
                      }}
                      placeholder="VD: 100000"
                      className="w-full h-10 bg-[#0d111f] border border-slate-800 rounded-xl px-3 text-xs text-slate-100 placeholder-slate-500 font-mono focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20"
                    />
                  </div>

                  {/* Giảm tối đa (VNĐ) */}
                  <div className="flex flex-col justify-between">
                    <label
                      className="block text-[11px] font-bold uppercase tracking-wide text-slate-300 mb-1.5 whitespace-nowrap"
                      title="Áp dụng khi chọn loại giảm theo %"
                    >
                      Giảm tối đa (VNĐ)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      disabled={formData.discountType === 'FIXED'}
                      onKeyDown={(e) => {
                        if (['-', '+', 'e', 'E', '.'].includes(e.key)) e.preventDefault();
                      }}
                      value={formData.discountType === 'FIXED' ? '' : (formData.maxDiscount || '')}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, '');
                        setFormData({
                          ...formData,
                          maxDiscount: val === '' ? 0 : parseInt(val, 10),
                        });
                      }}
                      placeholder={formData.discountType === 'FIXED' ? 'Không áp dụng' : 'VD: 50000 (cho %)'}
                      className="w-full h-10 bg-[#0d111f] border border-slate-800 rounded-xl px-3 text-xs text-slate-100 placeholder-slate-500 font-mono focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20 disabled:opacity-40 disabled:cursor-not-allowed"
                    />
                  </div>

                  {/* Tổng số lượt dùng */}
                  <div className="flex flex-col justify-between">
                    <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-300 mb-1.5 whitespace-nowrap">
                      Tổng số lượt dùng
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      onKeyDown={(e) => {
                        if (['-', '+', 'e', 'E', '.'].includes(e.key)) e.preventDefault();
                      }}
                      value={formData.maxUses || ''}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, '');
                        setFormData({
                          ...formData,
                          maxUses: val === '' ? 0 : parseInt(val, 10),
                        });
                      }}
                      placeholder="VD: 1000"
                      className="w-full h-10 bg-[#0d111f] border border-slate-800 rounded-xl px-3 text-xs text-slate-100 placeholder-slate-500 font-mono focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20"
                    />
                  </div>

                  {/* Số lần sử dụng trên 1 tài khoản */}
                  <div className="flex flex-col justify-between">
                    <label
                      className="block text-[11px] font-bold uppercase tracking-wide text-slate-300 mb-1.5 whitespace-nowrap"
                      title="Số lần sử dụng tối đa trên 1 tài khoản khách hàng (Mặc định: 1)"
                    >
                      Dùng / 1 tài khoản
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      onKeyDown={(e) => {
                        if (['-', '+', 'e', 'E', '.'].includes(e.key)) e.preventDefault();
                      }}
                      value={formData.maxUsesPerUser || ''}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, '');
                        setFormData({
                          ...formData,
                          maxUsesPerUser: val === '' ? 1 : parseInt(val, 10),
                        });
                      }}
                      placeholder="1 (mặc định)"
                      className="w-full h-10 bg-[#0d111f] border border-slate-800 rounded-xl px-3 text-xs text-slate-100 placeholder-slate-500 font-mono focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20"
                    />
                  </div>
                </div>
              </div>

              {/* 5. Nút điều hướng CTA */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                  5. Nút điều hướng CTA trên App
                </label>
                <input
                  type="text"
                  value={formData.ctaText}
                  onChange={(e) => setFormData({ ...formData, ctaText: e.target.value })}
                  placeholder="VD: Đăng việc áp dụng ưu đãi ngay"
                  className="w-full bg-[#0d111f] border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-slate-100 placeholder-slate-500 font-semibold focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20"
                />
              </div>

              {/* Save Buttons & Toggle */}
              <div className="pt-4 border-t border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <label className="flex items-center gap-2.5 text-xs font-bold text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.isActive}
                    onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                    className="rounded text-blue-600 focus:ring-0 bg-[#0d111f] border-slate-700 w-4 h-4 cursor-pointer"
                  />
                  <span>Kích hoạt hiển thị công khai trên App</span>
                </label>

                <button
                  type="submit"
                  className="px-8 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-md shadow-blue-500/20 transition-all flex items-center justify-center self-stretch sm:self-auto"
                >
                  <span>Lưu</span>
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* CỘT PHẢI (5/12): Danh Sách Khuyến Mãi & Kéo Thả Sắp Xếp Thứ Tự */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-[#131827] border border-slate-800/80 rounded-3xl p-5 sm:p-6 space-y-4 shadow-sm sticky top-20">
            {/* Header Cột Phải */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-blue-500" />
                    <span>Thứ Tự Ưu Đãi Trên App</span>
                  </h2>
                  <span className="font-mono text-xs px-2 py-0.5 rounded-full bg-blue-950/60 text-blue-400 font-bold border border-blue-500/30">
                    {searchQuery ? `${filteredVouchers.length}/${voucherList.length}` : voucherList.length}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {searchQuery ? `Tìm thấy ${filteredVouchers.length} ưu đãi phù hợp` : 'Kéo thả để thay đổi thứ tự'}
                </p>
              </div>
            </div>

            {/* Danh sách Voucher kéo thả xen giữa */}
            <div
              ref={scrollContainerRef}
              onDragOver={handleContainerDragOver}
              onDragLeave={handleDragLeaveContainer}
              className="space-y-2.5 max-h-[calc(100vh-270px)] overflow-y-auto pr-1 scroll-smooth"
            >
              {filteredVouchers.length === 0 ? (
                <div className="py-12 text-center text-slate-500 space-y-2">
                  <Search className="w-8 h-8 mx-auto opacity-30 text-slate-500" />
                  <p className="text-xs font-semibold text-slate-300">
                    Không tìm thấy ưu đãi phù hợp
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Không có kết quả nào khớp với từ khóa "{searchQuery}"
                  </p>
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="text-xs text-blue-400 hover:underline font-bold mt-2"
                  >
                    Xóa bộ lọc tìm kiếm
                  </button>
                </div>
              ) : (
                filteredVouchers.map((v, index) => {
                  const actualOrder = voucherList.findIndex((item) => item.id === v.id) + 1;
                  const isSelected = v.id === selectedVoucherId;
                  const isCloud = isCloudinaryUrl(v.bannerUrl);
                  const isDragging = draggedIdx === index;
                  const isInsertAbove =
                    (dropSlot === index &&
                      draggedIdx !== null &&
                      draggedIdx !== index &&
                      draggedIdx !== index - 1) ||
                    (index === 0 && dropSlot === 0 && draggedIdx !== null && draggedIdx !== 0);
                  const isInsertBelow =
                    (dropSlot === index + 1 &&
                      draggedIdx !== null &&
                      draggedIdx !== index &&
                      draggedIdx !== index + 1) ||
                    (index === filteredVouchers.length - 1 &&
                      dropSlot === filteredVouchers.length &&
                      draggedIdx !== null &&
                      draggedIdx !== filteredVouchers.length - 1);

                  return (
                    <div
                      key={v.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, index)}
                      onDragOver={(e) => handleCardDragOver(e, index)}
                      onDrop={handleDrop}
                      onDragEnd={handleDragEnd}
                      onClick={() => handleSelectVoucherToEdit(v)}
                      className={`rounded-2xl p-3 border transition-all duration-150 cursor-pointer relative group ${
                        isDragging
                          ? 'opacity-35 scale-[0.98] border-dashed border-blue-400 bg-blue-950/40'
                          : isInsertAbove
                          ? 'border-t-2 border-t-blue-500 bg-blue-950/30 shadow-xs'
                          : isInsertBelow
                          ? 'border-b-2 border-b-blue-500 bg-blue-950/30 shadow-xs'
                          : isSelected
                          ? 'bg-blue-950/40 border-blue-500 shadow-sm ring-2 ring-blue-500/30'
                          : 'bg-[#0d111f] hover:bg-slate-800/60 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      {/* Hàng 1: Grip + Thứ tự # + Mã + Trạng thái */}
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2">
                          {/* Grip Icon */}
                          <div
                            className="cursor-grab active:cursor-grabbing p-1.5 rounded-lg hover:bg-slate-800 text-slate-500 group-hover:text-blue-400 transition-colors"
                            title="Giữ và kéo để thay đổi thứ tự hiển thị"
                          >
                            <GripVertical className="w-4 h-4" />
                          </div>

                          {/* Order Badge */}
                          <span className="w-7 h-7 rounded-lg bg-blue-600 text-white font-mono font-black text-xs flex items-center justify-center shadow-xs">
                            #{actualOrder}
                          </span>

                        {/* Voucher Code Badge */}
                        <span className="font-mono text-xs font-bold text-blue-400 bg-blue-950/60 px-2 py-0.5 rounded-lg border border-blue-500/30">
                          {v.code}
                        </span>

                        {/* Category Badge */}
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${
                            !v.targetCategory || v.targetCategory === 'ALL'
                              ? 'text-slate-400 bg-slate-800/80 border-slate-700/60'
                              : 'text-amber-300 bg-amber-950/60 border-amber-500/40'
                          }`}
                          title={`Áp dụng cho: ${getCategoryLabel(v.targetCategory)}`}
                        >
                          {getCategoryLabel(v.targetCategory)}
                        </span>
                      </div>

                      {/* Trạng thái Bật/Tắt & Huy hiệu Đang sửa */}
                      <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                        {isSelected && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-600 text-white shadow-xs">
                            Đang sửa
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => onToggleVoucher(v.id)}
                          title={v.isActive ? 'Bấm để tạm ẩn trên App' : 'Bấm để kích hoạt hiển thị'}
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border flex items-center gap-1 transition-all ${
                            v.isActive
                              ? 'bg-emerald-950/60 text-emerald-400 border-emerald-500/30 hover:bg-emerald-900/60'
                              : 'bg-slate-800 text-slate-400 border-slate-700 hover:bg-slate-700'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              v.isActive ? 'bg-emerald-400' : 'bg-slate-500'
                            }`}
                          ></span>
                          <span>{v.isActive ? 'Hiện' : 'Ẩn'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Hàng 2: Thumbnail + Title + Discount + HSD */}
                    <div className="flex items-start gap-2.5">
                      {/* Thumbnail */}
                      <div className="w-14 h-12 rounded-xl bg-slate-900 border border-slate-800 overflow-hidden flex-shrink-0 relative group">
                        {v.bannerUrl ? (
                          <img
                            src={v.bannerUrl}
                            alt={v.title}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-blue-400">
                            <TicketPercent className="w-5 h-5" />
                          </div>
                        )}
                        {isCloud && (
                          <span
                            className="absolute bottom-0.5 right-0.5 p-0.5 rounded-full bg-slate-900/90 text-blue-400"
                            title="Cloudinary CDN"
                          >
                            <Cloud className="w-2.5 h-2.5" />
                          </span>
                        )}
                      </div>

                      {/* Details */}
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-white text-xs truncate">{v.title}</p>
                        <div className="flex items-center gap-2 mt-1 text-[11px] font-mono">
                          <span className="text-emerald-400 font-bold">
                            {v.discountType === 'FIXED'
                              ? formatCurrency(v.discountValue)
                              : `${v.discountValue}%`}
                          </span>
                          <span className="text-slate-600">•</span>
                          <span className="text-slate-400 truncate">
                            Đơn từ {formatCurrency(v.minOrderAmount)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[10px] text-slate-500 mt-1">
                          <span>HSD: {v.expiresAt || 'Không giới hạn'}</span>
                          <span>{v.usedCount} / {v.maxUses || '∞'} lượt • Tối đa {v.maxUsesPerUser || 1} lần/TK</span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              }))}
            </div>

            {/* Footer Cột Phải: Ghi chú vị trí #1 */}
            <div className="pt-2.5 border-t border-slate-800">
              <p className="text-[11px] text-slate-500 text-center">
                * Kéo thả để thay đổi thứ tự • Ưu đãi ở vị trí <strong>#1</strong> sẽ xuất hiện đầu tiên trên App
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
