import axiosClient from './axiosClient';

export const STAFF_ATTENDANCE_STATUS = {
  PRESENT: { label: 'Có mặt', active: 'bg-emerald-600 text-white border-emerald-600' },
  LATE: { label: 'Đi trễ', active: 'bg-amber-500 text-white border-amber-500' },
  ABSENT: { label: 'Vắng', active: 'bg-red-600 text-white border-red-600' },
  EXCUSED: { label: 'Có phép', active: 'bg-blue-600 text-white border-blue-600' },
};

const staffAttendanceApi = {
  /** kind: COACH | MANAGER → danh sách người cần điểm danh (kèm trạng thái đã lưu) */
  roster: async (kind, facilityName, date) =>
    (await axiosClient.get('/staff-attendance', { params: { kind, facilityName, date } })).data,
  /** Ảnh minh chứng của ngày (tối đa 6 ảnh / cơ sở / ngày) */
  photos: async (kind, facilityName, date) =>
    (await axiosClient.get('/staff-attendance/photos', { params: { kind, facilityName, date } })).data,
  addPhoto: async (payload) => (await axiosClient.post('/staff-attendance/photos', payload)).data,
  removePhoto: async (kind, facilityName, date, index) =>
    (await axiosClient.delete('/staff-attendance/photos', { params: { kind, facilityName, date, index } })).data,
  /** payload: { kind, facilityName, date, records: [{ staffKey, status, note, evidenceImage }] } */
  save: async (payload) => (await axiosClient.post('/staff-attendance', payload)).data,
};

export default staffAttendanceApi;
