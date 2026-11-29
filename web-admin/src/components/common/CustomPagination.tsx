import React from 'react';

// Component điều hướng phân trang chuẩn thiết kế: [Trang X của Y] [1] [2] [3] [4] [5] [Trang Cuối]
export interface CustomPaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  totalItems?: number;
  itemLabel?: string;
  startIndex?: number;
  endIndex?: number;
}

export const CustomPagination: React.FC<CustomPaginationProps> = ({
  currentPage,
  totalPages,
  onPageChange,
  totalItems,
  itemLabel = 'mục',
  startIndex,
  endIndex,
}) => {
  if (totalPages <= 1 && (!totalItems || totalItems === 0)) return null;

  // Lấy cửa sổ tối đa 5 số trang
  const getPageNumbers = () => {
    if (totalPages <= 5) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    let start = Math.max(1, currentPage - 2);
    let end = Math.min(totalPages, start + 4);
    if (end - start < 4) {
      start = Math.max(1, end - 4);
    }
    const pages = [];
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    return pages;
  };

  const pages = getPageNumbers();

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 border-t border-slate-800/80 bg-[#0f1422]/70 text-xs">
      {/* Thông tin số lượng mục */}
      {typeof totalItems === 'number' && typeof startIndex === 'number' && typeof endIndex === 'number' ? (
        <div className="text-slate-400">
          Hiển thị <span className="font-bold text-white font-mono">{totalItems === 0 ? 0 : startIndex + 1}</span> -{' '}
          <span className="font-bold text-white font-mono">{endIndex}</span> trên tổng số{' '}
          <span className="font-bold text-blue-400 font-mono">{totalItems}</span> {itemLabel}
        </div>
      ) : (
        <div />
      )}

      {/* Cụm nút điều hướng phân trang theo đúng thiết kế */}
      {totalPages > 1 && (
        <div className="flex items-center gap-1.5 self-center sm:self-auto flex-wrap">
          {/* Hộp nhãn luôn ở ngoài cùng bên trái: Trang X của Y */}
          <div className="h-9 px-3.5 rounded bg-[#1c212c] text-slate-300 font-bold text-xs flex items-center justify-center select-none shadow-xs border border-slate-800">
            Trang {currentPage} của {totalPages}
          </div>

          {/* Nút Trang Đầu (hiển thị khi không ở trang 1) */}
          {currentPage > 1 && (
            <button
              onClick={() => onPageChange(1)}
              className="h-9 px-3 rounded bg-[#1c212c] hover:bg-[#282e3d] text-slate-300 hover:text-white font-bold text-xs transition-colors flex items-center justify-center cursor-pointer shadow-xs border border-slate-800"
            >
              Trang Đầu
            </button>
          )}

          {/* Dãy số trang: Trang hiện tại ô ĐỎ RỰC rỡ, các trang khác ô xám đậm */}
          {pages.map((p) => {
            const isActive = p === currentPage;
            return (
              <button
                key={p}
                onClick={() => onPageChange(p)}
                className={`h-9 min-w-[36px] px-2.5 rounded font-bold text-xs transition-colors flex items-center justify-center cursor-pointer shadow-xs ${
                  isActive
                    ? 'bg-[#c5161d] text-white shadow-md shadow-red-900/40 border border-red-600 font-black'
                    : 'bg-[#1c212c] text-slate-300 hover:bg-[#282e3d] hover:text-white border border-slate-800'
                }`}
              >
                {p}
              </button>
            );
          })}

          {/* Nút Trang Cuối (hiển thị khi chưa ở trang cuối cùng) */}
          {currentPage < totalPages && (
            <button
              onClick={() => onPageChange(totalPages)}
              className="h-9 px-3 rounded bg-[#1c212c] hover:bg-[#282e3d] text-slate-300 hover:text-white font-bold text-xs transition-colors flex items-center justify-center cursor-pointer shadow-xs border border-slate-800"
            >
              Trang Cuối
            </button>
          )}
        </div>
      )}
    </div>
  );
};
