import axiosClient from './axiosClient';

export const PAYMENT_STATUS = {
  PAID: { label: 'Đã đóng', cls: 'bg-emerald-50 text-emerald-700' },
  PENDING: { label: 'Chưa đóng', cls: 'bg-amber-50 text-amber-700' },
  OVERDUE: { label: 'Quá hạn', cls: 'bg-red-50 text-red-700' },
};
export const MAX_PROOF_IMAGES = 5;
export const MAX_PROOF_BYTES = 5 * 1024 * 1024;
export const PAYMENT_METHOD = { CASH: 'Tiền mặt', TRANSFER: 'Chuyển khoản' };

const paymentApi = {
  list: async (month) => (await axiosClient.get('/payments', { params: month ? { month } : {} })).data,
  updateStatus: async (id, payload) => (await axiosClient.patch(`/payments/${id}`, payload)).data,
  generate: async (month) => (await axiosClient.post('/payments/generate', null, { params: { month } })).data,
  /** Lịch sử học phí của một học viên */
  byStudent: async (studentId) => (await axiosClient.get(`/payments/student/${encodeURIComponent(studentId)}`)).data,
  /** Học viên sắp hết khóa (còn ≤ threshold buổi) hoặc đã hết khóa */
  expiring: async (threshold = 2) => (await axiosClient.get('/payments/expiring', { params: { threshold } })).data,
  /** Tiến độ khóa học của một học viên: { packageName, totalSessions, attended, remaining, startDate } (rỗng nếu chưa có khóa) */
  progress: async (studentId) => (await axiosClient.get(`/payments/progress/${encodeURIComponent(studentId)}`)).data,
  /** Đăng ký khóa: { studentId, packageName, courses, startDate, payMethod, transferRef, note, includeUniform } */
  enroll: async (payload) => (await axiosClient.post('/payments/enroll', payload)).data,
  /** Ảnh chuyển khoản / biên lai. Trả về khoản học phí sau khi cập nhật. */
  uploadProof: async (id, file) => {
    const fd = new FormData();
    fd.append('file', file);
    return (await axiosClient.post(`/payments/${id}/proofs`, fd, { headers: { 'Content-Type': 'multipart/form-data' } })).data;
  },
  removeProof: async (id, fileId) => (await axiosClient.delete(`/payments/${id}/proofs/${fileId}`)).data,
  /** Tải nội dung ảnh (có token) dưới dạng Blob để hiển thị */
  fetchProof: async (id, fileId) => (await axiosClient.get(`/payments/${id}/proofs/${fileId}`, { responseType: 'blob' })).data,
};

export default paymentApi;
