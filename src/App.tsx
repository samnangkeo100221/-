import React, { useEffect, useMemo, useState } from 'react';
import { Moon, Sun, Volume2, VolumeX } from 'lucide-react';
import type { ExamRecord, LessonItem, StudentPublic } from './types';
import { LessonViewer } from './components/LessonViewer';
import { ExamEngine } from './components/ExamEngine';
import { LessonStudio } from './components/LessonStudio';
import { ReportsDashboard } from './components/ReportsDashboard';
import { SEED_EXAM_RECORDS, SEED_LESSONS } from './data/seedData';
import { setSoundEffectsEnabled } from './utils/audio';

type ActiveView = 'learn' | 'exam' | 'studio' | 'reports';

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('core-learn-theme') === 'dark';
  });
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [activeView, setActiveView] = useState<ActiveView>('learn');

  const [lessons, setLessons] = useState<LessonItem[]>(SEED_LESSONS);
  const [students, setStudents] = useState<StudentPublic[]>([]);
  const [records, setRecords] = useState<ExamRecord[]>(SEED_EXAM_RECORDS);
  const [loading, setLoading] = useState<boolean>(true);

  const [selectedSubject, setSelectedSubject] = useState<string>('ALL');
  const [selectedLessonId, setSelectedLessonId] = useState<string>(SEED_LESSONS[0]?.id || '');

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      localStorage.setItem('core-learn-theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('core-learn-theme', 'light');
    }
  }, [darkMode]);

  // Sync sound effects preference
  useEffect(() => {
    setSoundEffectsEnabled(soundOn);
  }, [soundOn]);

  // Load persisted data from Express backend
  useEffect(() => {
    let active = true;
    async function loadAll() {
      try {
        const [lsRes, stuRes, recRes] = await Promise.all([
          fetch('/api/lessons'),
          fetch('/api/students'),
          fetch('/api/records')
        ]);
        if (!active) return;
        if (lsRes.ok) {
          const d = (await lsRes.json()) as { lessons?: LessonItem[] };
          if (d.lessons && d.lessons.length > 0) {
            setLessons(d.lessons);
            setSelectedLessonId((curr) =>
              d.lessons!.some((l) => l.id === curr) ? curr : d.lessons![0].id
            );
          }
        }
        if (stuRes.ok) {
          const d = (await stuRes.json()) as { students?: StudentPublic[] };
          if (d.students) setStudents(d.students);
        }
        if (recRes.ok) {
          const d = (await recRes.json()) as { records?: ExamRecord[] };
          if (d.records) setRecords(d.records);
        }
      } catch {
        // Retain seed fallback cleanly
      } finally {
        if (active) setLoading(false);
      }
    }
    loadAll();
    return () => {
      active = false;
    };
  }, []);

  const filteredLessons = useMemo(() => {
    if (selectedSubject === 'ALL') return lessons;
    return lessons.filter((l) => l.subject === selectedSubject);
  }, [lessons, selectedSubject]);

  const currentLesson = useMemo(() => {
    return (
      filteredLessons.find((l) => l.id === selectedLessonId) ||
      filteredLessons[0] ||
      lessons[0] ||
      null
    );
  }, [filteredLessons, selectedLessonId, lessons]);

  const handleLessonUpdated = (updated: LessonItem) => {
    setLessons((prev) => {
      const exists = prev.some((l) => l.id === updated.id);
      if (exists) return prev.map((l) => (l.id === updated.id ? updated : l));
      return [updated, ...prev];
    });
    setSelectedLessonId(updated.id);
  };

  const handleLessonDeleted = (id: string) => {
    setLessons((prev) => {
      const next = prev.filter((l) => l.id !== id);
      if (selectedLessonId === id) {
        setSelectedLessonId(next[0]?.id || '');
      }
      return next;
    });
  };

  const navItems: Array<{ id: ActiveView; label: string }> = [
    { id: 'learn', label: 'មេរៀន' },
    { id: 'exam', label: 'វិញ្ញាសាប្រឡង' },
    { id: 'studio', label: 'បង្កើត & AI' },
    { id: 'reports', label: 'របាយការណ៍' }
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors duration-200">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveView('learn')}
            className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            Core Learn
          </button>

          {/* Zone 2: 4 Clean Single-Line Nav Links */}
          <nav className="flex items-center gap-5 sm:gap-7 overflow-x-auto">
            {navItems.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  className={`py-1.5 text-sm font-semibold whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                    active
                      ? 'border-blue-600 dark:border-sky-400 text-blue-700 dark:text-sky-400'
                      : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action (Day / Night Theme Toggle) */}
          <button
            type="button"
            onClick={() => setDarkMode((d) => !d)}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:border-blue-500 dark:hover:border-sky-400 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-blue-600" />}
            <span>{darkMode ? 'ពេលថ្ងៃ' : 'ពេលយប់'}</span>
          </button>
        </div>
      </header>

      {/* Workspace Selector Toolbar (for Learn & Exam views) */}
      {(activeView === 'learn' || activeView === 'exam') && (
        <div className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 no-print">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
              {/* Subject Segmented Filter */}
              <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                {[
                  { id: 'ALL', label: 'ទាំងអស់' },
                  { id: 'Mathematics', label: 'គណិតវិទ្យា' },
                  { id: 'Khmer', label: 'ភាសាខ្មែរ' },
                  { id: 'Science', label: 'វិទ្យាសាស្ត្រ' },
                  { id: 'SocialStudies', label: 'សិក្សាសង្គម' }
                ].map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedSubject(s.id)}
                    className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      selectedSubject === s.id
                        ? 'bg-white dark:bg-slate-950 text-blue-700 dark:text-sky-400 shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              {/* Active Lesson Selector */}
              <select
                aria-label="ជ្រើសរើសមេរៀន"
                value={currentLesson?.id || ''}
                onChange={(e) => setSelectedLessonId(e.target.value)}
                className="flex-1 max-w-md rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
              >
                {filteredLessons.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.lesson} — {l.level}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setSoundOn((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {soundOn ? <Volume2 className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" /> : <VolumeX className="w-3.5 h-3.5 text-slate-400" />}
              <span>{soundOn ? 'បើកសំឡេង' : 'បិទសំឡេង'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Content Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {loading ? (
          <div className="py-24 text-center text-sm text-slate-500 dark:text-slate-400">
            កំពុងផ្ទុកមេរៀន និងទិន្នន័យសិក្សា...
          </div>
        ) : activeView === 'learn' && currentLesson ? (
          <LessonViewer
            lesson={currentLesson}
            onLessonUpdated={handleLessonUpdated}
            onStartExamClick={() => setActiveView('exam')}
          />
        ) : activeView === 'exam' && currentLesson ? (
          <ExamEngine
            key={currentLesson.id}
            lesson={currentLesson}
            students={students}
            onRecordSaved={(rec) => setRecords((prev) => [rec, ...prev])}
            onBackToLesson={() => setActiveView('learn')}
          />
        ) : activeView === 'studio' ? (
          <LessonStudio
            lessons={lessons}
            students={students}
            onLessonSaved={handleLessonUpdated}
            onLessonDeleted={handleLessonDeleted}
            onStudentsChanged={setStudents}
          />
        ) : activeView === 'reports' ? (
          <ReportsDashboard
            records={records}
            onRecordDeleted={(id) => setRecords((prev) => prev.filter((r) => r.id !== id))}
          />
        ) : (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center space-y-3">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              មិនទាន់មានមេរៀនក្នុងបញ្ជីនេះទេ។
            </p>
            <button
              type="button"
              onClick={() => setActiveView('studio')}
              className="rounded-xl bg-blue-600 hover:bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
            >
              បង្កើតមេរៀនថ្មី
            </button>
          </div>
        )}
      </main>

      {/* Clean Quiet Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 py-4 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>Core Learn Studio · កម្មវិធីសិក្សា និងប្រឡងឆ្លាតវៃ</span>
          <span>គណិតវិទ្យា · ភាសាខ្មែរ · វិទ្យាសាស្ត្រ · សិក្សាសង្គម</span>
        </div>
      </footer>
    </div>
  );
}
