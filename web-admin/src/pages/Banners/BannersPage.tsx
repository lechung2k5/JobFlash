import React, { useState, useRef, useEffect } from 'react';
import {
  Image as ImageIcon,
  Plus,
  CheckCircle,
  Layers,
  UploadCloud,
  Loader2,
  Check,
  GripVertical,
  Trash2,
  Link2,
  Search,
  X,
} from 'lucide-react';
import { AppBanner, Voucher } from '../../types';
import { uploadImageToCloudinary, isCloudinaryUrl } from '../../utils/cloudinary';

interface BannersPageProps {
  banners: AppBanner[];
  vouchers: Voucher[];
  onSaveBanner?: (banner: AppBanner) => void;
  onToggleBanner?: (id: string) => void;
  onDeleteBanner?: (id: string) => void;
  onReorderBanners?: (newBanners: AppBanner[]) => void;
  onSaveBanners?: (newBanners: AppBanner[]) => void;
}

// Danh sách các danh mục dịch vụ trên JobFlash
const SERVICE_OPTIONS = [
  { value: 'Vận chuyển', label: 'Vận chuyển (Giao hàng, dọn nhà)' },
  { value: 'Vệ sinh dọn dẹp', label: 'Vệ sinh dọn dẹp (Nhà cửa, văn phòng)' },
  { value: 'Việc nặng', label: 'Việc nặng (Bốc vác, khuân đồ)' },
  { value: 'Sửa chữa', label: 'Sửa chữa' },
  { value: 'Phục vụ', label: 'Phục vụ (Tiệc tùng, bưng bê, phụ quán)' },
  { value: 'Chăm sóc', label: 'Chăm sóc (Người già, trẻ em, thú cưng)' },
  { value: 'Chuyên môn', label: 'Chuyên môn (Gia sư, IT, dịch thuật)' },
  { value: 'Khác', label: 'Khác (Dịch vụ theo yêu cầu)' },
];

// Danh sách các mục thông báo / chính sách
const NOTICE_OPTIONS = [
  { value: 'FlashCare Bảo hiểm rủi ro 100%', label: 'Bảo hiểm FlashCare 100%' },
  { value: 'Thợ xác minh NFC an toàn', label: 'Thợ xác minh NFC an toàn' },
  { value: 'Quy trình đặt thợ hỏa tốc 30 phút', label: 'Quy trình thợ hỏa tốc' },
  { value: 'Chính sách hoàn tiền JobFlash', label: 'Chính sách hoàn tiền' },
];

// Hàm khởi tạo banner trống cho form thêm mới
const createEmptyBanner = (): AppBanner => ({
  id: '',
  order: 0,
  title: '',
  subtitle: '',
  imageUrl: '',
  badgeText: 'MỚI',
  clickActionType: '' as any,
  clickActionTarget: '',
  isActive: true,
});

