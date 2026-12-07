import axiosClient from './axiosClient';

export const UNIFORM_TYPE = {
  STUDENT: 'Đồng phục học viên',
  COACH: 'Đồng phục HLV',
};

export const SIZE_PRESETS = {
  STUDENT: ['4', '6', '8', '10', '12', '14', 'S', 'M', 'L'],
  COACH: ['S', 'M', 'L', 'XL', '2XL', '3XL'],
};

export const totalOf = (u) => (u.sizes || u.items || []).reduce((s, x) => s + (x.quantity || 0), 0);

const uniformApi = {
  // Kho trung tâm (Admin)
  list: async (params = {}) => (await axiosClient.get('/uniforms', { params })).data,
  create: async (payload) => (await axiosClient.post('/uniforms', payload)).data,
  update: async (id, payload) => (await axiosClient.put(`/uniforms/${id}`, payload)).data,
  remove: async (id) => axiosClient.delete(`/uniforms/${id}`),
  // Tồn tại cơ sở & bàn giao
  holdings: async (params = {}) => (await axiosClient.get('/uniforms/holdings', { params })).data,
  handovers: async (params = {}) => (await axiosClient.get('/uniforms/handovers', { params })).data,
  receivers: async (facilityName) => (await axiosClient.get('/uniforms/receivers', { params: { facilityName } })).data,
  handover: async (payload) => (await axiosClient.post('/uniforms/handovers', payload)).data,
  confirm: async (id) => (await axiosClient.post(`/uniforms/handovers/${id}/confirm`)).data,
  reject: async (id, reason) => (await axiosClient.post(`/uniforms/handovers/${id}/reject`, { reason })).data,
  revoke: async (id) => axiosClient.delete(`/uniforms/handovers/${id}`),
};

export default uniformApi;
