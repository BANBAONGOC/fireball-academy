import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Users, UserCheck, ShieldCheck } from 'lucide-react';
import attendanceOverviewApi, { PERIODS } from '../../api/attendanceOverviewApi';
import { useFacilityNames } from '../../api/facilityApi';
import { getErrorMessage } from '../../utils/errors';
import { toISODate } from '../../utils/dates';

const fmt = (iso) => iso.split('-').reverse().join('/');
const pct = (r) => (r == null ? '—' : `${r}%`);
const rateCls = (r) => (r == null ? 'text-slate-400' : r >= 90 ? 'text-emerald-600' : r >= 75 ? 'text-amber-600' : 'text-red-600');

/** Dời mốc thời gian theo kỳ: ngày ±1, tháng ±1, quý ±3 tháng, năm ±12 tháng. */
function shift(iso, period, dir) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (period === 'DAY') dt.setDate(dt.getDate() + dir);
  else {
    dt.setDate(1);
    const months = { MONTH: 1, QUARTER: 3, YEAR: 12 }[period];
    dt.setMonth(dt.getMonth() + dir * months);
  }
  return toISODate(dt);
}

function periodLabel(period, from, to) {
  if (!from) return '';
  if (period === 'DAY') return `Ngày ${fmt(from)}`;
  const [y, m] = from.split('-');
  if (period === 'MONTH') return `Tháng ${Number(m)}/${y}`;
  if (period === 'YEAR') return `Năm ${y}`;
  return `Quý ${Math.floor((Number(m) - 1) / 3) + 1}/${y} (${fmt(from)} – ${fmt(to)})`;
}

const SERIES = [
  { key: 'student', label: 'Học viên', color: '#f97316' },
  { key: 'coach', label: 'HLV', color: '#3b82f6' },
  { key: 'manager', label: 'Quản lý', color: '#8b5cf6' },
];

