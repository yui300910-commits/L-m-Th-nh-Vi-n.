export const DEFAULT_IMAGES = {
  hero: '/src/assets/images/hero_showbiz_editorial_1797748670440.jpg',
  archives: '/src/assets/images/section_archives_directory_1797748670717.jpg',
  social: '/src/assets/images/section_social_confession_1797748670715.jpg',
  releases: '/src/assets/images/section_releases_media_1797748671709.jpg',
  missions: '/src/assets/images/section_missions_stats_1797748671774.jpg',
  treasury: '/src/assets/images/section_agency_treasury_1797748672013.jpg',
} as const;

export function sanitizeImageUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/src/assets/') ||
    trimmed.startsWith('data:image/jpeg;base64,') ||
    trimmed.startsWith('data:image/png;base64,') ||
    trimmed.startsWith('data:image/webp;base64,')
  ) {
    return trimmed;
  }
  return '';
}

export function sanitizeExternalUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  return '';
}

/**
 * Compresses a user-selected image file to a compact JPEG data URL
 * so it can safely be saved inside Firestore documents (< 180KB).
 */
export async function compressImageFile(
  file: File,
  maxWidth = 720,
  quality = 0.78
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Vui lòng chọn tệp hình ảnh hợp lệ (JPG, PNG, WebP).'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Không thể xử lý hình ảnh.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        if (dataUrl.length > 195000) {
          const fallback = canvas.toDataURL('image/jpeg', 0.55);
          if (fallback.length > 195000) {
            reject(new Error('Ảnh quá lớn, vui lòng chọn ảnh nhỏ hơn hoặc dán đường dẫn URL.'));
            return;
          }
          resolve(fallback);
        } else {
          resolve(dataUrl);
        }
      };
      img.onerror = () => reject(new Error('Không đọc được nội dung tệp ảnh.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Không thể mở tệp ảnh.'));
    reader.readAsDataURL(file);
  });
}
