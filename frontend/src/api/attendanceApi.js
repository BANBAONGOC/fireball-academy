import axiosClient from './axiosClient';

export const ATTENDANCE_STATUS = {
  PRESENT: { label: 'Có mặt', cls: 'bg-emerald-50 text-emerald-700', active: 'bg-emerald-600 text-white border-emerald-600' },
  ABSENT: { label: 'Vắng', cls: 'bg-red-50 text-red-700', active: 'bg-red-600 text-white border-red-600' },
  EXCUSED: { label: 'Có phép', cls: 'bg-blue-50 text-blue-700', active: 'bg-blue-600 text-white border-blue-600' },
};

const attendanceApi = {
  /** Điểm danh của một ngày tại một cơ sở (và lớp) */
  list: async (date, className, facilityName, light) =>
    (await axiosClient.get('/attendance', {
      params: { date, ...(className ? { className } : {}), ...(facilityName ? { facilityName } : {}), ...(light ? { light: true } : {}) },
    })).data,
  /** payload: { date, facilityName, className, records: [{ studentId, status, note, evidenceImage }] } */
  saveBulk: async (payload) => (await axiosClient.post('/attendance/bulk', payload)).data,
};

export default attendanceApi;
