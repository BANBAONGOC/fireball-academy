import axiosClient from './axiosClient';

export const PERIODS = { DAY: 'Ngày', MONTH: 'Tháng', QUARTER: 'Quý', YEAR: 'Năm' };

const attendanceOverviewApi = {
  /** Xu hướng % điểm danh: 12 tháng + 4 quý của năm chứa date, và 5 năm gần nhất */
  trend: async (date, facilityName) =>
    (await axiosClient.get('/attendance-overview/trend', { params: { date, ...(facilityName ? { facilityName } : {}) } })).data,
  /** period: DAY | MONTH | QUARTER; date: một ngày bất kỳ trong kỳ (YYYY-MM-DD) */
  get: async (period, date, facilityName) =>
    (await axiosClient.get('/attendance-overview', { params: { period, date, ...(facilityName ? { facilityName } : {}) } })).data,
};

export default attendanceOverviewApi;
