/** Thu nhỏ ảnh (cạnh dài tối đa maxSide) và nén JPEG trước khi tải lên, để ảnh chụp từ điện thoại không quá nặng. */
export async function shrinkImage(file, maxSide = 1600, quality = 0.82) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`Không đọc được ảnh "${file.name}". Hãy dùng ảnh JPG, PNG hoặc WEBP.`));
      el.src = url;
    });
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (!blob) throw new Error(`Không xử lý được ảnh "${file.name}"`);
    return new File([blob], 'anh-trang-chu.jpg', { type: 'image/jpeg' });
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Ảnh gốc đã thu nhỏ và ảnh nhỏ cho lưới ảnh, dùng với homeApi.uploadPhoto */
export async function makePhotoFiles(file) {
  const full = await shrinkImage(file, 1920, 0.84);
  return { full, thumb: await shrinkImage(full, 640, 0.76) };
}
