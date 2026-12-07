import axiosClient from './axiosClient';

export const LEAVE_TYPE = {
  ANNUAL: 'Nghỉ phép năm',
  SICK: 'Nghỉ ốm',
  PERSONAL: 'Việc riêng',
  OTHER: 'Lý do khác',
};

export const LEAVE_STATUS = {
  PENDING: { label: 'Chờ duyệt', cls: 'bg-amber-50 text-amber-700' },
  APPROVED: { label: 'Đã duyệt', cls: 'bg-emerald-50 text-emerald-700' },
  REJECTED: { label: 'Từ chối', cls: 'bg-red-50 text-red-700' },
  CANCELLED: { label: 'Đã hủy', cls: 'bg-slate-100 text-slate-600' },
};

const leaveApi = {
  /** payload: { facilityName, leaveType, fromDate, toDate, reason, images: [dataURL] } */
  create: async (payload) => (await axiosClient.post('/leave-requests', payload)).data,
  mine: async () => (await axiosClient.get('/leave-requests/mine')).data,
  /** Đơn cần duyệt (Admin: tất cả; Quản lý: đơn HLV của cơ sở mình) */
  review: async (params = {}) => (await axiosClient.get('/leave-requests', { params })).data,
  /** Chi tiết một đơn, kèm ảnh minh chứng */
  get: async (id) => (await axiosClient.get(`/leave-requests/${id}`)).data,
  approve: async (id, note) => (await axiosClient.post(`/leave-requests/${id}/approve`, { note: note || '' })).data,
  reject: async (id, note) => (await axiosClient.post(`/leave-requests/${id}/reject`, { note })).data,
  cancel: async (id) => (await axiosClient.post(`/leave-requests/${id}/cancel`)).data,
};

export default leaveApi;
