import React from 'react';
import { staffPhotoUrl } from '../../api/staffApi';
import { initialsOf } from '../../layouts/Header.jsx';

/** Ảnh đại diện nhân sự; chưa có ảnh thì hiện chữ cái tên. size: class Tailwind cho kích thước. */
export default function StaffAvatar({ name, photoId, size = 'h-10 w-10 text-xs' }) {
  if (photoId) return <img src={staffPhotoUrl(photoId)} alt="" className={`${size} shrink-0 rounded-full object-cover object-[50%_20%]`} />;
  return <span className={`${size} flex shrink-0 items-center justify-center rounded-full bg-fireball-50 font-semibold text-fireball-600`}>{initialsOf(name)}</span>;
}
