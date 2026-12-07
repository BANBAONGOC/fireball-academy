// Tự tìm vùng có người trong ảnh để khi ảnh bị cắt theo khung, phần giữ lại vẫn thấy mọi người.
// Cách làm: thu nhỏ ảnh, tìm màu da đi kèm màu áo (xanh, cam) ngay bên dưới, rồi cộng điểm theo từng hàng.
const W = 160;

/** Bảng cộng dồn 2 chiều để đếm nhanh số điểm ảnh trong một ô */
function counter(flags, w, h) {
  const t = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y += 1) {
    let row = 0;
    for (let x = 0; x < w; x += 1) {
      row += flags[y * w + x];
      t[(y + 1) * (w + 1) + x + 1] = t[y * (w + 1) + x + 1] + row;
    }
  }
  const cx = (v) => Math.min(w, Math.max(0, v));
  const cy = (v) => Math.min(h, Math.max(0, v));
  return (x0, y0, x1, y1) => {
    const [a, b, c, d] = [cx(x0), cy(y0), cx(x1), cy(y1)];
    return { sum: t[d * (w + 1) + c] - t[b * (w + 1) + c] - t[d * (w + 1) + a] + t[b * (w + 1) + a], area: Math.max(1, (c - a) * (d - b)) };
  };
}

/** Phân tích ảnh đã tải xong; trả về null nếu trình duyệt không cho đọc điểm ảnh hoặc không thấy người */
export function analysePhoto(img) {
  try {
    const h = Math.round((img.naturalHeight * W) / img.naturalWidth);
    if (!h || h > 640) return null;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, W, h);
    const px = ctx.getImageData(0, 0, W, h).data;
    const skin = new Uint8Array(W * h);
    const shirt = new Uint8Array(W * h);
    for (let i = 0; i < W * h; i += 1) {
      const [r, g, b] = [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]];
      const max = Math.max(r, g, b);
      const d = max - Math.min(r, g, b);
      const sat = d / (max + 1);
      let hue = 0;
      if (d) hue = 60 * (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4);
      skin[i] = hue > 6 && hue < 30 && sat > 0.22 && sat < 0.62 && max > 95 && max < 250 ? 1 : 0;
      shirt[i] = (hue > 205 && hue < 240 && sat > 0.55 && max > 60) || ((hue < 28 || hue > 350) && sat > 0.6 && max > 150) ? 1 : 0;
    }
    const skinIn = counter(skin, W, h);
    const shirtIn = counter(shirt, W, h);
    const total = [0];
    for (let y = 0; y < h; y += 1) {
      let score = 0;
      for (let x = 0; x < W; x += 1) {
        const i = y * W + x;
        if (skin[i]) {
          const around = skinIn(x - 6, y - 6, x + 7, y + 7);
          if (around.sum / around.area < 0.6) score += shirtIn(x - 4, y, x + 5, y + 14).sum >= 5 ? 1 : 0.12; // mảng quá lớn là tường, đất
        }
        if (shirt[i] && skinIn(x - 4, y - 12, x + 5, y + 3).sum >= 3) score += 0.5; // áo có người mặc, không phải phông bạt
      }
      total.push(total[y] + (score / W) * (0.35 + 0.65 * Math.min(1, y / (h * 0.45))));
    }
    const sum = total[h];
    if (sum / h < 0.004) return null;
    return { h, top: total.findIndex((v) => v >= sum * 0.07), bottom: total.findIndex((v) => v >= sum * 0.95) };
  } catch {
    return null;
  }
}

/** Vị trí dọc (0–100) cho object-position, theo tỉ lệ rộng / cao của khung. low: đặt người sát phía dưới, chừa chỗ cho chữ ở trên */
export function focusFor(people, frameRatio, low = false) {
  if (!people) return 62; // không rõ: người thường đứng ở nửa dưới ảnh
  const { h, top, bottom } = people;
  const view = W / frameRatio;
  if (view >= h) return 50;
  // Đủ chỗ thì cho thấy trọn mọi người; không đủ thì ưu tiên thấy mặt
  const feet = bottom + (bottom - top) * 0.45; // chân không có màu áo nên phải cộng thêm
  const fits = bottom - top <= view * 0.85;
  let start = top - view * 0.2;
  if (fits) start = low ? Math.min(feet - view * 0.95, top - view * 0.15) : (top + bottom) / 2 - view * 0.44;
  return (Math.min(h - view, Math.max(0, start)) / (h - view)) * 100;
}
