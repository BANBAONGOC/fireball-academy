import { useEffect, useState } from 'react';
import axiosClient from './axiosClient';

export const FACILITY_STATUS = {
  ACTIVE: { label: 'Đang hoạt động', cls: 'bg-emerald-50 text-emerald-700' },
  MAINTENANCE: { label: 'Đang bảo trì', cls: 'bg-amber-50 text-amber-700' },
  CLOSED: { label: 'Ngừng hoạt động', cls: 'bg-slate-100 text-slate-600' },
};

/** Thứ tự các ngày trong `weeklyPitches` (7 phần tử) */
export const WEEKDAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

/** Tóm tắt số sân thuê theo ngày, VD: "T2–T6: 1 sân · T7–CN: 2 sân"; cả tuần như nhau → "Cả tuần: 2 sân". */
export function summarizeWeeklyPitches(arr) {
  if (!Array.isArray(arr) || arr.length !== 7) return '';
  const unit = (n) => (n > 0 ? `${n} sân` : 'không thuê');
  if (arr.every((n) => n === arr[0])) return `Cả tuần: ${unit(arr[0])}`;
  const parts = [];
  let i = 0;
  while (i < 7) {
    let j = i;
    while (j + 1 < 7 && arr[j + 1] === arr[i]) j += 1;
    parts.push(`${i === j ? WEEKDAY_LABELS[i] : `${WEEKDAY_LABELS[i]}–${WEEKDAY_LABELS[j]}`}: ${unit(arr[i])}`);
    i = j + 1;
  }
  return parts.join(' · ');
}

const facilityApi = {
  list: async (status) => (await axiosClient.get('/facilities', { params: status ? { status } : {} })).data,
  create: async (payload) => (await axiosClient.post('/facilities', payload)).data,
  update: async (id, payload) => (await axiosClient.put(`/facilities/${id}`, payload)).data,
  remove: async (id) => axiosClient.delete(`/facilities/${id}`),
  /** Ảnh hợp đồng thuê sân (chỉ Admin). Trả về cơ sở sau khi cập nhật. */
  uploadContractFile: async (id, file) => {
    const fd = new FormData();
    fd.append('file', file);
    return (await axiosClient.post(`/facilities/${id}/contract-files`, fd, { headers: { 'Content-Type': 'multipart/form-data' } })).data;
  },
  removeContractFile: async (id, fileId) => (await axiosClient.delete(`/facilities/${id}/contract-files/${fileId}`)).data,
  /** Tải nội dung ảnh (có token) dưới dạng Blob để hiển thị */
  fetchContractFile: async (id, fileId) => (await axiosClient.get(`/facilities/${id}/contract-files/${fileId}`, { responseType: 'blob' })).data,
};

/** Tên các cơ sở đang hoạt động (từ database), dùng ở trang Đồ tập. */
export function useFacilityNames() {
  const [names, setNames] = useState([]);
  useEffect(() => {
    let alive = true;
    facilityApi
      .list('ACTIVE')
      .then((list) => {
        if (alive) setNames(list.map((f) => f.name));
      })
      .catch(() => {});
    return () => { alive = false; };
  }, []);
  return names;
}

export default facilityApi;
