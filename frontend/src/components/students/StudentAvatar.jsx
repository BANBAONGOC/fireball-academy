import React, { useEffect, useState } from 'react';
import studentApi from '../../api/studentApi';

const initials = (name = '') =>
  name.trim().split(/\s+/).slice(-2).map((w) => w.charAt(0)).join('').toUpperCase();

/** Avatar học viên: ảnh nếu có (tải qua axios để có token), không thì chữ cái đầu. */
export default function StudentAvatar({ student, size = 'h-9 w-9', textSize = 'text-xs' }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!student?.hasPhoto) { setUrl(''); return undefined; }
    let alive = true;
    let u = '';
    studentApi.fetchPhoto(student.id)
      .then((blob) => { if (alive) { u = URL.createObjectURL(blob); setUrl(u); } })
      .catch(() => {});
    return () => { alive = false; if (u) URL.revokeObjectURL(u); };
  }, [student?.id, student?.hasPhoto]);

  const tone = student?.gender === 'FEMALE' ? 'bg-pink-50 text-pink-600' : 'bg-fireball-50 text-fireball-600';
  return (
    <div className={`flex ${size} shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold ${textSize} ${tone}`}>
      {url ? <img src={url} alt={student.fullName} className="h-full w-full object-cover" /> : initials(student?.fullName)}
    </div>
  );
}
