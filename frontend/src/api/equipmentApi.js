import axiosClient from './axiosClient';

export const EQUIPMENT_CATEGORY = {
  CONE: 'Nấm',
  BALL: 'Bóng & phụ kiện',
  TRAINING: 'Dụng cụ thể lực, chiến thuật',
  MEDICAL: 'Y tế',
  OTHER: 'Khác',
};

/** Danh mục đồ tập chuẩn của trung tâm (thứ tự hiển thị) */
export const EQUIPMENT_ITEMS = [
  { name: 'Nấm thấp', category: 'CONE', unit: 'cái' },
  { name: 'Nấm trung bình', category: 'CONE', unit: 'cái' },
  { name: 'Nấm cao', category: 'CONE', unit: 'cái' },
  { name: 'Cột chạy chiến thuật', category: 'TRAINING', unit: 'cái' },
  { name: 'Bóng', category: 'BALL', unit: 'quả' },
  { name: 'Bơm', category: 'BALL', unit: 'cái' },
  { name: 'Kim bơm', category: 'BALL', unit: 'cái' },
  { name: 'Thang dây', category: 'TRAINING', unit: 'bộ' },
  { name: 'Vòng', category: 'TRAINING', unit: 'cái' },
  { name: 'Rào thấp', category: 'TRAINING', unit: 'cái' },
  { name: 'Rào cao', category: 'TRAINING', unit: 'cái' },
  { name: 'Dù', category: 'TRAINING', unit: 'cái' },
  { name: 'Dây kháng lực', category: 'TRAINING', unit: 'sợi' },
  { name: 'Dụng cụ y tế', category: 'MEDICAL', unit: 'bộ' },
];

export const itemOrder = (name) => {
  const i = EQUIPMENT_ITEMS.findIndex((x) => x.name === name);
  return i === -1 ? EQUIPMENT_ITEMS.length : i;
};

const equipmentApi = {
  list: async (field) => (await axiosClient.get('/equipment', { params: field ? { field } : {} })).data,
  create: async (payload) => (await axiosClient.post('/equipment', payload)).data,
  update: async (id, payload) => (await axiosClient.put(`/equipment/${id}`, payload)).data,
  remove: async (id) => axiosClient.delete(`/equipment/${id}`),
};

export default equipmentApi;
