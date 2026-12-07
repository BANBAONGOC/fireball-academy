import axiosClient from './axiosClient';

/** Trang chủ công khai + quản lý ảnh trang chủ (Admin) */
const homeApi = {
  get: async () => (await axiosClient.get('/public/home')).data,

  /** Khách gửi đánh giá HLV: { facilityName, coachName, rating, comment, fullName, phone } */
  sendReview: async (payload) => (await axiosClient.post('/public/reviews', payload)).data,

  listPhotos: async () => (await axiosClient.get('/home-photos')).data,
  /** files: { full, thumb } từ makePhotoFiles */
  uploadPhoto: async ({ full, thumb }, { caption = '', facilityName = '', cover = false } = {}) => {
    const fd = new FormData();
    fd.append('file', full);
    fd.append('thumb', thumb);
    fd.append('caption', caption);
    fd.append('facilityName', facilityName);
    fd.append('cover', cover);
    return (await axiosClient.post('/home-photos', fd, { headers: { 'Content-Type': 'multipart/form-data' } })).data;
  },
  addVideo: async (payload) => (await axiosClient.post('/home-photos/videos', payload)).data,
  /** Tải video từ máy rồi gửi ảnh đại diện; onProgress nhận số từ 0 đến 1 */
  uploadVideo: async (file, thumb, onProgress) => {
    const saved = (await axiosClient.post('/home-photos/video-files', file, {
      headers: { 'Content-Type': 'application/octet-stream' },
      onUploadProgress: (e) => onProgress(e.total ? e.loaded / e.total : 0),
    })).data;
    const fd = new FormData();
    fd.append('file', thumb);
    await axiosClient.post(`/home-photos/${saved.id}/thumb`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
    return saved;
  },
  updatePhoto: async (id, payload) => (await axiosClient.put(`/home-photos/${id}`, payload)).data,
  setCover: async (id, on) => (await axiosClient.post(`/home-photos/${id}/cover`, null, { params: { on } })).data,
  removePhoto: async (id) => axiosClient.delete(`/home-photos/${id}`),

  /** Hoạt động sắp tới */
  listEvents: async () => (await axiosClient.get('/home-events')).data,
  saveEvent: async (id, payload) => (await (id ? axiosClient.put(`/home-events/${id}`, payload) : axiosClient.post('/home-events', payload))).data,
  removeEvent: async (id) => axiosClient.delete(`/home-events/${id}`),

  /** Nội dung Admin sửa ngay trên trang chủ; chỉ gửi phần cần đổi */
  saveContent: async (patch) => (await axiosClient.put('/home-content', patch)).data,
  uploadImage: async (file) => {
    const fd = new FormData();
    fd.append('file', file);
    return (await axiosClient.post('/home-content/images', fd, { headers: { 'Content-Type': 'multipart/form-data' } })).data;
  },
};

/** Dùng khi "Thông tin trung tâm" chưa nhập số điện thoại (lấy từ poster tuyển sinh) */
export const DEFAULT_HOTLINE = '0982 827 787';
export const telHref = (s) => `tel:${s.replace(/[^\d+]/g, '')}`;

/** Ảnh trang chủ là công khai nên dùng thẳng trong <img src> */
export const homePhotoUrl = (id) => `${axiosClient.defaults.baseURL}/public/photos/${id}`;

export const homeThumbUrl = (id) => `${homePhotoUrl(id)}/thumb`;
export const homeVideoUrl = (id) => `${axiosClient.defaults.baseURL}/public/videos/${id}`;
export const homeImageUrl = (id) => `${axiosClient.defaults.baseURL}/public/images/${id}`;

export default homeApi;
