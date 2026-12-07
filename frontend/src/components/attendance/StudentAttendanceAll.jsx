import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, ImagePlus } from 'lucide-react';
import attendanceApi, { ATTENDANCE_STATUS } from '../../api/attendanceApi';
import { getErrorMessage } from '../../utils/errors';

/**
 * Admin xem điểm danh học viên của TẤT CẢ cơ sở trong một ngày (chỉ xem, không thao tác).
 * Mỗi cơ sở → từng lớp → số liệu; bấm vào lớp để xem từng học viên.
 */
export default function StudentAttendanceAll({ date, facilities, students, classOrder, onOpen }) {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [open, setOpen] = useState({});

  useEffect(() => {
    setLoading(true);
    setError('');
    attendanceApi.list(date, null, null, true)
      .then(setRecords)
      .catch((e) => setError(getErrorMessage(e, 'Không tải được điểm danh')))
      .finally(() => setLoading(false));
  }, [date]);

  const byStudent = useMemo(() => new Map(records.map((r) => [r.studentId, r])), [records]);

  const groups = useMemo(() => facilities.map((f) => {
    const inFacility = students.filter((s) => s.facilityName === f && (s.status === 'ACTIVE' || byStudent.has(s.id)));
    const names = [...new Set(inFacility.map((s) => s.className).filter(Boolean))];
    names.sort((a, b) => {
      const ia = classOrder.indexOf(a); const ib = classOrder.indexOf(b);
      return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib) || a.localeCompare(b, 'vi');
    });
    const classes = names.map((c) => {
      const list = inFacility.filter((s) => s.className === c).sort((a, b) => a.fullName.localeCompare(b.fullName, 'vi'));
      const stat = (st) => list.filter((s) => byStudent.get(s.id)?.status === st).length;
      const marked = list.filter((s) => byStudent.get(s.id)).length;
      return { name: c, list, total: list.length, marked, present: stat('PRESENT'), absent: stat('ABSENT'), excused: stat('EXCUSED') };
    });
    return { facility: f, classes };
  }), [facilities, students, byStudent, classOrder]);

  if (error) return <div className="rounded-xl bg-red-50 py-10 text-center text-sm text-red-700">{error}</div>;
  if (loading) return <div className="py-16 text-center text-sm text-slate-500">Đang tải...</div>;

  return (
    <div className="space-y-6">
      {groups.map(({ facility, classes }) => {
        const tot = classes.reduce((a, c) => ({ total: a.total + c.total, marked: a.marked + c.marked, present: a.present + c.present, absent: a.absent + c.absent, excused: a.excused + c.excused }), { total: 0, marked: 0, present: 0, absent: 0, excused: 0 });
        return (
          <section key={facility} className="rounded-xl border border-slate-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3">
              <h2 className="font-semibold text-slate-800">{facility}</h2>
              <span className="text-sm text-slate-600">
                Đã điểm danh <b className="text-slate-900">{tot.marked}/{tot.total}</b>
                {' · '}Có mặt <b className="text-emerald-700">{tot.present}</b>
                {' · '}Vắng <b className="text-red-700">{tot.absent}</b>
                {' · '}Có phép <b className="text-blue-700">{tot.excused}</b>
              </span>
            </div>
            {classes.length === 0 ? (
              <p className="px-5 py-3 text-sm text-slate-400">Cơ sở chưa có học viên.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {classes.map((c) => {
                  const key = `${facility}|${c.name}`;
                  const isOpen = !!open[key];
                  return (
                    <li key={key}>
                      <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5">
                        <button type="button" onClick={() => setOpen((m) => ({ ...m, [key]: !m[key] }))} className="inline-flex items-center gap-1 text-sm font-medium text-slate-800">
                          {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />} {c.name}
                        </button>
                        <span className="text-xs text-slate-600">
                          {c.marked === 0 ? <span className="text-slate-400">Chưa điểm danh ({c.total} học viên)</span> : (
                            <>
                              Điểm danh <b>{c.marked}/{c.total}</b> · Có mặt <b className="text-emerald-700">{c.present}</b> · Vắng <b className="text-red-700">{c.absent}</b> · Có phép <b className="text-blue-700">{c.excused}</b>
                            </>
                          )}
                          <button type="button" onClick={() => onOpen(facility, c.name)} className="ml-3 text-fireball-600 hover:underline">Xem chi tiết</button>
                        </span>
                      </div>
                      {isOpen && (
                        <ul className="space-y-1 bg-slate-50 px-5 py-2">
                          {c.list.map((s) => {
                            const r = byStudent.get(s.id);
                            const st = r && ATTENDANCE_STATUS[r.status];
                            return (
                              <li key={s.id} className="flex flex-wrap items-center gap-2 text-sm">
                                <span className="w-56 text-slate-800">{s.fullName}</span>
                                {st ? <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${st.cls}`}>{st.label}</span> : <span className="text-xs text-slate-400">Chưa điểm danh</span>}
                                {r?.note && <span className="text-xs text-slate-500">{r.note}</span>}
                                {r?.hasEvidence && <span className="inline-flex items-center gap-1 text-xs text-fireball-600"><ImagePlus className="h-3.5 w-3.5" /> có ảnh</span>}
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
