/**
 * Nhận dạng link video YouTube, Facebook, TikTok.
 * Trả về { name, embed, thumb, tall } hoặc null nếu không phải link video hỗ trợ. (Backend kiểm tra lại tên miền.)
 */
export function parseVideo(link) {
  let url;
  try {
    url = new URL(link.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'https:') return null;
  const host = url.hostname.replace(/^(www|m|web)\./, '');

  if (host === 'youtube.com' || host === 'youtu.be') {
    const id = host === 'youtu.be' ? url.pathname.slice(1) : url.searchParams.get('v') || url.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1];
    if (!/^[\w-]{11}$/.test(id || '')) return null;
    return { name: 'YouTube', embed: `https://www.youtube-nocookie.com/embed/${id}?rel=0`, thumb: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, tall: url.pathname.startsWith('/shorts/') };
  }
  if (host === 'facebook.com' || host === 'fb.watch') {
    if (host === 'facebook.com' && !/\/(videos|reel|watch|share\/[vr])(\/|$)/.test(url.pathname)) return null;
    return { name: 'Facebook', embed: `https://www.facebook.com/plugins/video.php?show_text=false&href=${encodeURIComponent(url.href)}`, thumb: null, tall: /\/(reel|share\/r)\//.test(url.pathname) };
  }
  if (host === 'tiktok.com') {
    const id = url.pathname.match(/\/video\/(\d+)/)?.[1];
    return id ? { name: 'TikTok', embed: `https://www.tiktok.com/embed/v2/${id}`, thumb: null, tall: true } : null;
  }
  return null;
}

export const MAX_VIDEO_BYTES = 200 * 1024 * 1024;
export const isVideoFile = (file) => file.type.startsWith('video/') || /\.(mp4|mov|m4v|webm)$/i.test(file.name);

/** Chụp một khung hình làm ảnh đại diện; báo lỗi nếu trình duyệt không phát được video này */
export async function makeVideoThumb(file, maxSide = 640) {
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  const wait = (event) => new Promise((resolve, reject) => {
    const fail = () => reject(new Error(`Trình duyệt không phát được video "${file.name}". Hãy chuyển sang MP4 (H.264) rồi thử lại.`));
    const timer = setTimeout(fail, 20000);
    video.addEventListener(event, () => { clearTimeout(timer); resolve(); }, { once: true });
    video.addEventListener('error', () => { clearTimeout(timer); fail(); }, { once: true });
  });
  try {
    const loaded = wait('loadeddata');
    video.src = url;
    await loaded;
    if (!video.videoWidth) throw new Error(`Video "${file.name}" không có hình.`);
    if (Number.isFinite(video.duration) && video.duration > 0.5) {
      const seeked = wait('seeked');
      video.currentTime = Math.min(1, video.duration / 2);
      await seeked;
    }
    const scale = Math.min(1, maxSide / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.78));
    return new File([blob], 'anh-video.jpg', { type: 'image/jpeg' });
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}
