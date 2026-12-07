import axiosClient from './axiosClient';

// API học viên – dữ liệu lưu trong MongoDB qua backend (/api/students)

const unwrap = (res) => res.data?.data ?? res.data;

const studentApi = {
  getAll: async () => unwrap(await axiosClient.get('/students')) || [],
  get: async (id) => unwrap(await axiosClient.get(`/students/${id}`)),
  /** Đổi trạng thái: ACTIVE (đang học) | PAUSED (tạm nghỉ) | STOPPED (đã nghỉ) */
  setStatus: async (id, status) => unwrap(await axiosClient.patch(`/students/${id}/status`, { status })),
  create: async (payload) => unwrap(await axiosClient.post('/students', payload)),
  update: async (id, payload) => unwrap(await axiosClient.put(`/students/${id}`, payload)),
  remove: async (id) => axiosClient.delete(`/students/${id}`),
  /** Ảnh học viên (không bắt buộc) */
  uploadPhoto: async (id, file) => {
    const fd = new FormData();
    fd.append('file', file);
    return (await axiosClient.post(`/students/${id}/photo`, fd, { headers: { 'Content-Type': 'multipart/form-data' } })).data;
  },
  removePhoto: async (id) => (await axiosClient.delete(`/students/${id}/photo`)).data,
  /** Tải nội dung ảnh (có token) dưới dạng Blob để hiển thị */
  fetchPhoto: async (id) => (await axiosClient.get(`/students/${id}/photo`, { responseType: 'blob' })).data,
};

export { getErrorMessage } from '../utils/errors';

export const STUDENT_STATUS = {
  ACTIVE: { label: 'Đang học', cls: 'bg-emerald-50 text-emerald-700' },
  PAUSED: { label: 'Tạm nghỉ', cls: 'bg-amber-50 text-amber-700' },
  STOPPED: { label: 'Đã nghỉ', cls: 'bg-slate-100 text-slate-600' },
};

export const GENDER_LABEL = { MALE: 'Nam', FEMALE: 'Nữ' };

export default studentApi;
