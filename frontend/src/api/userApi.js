import axiosClient from './axiosClient';

const userApi = {
  list: async (role) => (await axiosClient.get('/admin/users', { params: role ? { role } : {} })).data,
  create: async (payload) => (await axiosClient.post('/admin/users', payload)).data,
  update: async (id, payload) => (await axiosClient.put(`/admin/users/${id}`, payload)).data,
  remove: async (id) => axiosClient.delete(`/admin/users/${id}`),
};

export default userApi;
