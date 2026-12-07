import React from 'react';
import winterScene from '../../assets/home/chan-trang-giang-sinh.jpg';
import nightTraining from '../../assets/home/tap-toi-1.jpg';

/** Từ 1/12 đến hết 6/1 */
export const isWinter = (d = new Date()) => d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6);

/** Ảnh nền chân trang: mùa Giáng sinh là sân tuyết, ngày thường là buổi tập tối của trung tâm; custom = ảnh riêng của Admin */
export default function FooterScene({ winter, custom }) {
  if (custom) return <img className="is-side" src={custom} alt="" loading="lazy" />;
  return winter ? <img src={winterScene} alt="" loading="lazy" /> : <img className="is-side" src={nightTraining} alt="" loading="lazy" />;
}
