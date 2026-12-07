import React from 'react';
import { Construction } from 'lucide-react';

export default function ComingSoon({ title }) {
  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
      <div className="mt-6 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white py-20 text-center">
        <Construction className="h-10 w-10 text-fireball-500" />
        <p className="mt-3 font-semibold text-slate-700">Trang đang được xây dựng</p>
        <p className="mt-1 text-sm text-slate-500">Chức năng "{title}" sẽ sớm có mặt.</p>
      </div>
    </div>
  );
}
