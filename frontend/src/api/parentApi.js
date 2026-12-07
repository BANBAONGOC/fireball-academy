import axiosClient from './axiosClient';

/** Dành cho tài khoản Phụ huynh */
const parentApi = {
  center: async () => (await axiosClient.get('/parent/center')).data,
  staff: async () => (await axiosClient.get('/parent/staff')).data,
  sendFeedback: async (payload) => (await axiosClient.post('/parent/feedback', payload)).data,
  myFeedback: async () => (await axiosClient.get('/parent/feedback')).data,
  /** Tên các sân con đang tập */
  reviewFacilities: async () => (await axiosClient.get('/parent/review-facilities')).data,
  sendReview: async (payload) => (await axiosClient.post('/parent/reviews', payload)).data,
};

export default parentApi;