/** Biểu đồ cột nhóm: % có mặt (0–100) của học viên / HLV / quản lý theo từng mốc. */
function PercentChart({ title, subtitle, points }) {
  const W = 640;
  const H = 230;
  const pad = { l: 34, r: 8, t: 12, b: 26 };
  const innerW = W - pad.l - pad.r;
  const innerH = H - pad.t - pad.b;
  const groupW = innerW / Math.max(points.length, 1);
  const barW = Math.min(18, (groupW - 6) / SERIES.length);
  const y = (v) => pad.t + innerH - (v / 100) * innerH;
  const showValues = points.length <= 5;
  const empty = points.every((p) => SERIES.every((s) => p[s.key].total === 0));

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <h3 className="font-semibold text-slate-800">{title}</h3>
      <p className="mb-2 text-xs text-slate-500">{subtitle}</p>
      {empty ? (
        <div className="flex h-40 items-center justify-center text-sm text-slate-400">Chưa có dữ liệu điểm danh</div>
      ) : (
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={title}>
          {[0, 25, 50, 75, 100].map((g) => (
            <g key={g}>
              <line x1={pad.l} x2={W - pad.r} y1={y(g)} y2={y(g)} stroke="#e2e8f0" strokeWidth="1" />
              <text x={pad.l - 6} y={y(g) + 3} textAnchor="end" fontSize="10" fill="#94a3b8">{g}%</text>
            </g>
          ))}
          {points.map((p, i) => {
            const gx = pad.l + i * groupW + (groupW - barW * SERIES.length) / 2;
            return (
              <g key={p.label}>
                {SERIES.map((s, j) => {
                  const t = p[s.key];
                  if (!t || t.total === 0) return null;
                  const h = (t.rate / 100) * innerH;
                  return (
                    <g key={s.key}>
                      <rect x={gx + j * barW} y={y(t.rate)} width={barW - 1} height={Math.max(h, 1)} rx="2" fill={s.color}>
                        <title>{`${p.label} · ${s.label}: ${t.rate}% (${t.attended}/${t.total} lượt)`}</title>
                      </rect>
                      {showValues && (
                        <text x={gx + j * barW + (barW - 1) / 2} y={y(t.rate) - 3} textAnchor="middle" fontSize="9" fill="#475569">{t.rate}</text>
                      )}
                    </g>
                  );
                })}
                <text x={pad.l + i * groupW + groupW / 2} y={H - 8} textAnchor="middle" fontSize="10" fill="#64748b">{p.label}</text>
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}

function SummaryCard({ icon: Icon, title, t, staff }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-center justify-between">
        <p className="font-semibold text-slate-800">{title}</p>
        <Icon className="h-5 w-5 text-fireball-500" />
      </div>
      <p className={`mt-2 text-3xl font-bold ${rateCls(t.rate)}`}>{pct(t.rate)}</p>
      <p className="text-xs text-slate-500">tỉ lệ có mặt · {t.attended}/{t.total} lượt</p>
      <div className="mt-3 flex flex-wrap gap-1.5 text-xs font-medium">
        <span className="rounded-md bg-emerald-50 px-2 py-1 text-emerald-700">Có mặt {t.present}</span>
        {staff && <span className="rounded-md bg-amber-50 px-2 py-1 text-amber-700">Trễ {t.late}</span>}
        <span className="rounded-md bg-red-50 px-2 py-1 text-red-700">Vắng {t.absent}</span>
        <span className="rounded-md bg-blue-50 px-2 py-1 text-blue-700">Có phép {t.excused}</span>
      </div>
    </div>
  );
}

function Cell({ t, staff }) {
  if (!t || t.total === 0) return <span className="text-slate-300">—</span>;
  return (
    <div>
      <span className={`font-semibold ${rateCls(t.rate)}`}>{pct(t.rate)}</span>
      <p className="text-[11px] text-slate-500">
        {t.present} mặt{staff && t.late > 0 ? ` · ${t.late} trễ` : ''} · {t.absent} vắng · {t.excused} phép
      </p>
    </div>
  );
}

/** Tổng quan điểm danh cho Admin (chỉ xem): học viên + HLV + quản lý, mọi cơ sở. */
export default function AttendanceOverviewPanel() {
  const allFacilities = useFacilityNames();
  const [period, setPeriod] = useState('MONTH');
  const [anchor, setAnchor] = useState(toISODate(new Date()));
  const [facility, setFacility] = useState('');
  const [data, setData] = useState(null);
  const [trend, setTrend] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    attendanceOverviewApi.get(period, anchor, facility)
      .then(setData)
      .catch((e) => setError(getErrorMessage(e, 'Không tải được tổng quan điểm danh')))
      .finally(() => setLoading(false));
  }, [period, anchor, facility]);

  useEffect(() => {
    attendanceOverviewApi.trend(anchor, facility).then(setTrend).catch(() => setTrend(null));
  }, [anchor.slice(0, 4), facility]); // eslint-disable-line react-hooks/exhaustive-deps

  // Hiện cả cơ sở chưa có dữ liệu để Admin thấy "chưa điểm danh"
  const facilityRows = useMemo(() => {
    if (!data) return [];
    const byName = new Map(data.facilities.map((f) => [f.facilityName, f]));
    const empty = { total: 0 };
    const names = facility ? [facility] : [...new Set([...allFacilities, ...byName.keys()])];
    return names.map((n) => byName.get(n) || { facilityName: n, student: empty, coach: empty, manager: empty });
  }, [data, allFacilities, facility]);

  const maxSeries = useMemo(() => Math.max(1, ...(data?.series || []).map((p) => p.student.total + p.coach.total + p.manager.total)), [data]);
  const today = toISODate(new Date());
  const unit = period === 'MONTH' ? 'ngày' : 'tháng';

  return (
    <div className="space-y-6">
      <p className="text-sm text-slate-500">
        Admin chỉ xem: tổng hợp điểm danh học viên, HLV và quản lý của tất cả cơ sở (hoặc từng cơ sở) theo ngày, tháng, quý, năm.
        Bấm vào một cơ sở trong bảng để xem chi tiết cơ sở đó.
      </p>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex gap-1 rounded-lg bg-slate-100 p-1">
          {Object.entries(PERIODS).map(([k, v]) => (
            <button key={k} onClick={() => setPeriod(k)} className={`rounded-md px-4 py-1.5 text-sm font-medium ${period === k ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>{v}</button>
          ))}
        </div>
        <div className="flex items-center rounded-lg border border-slate-200 bg-white">
          <button onClick={() => setAnchor(shift(anchor, period, -1))} className="rounded-l-lg p-2 text-slate-600 hover:bg-slate-50" title="Kỳ trước"><ChevronLeft className="h-4 w-4" /></button>
          <span className="min-w-[190px] border-x border-slate-200 px-3 py-1.5 text-center text-sm font-medium text-slate-800">{data ? periodLabel(period, data.from, data.to) : '...'}</span>
          <button onClick={() => setAnchor(shift(anchor, period, 1))} disabled={data && data.to >= today} className="rounded-r-lg p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-30" title="Kỳ sau"><ChevronRight className="h-4 w-4" /></button>
        </div>
        <button onClick={() => setAnchor(today)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50">Hôm nay</button>
        <select value={facility} onChange={(e) => setFacility(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-fireball-500">
          <option value="">Tất cả cơ sở</option>
          {allFacilities.map((f) => <option key={f} value={f}>{f}</option>)}
        </select>
      </div>

      {error ? (
        <div className="rounded-xl bg-red-50 py-10 text-center text-sm text-red-700">{error}</div>
      ) : loading || !data ? (
        <div className="py-16 text-center text-sm text-slate-500">Đang tải...</div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <SummaryCard icon={Users} title="Học viên" t={data.student} />
            <SummaryCard icon={UserCheck} title="Huấn luyện viên" t={data.coach} staff />
            <SummaryCard icon={ShieldCheck} title="Quản lý" t={data.manager} staff />
          </div>

          {trend && (
            <section className="space-y-3">
              <div>
                <h2 className="font-semibold text-slate-800">Biểu đồ % điểm danh buổi học{facility ? ` · ${facility}` : ' · tất cả cơ sở'}</h2>
                <p className="text-xs text-slate-500">% = số lượt có mặt (kể cả đi trễ) trên tổng số lượt đã điểm danh. Rê chuột vào cột để xem số lượt.</p>
                <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-600">
                  {SERIES.map((s) => (
                    <span key={s.key} className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm" style={{ background: s.color }} /> {s.label}</span>
                  ))}
                </div>
              </div>
              <PercentChart title={`Theo tháng · năm ${trend.year}`} subtitle="12 tháng trong năm" points={trend.months} />
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <PercentChart title={`Theo quý · năm ${trend.year}`} subtitle="4 quý trong năm" points={trend.quarters} />
                <PercentChart title="Theo năm" subtitle="5 năm gần nhất" points={trend.years} />
              </div>
            </section>
          )}

          {data.series.length > 0 && (
            <section className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="font-semibold text-slate-800">Số lượt điểm danh theo {unit}</h2>
              <p className="mb-3 text-xs text-slate-500">Xanh: có mặt, đỏ: vắng / có phép. Rê chuột để xem chi tiết.</p>
              <div className="flex h-40 items-end gap-1 overflow-x-auto">
                {data.series.map((p) => {
                  const att = p.student.attended + p.coach.attended + p.manager.attended;
                  const abs = p.student.absent + p.student.excused + p.coach.absent + p.coach.excused + p.manager.absent + p.manager.excused;
                  return (
                    <div key={p.label} className="flex min-w-[22px] flex-1 flex-col items-center justify-end" title={`${p.label}\nHọc viên: ${p.student.attended}/${p.student.total}\nHLV: ${p.coach.attended}/${p.coach.total}\nQuản lý: ${p.manager.attended}/${p.manager.total}`}>
                      <div className="flex w-full flex-col justify-end" style={{ height: '120px' }}>
                        <div className="w-full bg-red-400" style={{ height: `${(abs / maxSeries) * 100}%` }} />
                        <div className="w-full bg-emerald-500" style={{ height: `${(att / maxSeries) * 100}%` }} />
                      </div>
                      <span className="mt-1 text-[10px] text-slate-500">{p.label}</span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          <section className="rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-100 px-5 py-3"><h2 className="font-semibold text-slate-800">Theo cơ sở</h2></div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">Cơ sở</th>
                    <th className="px-4 py-3 font-medium">Học viên</th>
                    <th className="px-4 py-3 font-medium">HLV</th>
                    <th className="px-4 py-3 font-medium">Quản lý</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {facilityRows.map((f) => (
                    <tr
                      key={f.facilityName}
                      onClick={() => setFacility(facility === f.facilityName ? '' : f.facilityName)}
                      className={`cursor-pointer align-top hover:bg-orange-50 ${facility === f.facilityName ? 'bg-orange-50' : ''}`}
                      title="Bấm để xem chi tiết cơ sở này"
                    >
                      <td className="px-4 py-3 font-medium text-slate-800">{f.facilityName}</td>
                      <td className="px-4 py-3"><Cell t={f.student} /></td>
                      <td className="px-4 py-3"><Cell t={f.coach} staff /></td>
                      <td className="px-4 py-3"><Cell t={f.manager} staff /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-100 px-5 py-3">
              <h2 className="font-semibold text-slate-800">Học viên theo lớp</h2>
              <p className="text-xs text-slate-500">Tỉ lệ có mặt của từng lớp tại từng cơ sở</p>
            </div>
            {data.classes.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500">Chưa có điểm danh học viên trong kỳ này.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3 font-medium">Cơ sở</th>
                      <th className="px-4 py-3 font-medium">Lớp</th>
                      <th className="px-4 py-3 text-right font-medium">Có mặt</th>
                      <th className="px-4 py-3 text-right font-medium">Vắng</th>
                      <th className="px-4 py-3 text-right font-medium">Có phép</th>
                      <th className="px-4 py-3 text-right font-medium">Tỉ lệ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.classes.map((c) => (
                      <tr key={`${c.facilityName}-${c.className}`} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 text-slate-600">{c.facilityName}</td>
                        <td className="px-4 py-2.5 font-medium text-slate-800">{c.className}</td>
                        <td className="px-4 py-2.5 text-right text-emerald-700">{c.tally.present}</td>
                        <td className="px-4 py-2.5 text-right text-red-700">{c.tally.absent}</td>
                        <td className="px-4 py-2.5 text-right text-blue-700">{c.tally.excused}</td>
                        <td className={`px-4 py-2.5 text-right font-semibold ${rateCls(c.tally.rate)}`}>{pct(c.tally.rate)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-100 px-5 py-3">
              <h2 className="font-semibold text-slate-800">Chi tiết HLV & quản lý</h2>
              <p className="text-xs text-slate-500">Xếp người có nhiều lượt trễ / vắng lên trước</p>
            </div>
            {data.people.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500">Chưa có điểm danh HLV / quản lý trong kỳ này.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3 font-medium">Họ tên</th>
                      <th className="px-4 py-3 font-medium">Vai trò</th>
                      <th className="px-4 py-3 font-medium">Cơ sở</th>
                      <th className="px-4 py-3 text-right font-medium">Có mặt</th>
                      <th className="px-4 py-3 text-right font-medium">Trễ</th>
                      <th className="px-4 py-3 text-right font-medium">Vắng</th>
                      <th className="px-4 py-3 text-right font-medium">Có phép</th>
                      <th className="px-4 py-3 text-right font-medium">Tỉ lệ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.people.map((p, i) => (
                      <tr key={`${p.kind}-${p.facilityName}-${p.name}-${i}`} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-medium text-slate-800">{p.name}</td>
                        <td className="px-4 py-2.5 text-slate-600">{p.kind === 'COACH' ? 'HLV' : 'Quản lý'}</td>
                        <td className="px-4 py-2.5 text-slate-600">{p.facilityName}</td>
                        <td className="px-4 py-2.5 text-right text-emerald-700">{p.tally.present}</td>
                        <td className="px-4 py-2.5 text-right text-amber-600">{p.tally.late}</td>
                        <td className="px-4 py-2.5 text-right text-red-700">{p.tally.absent}</td>
                        <td className="px-4 py-2.5 text-right text-blue-700">{p.tally.excused}</td>
                        <td className={`px-4 py-2.5 text-right font-semibold ${rateCls(p.tally.rate)}`}>{pct(p.tally.rate)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
