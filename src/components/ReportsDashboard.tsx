import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Printer,
  Search,
  Trash2,
  XCircle
} from 'lucide-react';
import type { ExamRecord, SubjectType } from '../types';
import { SUBJECT_LABELS } from '../types';

interface ReportsDashboardProps {
  records: ExamRecord[];
  onRecordDeleted: (id: string) => void;
}

export const ReportsDashboard: React.FC<ReportsDashboardProps> = ({
  records,
  onRecordDeleted
}) => {
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PASS' | 'FAIL'>('ALL');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      if (subjectFilter !== 'ALL' && r.subject !== subjectFilter) return false;
      if (statusFilter === 'PASS' && r.percentage < 50) return false;
      if (statusFilter === 'FAIL' && r.percentage >= 50) return false;
      if (q) {
        return (
          r.studentName.toLowerCase().includes(q) ||
          r.lesson.toLowerCase().includes(q) ||
          r.level.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [records, search, subjectFilter, statusFilter]);

  const kpis = useMemo(() => {
    const count = filtered.length;
    if (count === 0) {
      return { count: 0, avg: 0, passRate: 0, highest: 0 };
    }
    const sum = filtered.reduce((acc, r) => acc + r.percentage, 0);
    const passed = filtered.filter((r) => r.percentage >= 50).length;
    const highest = Math.max(...filtered.map((r) => r.percentage));
    return {
      count,
      avg: Math.round(sum / count),
      passRate: Math.round((passed / count) * 100),
      highest
    };
  }, [filtered]);

  const byLessonChart = useMemo(() => {
    const map = new Map<string, { name: string; totalPct: number; count: number }>();
    filtered.forEach((r) => {
      const shortName = r.lesson.length > 22 ? `${r.lesson.slice(0, 22)}...` : r.lesson;
      const entry = map.get(r.lesson) || { name: shortName, totalPct: 0, count: 0 };
      entry.totalPct += r.percentage;
      entry.count += 1;
      map.set(r.lesson, entry);
    });
    return Array.from(map.values()).map((e) => ({
      name: e.name,
      avg: Math.round(e.totalPct / e.count),
      attempts: e.count
    }));
  }, [filtered]);

  const distributionChart = useMemo(() => {
    const buckets = [
      { range: '80-100%', count: 0 },
      { range: '60-79%', count: 0 },
      { range: '50-59%', count: 0 },
      { range: '<50%', count: 0 }
    ];
    filtered.forEach((r) => {
      if (r.percentage >= 80) buckets[0].count++;
      else if (r.percentage >= 60) buckets[1].count++;
      else if (r.percentage >= 50) buckets[2].count++;
      else buckets[3].count++;
    });
    return buckets;
  }, [filtered]);

  const handleExportCsv = () => {
    const headers = ['កាលបរិច្ឆេទ', 'ឈ្មោះសិស្ស', 'មេរៀន', 'កម្រិត', 'មុខវិជ្ជា', 'ពិន្ទុ', 'ពិន្ទុសរុប', 'ភាគរយ (%)', 'រយៈពេល (វិនាទី)'];
    const rows = filtered.map((r) => [
      new Date(r.submittedAt).toLocaleString('km-KH'),
      r.studentName,
      r.lesson,
      r.level,
      r.subject,
      r.score,
      r.total,
      r.percentage,
      r.timeSpentSeconds
    ]);
    const csvContent =
      '\uFEFF' +
      [headers, ...rows]
        .map((row) =>
          row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')
        )
        .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `exam-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/records/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (res.ok) onRecordDeleted(id);
  };

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}នាទី ${s}វិ`;
  };

  return (
    <div className="space-y-6">
      {/* Header & Actions */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            ផ្ទាំងរបាយការណ៍ និងស្ថិតិលទ្ធផលប្រឡង
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            កត់ត្រាពិន្ទុសិស្សដោយស្វ័យប្រវត្តិ វិភាគតាមមេរៀន និងទាញយកជាឯកសារ CSV / បោះពុម្ព
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-blue-500 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>ទាញយក CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>បោះពុម្ពរបាយការណ៍</span>
          </button>
        </div>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'ចំនួនប្រឡងសរុប', value: `${kpis.count}`, sub: 'លើក' },
          { label: 'មធ្យមភាគពិន្ទុ', value: `${kpis.avg}%`, sub: 'ជាមធ្យម' },
          { label: 'អត្រាជាប់ (≥50%)', value: `${kpis.passRate}%`, sub: 'នៃសិស្សសរុប' },
          { label: 'ពិន្ទុខ្ពស់បំផុត', value: `${kpis.highest}%`, sub: 'កំពូល' }
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
          >
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {item.label}
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
                {item.value}
              </span>
              <span className="text-xs text-slate-400">{item.sub}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            មធ្យមភាគពិន្ទុតាមមេរៀន (%)
          </h3>
          <div className="h-[240px] w-full">
            {byLessonChart.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                មិនមានទិន្នន័យគ្រប់គ្រាន់
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byLessonChart} margin={{ top: 8, right: 12, left: -16, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 10,
                      borderColor: '#cbd5e1',
                      fontSize: 12
                    }}
                  />
                  <Bar dataKey="avg" name="មធ្យមភាគ (%)" fill="#2563eb" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            ការបែងចែកកម្រិតពិន្ទុសិស្ស
          </h3>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={distributionChart} margin={{ top: 8, right: 12, left: -16, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                <XAxis dataKey="range" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 10,
                    borderColor: '#cbd5e1',
                    fontSize: 12
                  }}
                />
                <Bar dataKey="count" name="ចំនួនសិស្ស" fill="#059669" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Filters & Records Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 no-print">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ស្វែងរកតាមឈ្មោះសិស្ស ឬមេរៀន..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
            >
              <option value="ALL">គ្រប់មុខវិជ្ជា</option>
              <option value="Mathematics">គណិតវិទ្យា</option>
              <option value="Khmer">ភាសាខ្មែរ</option>
              <option value="Science">វិទ្យាសាស្ត្រ</option>
              <option value="SocialStudies">សិក្សាសង្គម</option>
              <option value="English">ភាសាអង់គ្លេស</option>
            </select>

            <div className="flex gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              {(
                [
                  { id: 'ALL', label: 'ទាំងអស់' },
                  { id: 'PASS', label: 'ជាប់' },
                  { id: 'FAIL', label: 'ធ្លាក់' }
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStatusFilter(f.id)}
                  className={`px-3 py-1 text-xs font-semibold rounded-lg cursor-pointer ${
                    statusFilter === f.id
                      ? 'bg-white dark:bg-slate-950 text-blue-700 dark:text-sky-400 shadow-sm'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-semibold">សិស្ស</th>
                <th className="py-3 px-4 font-semibold">មេរៀន / កម្រិត</th>
                <th className="py-3 px-4 font-semibold text-right">ពិន្ទុ</th>
                <th className="py-3 px-4 font-semibold text-right">ភាគរយ</th>
                <th className="py-3 px-4 font-semibold">ស្ថានភាព</th>
                <th className="py-3 px-4 font-semibold">រយៈពេល</th>
                <th className="py-3 px-4 font-semibold text-right no-print">សកម្មភាព</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-sm text-slate-400">
                    មិនមានកំណត់ត្រាប្រឡងត្រូវនឹងតម្រងនេះទេ។
                  </td>
                </tr>
              ) : (
                filtered.map((rec) => {
                  const passed = rec.percentage >= 50;
                  const isOpen = expandedId === rec.id;
                  return (
                    <React.Fragment key={rec.id}>
                      <tr className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                          {rec.studentName}
                          <div className="text-[11px] font-normal text-slate-400">
                            {new Date(rec.submittedAt).toLocaleString('km-KH')}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-medium text-slate-800 dark:text-slate-200">
                            {rec.lesson}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {rec.level} · {SUBJECT_LABELS[rec.subject as SubjectType] || rec.subject}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                          {rec.score} / {rec.total}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold text-blue-700 dark:text-sky-400 whitespace-nowrap">
                          {rec.percentage}%
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {passed ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>ជាប់</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 dark:text-rose-400">
                              <XCircle className="w-3.5 h-3.5" />
                              <span>ធ្លាក់</span>
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {formatDuration(rec.timeSpentSeconds)}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap no-print">
                          <div className="inline-flex items-center gap-2">
                            {rec.reviews.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setExpandedId(isOpen ? null : rec.id)}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-sky-400 hover:underline cursor-pointer"
                              >
                                {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                                <span>លម្អិត</span>
                              </button>
                            )}
                            <button
                              type="button"
                              aria-label="លុបកំណត់ត្រា"
                              onClick={() => handleDelete(rec.id)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                      {isOpen && rec.reviews.length > 0 && (
                        <tr>
                          <td colSpan={7} className="bg-slate-50 dark:bg-slate-950/70 px-5 py-4">
                            <div className="space-y-2 text-xs">
                              <div className="font-bold text-slate-700 dark:text-slate-200">
                                លម្អិតចម្លើយតាមសំណួរ៖
                              </div>
                              {rec.reviews.map((rv, i) => (
                                <div
                                  key={rv.id}
                                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 flex flex-wrap items-start justify-between gap-2"
                                >
                                  <div className="space-y-0.5 flex-1">
                                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                                      {i + 1}. {rv.questionText}
                                    </div>
                                    <div className="text-slate-600 dark:text-slate-300">
                                      ចម្លើយសិស្ស៖ <span className="font-mono">{rv.studentAnswer || '(ទទេ)'}</span> · ត្រឹមត្រូវ៖{' '}
                                      <span className="font-mono text-emerald-700 dark:text-emerald-400">{rv.correctAnswer}</span>
                                    </div>
                                    {rv.aiReason && (
                                      <div className="text-blue-700 dark:text-sky-400">
                                        AI៖ {rv.aiReason}
                                      </div>
                                    )}
                                  </div>
                                  <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                                    {rv.questionScore}/{rv.points}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
