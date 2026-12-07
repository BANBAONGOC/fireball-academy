import React, { useState } from 'react';
import { Star } from 'lucide-react';

/** Hiển thị / chọn số sao. Truyền onChange để cho phép chọn. */
export default function StarRating({ value = 0, onChange, size = 'md' }) {
  const [hover, setHover] = useState(0);
  const cls = size === 'lg' ? 'h-8 w-8' : size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';
  const shown = hover || value;
  return (
    <div className="flex items-center gap-1" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          disabled={!onChange}
          onClick={() => onChange?.(n)}
          onMouseEnter={() => onChange && setHover(n)}
          className={onChange ? 'cursor-pointer' : 'cursor-default'}
          aria-label={`${n} sao`}
        >
          <Star className={`${cls} ${n <= Math.round(shown) ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
        </button>
      ))}
    </div>
  );
}
