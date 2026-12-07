import axiosClient from './axiosClient';

export const FEEDBACK_CATEGORY = {
  CENTER: 'Hoạt động trung tâm',
  COACH: 'Huấn luyện viên',
  FACILITY: 'Sân bãi, cơ sở vật chất',
  TUITION: 'Học phí',
  OTHER: 'Khác',
};

export const FEEDBACK_STATUS = {
  NEW: { label: 'Mới', cls: 'bg-blue-50 text-blue-700' },
  IN_PROGRESS: { label: 'Đang xử lý', cls: 'bg-amber-50 text-amber-700' },
  RESOLVED: { label: 'Đã giải quyết', cls: 'bg-emerald-50 text-emerald-700' },
};

/** Dành cho Admin / Quản lý */
const feedbackApi = {
  list: async (status) => (await axiosClient.get('/feedback', { params: status ? { status } : {} })).data,
  update: async (id, payload) => (await axiosClient.patch(`/feedback/${id}`, payload)).data,
};

export default feedbackApi;
