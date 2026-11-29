/**
 * Tiện ích Tải ảnh lên Cloudinary chuẩn hóa cho JobFlash Web Admin
 * Cloudinary Cloud: flrt2adu
 * Key: 323423557554366
 */

import { BACKEND_URL, getAdminAuthHeaders } from './api';

export interface CloudinaryUploadResult {
  url: string;
  publicId?: string;
  format?: string;
  width?: number;
  height?: number;
  isCloudinary: boolean;
}

export const CLOUDINARY_CONFIG = {
  cloudName: 'flrt2adu',
  apiKey: '323423557554366',
  apiSecret: 'GxqpxUi_i1rZlaXqWR3XF_KYxKA',
};

/**
 * Tính mã băm SHA-1 cho chuỗi ký tự bằng Web Crypto API tiêu chuẩn của trình duyệt
 */
async function sha1Hex(str: string): Promise<string> {
  const enc = new TextEncoder();
  const data = enc.encode(str);
  const hashBuffer = await window.crypto.subtle.digest('SHA-1', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Đọc file thành chuỗi Data URL Base64
 */
export function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });
}

/**
 * Kiểm tra xem URL ảnh có phải được lưu trữ trên Cloudinary hay không
 */
export function isCloudinaryUrl(url?: string): boolean {
  if (!url) return false;
  return url.includes('cloudinary.com') || url.includes('res.cloudinary.com');
}

/**
 * Tải ảnh trực tiếp từ thiết bị lên Cloudinary
 * Hỗ trợ folder: 'jobflash/banners' hoặc 'jobflash/vouchers'
 */
export async function uploadImageToCloudinary(
  file: File,
  folder: 'jobflash/banners' | 'jobflash/vouchers' | 'jobflash/avatars' = 'jobflash/banners',
  onProgress?: (percent: number) => void
): Promise<CloudinaryUploadResult> {
  // Báo tiến trình bắt đầu đọc file
  if (onProgress) onProgress(15);
  const base64Data = await readFileAsBase64(file);

  if (onProgress) onProgress(35);

  // 1. Thử gọi Backend API nếu backend đang chạy
  try {
    const backendRes = await fetch(`${BACKEND_URL}/api/v1/upload/image`, {
      method: 'POST',
      headers: getAdminAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ file: base64Data, folder }),
    });

    if (backendRes.ok) {
      const json = await backendRes.json();
      if (json?.data?.url) {
        if (onProgress) onProgress(100);
        return {
          url: json.data.url,
          publicId: json.data.publicId,
          width: json.data.width,
          height: json.data.height,
          isCloudinary: true,
        };
      }
    }
  } catch {
    // Backend offline, chuyển sang phương án tải trực tiếp lên Cloudinary API
  }

  // 2. Tải trực tiếp lên Cloudinary qua HTTPS API với chữ ký bảo mật SHA-1
  try {
    if (onProgress) onProgress(55);
    const timestamp = Math.floor(Date.now() / 1000);
    const stringToSign = `folder=${folder}&timestamp=${timestamp}${CLOUDINARY_CONFIG.apiSecret}`;
    const signature = await sha1Hex(stringToSign);

    const formData = new FormData();
    formData.append('file', file);
    formData.append('api_key', CLOUDINARY_CONFIG.apiKey);
    formData.append('timestamp', timestamp.toString());
    formData.append('folder', folder);
    formData.append('signature', signature);

    if (onProgress) onProgress(75);

    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${CLOUDINARY_CONFIG.cloudName}/image/upload`,
      {
        method: 'POST',
        body: formData,
      }
    );

    if (res.ok) {
      const data = await res.json();
      if (onProgress) onProgress(100);
      return {
        url: data.secure_url || data.url,
        publicId: data.public_id,
        format: data.format,
        width: data.width,
        height: data.height,
        isCloudinary: true,
      };
    }
  } catch (err: any) {
    console.warn('[Cloudinary Direct Upload Warning]', err?.message);
  }

  // 3. Fallback mượt mà: nếu offline hoặc bị chặn mạng, dùng chuỗi Data URL Base64
  if (onProgress) onProgress(100);
  return {
    url: base64Data,
    isCloudinary: false,
  };
}
