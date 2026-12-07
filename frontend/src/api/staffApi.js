import axiosClient from './axiosClient';

export const STAFF_POSITION = {
  MANAGER: { label: 'Quản lý', cls: 'bg-blue-50 text-blue-700' },
  COACH: { label: 'Huấn luyện viên', cls: 'bg-emerald-50 text-emerald-700' },
};

export const EMPLOYMENT_TYPE = {
  OFFICIAL: { label: 'Chính thức', cls: 'bg-slate-100 text-slate-700' },
  PROBATION: { label: 'Thử việc', cls: 'bg-blue-100 text-blue-800' },
  APPRENTICE: { label: 'Học việc', cls: 'bg-amber-100 text-amber-800' },
  PART_TIME: { label: 'Bán thời gian', cls: 'bg-violet-100 text-violet-800' },
};

export const STAFF_STATUS = {
  WORKING: { label: 'Đang làm việc', cls: 'bg-emerald-50 text-emerald-700' },
  ON_LEAVE: { label: 'Tạm nghỉ', cls: 'bg-amber-50 text-amber-700' },
  LEFT: { label: 'Đã nghỉ việc', cls: 'bg-slate-100 text-slate-500' },
};

const staffApi = {
  list: async () => (await axiosClient.get('/staff')).data,
  create: async (payload) => (await axiosClient.post('/staff', payload)).data,
  update: async (id, payload) => (await axiosClient.put(`/staff/${id}`, payload)).data,
  /** Ảnh đại diện – trả về { photoId } */
  uploadPhoto: async (id, file) => {
    const fd = new FormData();
    fd.append('file', file);
    return (await axiosClient.post(`/staff/${id}/photo`, fd, { headers: { 'Content-Type': 'multipart/form-data' } })).data;
  },
  removePhoto: async (id) => (await axiosClient.delete(`/staff/${id}/photo`)).data,
  remove: async (id) => axiosClient.delete(`/staff/${id}`),
};

/** Ảnh đại diện là công khai nên dùng thẳng trong <img src> */
export const staffPhotoUrl = (photoId) => `${axiosClient.defaults.baseURL}/public/staff-photos/${photoId}`;

export default staffApi;
