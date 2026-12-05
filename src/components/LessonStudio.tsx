import React, { useState } from 'react';
import {
  Check,
  FileUp,
  Plus,
  Save,
  Sigma,
  Sparkles,
  Trash2,
  UserPlus,
  Users
} from 'lucide-react';
import type {
  AIOrganizeResult,
  ExamQuestion,
  LessonItem,
  QuestionType,
  StudentPublic,
  TeachingAidType,
  VideoPlatform
} from '../types';
import { MathKeyboard } from './MathKeyboard';
import { MathRichText } from './MathRichText';
import { detectVideoPlatform } from '../utils/videoEmbed';

interface LessonStudioProps {
  lessons: LessonItem[];
  students: StudentPublic[];
  onLessonSaved: (saved: LessonItem) => void;
  onLessonDeleted: (id: string) => void;
  onStudentsChanged: (next: StudentPublic[]) => void;
}

type StudioTab = 'manual' | 'ai-upload' | 'students';

const QUESTION_TYPE_OPTIONS: Array<{ value: QuestionType; label: string }> = [
  { value: 'MATH_FRACTION', label: 'គណិតវិទ្យា៖ ប្រភាគ (Fraction)' },
  { value: 'MATH_SYSTEM', label: 'គណិតវិទ្យា៖ ប្រព័ន្ធសមីការ (System)' },
  { value: 'MATH_EXPRESSION', label: 'គណិតវិទ្យា៖ ឫស / ស្វ័យគុណ / កន្សោម' },
  { value: 'MATH_STEP_BY_STEP', label: 'គណិតវិទ្យា៖ សរសេរដោះស្រាយតាមជំហាន (AI)' },
  { value: 'KHMER_DICTATION', label: 'ភាសាខ្មែរ៖ សរសេរតាមអាន (ស្ដាប់ + AI កែ)' },
  { value: 'KHMER_ESSAY', label: 'ភាសាខ្មែរ៖ សំណេរតែងសេចក្ដី (AI កែ)' },
  { value: 'KHMER_SKILL', label: 'ភាសាខ្មែរ៖ បំណិនភាសា (AI កែ)' },
  { value: 'LISTEN_ANSWER', label: 'ភាសាខ្មែរ៖ ស្ដាប់រួចឆ្លើយសំណួរ (AI កែ)' },
  { value: 'MCQ_TEXT', label: 'ពហុជ្រើសរើស (MCQ)' },
  { value: 'TRUE_FALSE', label: 'ត្រូវ ឬ ខុស (True / False)' },
  { value: 'FILL', label: 'បំពេញចន្លោះ (ប្រើ {{input1}})' },
  { value: 'MATCHING', label: 'ផ្គូផ្គងខ្សែ (Matching)' },
  { value: 'DRAG_DROP', label: 'រៀបពាក្យតាមលំដាប់ (Drag & Drop)' },
  { value: 'SHORT_ANSWER', label: 'សំណួរពិចារណា / សរសេរខ្លី (AI កែ)' }
];

function createEmptyLesson(): LessonItem {
  return {
    id: '',
    lesson: '',
    level: 'Level 1',
    subject: 'Mathematics',
    teacherName: 'លោកគ្រូ កែវ សំណាង',
    durationMinutes: 45,
    defaultTeachingAid: 'fraction',
    videos: [],
    lessonData: {
      title: '',
      objectives: '',
      content: '',
      formula_summary: '',
      examples: '',
      notes: '',
      common_errors: ''
    },
    flashcards: [],
    questions: [],
    updatedAt: new Date().toISOString()
  };
}

