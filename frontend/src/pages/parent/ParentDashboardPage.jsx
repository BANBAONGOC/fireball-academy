import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Phone, Mail, Clock, CalendarDays, ClipboardList, MessageSquarePlus, Star, Building2, LayoutGrid } from 'lucide-react';
import parentApi from '../../api/parentApi';
import { getErrorMessage } from '../../utils/errors';
import { ROLE_BADGE } from '../../utils/roles';
import { initialsOf } from '../../layouts/Header.jsx';
import { formatCurrency } from '../../utils/formatters';

function InfoRow({ icon: Icon, label, value }) {
  return (
    <div className="flex items-start gap-3">
      <div className="rounded-lg bg-orange-50 p-2 text-fireball-600"><Icon className="h-4 w-4" /></div>
      <div>
        <p className="text-xs text-slate-500">{label}</p>
        <p className="text-sm font-medium text-slate-800">{value}</p>
      </div>
    </div>
  );
}

export default function ParentDashboardPage() {
  const [center, setCenter] = useState(null);
  const [staff, setStaff] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([parentApi.center(), parentApi.staff()])
      .then(([c, s]) => {
        setCenter(c);
        setStaff(s);
      })
      .catch((e) => setError(getErrorMessage(e, 'Không tải được thông tin trung tâm')));
  }, []);

  if (error) return <div className="rounded-xl bg-red-50 p-6 text-center text-sm text-red-700">{error}</div>;
  if (!center) return <div className="py-16 text-center text-sm text-slate-500">Đang tải thông tin...</div>;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-orange-100 bg-white p-6">
        <h1 className="text-2xl font-bold text-slate-900">{center.name}</h1>
        {center.slogan && <p className="mt-1 text-sm italic text-fireball-600">{center.slogan}</p>}
        {(center.address || center.openingHours || center.hotline || center.email) && (
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {center.address && <InfoRow icon={MapPin} label="Địa chỉ" value={center.address} />}
            {center.openingHours && <InfoRow icon={Clock} label="Giờ hoạt động" value={center.openingHours} />}
            {center.hotline && <InfoRow icon={Phone} label="Hotline" value={<a href={`tel:${center.hotline}`} className="hover:text-fireball-600">{center.hotline}</a>} />}
            {center.email && <InfoRow icon={Mail} label="Email" value={center.email} />}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Link to="/parent/feedback" className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-5 hover:border-fireball-500">
          <div className="rounded-xl bg-blue-50 p-3 text-blue-600"><MessageSquarePlus className="h-6 w-6" /></div>
          <div>
            <p className="font-semibold text-slate-800">Gửi phản ánh</p>
            <p className="text-sm text-slate-500">Góp ý, khiếu nại tới trung tâm</p>
          </div>
        </Link>
        <Link to="/parent/reviews" className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-5 hover:border-fireball-500">
          <div className="rounded-xl bg-amber-50 p-3 text-amber-600"><Star className="h-6 w-6" /></div>
          <div>
            <p className="font-semibold text-slate-800">Đánh giá HLV & Quản lý</p>
            <p className="text-sm text-slate-500">Đánh giá được gửi kín tới Ban quản trị</p>
          </div>
        </Link>
      </div>

      {center.facilities?.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="flex items-center gap-2 font-semibold text-slate-800"><Building2 className="h-5 w-5 text-fireball-500" /> Cơ sở tập luyện</h2>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {center.facilities.map((f) => (
              <div key={f.name} className="rounded-xl bg-slate-50 p-4 text-sm">
                <p className="font-semibold text-slate-800">{f.name}</p>
                {f.address && <p className="mt-1 flex items-start gap-1.5 text-slate-600"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />{f.address}</p>}
                <p className="mt-1 flex items-center gap-1.5 text-slate-600"><LayoutGrid className="h-3.5 w-3.5" />{f.pitchCount} sân{f.pitchType ? ` · ${f.pitchType}` : ''}</p>
                {f.openingHours && <p className="mt-1 flex items-center gap-1.5 text-slate-600"><Clock className="h-3.5 w-3.5" />{f.openingHours}</p>}
                {f.contactPhone && <a href={`tel:${f.contactPhone}`} className="mt-1 flex items-center gap-1.5 text-fireball-600"><Phone className="h-3.5 w-3.5" />{f.contactPhone}</a>}
              </div>
            ))}
          </div>
        </section>
      )}

      {center.classes?.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="flex items-center gap-2 font-semibold text-slate-800"><CalendarDays className="h-5 w-5 text-fireball-500" /> Các lớp học</h2>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {center.classes.map((c) => (
              <div key={c.name} className="rounded-xl bg-slate-50 p-4">
                <p className="font-semibold text-slate-800">{c.name}</p>
                {c.ageRange && <p className="text-xs text-slate-500">{c.ageRange}</p>}
                {c.fee > 0 && <p className="mt-2 text-sm text-slate-700">Học phí: <b>{formatCurrency(c.fee)}</b> / tháng</p>}
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-semibold text-slate-800">Đội ngũ HLV & Quản lý</h2>
          {staff.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">Chưa có thông tin.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {staff.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-fireball-50 text-xs font-semibold text-fireball-600">{initialsOf(s.fullName)}</div>
                    <div>
                      <p className="text-sm font-medium text-slate-800">{s.fullName}</p>
                      <span className={`rounded-full px-2 py-0.5 text-xs ${ROLE_BADGE[s.role]}`}>{s.roleLabel}</span>
                    </div>
                  </div>
                  {s.canReview && <Link to={`/parent/reviews?target=${s.id}`} className="text-xs font-medium text-fireball-600 hover:text-fireball-700">Đánh giá</Link>}
                </li>
              ))}
            </ul>
          )}
        </section>

        {center.rules?.length > 0 && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="flex items-center gap-2 font-semibold text-slate-800"><ClipboardList className="h-5 w-5 text-fireball-500" /> Nội quy trung tâm</h2>
            <ul className="mt-4 space-y-2">
              {center.rules.map((r) => (
                <li key={r} className="flex gap-2 text-sm text-slate-700"><span className="text-fireball-500">•</span>{r}</li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
