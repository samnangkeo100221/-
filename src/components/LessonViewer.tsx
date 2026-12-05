import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Film,
  Layers,
  Minus,
  Plus,
  Presentation,
  Volume2
} from 'lucide-react';
import type { LessonItem } from '../types';
import { SUBJECT_LABELS } from '../types';
import { MathRichText } from './MathRichText';
import { TeachingAids } from './TeachingAids';
import { VideoHub } from './VideoHub';
import { playUiSound, speakText } from '../utils/audio';

interface LessonViewerProps {
  lesson: LessonItem;
  onLessonUpdated: (updated: LessonItem) => void;
  onStartExamClick: () => void;
}

type ViewMode = 'slides' | 'videos' | 'aids' | 'overview';

interface SlideItem {
  id: string;
  step: string;
  title: string;
  content: string;
  tone: 'default' | 'formula' | 'example' | 'error';
}

export const LessonViewer: React.FC<LessonViewerProps> = ({
  lesson,
  onLessonUpdated,
  onStartExamClick
}) => {
  const [viewMode, setViewMode] = useState<ViewMode>('slides');
  const [slideIndex, setSlideIndex] = useState(0);
  const [fontScale, setFontScale] = useState<'base' | 'lg' | 'xl'>('base');

  const slides: SlideItem[] = useMemo(() => {
    const d = lesson.lessonData;
    const raw: SlideItem[] = [
      { id: 'obj', step: '01', title: 'វត្ថុបំណងមេរៀន', content: d.objectives, tone: 'default' },
      { id: 'content', step: '02', title: 'ខ្លឹមសារមេរៀន និងទ្រឹស្តី', content: d.content, tone: 'default' },
      { id: 'formula', step: '03', title: 'សង្ខេបរូបមន្តសំខាន់ៗ', content: d.formula_summary, tone: 'formula' },
      { id: 'examples', step: '04', title: 'ឧទាហរណ៍ និងដំណោះស្រាយ', content: d.examples, tone: 'example' },
      { id: 'notes', step: '05', title: 'ចំណាំបន្ថែម', content: d.notes, tone: 'default' },
      { id: 'errors', step: '06', title: 'កំហុសឧស្សាហ៍ជួប និងការកែតម្រូវ', content: d.common_errors, tone: 'error' }
    ];
    return raw.filter((s) => s.content && s.content.trim().length > 0);
  }, [lesson.lessonData]);

  useEffect(() => {
    setSlideIndex(0);
  }, [lesson.id]);

  useEffect(() => {
    if (viewMode !== 'slides') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowRight') {
        setSlideIndex((i) => Math.min(slides.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        setSlideIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [viewMode, slides.length]);

  const currentSlide = slides[slideIndex] || slides[0];
  const scaleClass =
    fontScale === 'xl' ? 'text-xl sm:text-2xl' : fontScale === 'lg' ? 'text-lg sm:text-xl' : 'text-base sm:text-lg';

  const toneSurface = (tone: SlideItem['tone']) => {
    if (tone === 'formula') {
      return 'bg-amber-50/70 dark:bg-amber-950/25 border-amber-200 dark:border-amber-800/60';
    }
    if (tone === 'example') {
      return 'bg-emerald-50/70 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-800/60';
    }
    if (tone === 'error') {
      return 'bg-rose-50/70 dark:bg-rose-950/25 border-rose-200 dark:border-rose-800/60';
    }
    return 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800';
  };

  return (
    <div className="space-y-6">
      {/* Lesson Header + Sub-Navigation */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2">
              <span>{SUBJECT_LABELS[lesson.subject] || lesson.subject}</span>
              <span aria-hidden="true">·</span>
              <span>{lesson.level}</span>
              <span aria-hidden="true">·</span>
              <span>{lesson.teacherName}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{lesson.questions.length} សំណួរប្រឡង</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              {lesson.lessonData.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onStartExamClick}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>ចូលប្រឡងមេរៀននេះ</span>
          </button>
        </div>

        {/* Mode Segmented Control */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90">
            {[
              { id: 'slides' as const, label: 'Slide មេរៀន', icon: Presentation },
              { id: 'videos' as const, label: `វីដេអូ (${lesson.videos.length})`, icon: Film },
              { id: 'aids' as const, label: 'សម្ភារៈឧបទេស', icon: Layers },
              { id: 'overview' as const, label: 'មេរៀនពេញ', icon: BookOpen }
            ].map((tab) => {
              const Icon = tab.icon;
              const active = viewMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    playUiSound('click');
                    setViewMode(tab.id);
                  }}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-slate-950 text-blue-700 dark:text-sky-400 shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {(viewMode === 'slides' || viewMode === 'overview') && (
            <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
              <span>ទំហំអក្សរ៖</span>
              <button
                type="button"
                aria-label="បង្រួមអក្សរ"
                onClick={() => setFontScale((s) => (s === 'xl' ? 'lg' : 'base'))}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="ពង្រីកអក្សរ"
                onClick={() => setFontScale((s) => (s === 'base' ? 'lg' : 'xl'))}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mode 1: Interactive Slide Deck */}
      {viewMode === 'slides' && currentSlide && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Slide Navigation List */}
          <aside className="lg:col-span-3 space-y-2">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-1">
              មាតិកាស្លាយ ({slideIndex + 1}/{slides.length})
            </div>
            {slides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  playUiSound('click');
                  setSlideIndex(idx);
                }}
                className={`w-full text-left rounded-xl border px-3.5 py-3 transition-all cursor-pointer flex items-center gap-3 ${
                  idx === slideIndex
                    ? 'border-blue-600 dark:border-sky-400 bg-blue-50/80 dark:bg-sky-950/40 text-blue-800 dark:text-sky-300'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <span className="text-xs font-mono tabular-nums opacity-60">{s.step}</span>
                <span className="text-sm font-semibold truncate">{s.title}</span>
              </button>
            ))}
          </aside>

          {/* Active Presentation Slide Stage */}
          <div className="lg:col-span-9 space-y-4">
            <div
              className={`rounded-2xl border p-6 sm:p-8 min-h-[380px] flex flex-col justify-between transition-colors ${toneSurface(
                currentSlide.tone
              )}`}
            >
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200/70 dark:border-slate-700/70">
                  <div>
                    <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      ស្លាយទី {currentSlide.step} / 0{slides.length}
                    </div>
                    <h3 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
                      {currentSlide.title}
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={() => speakText(`${currentSlide.title}. ${currentSlide.content}`, 'km-KH')}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-blue-700 dark:text-sky-400 hover:bg-blue-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>ស្ដាប់ការអាន</span>
                  </button>
                </div>

                <div className={`text-slate-800 dark:text-slate-100 ${scaleClass}`}>
                  <MathRichText text={currentSlide.content} />
                </div>
              </div>

              {/* Slide Progress & Controls */}
              <div className="mt-8 pt-4 border-t border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between gap-4">
                <button
                  type="button"
                  disabled={slideIndex === 0}
                  onClick={() => {
                    playUiSound('click');
                    setSlideIndex((i) => Math.max(0, i - 1));
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>ស្លាយមុន</span>
                </button>

                <div className="flex-1 max-w-xs h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-blue-600 dark:bg-sky-400 transition-all duration-200"
                    style={{ width: `${((slideIndex + 1) / slides.length) * 100}%` }}
                  />
                </div>

                <button
                  type="button"
                  disabled={slideIndex === slides.length - 1}
                  onClick={() => {
                    playUiSound('click');
                    setSlideIndex((i) => Math.min(slides.length - 1, i + 1));
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-40 px-4 py-2 text-sm font-semibold text-white cursor-pointer"
                >
                  <span>ស្លាយបន្ទាប់</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mode 2: Multi-Platform Video Hub */}
      {viewMode === 'videos' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
          <VideoHub lesson={lesson} onLessonUpdated={onLessonUpdated} />
        </div>
      )}

      {/* Mode 3: Interactive Teaching Aids */}
      {viewMode === 'aids' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
          <TeachingAids defaultAid={lesson.defaultTeachingAid} flashcards={lesson.flashcards} />
        </div>
      )}

      {/* Mode 4: Full Reading Overview */}
      {viewMode === 'overview' && (
        <div className="space-y-5">
          {slides.map((s) => (
            <section
              key={s.id}
              className={`rounded-2xl border p-6 space-y-3 ${toneSurface(s.tone)}`}
            >
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200/70 dark:border-slate-700/70">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  {s.step}. {s.title}
                </h3>
                <button
                  type="button"
                  onClick={() => speakText(`${s.title}. ${s.content}`, 'km-KH')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-sky-400 hover:underline cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>ស្ដាប់</span>
                </button>
              </div>
              <div className={`text-slate-800 dark:text-slate-100 ${scaleClass}`}>
                <MathRichText text={s.content} />
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};