export const BannersPage: React.FC<BannersPageProps> = ({
  banners,
  vouchers,
  onSaveBanner,
  onToggleBanner,
  onDeleteBanner,
  onReorderBanners,
  onSaveBanners,
}) => {
  // Mặc định để trống form thêm banner mới
  const [selectedBannerId, setSelectedBannerId] = useState<string | null>(null);
  const [formData, setFormData] = useState<AppBanner>(() => createEmptyBanner());

  // Danh sách banner nội bộ phục vụ kéo thả sắp xếp thứ tự bên cột phải
  const [bannerList, setBannerList] = useState<AppBanner[]>(() =>
    [...banners].sort((a, b) => a.order - b.order)
  );
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  const [dropSlot, setDropSlot] = useState<number | null>(null);

  // Bộ lọc tìm kiếm theo tên banner, loại tương tác và mục tiêu liên kết
  const [searchQuery, setSearchQuery] = useState('');
  const [filterActionType, setFilterActionType] = useState<string>('');
  const [filterActionTarget, setFilterActionTarget] = useState<string>('');

  const hasActiveFilters = Boolean(searchQuery.trim() || filterActionType || filterActionTarget);

  const handleClearFilters = () => {
    setSearchQuery('');
    setFilterActionType('');
    setFilterActionTarget('');
  };

  // Lọc banner theo các tiêu chí: search query, loại tương tác, mục tiêu liên kết
  const filteredBanners = bannerList.filter((b) => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchQuery =
        b.title.toLowerCase().includes(q) ||
        b.subtitle.toLowerCase().includes(q) ||
        (b.badgeText && b.badgeText.toLowerCase().includes(q));
      if (!matchQuery) return false;
    }
    if (filterActionType && b.clickActionType !== filterActionType) {
      return false;
    }
    if (filterActionTarget && b.clickActionTarget !== filterActionTarget) {
      return false;
    }
    return true;
  });

  // Auto Scroll Ref cho khung danh sách kéo thả banner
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

  // Đồng bộ khi banners từ component cha cập nhật
  useEffect(() => {
    setBannerList([...banners].sort((a, b) => a.order - b.order));
  }, [banners]);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Danh sách options ưu đãi/voucher từ danh sách vouchers thực tế
  const promotionOptions =
    vouchers && vouchers.length > 0
      ? vouchers.map((v) => ({
          value: v.code,
          label: `${v.code} - ${v.title}`,
        }))
      : [
          { value: 'FLASH20K', label: 'FLASH20K - Ưu đãi giảm 20.000đ' },
          { value: 'BANMOI50K', label: 'BANMOI50K - Quà tặng bạn mới' },
          { value: 'VIP50K', label: 'VIP50K - Hoàn tiền thành viên VIP' },
          { value: 'TAIAPP', label: 'TAIAPP - Thưởng tải app' },
        ];

  // Khi đổi Loại tương tác -> Tự động chuyển đổi và gán mục tiêu liên kết tương ứng
  const handleActionTypeChange = (newType: string) => {
    let target = '';
    if (newType === 'SERVICE') {
      target = SERVICE_OPTIONS[0].value;
    } else if (newType === 'PROMOTION') {
      target = promotionOptions[0]?.value || 'FLASH20K';
    } else if (newType === 'NOTICE') {
      target = NOTICE_OPTIONS[0].value;
    }
    setFormData((prev) => ({
      ...prev,
      clickActionType: newType as any,
      clickActionTarget: target,
    }));
  };

  // Cloudinary Upload State
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isDragOver, setIsDragOver] = useState(false);

  const handleSelectBannerToEdit = (b: AppBanner) => {
    setSelectedBannerId(b.id);
    const target = b.clickActionTarget === 'Sửa chữa & Cứu hộ' ? 'Sửa chữa' : b.clickActionTarget;
    setFormData({ ...b, clickActionTarget: target });
  };

  const handleCreateNew = () => {
    setSelectedBannerId(null);
    setFormData(createEmptyBanner());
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

  // Khi kéo trên khung chứa danh sách banner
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
        setDropSlot(filteredBanners.length);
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

    const movedItem = filteredBanners[draggedIdx];
    if (!movedItem) {
      setDraggedIdx(null);
      setDropSlot(null);
      return;
    }

    const targetItem = slot < filteredBanners.length ? filteredBanners[slot] : null;

    const updated = [...bannerList];
    const originalMovedIdx = updated.findIndex((b) => b.id === movedItem.id);
    if (originalMovedIdx === -1) return;

    updated.splice(originalMovedIdx, 1);
    const newTargetIdx = targetItem
      ? updated.findIndex((b) => b.id === targetItem.id)
      : updated.length;

    updated.splice(newTargetIdx === -1 ? updated.length : newTargetIdx, 0, movedItem);

    // Cập nhật lại chỉ số order từ 1..N
    const reordered = updated.map((b, i) => ({ ...b, order: i + 1 }));

    setBannerList(reordered);
    setDraggedIdx(null);
    setDropSlot(null);

    // Tự động lưu và đồng bộ thứ tự mới sang App ngay lập tức
    if (onReorderBanners) {
      onReorderBanners(reordered);
    } else if (onSaveBanners) {
      onSaveBanners(reordered);
    }

    const finalPos = reordered.findIndex((b) => b.id === movedItem.id) + 1;
    setToastMessage(`Đã xen banner "${movedItem.title}" vào vị trí #${finalPos} và tự động lưu lên App!`);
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
      const res = await uploadImageToCloudinary(file, 'jobflash/banners', (pct) => {
        setUploadProgress(pct);
      });

      setFormData((prev) => ({
        ...prev,
        imageUrl: res.url,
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

  // Toggle active banner
  const handleToggle = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (onToggleBanner) {
      onToggleBanner(id);
    } else {
      const updated = bannerList.map((b) => (b.id === id ? { ...b, isActive: !b.isActive } : b));
      setBannerList(updated);
      if (onSaveBanners) onSaveBanners(updated);
    }
  };

  // Xóa banner
  const handleDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (bannerList.length <= 1) {
      alert('Hệ thống cần duy trì ít nhất 1 banner trên Carousel app!');
      return;
    }
    if (onDeleteBanner) {
      onDeleteBanner(id);
    } else {
      const updated = bannerList.filter((b) => b.id !== id).map((b, i) => ({ ...b, order: i + 1 }));
      setBannerList(updated);
      if (onSaveBanners) onSaveBanners(updated);
    }
    if (selectedBannerId === id) {
      handleCreateNew();
    }
    setToastMessage('Đã xóa banner khỏi hệ thống!');
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Xử lý gửi Form
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      alert('Vui lòng nhập Tiêu đề banner!');
      return;
    }
    if (!formData.imageUrl.trim()) {
      alert('Vui lòng tải ảnh banner từ thiết bị!');
      return;
    }
    if (!formData.clickActionType) {
      alert('Vui lòng chọn Loại tương tác cho banner!');
      return;
    }
    if (!formData.clickActionTarget) {
      alert('Vui lòng chọn Mục tiêu liên kết cho banner!');
      return;
    }

    const isNew = !selectedBannerId;
    const bannerToSave: AppBanner = {
      ...formData,
      id: formData.id || `banner-${Date.now()}`,
      order: formData.order || bannerList.length + 1,
      badgeText: formData.badgeText?.trim() || 'MỚI',
      clickActionTarget: formData.clickActionTarget?.trim() || 'Vận chuyển',
    };

    if (onSaveBanner) {
      onSaveBanner(bannerToSave);
    } else {
      let updated: AppBanner[];
      if (isNew) {
        updated = [...bannerList, bannerToSave];
      } else {
        updated = bannerList.map((b) => (b.id === bannerToSave.id ? bannerToSave : b));
      }
      setBannerList(updated);
      if (onSaveBanners) onSaveBanners(updated);
    }

    setSelectedBannerId(bannerToSave.id);
    setFormData(bannerToSave);
    setToastMessage(
      `Đã ${isNew ? 'tạo mới' : 'cập nhật'} và đồng bộ banner "${bannerToSave.title}" lên hệ thống JobFlash thành công!`
    );
    setTimeout(() => setToastMessage(null), 3500);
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
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white tracking-tight drop-shadow-sm">
            Quản lý Banner App
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Cấu hình nội dung banner bên trái, kéo thả sắp xếp thứ tự hiển thị banner trên Mobile App bên phải
          </p>
        </div>

        {/* Nhóm Bộ Lọc Cố Định (Kích thước cứng, cố định vị trí, không nhảy layout khi gõ) */}
        <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap flex-shrink-0">
          {/* 1. Tìm kiếm theo tên banner */}
          <div className="relative w-64 flex-shrink-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo tên banner..."
              className="w-full pl-9 pr-8 py-2.5 rounded-xl text-xs bg-[#131827] border border-slate-800 text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-xs font-medium"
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

          {/* 2. Dropdown Lọc Loại Tương Tác */}
          <div className="w-52 flex-shrink-0">
            <select
              value={filterActionType}
              onChange={(e) => {
                setFilterActionType(e.target.value);
                setFilterActionTarget(''); // Reset mục tiêu liên kết khi đổi loại tương tác
              }}
              className="w-full py-2.5 px-3 rounded-xl text-xs bg-[#131827] border border-slate-800 text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-xs font-medium cursor-pointer"
            >
              <option value="" className="bg-[#131827] text-slate-200">Tất cả loại tương tác</option>
              <option value="SERVICE" className="bg-[#131827] text-slate-200">Mở Form Đặt Việc (Service)</option>
              <option value="PROMOTION" className="bg-[#131827] text-slate-200">Mở Chi Tiết Ưu Đãi (Promotion)</option>
              <option value="NOTICE" className="bg-[#131827] text-slate-200">Xem Thông Báo / Chính Sách</option>
            </select>
          </div>

          {/* 3. Dropdown Lọc Mục Tiêu Liên Kết */}
          <div className="w-52 flex-shrink-0">
            <select
              value={filterActionTarget}
              onChange={(e) => setFilterActionTarget(e.target.value)}
              disabled={!filterActionType}
              className={`w-full py-2.5 px-3 rounded-xl text-xs border transition-all shadow-xs font-medium cursor-pointer ${
                !filterActionType
                  ? 'bg-[#0d111f] border-slate-800 text-slate-500 cursor-not-allowed'
                  : 'bg-[#131827] border-slate-800 text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500'
              }`}
            >
              <option value="" className="bg-[#131827] text-slate-200">
                {!filterActionType
                  ? 'Chọn loại tương tác trước'
                  : filterActionType === 'SERVICE'
                  ? 'Tất cả dịch vụ'
                  : filterActionType === 'PROMOTION'
                  ? 'Tất cả ưu đãi'
                  : 'Tất cả thông báo'}
              </option>
              {filterActionType === 'SERVICE' &&
                SERVICE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value} className="bg-[#131827] text-slate-200">
                    {opt.value}
                  </option>
                ))}
              {filterActionType === 'PROMOTION' &&
                promotionOptions.map((opt) => (
                  <option key={opt.value} value={opt.value} className="bg-[#131827] text-slate-200">
                    {opt.label}
                  </option>
                ))}
              {filterActionType === 'NOTICE' &&
                NOTICE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value} className="bg-[#131827] text-slate-200">
                    {opt.label}
                  </option>
                ))}
            </select>
          </div>
        </div>
      </div>

      {/* Grid 2 Cột: Cột Trái = Form (7 cols), Cột Phải = Danh Sách Thứ Tự Kéo Thả (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* CỘT TRÁI (7/12): Form Cấu hình Banner */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-[#131827] border border-slate-800/80 rounded-3xl p-6 sm:p-7 space-y-6 shadow-sm">
            {/* Form Title & Mode Switch */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-white">
                    {selectedBannerId ? 'Chỉnh Sửa Banner' : 'Thêm Banner Mới'}
                  </h2>
                  {formData.badgeText && (
                    <span className="font-mono text-xs px-2.5 py-0.5 rounded-lg bg-blue-950/60 text-blue-400 border border-blue-500/30 font-bold">
                      {formData.badgeText}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  {selectedBannerId
                    ? 'Đang chỉnh sửa banner đã chọn. Bấm "Làm trống để tạo mới" nếu muốn tạo banner khác.'
                    : 'Các trường nhập liệu đang để trống. Nhập thông tin và tải ảnh để tạo banner mới trên Mobile App.'}
                </p>
              </div>

              {selectedBannerId && (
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
                    1. Ảnh Banner
                  </label>
                  {isCloudinaryUrl(formData.imageUrl) && (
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
                  ) : formData.imageUrl ? (
                    /* Đã có ảnh: Hiển thị preview tỷ lệ chuẩn 16:6 / 3:1 kèm nút đổi ảnh */
                    <div className="relative w-full h-44 sm:h-52 rounded-xl overflow-hidden bg-slate-900">
                      <img
                        src={formData.imageUrl}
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
                          Hỗ trợ định dạng PNG, JPG, WebP (Khuyến nghị tỷ lệ ngang 3:1 hoặc 16:6)
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* 2. Tiêu đề banner & Mô tả phụ */}
              <div className="space-y-3">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                  2. Tiêu đề banner & Mô tả phụ *
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="VD: Thợ nhanh JobFlash - Có mặt ngay trong 30 phút"
                  required
                  className="w-full bg-[#0d111f] border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-slate-100 placeholder-slate-500 font-medium focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20"
                />
                <textarea
                  rows={2}
                  value={formData.subtitle}
                  onChange={(e) => setFormData({ ...formData, subtitle: e.target.value })}
                  placeholder="Mô tả phụ hiển thị trên banner carousel hoặc khi bấm xem chi tiết..."
                  required
                  className="w-full bg-[#0d111f] border border-slate-800 rounded-xl p-3.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20"
                />
              </div>

              {/* 3. Huy hiệu Badge & Loại tương tác */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5 whitespace-nowrap truncate" title="Huy hiệu Badge">
                    Huy hiệu Badge
                  </label>
                  <input
                    type="text"
                    value={formData.badgeText}
                    onChange={(e) => setFormData({ ...formData, badgeText: e.target.value.toUpperCase() })}
                    placeholder="VD: HỎA TỐC, MỚI"
                    className="w-full bg-[#0d111f] border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-slate-100 placeholder-slate-500 font-mono font-bold tracking-wider h-[38px] focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5 whitespace-nowrap truncate" title="Loại tương tác">
                    Loại tương tác
                  </label>
                  <select
                    value={formData.clickActionType || ''}
                    onChange={(e) => handleActionTypeChange(e.target.value)}
                    className="w-full bg-[#0d111f] border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 cursor-pointer h-[38px] focus:outline-none focus:border-blue-500"
                  >
                    <option value="" className="bg-[#131827] text-slate-400">
                      -- Chọn loại tương tác --
                    </option>
                    <option value="SERVICE" className="bg-[#131827] text-slate-200">
                      Mở Đặt Việc (Service)
                    </option>
                    <option value="PROMOTION" className="bg-[#131827] text-slate-200">
                      Mở Voucher (Promotion)
                    </option>
                    <option value="NOTICE" className="bg-[#131827] text-slate-200">
                      Mở Thông Báo (Notice)
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5 whitespace-nowrap truncate" title="Mục tiêu liên kết">
                    Mục tiêu liên kết
                  </label>
                  <select
                    value={formData.clickActionTarget || ''}
                    disabled={!formData.clickActionType}
                    onChange={(e) => setFormData({ ...formData, clickActionTarget: e.target.value })}
                    className={`w-full bg-[#0d111f] border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 h-[38px] transition-all focus:outline-none focus:border-blue-500 ${
                      !formData.clickActionType
                        ? 'opacity-50 cursor-not-allowed text-slate-500'
                        : 'cursor-pointer'
                    }`}
                  >
                    {!formData.clickActionType ? (
                      <option value="" className="bg-[#131827] text-slate-400">
                        -- Chọn loại tương tác trước --
                      </option>
                    ) : (
                      <>
                        {formData.clickActionType === 'SERVICE' &&
                          SERVICE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value} className="bg-[#131827] text-slate-200">
                              {opt.label}
                            </option>
                          ))}
                        {formData.clickActionType === 'PROMOTION' &&
                          promotionOptions.map((opt) => (
                            <option key={opt.value} value={opt.value} className="bg-[#131827] text-slate-200">
                              {opt.label}
                            </option>
                          ))}
                        {formData.clickActionType === 'NOTICE' &&
                          NOTICE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value} className="bg-[#131827] text-slate-200">
                              {opt.label}
                            </option>
                          ))}
                        {formData.clickActionTarget &&
                          formData.clickActionTarget !== 'Sửa chữa & Cứu hộ' &&
                          !(
                            (formData.clickActionType === 'SERVICE' &&
                              SERVICE_OPTIONS.some((o) => o.value === formData.clickActionTarget)) ||
                            (formData.clickActionType === 'PROMOTION' &&
                              promotionOptions.some((o) => o.value === formData.clickActionTarget)) ||
                            (formData.clickActionType === 'NOTICE' &&
                              NOTICE_OPTIONS.some((o) => o.value === formData.clickActionTarget))
                          ) && (
                            <option value={formData.clickActionTarget} className="bg-[#131827] text-slate-200">
                              {formData.clickActionTarget}
                            </option>
                          )}
                      </>
                    )}
                  </select>
                </div>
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

        {/* CỘT PHẢI (5/12): Danh Sách Banner & Kéo Thả Sắp Xếp Thứ Tự */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-[#131827] border border-slate-800/80 rounded-3xl p-5 sm:p-6 space-y-4 shadow-sm sticky top-20">
            {/* Header Cột Phải */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-blue-500" />
                    <span>Thứ Tự Banner Trên App</span>
                  </h2>
                  <span className="font-mono text-xs px-2 py-0.5 rounded-full bg-blue-950/60 text-blue-400 font-bold border border-blue-500/30">
                    {hasActiveFilters ? `${filteredBanners.length}/${bannerList.length}` : bannerList.length}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {hasActiveFilters
                    ? `Tìm thấy ${filteredBanners.length} banner phù hợp`
                    : 'Kéo thả để thay đổi thứ tự'}
                </p>
              </div>
            </div>

            {/* Danh sách Banner kéo thả xen giữa */}
            <div
              ref={scrollContainerRef}
              onDragOver={handleContainerDragOver}
              onDragLeave={handleDragLeaveContainer}
              className="space-y-2.5 max-h-[calc(100vh-270px)] overflow-y-auto pr-1 scroll-smooth"
            >
              {filteredBanners.length === 0 ? (
                <div className="py-12 text-center text-slate-500 space-y-2">
                  <Search className="w-8 h-8 mx-auto opacity-30 text-slate-500" />
                  <p className="text-xs font-semibold text-slate-300">
                    Không tìm thấy banner phù hợp
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Không có kết quả nào khớp với các tiêu chí bộ lọc đã chọn
                  </p>
                  <button
                    type="button"
                    onClick={handleClearFilters}
                    className="text-xs text-blue-400 hover:underline font-bold mt-2"
                  >
                    Xóa tất cả bộ lọc
                  </button>
                </div>
              ) : (
                filteredBanners.map((b, index) => {
                  const actualOrder = bannerList.findIndex((item) => item.id === b.id) + 1;
                  const isSelected = b.id === selectedBannerId;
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
                    (index === filteredBanners.length - 1 &&
                      dropSlot === filteredBanners.length &&
                      draggedIdx !== null &&
                      draggedIdx !== filteredBanners.length - 1);

                return (
                  <div
                    key={b.id}
                    draggable
                    onDragStart={(e) => handleDragStart(e, index)}
                    onDragOver={(e) => handleCardDragOver(e, index)}
                    onDrop={handleDrop}
                    onDragEnd={handleDragEnd}
                    onClick={() => handleSelectBannerToEdit(b)}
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
                    {/* Hàng 1: Grip + Thứ tự # + Badge Text + Trạng thái */}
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

                        {/* Banner Badge Text */}
                        <span className="font-mono text-xs font-bold text-blue-400 bg-blue-950/60 px-2 py-0.5 rounded-lg border border-blue-500/30">
                          {b.badgeText || 'MỚI'}
                        </span>
                      </div>

                      {/* Trạng thái Bật/Tắt, Đang sửa, Nút Xóa */}
                      <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                        {isSelected && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-600 text-white shadow-xs">
                            Đang sửa
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={(e) => handleToggle(b.id, e)}
                          title={b.isActive ? 'Bấm để tạm ẩn trên App' : 'Bấm để kích hoạt hiển thị'}
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border flex items-center gap-1 transition-all ${
                            b.isActive
                              ? 'bg-emerald-950/60 text-emerald-400 border-emerald-500/30 hover:bg-emerald-900/60'
                              : 'bg-slate-800 text-slate-400 border-slate-700 hover:bg-slate-700'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              b.isActive ? 'bg-emerald-400' : 'bg-slate-500'
                            }`}
                          ></span>
                          <span>{b.isActive ? 'Hiện' : 'Ẩn'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => handleDelete(b.id, e)}
                          title="Xóa banner"
                          className="p-1 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-950/40 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Hàng 2: Thumbnail 16:6 + Title + Subtitle + Action link */}
                    <div className="flex items-start gap-2.5">
                      {/* Thumbnail */}
                      <div className="w-20 h-12 rounded-xl bg-slate-900 border border-slate-800 overflow-hidden flex-shrink-0 relative group">
                        {b.imageUrl ? (
                          <img
                            src={b.imageUrl}
                            alt={b.title}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-blue-400">
                            <ImageIcon className="w-5 h-5" />
                          </div>
                        )}
                      </div>

                      {/* Details */}
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-white text-xs truncate">{b.title}</p>
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">{b.subtitle}</p>
                        <div className="flex items-center gap-1 mt-1 text-[10px] text-slate-400 truncate">
                          <Link2 className="w-3 h-3 text-blue-400 flex-shrink-0" />
                          <span className="truncate">
                            {b.clickActionType === 'PROMOTION'
                              ? `Voucher: ${b.clickActionTarget}`
                              : `Dịch vụ: ${b.clickActionTarget}`}
                          </span>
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
                * Kéo thả để thay đổi thứ tự • Banner ở vị trí <strong>#1</strong> sẽ xuất hiện đầu tiên trên App
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
