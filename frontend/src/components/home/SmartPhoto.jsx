import React, { useEffect, useRef, useState } from 'react';
import { analysePhoto, focusFor } from '../../utils/photoFocus';

/** Ảnh phủ kín khung (object-fit: cover), tự căn để không cắt mất người. low: chừa chỗ phía trên cho chữ */
export default function SmartPhoto({ src, low, onReady, style, ...img }) {
  const ref = useRef(null);
  const people = useRef(null);
  const [y, setY] = useState(62);
  const [plain, setPlain] = useState(false);
  // Ảnh ở máy chủ khác (backend) phải xin quyền đọc điểm ảnh; không được thì hiện ảnh bình thường
  const remote = /^https?:/.test(src) && !src.startsWith(window.location.origin);
  const cors = remote && !plain;

  const align = () => {
    const el = ref.current;
    if (el?.clientHeight) setY(focusFor(people.current, el.clientWidth / el.clientHeight, low));
  };
  useEffect(() => {
    const ro = new ResizeObserver(align);
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);

  return (
    <img
      alt=""
      draggable="false"
      {...img}
      key={cors ? 'cors' : 'plain'}
      ref={ref}
      crossOrigin={cors ? 'anonymous' : undefined}
      src={cors ? `${src}?bia` : src}
      style={{ ...style, objectPosition: `50% ${y}%` }}
      onLoad={(e) => { people.current = analysePhoto(e.currentTarget); align(); onReady?.(); }}
      onError={() => { if (cors) setPlain(true); else onReady?.(); }}
    />
  );
}
