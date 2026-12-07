import axiosClient from './axiosClient';

const EMPTY = {
  totalStudents: 0,
  newStudentsThisMonth: 0,
  activeClasses: 0,
  totalCoaches: 0,
  totalFields: 0,
  attendanceRate: null,
  weeklyAttendance: [],
  todaySessions: [],
  alerts: [],
  recentPayments: [],
};

/** Số liệu Tổng quan lấy trực tiếp từ MongoDB qua backend */
const dashboardApi = {
  getSummary: async () => {
    const res = await axiosClient.get('/dashboard/summary');
    return { ...EMPTY, ...res.data };
  },
};

export default dashboardApi;
