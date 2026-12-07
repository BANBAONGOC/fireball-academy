import axiosClient from './axiosClient';

export const TX_TYPE = {
  INCOME: { label: 'Thu', cls: 'bg-emerald-50 text-emerald-700' },
  EXPENSE: { label: 'Chi', cls: 'bg-red-50 text-red-700' },
};

export const TX_CATEGORY = {
  TUITION: { label: 'Học phí', type: 'INCOME' },
  SPONSOR: { label: 'Tài trợ', type: 'INCOME' },
  OTHER_INCOME: { label: 'Thu khác', type: 'INCOME' },
  SALARY: { label: 'Lương nhân viên', type: 'EXPENSE' },
  FIELD_RENT: { label: 'Thuê sân', type: 'EXPENSE' },
  EQUIPMENT: { label: 'Mua đồ tập', type: 'EXPENSE' },
  UTILITIES: { label: 'Điện, nước, dịch vụ', type: 'EXPENSE' },
  MARKETING: { label: 'Quảng cáo, truyền thông', type: 'EXPENSE' },
  OTHER_EXPENSE: { label: 'Chi khác', type: 'EXPENSE' },
};

export const METHOD_LABEL = { CASH: 'Tiền mặt', TRANSFER: 'Chuyển khoản' };

const financeApi = {
  list: async (params) => (await axiosClient.get('/transactions', { params })).data,
  summary: async (params) => (await axiosClient.get('/transactions/summary', { params })).data,
  create: async (payload) => (await axiosClient.post('/transactions', payload)).data,
  update: async (id, payload) => (await axiosClient.put(`/transactions/${id}`, payload)).data,
  remove: async (id) => axiosClient.delete(`/transactions/${id}`),
};

export const payrollApi = {
  list: async (month) => (await axiosClient.get('/payrolls', { params: { month } })).data,
  generate: async (month) => (await axiosClient.post('/payrolls/generate', null, { params: { month } })).data,
  update: async (id, payload) => (await axiosClient.patch(`/payrolls/${id}`, payload)).data,
  pay: async (id, method) => (await axiosClient.post(`/payrolls/${id}/pay`, { method })).data,
  unpay: async (id) => (await axiosClient.post(`/payrolls/${id}/unpay`)).data,
  remove: async (id) => axiosClient.delete(`/payrolls/${id}`),
};

/** Chuyển "1.200.000" / "1,200,000" → 1200000 */
export const parseMoney = (v) => Number(String(v ?? '').replace(/[.,\s₫đ]/g, ''));

export const currentMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export default financeApi;
