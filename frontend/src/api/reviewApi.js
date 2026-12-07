import axiosClient from './axiosClient';

/** Chỉ Admin */
const reviewApi = {
  list: async (targetUserId) =>
    (await axiosClient.get('/admin/reviews', { params: targetUserId ? { targetUserId } : {} })).data,
  remove: async (id) => axiosClient.delete(`/admin/reviews/${id}`),
  summary: async () => (await axiosClient.get('/admin/reviews/summary')).data,
};

export default reviewApi;