export const LessonStudio: React.FC<LessonStudioProps> = ({
  lessons,
  students,
  onLessonSaved,
  onLessonDeleted,
  onStudentsChanged
}) => {
  const [tab, setTab] = useState<StudioTab>('manual');
  const [draft, setDraft] = useState<LessonItem>(() =>
    lessons[0] ? structuredClone(lessons[0]) : createEmptyLesson()
  );
  const [activeMathTarget, setActiveMathTarget] = useState<
    null | 'formula_summary' | 'examples' | 'content'
  >(null);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // AI Upload state
  const [rawText, setRawText] = useState('');
  const [subjectHint, setSubjectHint] = useState('Mathematics');
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [uploadedMime, setUploadedMime] = useState('');
  const [uploadedBase64, setUploadedBase64] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<AIOrganizeResult | null>(null);

  // Student roster state
  const [newStuName, setNewStuName] = useState('');
  const [newStuGrade, setNewStuGrade] = useState('ថ្នាក់ទី ៩A');
  const [newStuPass, setNewStuPass] = useState('1234');
  const [stuLoading, setStuLoading] = useState(false);

  const handleSelectLessonToEdit = (id: string) => {
    setErrorMsg('');
    setStatusMsg('');
    if (!id) {
      setDraft(createEmptyLesson());
      return;
    }
    const found = lessons.find((l) => l.id === id);
    if (found) setDraft(structuredClone(found));
  };

  const handleSaveLesson = async () => {
    setErrorMsg('');
    setStatusMsg('');
    if (!draft.lesson.trim() || !draft.lessonData.title.trim()) {
      setErrorMsg('សូមបំពេញឈ្មោះមេរៀន និងចំណងជើងស្លាយមេរៀនជាមុនសិន។');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/lessons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft)
      });
      const data = (await res.json()) as { lesson?: LessonItem; error?: string };
      if (!res.ok || !data.lesson) {
        setErrorMsg(data.error || 'មិនអាចរក្សាទុកមេរៀនបានទេ។');
      } else {
        setDraft(structuredClone(data.lesson));
        onLessonSaved(data.lesson);
        setStatusMsg('បានរក្សាទុកមេរៀន និងវិញ្ញាសាប្រឡងដោយជោគជ័យ!');
        setTimeout(() => setStatusMsg(''), 3500);
      }
    } catch {
      setErrorMsg('មានបញ្ហាតភ្ជាប់ទៅ Server។');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteLesson = async () => {
    if (!draft.id) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/lessons/${encodeURIComponent(draft.id)}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        onLessonDeleted(draft.id);
        setDraft(createEmptyLesson());
        setStatusMsg('បានលុបមេរៀនចេញពីបញ្ជី។');
      }
    } finally {
      setSaving(false);
    }
  };

  const addQuestion = (type: QuestionType = 'MATH_FRACTION') => {
    const newQ: ExamQuestion = {
      id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      type,
      sectionTitle: QUESTION_TYPE_OPTIONS.find((o) => o.value === type)?.label || type,
      points:
        type === 'KHMER_ESSAY'
          ? 5
          : type === 'KHMER_DICTATION'
          ? 4
          : type.startsWith('MATH')
          ? 2
          : 2,
      title: '',
      text:
        type === 'MATH_FRACTION'
          ? 'គណនាប្រភាគ៖ $$\\frac{1}{2} + \\frac{1}{3}$$'
          : type === 'MATH_SYSTEM'
          ? 'ដោះស្រាយប្រព័ន្ធសមីការ៖ $$\\begin{cases} x + y = 5 \\\\ x - y = 1 \\end{cases}$$'
          : type === 'KHMER_DICTATION'
          ? 'ស្ដាប់អត្ថបទ រួចសរសេរតាមអានភាសាខ្មែរឱ្យត្រឹមត្រូវ៖'
          : type === 'KHMER_ESSAY'
          ? 'ប្រធានបទ៖ ចូរសរសេរតែងសេចក្ដីខ្លីអំពីសារៈសំខាន់នៃការរៀនសូត្រ។'
          : type === 'LISTEN_ANSWER'
          ? 'ស្ដាប់អត្ថបទ រួចឆ្លើយសំណួរ៖ តើអត្ថបទនិយាយអំពីអ្វី?'
          : type === 'FILL'
          ? 'បំពេញចន្លោះ៖ តម្លៃនៃ $2^3$ គឺ {{input1}}។'
          : '',
      options: type === 'MCQ_TEXT' ? ['ជម្រើស A', 'ជម្រើស B', 'ជម្រើស C', 'ជម្រើស D'] : undefined,
      matchingData:
        type === 'MATCHING'
          ? { left: ['ធាតុ ១', 'ធាតុ ២'], right: ['ចម្លើយ ១', 'ចម្លើយ ២'] }
          : undefined,
      matchingAnswer: type === 'MATCHING' ? { '0': 0, '1': 1 } : undefined,
      dragWords: type === 'DRAG_DROP' ? ['ខ្ញុំ', 'ខិតខំ', 'រៀនសូត្រ', 'រាល់ថ្ងៃ'] : undefined,
      speechText:
        type === 'KHMER_DICTATION'
          ? 'សិស្សានុសិស្សត្រូវខិតខំរៀនសូត្រ និងគោរពវិន័យសាលារៀនឱ្យបានខ្ជាប់ខ្ជួន។'
          : type === 'LISTEN_ANSWER' || type === 'LISTEN_WRITE'
          ? 'ព្រៃឈើមានសារៈសំខាន់ណាស់សម្រាប់រក្សាលំនឹងបរិស្ថាន និងជីវិតសត្វព្រៃ។'
          : undefined,
      dictationSegments:
        type === 'KHMER_DICTATION'
          ? ['សិស្សានុសិស្សត្រូវខិតខំរៀនសូត្រ', 'និងគោរពវិន័យសាលារៀនឱ្យបានខ្ជាប់ខ្ជួន។']
          : undefined,
      rubricHint:
        type === 'KHMER_ESSAY'
          ? 'ពិន្ទុគិតលើ៖ ខ្លឹមសារ · គ្រោងសេចក្ដី ៣ ផ្នែក · អក្ខរាវិរុទ្ធ និងវេយ្យាករណ៍'
          : undefined,
      correctAnswer:
        type === 'MATH_FRACTION'
          ? '\\frac{5}{6}|5/6'
          : type === 'MATH_SYSTEM'
          ? 'x=3, y=2|(3,2)'
          : type === 'KHMER_DICTATION'
          ? 'សិស្សានុសិស្សត្រូវខិតខំរៀនសូត្រ និងគោរពវិន័យសាលារៀនឱ្យបានខ្ជាប់ខ្ជួន។'
          : type === 'TRUE_FALSE'
          ? 'TRUE'
          : '',
      language: draft.subject === 'English' ? 'en-US' : 'km-KH',
      audioLanguage: draft.subject === 'English' ? 'en-US' : 'km-KH'
    };
    setDraft((prev) => ({ ...prev, questions: [...prev.questions, newQ] }));
  };

  const updateQuestion = (qId: string, patch: Partial<ExamQuestion>) => {
    setDraft((prev) => ({
      ...prev,
      questions: prev.questions.map((q) => (q.id === qId ? { ...q, ...patch } : q))
    }));
  };

  const removeQuestion = (qId: string) => {
    setDraft((prev) => ({
      ...prev,
      questions: prev.questions.filter((q) => q.id !== qId)
    }));
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setUploadedFileName(file.name);
    setUploadedMime(file.type || 'text/plain');

    const isTextLike =
      file.type.startsWith('text/') ||
      /\.(txt|md|csv|json)$/i.test(file.name);

    const reader = new FileReader();
    if (isTextLike) {
      reader.onload = () => {
        const text = typeof reader.result === 'string' ? reader.result : '';
        setRawText(text);
        setUploadedBase64('');
      };
      reader.readAsText(file);
    } else {
      // PDF or Image -> send base64 multimodal to Gemini
      reader.onload = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        const base64 = result.includes(',') ? result.split(',')[1] : result;
        setUploadedBase64(base64);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRunAiOrganize = async () => {
    setErrorMsg('');
    setAiResult(null);
    if (!rawText.trim() && !uploadedBase64) {
      setErrorMsg('សូមបញ្ចូលអត្ថបទមេរៀន ឬអាប់ឡូតឯកសារ (TXT, MD, PDF, រូបភាព) ជាមុនសិន។');
      return;
    }
    setAiLoading(true);
    try {
      const res = await fetch('/api/ai/organize-lesson', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rawText,
          fileName: uploadedFileName,
          mimeType: uploadedMime,
          fileBase64: uploadedBase64,
          subjectHint
        })
      });
      const data = (await res.json()) as AIOrganizeResult & { error?: string };
      if (!res.ok || !data.lesson) {
        setErrorMsg(data.error || 'Gemini AI មិនអាចវិភាគមេរៀនបានទេ។');
      } else {
        setAiResult(data);
      }
    } catch {
      setErrorMsg('មានបញ្ហាតភ្ជាប់ទៅ Server។');
    } finally {
      setAiLoading(false);
    }
  };

  const handleApplyAiToEditor = () => {
    if (!aiResult) return;
    setDraft({
      id: '',
      ...aiResult.lesson,
      videos: aiResult.lesson.videos || [],
      updatedAt: new Date().toISOString()
    });
    setTab('manual');
    setStatusMsg('បាននាំចូលមេរៀនពី AI រួចរាល់! អ្នកអាចពិនិត្យ កែប្រែ និងចុច «រក្សាទុកមេរៀន»។');
  };

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    if (!newStuName.trim() || newStuPass.trim().length < 2) {
      setErrorMsg('សូមបំពេញឈ្មោះសិស្ស និងលេខសម្ងាត់យ៉ាងតិច ២ តួអក្សរ។');
      return;
    }
    setStuLoading(true);
    try {
      const res = await fetch('/api/students', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newStuName.trim(),
          grade: newStuGrade.trim(),
          password: newStuPass.trim()
        })
      });
      const data = (await res.json()) as { student?: StudentPublic; error?: string };
      if (!res.ok || !data.student) {
        setErrorMsg(data.error || 'មិនអាចបន្ថែមសិស្សបានទេ។');
      } else {
        onStudentsChanged([...students, data.student]);
        setNewStuName('');
        setStatusMsg(`បានបន្ថែមសិស្ស ${data.student.name} ដោយជោគជ័យ!`);
      }
    } finally {
      setStuLoading(false);
    }
  };

  const handleDeleteStudent = async (id: string) => {
    const res = await fetch(`/api/students/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (res.ok) {
      onStudentsChanged(students.filter((s) => s.id !== id));
    }
  };

  return (
    <div className="space-y-6">
      {/* Studio Sub-Navigation */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            ស្ទូឌីយោគ្រប់គ្រងមេរៀន វិញ្ញាសា និង Gemini AI
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            បញ្ចូលមេរៀនដោយដៃផ្ទាល់ កែប្រែបានគ្រប់ពេល ឬអាប់ឡូតឯកសារឱ្យ AI ត្រួតពិនិត្យ និងរៀបចំស្វ័យប្រវត្តិ
          </p>
        </div>

        <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
          {[
            { id: 'manual' as const, label: 'បញ្ចូល & កែប្រែដោយដៃ' },
            { id: 'ai-upload' as const, label: 'អាប់ឡូត + AI រៀបចំ' },
            { id: 'students' as const, label: `បញ្ជីសិស្ស (${students.length})` }
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setErrorMsg('');
                setStatusMsg('');
              }}
              className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === item.id
                  ? 'bg-white dark:bg-slate-950 text-blue-700 dark:text-sky-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 px-4 py-3 text-sm font-medium text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 px-4 py-3 text-sm font-medium text-rose-700 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {/* TAB 1: MANUAL LESSON & EXAM EDITOR */}
      {tab === 'manual' && (
        <div className="space-y-6">
          {/* Selector bar */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                ជ្រើសរើសមេរៀនដើម្បីកែប្រែ៖
              </label>
              <select
                value={draft.id}
                onChange={(e) => handleSelectLessonToEdit(e.target.value)}
                className="flex-1 max-w-md rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
              >
                <option value="">+ បង្កើតមេរៀនថ្មីទាំងស្រុង</option>
                {lessons.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.lesson} ({l.level})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              {draft.id && (
                <button
                  type="button"
                  onClick={handleDeleteLesson}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-800 px-3.5 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>លុបមេរៀន</span>
                </button>
              )}
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveLesson}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 px-5 py-2 text-sm font-semibold text-white cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'កំពុងរក្សាទុក...' : 'រក្សាទុកមេរៀន'}</span>
              </button>
            </div>
          </div>

          {/* Basic Metadata */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              ១. ព័ត៌មានទូទៅរបស់មេរៀន
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  ឈ្មោះមេរៀន *
                </label>
                <input
                  type="text"
                  value={draft.lesson}
                  onChange={(e) => setDraft({ ...draft, lesson: e.target.value })}
                  placeholder="ឧ. មេរៀនទី៣៖ សមីការដឺក្រេទី២"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  កម្រិត / ថ្នាក់ *
                </label>
                <input
                  type="text"
                  value={draft.level}
                  onChange={(e) => setDraft({ ...draft, level: e.target.value })}
                  placeholder="ឧ. Level 1 (ថ្នាក់ទី ៩)"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  មុខវិជ្ជា
                </label>
                <select
                  value={draft.subject}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      subject: e.target.value as LessonItem['subject']
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
                >
                  <option value="Mathematics">គណិតវិទ្យា (ស្វ័យគុណ ឫស ប្រព័ន្ធសមីការ ប្រភាគ)</option>
                  <option value="Khmer">ភាសាខ្មែរ (សរសេរតាមអាន សំណេរ ស្ដាប់ បំណិន)</option>
                  <option value="Science">វិទ្យាសាស្ត្រ (រូបវិទ្យា គីមី ជីវវិទ្យា)</option>
                  <option value="SocialStudies">សិក្សាសង្គម (ប្រវត្តិ ភូមិ សីលធម៌-ពលរដ្ឋ)</option>
                  <option value="English">ភាសាអង់គ្លេស (English)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  គ្រូបង្រៀន
                </label>
                <input
                  type="text"
                  value={draft.teacherName}
                  onChange={(e) => setDraft({ ...draft, teacherName: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  រយៈពេលប្រឡង (នាទី)
                </label>
                <input
                  type="number"
                  min={5}
                  max={180}
                  value={draft.durationMinutes}
                  onChange={(e) =>
                    setDraft({ ...draft, durationMinutes: Number(e.target.value) || 45 })
                  }
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  សម្ភារៈឧបទេសលំនាំដើម
                </label>
                <select
                  value={draft.defaultTeachingAid}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      defaultTeachingAid: e.target.value as TeachingAidType
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
                >
                  <option value="fraction">ឧបករណ៍បង្ហាញប្រភាគ</option>
                  <option value="grapher">ក្រាបប្រព័ន្ធសមីការ</option>
                  <option value="flashcards">ប័ណ្ណពាក្យ និងរូបមន្ត</option>
                  <option value="whiteboard">ក្ដារខៀនពន្យល់</option>
                </select>
              </div>
            </div>
          </div>

          {/* Video Links inside Manual Editor */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                ២. វីដេអូពន្យល់ (YouTube · TikTok · Facebook)
              </h3>
              <button
                type="button"
                onClick={() =>
                  setDraft((prev) => ({
                    ...prev,
                    videos: [
                      ...prev.videos,
                      {
                        id: `vid-${Date.now()}`,
                        title: `វីដេអូទី ${prev.videos.length + 1}`,
                        url: '',
                        platform: 'youtube',
                        notes: ''
                      }
                    ]
                  }))
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>បន្ថែមវីដេអូ</span>
              </button>
            </div>

            {draft.videos.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                មិនទាន់មាន Link វីដេអូទេ។ អ្នកអាចបន្ថែមទីនេះ ឬកែប្រែនៅពេលក្រោយក្នុងផ្ទាំងវីដេអូ។
              </p>
            ) : (
              <div className="space-y-3">
                {draft.videos.map((v) => (
                  <div
                    key={v.id}
                    className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center rounded-xl border border-slate-200 dark:border-slate-800 p-3"
                  >
                    <input
                      type="text"
                      value={v.title}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          videos: prev.videos.map((x) =>
                            x.id === v.id ? { ...x, title: e.target.value } : x
                          )
                        }))
                      }
                      placeholder="ចំណងជើងវីដេអូ"
                      className="md:col-span-4 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                    />
                    <select
                      value={v.platform}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          videos: prev.videos.map((x) =>
                            x.id === v.id
                              ? { ...x, platform: e.target.value as VideoPlatform }
                              : x
                          )
                        }))
                      }
                      className="md:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
                    >
                      <option value="youtube">YouTube</option>
                      <option value="tiktok">TikTok</option>
                      <option value="facebook">Facebook</option>
                    </select>
                    <input
                      type="url"
                      value={v.url}
                      onChange={(e) => {
                        const url = e.target.value;
                        setDraft((prev) => ({
                          ...prev,
                          videos: prev.videos.map((x) =>
                            x.id === v.id
                              ? { ...x, url, platform: url ? detectVideoPlatform(url) : x.platform }
                              : x
                          )
                        }));
                      }}
                      placeholder="https://www.youtube.com/watch?v=... / TikTok / Facebook"
                      className="md:col-span-5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          videos: prev.videos.filter((x) => x.id !== v.id)
                        }))
                      }
                      className="md:col-span-1 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                    >
                      លុប
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Slide Content + Math Keyboard */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                ៣. ខ្លឹមសារស្លាយមេរៀន (គាំទ្ររូបមន្ត LaTeX $...$)
              </h3>
              <button
                type="button"
                onClick={() =>
                  setActiveMathTarget((curr) => (curr ? null : 'formula_summary'))
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 dark:border-sky-800 bg-blue-50 dark:bg-sky-950/40 px-3 py-1.5 text-xs font-semibold text-blue-700 dark:text-sky-300 cursor-pointer"
              >
                <Sigma className="w-4 h-4" />
                <span>{activeMathTarget ? 'លាក់ក្ដាររូបមន្ត' : 'បើកក្ដាររូបមន្តជំនួយ'}</span>
              </button>
            </div>

            {activeMathTarget && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>បញ្ចូលរូបមន្តចូលប្រអប់៖</span>
                  {(
                    [
                      { key: 'content', label: 'ខ្លឹមសារមេរៀន' },
                      { key: 'formula_summary', label: 'សង្ខេបរូបមន្ត' },
                      { key: 'examples', label: 'ឧទាហរណ៍' }
                    ] as const
                  ).map((target) => (
                    <button
                      key={target.key}
                      type="button"
                      onClick={() => setActiveMathTarget(target.key)}
                      className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                        activeMathTarget === target.key
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {target.label}
                    </button>
                  ))}
                </div>
                <MathKeyboard
                  compact
                  wrapInDollar
                  value={draft.lessonData[activeMathTarget]}
                  onChange={(next) =>
                    setDraft((prev) => ({
                      ...prev,
                      lessonData: { ...prev.lessonData, [activeMathTarget]: next }
                    }))
                  }
                />
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  ចំណងជើងស្លាយមេរៀន *
                </label>
                <input
                  type="text"
                  value={draft.lessonData.title}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      lessonData: { ...draft.lessonData, title: e.target.value }
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              {(
                [
                  { key: 'objectives', label: 'វត្ថុបំណងមេរៀន' },
                  { key: 'content', label: 'ខ្លឹមសារមេរៀន និងទ្រឹស្តី' },
                  { key: 'formula_summary', label: 'សង្ខេបរូបមន្ត' },
                  { key: 'examples', label: 'ឧទាហរណ៍ និងដំណោះស្រាយ' },
                  { key: 'notes', label: 'ចំណាំបន្ថែម' },
                  { key: 'common_errors', label: 'កំហុសឧស្សាហ៍ជួប' }
                ] as const
              ).map((field) => (
                <div key={field.key} className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {field.label}
                  </label>
                  <textarea
                    rows={4}
                    value={draft.lessonData[field.key]}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        lessonData: { ...draft.lessonData, [field.key]: e.target.value }
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
                  />
                  {draft.lessonData[field.key].includes('$') && (
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 p-2.5 text-xs">
                      <MathRichText text={draft.lessonData[field.key]} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Exam Questions Editor */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                ៤. វិញ្ញាសាប្រឡង ({draft.questions.length} សំណួរ)
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { type: 'MATH_FRACTION', label: '+ ប្រភាគ' },
                    { type: 'MATH_SYSTEM', label: '+ ប្រព័ន្ធសមីការ' },
                    { type: 'MATH_EXPRESSION', label: '+ ឫស/ស្វ័យគុណ' },
                    { type: 'KHMER_DICTATION', label: '+ សរសេរតាមអាន' },
                    { type: 'KHMER_ESSAY', label: '+ សំណេរ' },
                    { type: 'LISTEN_ANSWER', label: '+ ស្ដាប់ឆ្លើយ' },
                    { type: 'SHORT_ANSWER', label: '+ សំណួរពិចារណា' },
                    { type: 'MCQ_TEXT', label: '+ ពហុជ្រើសរើស' }
                  ] as const
                ).map((btn) => (
                  <button
                    key={btn.type}
                    type="button"
                    onClick={() => addQuestion(btn.type)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-blue-500 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer whitespace-nowrap"
                  >
                    {btn.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              {draft.questions.map((q, idx) => (
                <div
                  key={q.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-mono font-bold text-blue-700 dark:text-sky-400">
                      សំណួរទី {idx + 1}
                    </span>
                    <div className="flex items-center gap-2">
                      <select
                        value={q.type}
                        onChange={(e) =>
                          updateQuestion(q.id, { type: e.target.value as QuestionType })
                        }
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100"
                      >
                        {QUESTION_TYPE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={q.points}
                        onChange={(e) =>
                          updateQuestion(q.id, { points: Number(e.target.value) || 1 })
                        }
                        className="w-16 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs font-mono text-center text-slate-900 dark:text-slate-100"
                        title="ពិន្ទុ"
                      />
                      <button
                        type="button"
                        onClick={() => removeQuestion(q.id)}
                        className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                      >
                        លុប
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                        អត្ថបទសំណួរ (ប្រើ $...$ ឬ $$...$$ សម្រាប់រូបមន្ត)
                      </label>
                      <textarea
                        rows={2}
                        value={q.text}
                        onChange={(e) => updateQuestion(q.id, { text: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                        ចម្លើយត្រឹមត្រូវ (ប្រើ | ដើម្បីដាក់ចម្លើយសមមូលច្រើន)
                      </label>
                      <input
                        type="text"
                        value={q.correctAnswer}
                        onChange={(e) => updateQuestion(q.id, { correctAnswer: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>

                  {(q.type === 'KHMER_DICTATION' || q.type.startsWith('LISTEN')) && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                          អត្ថបទសម្រាប់ប្រព័ន្ធអានសំឡេង (Speech Text)
                        </label>
                        <textarea
                          rows={2}
                          value={q.speechText || ''}
                          onChange={(e) => updateQuestion(q.id, { speechText: e.target.value })}
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                        />
                      </div>
                      {q.type === 'KHMER_DICTATION' && (
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                            បែងចែកឃ្លាសរសេរតាមអាន (បំបែកដោយ |)
                          </label>
                          <textarea
                            rows={2}
                            value={(q.dictationSegments || []).join(' | ')}
                            onChange={(e) =>
                              updateQuestion(q.id, {
                                dictationSegments: e.target.value
                                  .split('|')
                                  .map((s) => s.trim())
                                  .filter(Boolean)
                              })
                            }
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {q.type === 'MCQ_TEXT' && (
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                        ជម្រើស (បំបែកដោយសញ្ញា | ឧ. $2^7$ | $2^8$ | $4^7$ | $2^1$)
                      </label>
                      <input
                        type="text"
                        value={(q.options || []).join(' | ')}
                        onChange={(e) =>
                          updateQuestion(q.id, {
                            options: e.target.value
                              .split('|')
                              .map((s) => s.trim())
                              .filter(Boolean)
                          })
                        }
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: AI UPLOAD & ORGANIZE */}
      {tab === 'ai-upload' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-blue-600 dark:text-sky-400" />
                <span>អាប់ឡូតឯកសារ ឱ្យ Gemini AI ត្រួតពិនិត្យ និងរៀបចំ</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                គាំទ្រឯកសារអត្ថបទ (.txt, .md, .csv, .json), ឯកសារ PDF, និងរូបភាពទំព័រសៀវភៅ/សន្លឹកលំហាត់ (.jpg, .png)។ AI នឹងកែអក្ខរាវិរុទ្ធ ផ្ទៀងផ្ទាត់រូបមន្តគណិតវិទ្យា និងបង្កើតស្លាយ + វិញ្ញាសាស្វ័យប្រវត្តិ។
              </p>
            </div>

            <label className="block rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500 dark:hover:border-sky-400 p-6 text-center cursor-pointer transition-colors">
              <input
                type="file"
                accept=".txt,.md,.csv,.json,.pdf,image/*"
                onChange={handleFileSelected}
                className="hidden"
              />
              <FileUp className="w-7 h-7 text-blue-600 dark:text-sky-400 mx-auto mb-2" />
              <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                {uploadedFileName || 'ចុចជ្រើសរើសឯកសារ ឬរូបភាពមេរៀន'}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                TXT · MD · PDF · PNG · JPG
              </div>
            </label>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                មុខវិជ្ជាគោលដៅ
              </label>
              <select
                value={subjectHint}
                onChange={(e) => setSubjectHint(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="Mathematics">គណិតវិទ្យា (ប្រភាគ, ឫស, ស្វ័យគុណ, ប្រព័ន្ធសមីការ)</option>
                <option value="Khmer">ភាសាខ្មែរ (សរសេរតាមអាន, សំណេរ, ស្ដាប់, បំណិន)</option>
                <option value="Science">វិទ្យាសាស្ត្រ (រូបវិទ្យា, គីមីវិទ្យា, ជីវវិទ្យា)</option>
                <option value="SocialStudies">សិក្សាសង្គម (ប្រវត្តិវិទ្យា, ភូមិវិទ្យា, សីលធម៌-ពលរដ្ឋ)</option>
                <option value="English">ភាសាអង់គ្លេស (English)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                ឬបិទភ្ជាប់ខ្លឹមសារមេរៀន / លំហាត់ផ្ទាល់នៅទីនេះ
              </label>
              <textarea
                rows={7}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="ឧ. មេរៀនសមីការដឺក្រេទី២ ax^2 + bx + c = 0, Delta = b^2 - 4ac, លំហាត់៖ ដោះស្រាយ x^2 - 5x + 6 = 0..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <button
              type="button"
              disabled={aiLoading}
              onClick={handleRunAiOrganize}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 px-5 py-3 text-sm font-bold text-white transition-colors cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>{aiLoading ? 'Gemini AI កំពុងត្រួតពិនិត្យ និងរៀបចំ...' : 'ឱ្យ AI ត្រួតពិនិត្យ និងរៀបចំមេរៀន'}</span>
            </button>
          </div>

          <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              លទ្ធផលត្រួតពិនិត្យ និងរៀបចំដោយ AI
            </h3>

            {!aiResult ? (
              <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                លទ្ធផលស្លាយមេរៀន របាយការណ៍កែតម្រូវ និងសំណួរប្រឡងដែល AI បានរៀបចំនឹងបង្ហាញនៅទីនេះ។
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 p-4 space-y-2">
                  <div className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                    របាយការណ៍ត្រួតពិនិត្យរបស់ AI
                  </div>
                  <p className="text-sm text-slate-800 dark:text-slate-200">
                    {aiResult.summaryReport}
                  </p>
                  {aiResult.correctionsMade.length > 0 && (
                    <ul className="list-disc pl-5 space-y-1 text-xs text-slate-700 dark:text-slate-300">
                      {aiResult.correctionsMade.map((c, i) => (
                        <li key={i}>{c}</li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2 text-sm">
                  <div className="font-bold text-slate-900 dark:text-white">
                    {aiResult.lesson.lesson} ({aiResult.lesson.level})
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Flashcards: {aiResult.lesson.flashcards.length} · សំណួរប្រឡង: {aiResult.lesson.questions.length}
                  </div>
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <MathRichText text={aiResult.lesson.lessonData.formula_summary || aiResult.lesson.lessonData.objectives} />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleApplyAiToEditor}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-3 text-sm font-bold text-white cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>បើកកែប្រែបន្ថែម និងរក្សាទុកចូលបញ្ជីមេរៀន</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: STUDENT ROSTER MANAGER */}
      {tab === 'students' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleAddStudent}
            className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4"
          >
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-blue-600 dark:text-sky-400" />
              <span>បន្ថែមសិស្សថ្មី</span>
            </h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  ឈ្មោះសិស្ស
                </label>
                <input
                  type="text"
                  value={newStuName}
                  onChange={(e) => setNewStuName(e.target.value)}
                  placeholder="ឧ. វណ្ណា សុខា"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  ថ្នាក់
                </label>
                <input
                  type="text"
                  value={newStuGrade}
                  onChange={(e) => setNewStuGrade(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  លេខសម្ងាត់ប្រឡង
                </label>
                <input
                  type="text"
                  value={newStuPass}
                  onChange={(e) => setNewStuPass(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={stuLoading}
              className="w-full rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 px-4 py-2.5 text-sm font-semibold text-white cursor-pointer"
            >
              {stuLoading ? 'កំពុងបន្ថែម...' : 'បន្ថែមសិស្ស'}
            </button>
          </form>

          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-3">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-600 dark:text-sky-400" />
              <span>បញ្ជីសិស្សសរុប ({students.length})</span>
            </h3>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {students.map((s) => (
                <div key={s.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {s.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{s.grade}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteStudent(s.id)}
                    className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                  >
                    ដកចេញ
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
