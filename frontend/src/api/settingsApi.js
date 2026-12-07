import { useEffect, useState } from 'react';
import axiosClient from './axiosClient';

const settingsApi = {
  get: async () => (await axiosClient.get('/settings')).data,
  update: async (payload) => (await axiosClient.put('/settings', payload)).data,
};

/** Danh sách lớp lấy từ "Thông tin trung tâm" trong database */
export function useClassOptions() {
  const [classes, setClasses] = useState([]);
  useEffect(() => {
    let alive = true;
    settingsApi.get().then((s) => { if (alive) setClasses(s.classes || []); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  return classes;
}

export default settingsApi;
