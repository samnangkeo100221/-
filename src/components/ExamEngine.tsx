import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Headphones,
  KeyRound,
  PenTool,
  RotateCcw,
  Send,
  Sigma,
  Sparkles,
  Trophy,
  User,
  Volume2,
  XCircle
} from 'lucide-react';
import type { ExamQuestion, ExamRecord, LessonItem, QuestionReview, StudentPublic } from '../types';
import { SUBJECT_LABELS } from '../types';
import { MathFormulaPreview, MathRichText } from './MathRichText';
import { MathKeyboard } from './MathKeyboard';
import { MathScratchpad } from './MathScratchpad';
import { playUiSound, speakText, stopSpeech } from '../utils/audio';

interface ExamEngineProps {
  lesson: LessonItem;
  students: StudentPublic[];
  onRecordSaved: (record: ExamRecord) => void;
  onBackToLesson: () => void;
}

const MATCH_COLORS = ['#2563eb', '#059669', '#d97706', '#dc2626', '#7c3aed', '#0891b2'];

function shuffleList<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function normalizeMathOrText(val: string): string {
  return String(val || '')
    .trim()
    .toLowerCase()
    .replace(/\$+/g, '')
    .replace(/\\left|\\right/g, '')
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '$1/$2')
    .replace(/\\sqrt\{([^}]+)\}/g, 'sqrt($1)')
    .replace(/\s+/g, '');
}

interface MatchingCardProps {
  question: ExamQuestion;
  value: Record<number, number>;
  disabled: boolean;
  onChange: (next: Record<number, number>) => void;
}

const MatchingQuestionCard: React.FC<MatchingCardProps> = ({
  question,
  value,
  disabled,
  onChange
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const leftRefs = useRef<Record<number, HTMLButtonElement | null>>({});
  const rightRefs = useRef<Record<number, HTMLButtonElement | null>>({});
  const [selectedLeft, setSelectedLeft] = useState<number | null>(null);
  const [lines, setLines] = useState<
    Array<{ x1: number; y1: number; x2: number; y2: number; color: string }>
  >([]);

  const shuffledRight = useMemo(() => {
    const rights = question.matchingData?.right || [];
    return shuffleList(rights.map((text, origIdx) => ({ text, origIdx })));
  }, [question.id, question.matchingData]);

  const recomputeLines = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const cRect = container.getBoundingClientRect();
    const nextLines: Array<{ x1: number; y1: number; x2: number; y2: number; color: string }> = [];

    Object.entries(value).forEach(([lIdxStr, origRightIdx]) => {
      const lIdx = Number(lIdxStr);
      const displayRIdx = shuffledRight.findIndex((r) => r.origIdx === origRightIdx);
      const lEl = leftRefs.current[lIdx];
      const rEl = rightRefs.current[displayRIdx];
      if (!lEl || !rEl) return;
      const lr = lEl.getBoundingClientRect();
      const rr = rEl.getBoundingClientRect();
      nextLines.push({
        x1: lr.right - cRect.left,
        y1: lr.top + lr.height / 2 - cRect.top,
        x2: rr.left - cRect.left,
        y2: rr.top + rr.height / 2 - cRect.top,
        color: MATCH_COLORS[lIdx % MATCH_COLORS.length]
      });
    });

    setLines(nextLines);
  }, [value, shuffledRight]);

  useEffect(() => {
    recomputeLines();
    const ro = new ResizeObserver(recomputeLines);
    if (containerRef.current) ro.observe(containerRef.current);
    window.addEventListener('resize', recomputeLines);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', recomputeLines);
    };
  }, [recomputeLines]);

  const leftList = question.matchingData?.left || [];

  const handleRightClick = (origRightIdx: number, text: string) => {
    if (disabled) return;
    speakText(text, question.language);
    if (selectedLeft === null) return;
    playUiSound('click');
    const next = { ...value };
    Object.keys(next).forEach((k) => {
      if (next[Number(k)] === origRightIdx) {
        delete next[Number(k)];
      }
    });
    next[selectedLeft] = origRightIdx;
    onChange(next);
    setSelectedLeft(null);
  };

  return (
    <div ref={containerRef} className="relative mt-3">
      <svg className="pointer-events-none absolute inset-0 w-full h-full overflow-visible z-10">
        {lines.map((ln, idx) => {
          const midX = (ln.x1 + ln.x2) / 2;
          const path = `M ${ln.x1} ${ln.y1} C ${midX} ${ln.y1}, ${midX} ${ln.y2}, ${ln.x2} ${ln.y2}`;
          return (
            <g key={idx}>
              <path d={path} fill="none" stroke={ln.color} strokeWidth={2.5} strokeLinecap="round" />
              <circle cx={ln.x1} cy={ln.y1} r={3.5} fill={ln.color} />
              <circle cx={ln.x2} cy={ln.y2} r={4} fill={ln.color} />
            </g>
          );
        })}
      </svg>

      <div className="grid grid-cols-2 gap-8 sm:gap-16 relative z-20">
        <div className="space-y-2.5">
          {leftList.map((txt, lIdx) => {
            const isSelected = selectedLeft === lIdx;
            const isPaired = value[lIdx] !== undefined;
            const pairColor = MATCH_COLORS[lIdx % MATCH_COLORS.length];
            return (
              <button
                key={lIdx}
                ref={(el) => {
                  leftRefs.current[lIdx] = el;
                }}
                type="button"
                disabled={disabled}
                onClick={() => {
                  playUiSound('click');
                  speakText(txt, question.language);
                  setSelectedLeft(lIdx);
                }}
                style={isPaired ? { borderColor: pairColor } : undefined}
                className={`w-full min-h-[48px] text-left rounded-xl border-2 px-3.5 py-2.5 text-sm sm:text-base font-semibold transition-all cursor-pointer flex items-center gap-2 ${
                  isSelected
                    ? 'border-blue-600 bg-blue-50 dark:bg-sky-950/50 text-blue-900 dark:text-sky-100'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 hover:border-blue-400'
                }`}
              >
                <span className="font-mono text-xs text-slate-400">{lIdx + 1}.</span>
                <MathRichText text={txt} className="!space-y-0" />
              </button>
            );
          })}
        </div>

        <div className="space-y-2.5">
          {shuffledRight.map((item, displayIdx) => {
            const pairedEntry = Object.entries(value).find(([, r]) => r === item.origIdx);
            const pairColor = pairedEntry
              ? MATCH_COLORS[Number(pairedEntry[0]) % MATCH_COLORS.length]
              : undefined;
            return (
              <button
                key={item.origIdx}
                ref={(el) => {
                  rightRefs.current[displayIdx] = el;
                }}
                type="button"
                disabled={disabled}
                onClick={() => handleRightClick(item.origIdx, item.text)}
                style={pairColor ? { borderColor: pairColor } : undefined}
                className="w-full min-h-[48px] text-left rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 hover:border-blue-400 transition-all cursor-pointer flex items-center gap-2"
              >
                <span className="font-mono text-xs text-slate-400">
                  {String.fromCharCode(65 + displayIdx)}.
                </span>
                <MathRichText text={item.text} className="!space-y-0" />
              </button>
            );
          })}
        </div>
      </div>

      {!disabled && (
        <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">
          ចុចធាតុខាងឆ្វេង រួចចុចធាតុខាងស្ដាំដើម្បីភ្ជាប់ខ្សែផ្គូផ្គង។
        </p>
      )}
    </div>
  );
};

export const ExamEngine: React.FC<ExamEngineProps> = ({
  lesson,
  students,
  onRecordSaved,
  onBackToLesson
}) => {
  // Auth / Setup state
  const [selectedStudent, setSelectedStudent] = useState(students[0]?.name || '');
  const [password, setPassword] = useState('1234');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  // Active exam state
  const [examStarted, setExamStarted] = useState(false);
  const [activeStudent, setActiveStudent] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(lesson.durationMinutes * 60);
  const [initialDuration, setInitialDuration] = useState(lesson.durationMinutes * 60);

  // Shuffled question order & options per session
  const [orderedQuestions, setOrderedQuestions] = useState<ExamQuestion[]>([]);
  const [shuffledOptionsMap, setShuffledOptionsMap] = useState<Record<string, string[]>>({});
  const [dragPools, setDragPools] = useState<Record<string, Array<{ uid: string; word: string }>>>(
    {}
  );

  // Answers state
  const [textAnswers, setTextAnswers] = useState<Record<string, string>>({});
  const [fillAnswers, setFillAnswers] = useState<Record<string, Record<number, string>>>({});
  const [matchAnswers, setMatchAnswers] = useState<Record<string, Record<number, number>>>({});
  const [dragSelected, setDragSelected] = useState<
    Record<string, Array<{ uid: string; word: string }>>
  >({});
  const [fractionAnswers, setFractionAnswers] = useState<
    Record<string, { num: string; den: string }>
  >({});
  const [systemAnswers, setSystemAnswers] = useState<Record<string, { x: string; y: string }>>({});
  const [handwritingAnswers, setHandwritingAnswers] = useState<Record<string, string>>({});

  // UI Helpers for Math Keyboard, Handwriting Pad, and Dictation
  const [openKeyboardId, setOpenKeyboardId] = useState<string | null>(null);
  const [openScratchpadId, setOpenScratchpadId] = useState<string | null>(null);
  const [dictationSlow, setDictationSlow] = useState<Record<string, boolean>>({});
  const [listenCounts, setListenCounts] = useState<Record<string, number>>({});

  // Submission / Grading state
  const [submitting, setSubmitting] = useState(false);
  const [gradingStage, setGradingStage] = useState('');
  const [submittedRecord, setSubmittedRecord] = useState<ExamRecord | null>(null);

  useEffect(() => {
    if (!selectedStudent && students[0]) {
      setSelectedStudent(students[0].name);
    }
  }, [students, selectedStudent]);

  // Countdown timer
  useEffect(() => {
    if (!examStarted || submittedRecord) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [examStarted, submittedRecord]);

  const startSession = (studentName: string) => {
    const qs = [...lesson.questions];
    const optMap: Record<string, string[]> = {};
    const dPools: Record<string, Array<{ uid: string; word: string }>> = {};

    qs.forEach((q) => {
      if (q.options && q.options.length > 0) {
        optMap[q.id] = shuffleList(q.options);
      } else if (q.type === 'TRUE_FALSE') {
        optMap[q.id] = ['TRUE', 'FALSE'];
      }
      if (q.type === 'DRAG_DROP' || q.type === 'DRAG_ANSWER') {
        const rawWords =
          q.dragWords && q.dragWords.length > 0
            ? q.dragWords
            : q.correctAnswer.split(/\s+/).filter(Boolean);
        dPools[q.id] = shuffleList(
          rawWords.map((word, idx) => ({ uid: `${q.id}-w-${idx}`, word }))
        );
      }
    });

    const dur = Math.max(5, lesson.durationMinutes) * 60;
    setOrderedQuestions(qs);
    setShuffledOptionsMap(optMap);
    setDragPools(dPools);
    setTextAnswers({});
    setFillAnswers({});
    setMatchAnswers({});
    setDragSelected({});
    setFractionAnswers({});
    setSystemAnswers({});
    setHandwritingAnswers({});
    setOpenKeyboardId(null);
    setOpenScratchpadId(null);
    setListenCounts({});
    setSubmittedRecord(null);
    setInitialDuration(dur);
    setSecondsLeft(dur);
    setActiveStudent(studentName);
    setExamStarted(true);
    playUiSound('click');
  };

  const handleLoginAndStart = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    if (!selectedStudent || !password.trim()) {
      setLoginError('សូមជ្រើសរើសឈ្មោះសិស្ស និងបញ្ចូលលេខសម្ងាត់។');
      return;
    }
    if (lesson.questions.length === 0) {
      setLoginError('មេរៀននេះមិនទាន់មានសំណួរប្រឡងទេ។ សូមបន្ថែមក្នុងផ្ទាំង «បង្កើត & AI»។');
      return;
    }
    setLoggingIn(true);
    try {
      const res = await fetch('/api/auth/student-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentName: selectedStudent, password })
      });
      const data = (await res.json()) as { success?: boolean; message?: string };
      if (!res.ok || !data.success) {
        setLoginError(data.message || 'ការផ្ទៀងផ្ទាត់បរាជ័យ។');
        return;
      }
      startSession(selectedStudent);
    } catch {
      setLoginError('មិនអាចតភ្ជាប់ទៅ Server បានទេ។');
    } finally {
      setLoggingIn(false);
    }
  };

  const getRawAnswerForQuestion = (q: ExamQuestion): string => {
    if (q.type === 'FILL') {
      const map = fillAnswers[q.id] || {};
      const keys = Object.keys(map)
        .map(Number)
        .sort((a, b) => a - b);
      return keys.map((k) => (map[k] || '').trim()).join('|');
    }
    if (q.type === 'MATCHING') {
      const map = matchAnswers[q.id] || {};
      const left = q.matchingData?.left || [];
      const right = q.matchingData?.right || [];
      return Object.entries(map)
        .map(([lIdx, rIdx]) => `${left[Number(lIdx)] || lIdx} → ${right[rIdx] || rIdx}`)
        .join(' ; ');
    }
    if (q.type === 'DRAG_DROP' || q.type === 'DRAG_ANSWER') {
      return (dragSelected[q.id] || []).map((w) => w.word).join(' ');
    }
    if (q.type === 'MATH_FRACTION') {
      const custom = (textAnswers[q.id] || '').trim();
      if (custom) return custom;
      const fr = fractionAnswers[q.id];
      if (fr && (fr.num.trim() || fr.den.trim())) {
        return `\\frac{${fr.num.trim()}}{${fr.den.trim()}}`;
      }
      return '';
    }
    if (q.type === 'MATH_SYSTEM') {
      const custom = (textAnswers[q.id] || '').trim();
      if (custom) return custom;
      const sys = systemAnswers[q.id];
      if (sys && (sys.x.trim() || sys.y.trim())) {
        return `x=${sys.x.trim()}, y=${sys.y.trim()}`;
      }
      return '';
    }
    return (textAnswers[q.id] || '').trim();
  };

  const hasAnswerForQuestion = (q: ExamQuestion): boolean => {
    if (getRawAnswerForQuestion(q).trim() !== '') return true;
    return Boolean(handwritingAnswers[q.id]);
  };

  const answeredCount = useMemo(() => {
    return orderedQuestions.filter((q) => hasAnswerForQuestion(q)).length;
  }, [
    orderedQuestions,
    textAnswers,
    fillAnswers,
    matchAnswers,
    dragSelected,
    fractionAnswers,
    systemAnswers,
    handwritingAnswers
  ]);

  const handleSpeakDictation = (qId: string, text: string, lang?: string) => {
    const isSlow = dictationSlow[qId] ?? true;
    setListenCounts((prev) => ({ ...prev, [qId]: (prev[qId] || 0) + 1 }));
    speakText(text, lang || 'km-KH', { slow: isSlow });
  };

  const handleSubmitExam = async () => {
    if (submitting || submittedRecord) return;
    stopSpeech();
    setSubmitting(true);
    setGradingStage('កំពុងពិនិត្យចម្លើយ...');

    const aiQueue: Array<{
      id: string;
      type: string;
      subject: string;
      question: string;
      studentAnswer: string;
      correctAnswer: string;
      rubricHint?: string;
      handwritingBase64?: string;
    }> = [];

    const interim = orderedQuestions.map((q) => {
      const pts = Number.isFinite(q.points) && q.points > 0 ? q.points : 1;
      const studentAns = getRawAnswerForQuestion(q);
      const normStudent = normalizeMathOrText(studentAns);
      const hwDataUrl = handwritingAnswers[q.id] || '';
      const hwBase64 = hwDataUrl.includes(',') ? hwDataUrl.split(',')[1] : '';
      const hasAnyInput = Boolean(normStudent || hwBase64);

      let score = 0;
      let isCorrect = false;
      let needsAi = false;

      if (!hasAnyInput) {
        score = 0;
        isCorrect = false;
      } else if (
        q.type === 'MCQ_TEXT' ||
        q.type === 'MCQ_IMAGE' ||
        q.type === 'MCQ_AUDIO' ||
        q.type === 'TRUE_FALSE' ||
        q.type === 'READING'
      ) {
        const accepted = q.correctAnswer.split('|').map(normalizeMathOrText).filter(Boolean);
        isCorrect = accepted.includes(normStudent);
        score = isCorrect ? pts : 0;
      } else if (q.type === 'MATCHING') {
        const expected = q.matchingAnswer || {};
        const totalPairs = Object.keys(expected).length;
        const userMap = matchAnswers[q.id] || {};
        let correctPairs = 0;
        Object.entries(expected).forEach(([lIdx, rIdx]) => {
          if (userMap[Number(lIdx)] === Number(rIdx)) correctPairs++;
        });
        score = totalPairs > 0 ? Math.round((correctPairs / totalPairs) * pts * 100) / 100 : 0;
        isCorrect = totalPairs > 0 && correctPairs === totalPairs;
      } else if (q.type === 'FILL') {
        const blanks = q.correctAnswer.split('|').map((b) =>
          b.split('||').map(normalizeMathOrText)
        );
        const userMap = fillAnswers[q.id] || {};
        let matched = 0;
        blanks.forEach((opts, idx) => {
          const val = normalizeMathOrText(userMap[idx + 1] || '');
          if (val && opts.includes(val)) matched++;
        });
        score = blanks.length > 0 ? Math.round((matched / blanks.length) * pts * 100) / 100 : 0;
        isCorrect = blanks.length > 0 && matched === blanks.length;
        if (!isCorrect && normStudent) needsAi = true;
      } else if (
        q.type === 'MATH_FRACTION' ||
        q.type === 'MATH_EXPRESSION' ||
        q.type === 'MATH_SYSTEM'
      ) {
        const accepted = q.correctAnswer.split('|').map(normalizeMathOrText).filter(Boolean);
        const sysVal = systemAnswers[q.id];
        const altTuple =
          q.type === 'MATH_SYSTEM' && sysVal
            ? normalizeMathOrText(`(${sysVal.x},${sysVal.y})`)
            : '';
        if (normStudent && (accepted.includes(normStudent) || (altTuple && accepted.includes(altTuple)))) {
          score = pts;
          isCorrect = true;
        } else {
          needsAi = true;
        }
      } else if (
        q.type === 'MATH_STEP_BY_STEP' ||
        q.type === 'SHORT_ANSWER' ||
        q.type === 'KHMER_DICTATION' ||
        q.type === 'KHMER_ESSAY' ||
        q.type === 'KHMER_SKILL' ||
        q.type === 'LISTEN_ANSWER'
      ) {
        const accepted = q.correctAnswer.split('|').map(normalizeMathOrText).filter(Boolean);
        if (q.type === 'KHMER_DICTATION' && normStudent && accepted.includes(normStudent)) {
          score = pts;
          isCorrect = true;
        } else {
          needsAi = true;
        }
      } else {
        const accepted = q.correctAnswer.split('|').map(normalizeMathOrText).filter(Boolean);
        if (accepted.includes(normStudent)) {
          score = pts;
          isCorrect = true;
        } else {
          needsAi = true;
        }
      }

      if (needsAi) {
        aiQueue.push({
          id: q.id,
          type: q.type,
          subject: lesson.subject,
          question: `${q.title || ''} ${q.text}`.trim(),
          studentAnswer: studentAns || (hwBase64 ? '(សិស្សបានសរសេរដោយដៃលើក្ដារគណិតវិទ្យា — សូមមើលរូបភាព)' : ''),
          correctAnswer: q.correctAnswer,
          rubricHint: q.rubricHint,
          handwritingBase64: hwBase64 || undefined
        });
      }

      return { q, pts, studentAns, hasHandwriting: Boolean(hwBase64), score, isCorrect, needsAi };
    });

    const aiResultMap: Record<string, { scorePercent: number; reason: string }> = {};
    if (aiQueue.length > 0) {
      setGradingStage('Gemini AI កំពុងពិនិត្យចម្លើយគណិតវិទ្យា សរសេរតាមអាន សំណេរ និងវិភាគ...');
      try {
        const res = await fetch('/api/ai/grade', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items: aiQueue })
        });
        if (res.ok) {
          const data = (await res.json()) as {
            results?: Array<{ id: string; scorePercent: number; reason: string }>;
          };
          (data.results || []).forEach((r) => {
            aiResultMap[r.id] = { scorePercent: r.scorePercent, reason: r.reason };
          });
        }
      } catch {
        // Proceed with deterministic scores if AI unreachable
      }
    }

    let totalScore = 0;
    let totalPoints = 0;

    const reviews: QuestionReview[] = interim.map((item) => {
      totalPoints += item.pts;
      let qScore = item.score;
      let correct = item.isCorrect;
      let aiEvaluated = false;
      let aiReason = '';

      if (item.needsAi && aiResultMap[item.q.id]) {
        const aiRes = aiResultMap[item.q.id];
        aiEvaluated = true;
        aiReason = aiRes.reason;
        const pct = Math.max(0, Math.min(100, Number(aiRes.scorePercent) || 0));
        qScore = Math.round((pct / 100) * item.pts * 100) / 100;
        correct = pct >= 80;
      }

      totalScore += qScore;
      return {
        id: item.q.id,
        type: item.q.type,
        questionTitle: item.q.title,
        questionText: item.q.text,
        points: item.pts,
        questionScore: Math.round(qScore * 100) / 100,
        correct,
        studentAnswer:
          item.studentAns || (item.hasHandwriting ? '[បានសរសេរលើក្ដារគណិតវិទ្យាដោយដៃ]' : ''),
        hasHandwriting: item.hasHandwriting,
        correctAnswer: item.q.correctAnswer,
        aiEvaluated,
        aiReason
      };
    });

    totalScore = Math.round(totalScore * 100) / 100;
    const percentage = totalPoints > 0 ? Math.round((totalScore / totalPoints) * 100) : 0;
    const timeSpentSeconds = Math.max(0, initialDuration - secondsLeft);

    const payload = {
      lessonId: lesson.id,
      lesson: lesson.lesson,
      level: lesson.level,
      subject: lesson.subject,
      studentName: activeStudent,
      score: totalScore,
      total: totalPoints,
      percentage,
      timeSpentSeconds,
      reviews
    };

    try {
      const res = await fetch('/api/records', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const saved = (await res.json()) as { record?: ExamRecord };
      const finalRecord: ExamRecord = saved.record || {
        ...payload,
        id: `local-${Date.now()}`,
        submittedAt: new Date().toISOString()
      };
      setSubmittedRecord(finalRecord);
      onRecordSaved(finalRecord);
      playUiSound(percentage >= 50 ? 'success' : 'error');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      const fallback: ExamRecord = {
        ...payload,
        id: `local-${Date.now()}`,
        submittedAt: new Date().toISOString()
      };
      setSubmittedRecord(fallback);
      onRecordSaved(fallback);
    } finally {
      setSubmitting(false);
      setGradingStage('');
    }
  };

  useEffect(() => {
    if (examStarted && !submittedRecord && !submitting && secondsLeft === 0) {
      handleSubmitExam();
    }
  }, [secondsLeft, examStarted, submittedRecord, submitting]);

  const groupedSections = useMemo(() => {
    const groups: Array<{ key: string; title: string; items: ExamQuestion[] }> = [];
    const map = new Map<string, { key: string; title: string; items: ExamQuestion[] }>();
    orderedQuestions.forEach((q) => {
      const title = q.sectionTitle || q.type.replace(/_/g, ' ');
      const key = `${title}::${q.type}`;
      if (!map.has(key)) {
        const entry = { key, title, items: [] as ExamQuestion[] };
        map.set(key, entry);
        groups.push(entry);
      }
      map.get(key)!.items.push(q);
    });
    return groups;
  }, [orderedQuestions]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // --- LOGIN GATE ---
  if (!examStarted) {
    return (
      <div className="max-w-2xl mx-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6">
        <div className="space-y-1">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2">
            <span>{SUBJECT_LABELS[lesson.subject] || lesson.subject}</span>
            <span aria-hidden="true">·</span>
            <span>{lesson.lesson}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{lesson.durationMinutes} នាទី</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{lesson.questions.length} សំណួរ</span>
          </div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            បំពេញព័ត៌មានសិស្សដើម្បីចូលប្រឡង
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            គាំទ្រការសរសេរគណិតវិទ្យា (ក្ដាររូបមន្ត និងសរសេរដោយដៃ), ស្ដាប់សរសេរតាមអានភាសាខ្មែរ, សំណេរតែងសេចក្ដី និងសំណួរពិចារណាដែលត្រួតពិនិត្យដោយ Gemini AI។
          </p>
        </div>

        <form onSubmit={handleLoginAndStart} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-sm font-semibold text-slate-700 dark:text-slate-200">
                <User className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                <span>ឈ្មោះសិស្ស</span>
              </label>
              <select
                value={selectedStudent}
                onChange={(e) => setSelectedStudent(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-medium text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.name}>
                    {s.name} {s.grade ? `(${s.grade})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-sm font-semibold text-slate-700 dark:text-slate-200">
                <KeyRound className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                <span>លេខសម្ងាត់ប្រឡង</span>
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="លំនាំដើម: 1234"
                className="w-full min-h-[46px] rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-medium text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            ជំនួយសាកល្បង៖ លេខសម្ងាត់លំនាំដើមរបស់សិស្សគំរូគឺ{' '}
            <span className="font-mono font-semibold">1234</span>។
          </p>

          {loginError && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 px-4 py-3 text-sm font-medium text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{loginError}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={onBackToLesson}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              ត្រលប់មើលមេរៀនវិញ
            </button>
            <button
              type="submit"
              disabled={loggingIn}
              className="rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 px-6 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer"
            >
              {loggingIn ? 'កំពុងផ្ទៀងផ្ទាត់...' : 'ចាប់ផ្ដើមប្រឡងឥឡូវនេះ'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  const isLowTime = secondsLeft <= 300;
  const reviewMap = new Map<string, QuestionReview>(
    (submittedRecord?.reviews || []).map((r) => [r.id, r])
  );

  return (
    <div className="space-y-6">
      {/* Slim Sticky Exam Status Bar */}
      <div className="sticky top-[68px] z-30 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className="font-bold text-slate-900 dark:text-white">{activeStudent}</span>
          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">|</span>
          <span className="text-slate-600 dark:text-slate-300 truncate max-w-[260px]">
            {lesson.lesson}
          </span>
          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">|</span>
          <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
            បានឆ្លើយ {answeredCount}/{orderedQuestions.length}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div
            className={`inline-flex items-center gap-1.5 font-mono text-sm font-bold tabular-nums ${
              isLowTime
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-blue-700 dark:text-sky-400'
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>{formatTimer(secondsLeft)}</span>
            {isLowTime && !submittedRecord && <span className="text-xs font-sans">(ជិតអស់ម៉ោង)</span>}
          </div>

          <button
            type="button"
            onClick={() => {
              stopSpeech();
              setExamStarted(false);
              setSubmittedRecord(null);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>ចាប់ផ្ដើមថ្មី</span>
          </button>
        </div>
      </div>

      {/* Result Summary Banner */}
      {submittedRecord && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 text-center space-y-3">
          <Trophy
            className={`w-10 h-10 mx-auto ${
              submittedRecord.percentage >= 50
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-amber-600 dark:text-amber-400'
            }`}
          />
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            លទ្ធផលប្រឡង — {submittedRecord.studentName}
          </h2>
          <div className="text-sm text-slate-500 dark:text-slate-400">
            {submittedRecord.lesson} · {submittedRecord.level}
          </div>
          <div className="flex items-baseline justify-center gap-4 pt-2">
            <span className="text-4xl font-extrabold font-mono tabular-nums text-blue-700 dark:text-sky-400">
              {submittedRecord.score} / {submittedRecord.total}
            </span>
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-800 dark:text-slate-200">
              ({submittedRecord.percentage}%)
            </span>
          </div>
          <div className="text-sm font-semibold">
            {submittedRecord.percentage >= 80 ? (
              <span className="text-emerald-700 dark:text-emerald-400">
                ល្អប្រសើរណាស់! ជាប់ដោយពិន្ទុខ្ពស់
              </span>
            ) : submittedRecord.percentage >= 50 ? (
              <span className="text-blue-700 dark:text-sky-400">
                ជាប់ការប្រឡង — បន្តខិតខំបន្ថែមទៀត
              </span>
            ) : (
              <span className="text-rose-700 dark:text-rose-400">
                ត្រូវការហ្វឹកហាត់បន្ថែម — សូមពិនិត្យចម្លើយត្រឹមត្រូវ និងមតិ AI ខាងក្រោម
              </span>
            )}
          </div>
        </div>
      )}

      {/* Question Sections */}
      {groupedSections.map((section) => (
        <section
          key={section.key}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-between gap-3">
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              {section.title}
            </h3>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {section.items.length} សំណួរ
            </span>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {section.items.map((q, localIdx) => {
              const review = reviewMap.get(q.id);
              const isLocked = Boolean(submittedRecord);
              const isMathQuestion =
                q.type === 'MATH_FRACTION' ||
                q.type === 'MATH_SYSTEM' ||
                q.type === 'MATH_EXPRESSION' ||
                q.type === 'MATH_STEP_BY_STEP';
              const isDictationSlow = dictationSlow[q.id] ?? true;

              return (
                <div key={q.id} className="p-5 sm:p-6 space-y-4">
                  {/* Question Header */}
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 flex-1 min-w-0">
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono font-bold text-blue-700 dark:text-sky-400">
                          សំណួរទី {localIdx + 1}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{q.points} ពិន្ទុ</span>
                      </div>
                      {q.title && (
                        <div className="text-sm font-semibold text-blue-700 dark:text-sky-400">
                          {q.title}
                        </div>
                      )}
                      {q.type !== 'FILL' && (
                        <div className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100">
                          <MathRichText text={q.text} />
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => speakText(`${q.title || ''} ${q.text}`, q.language)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-blue-700 dark:text-sky-400 hover:bg-blue-50 dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>ស្ដាប់សំណួរ</span>
                    </button>
                  </div>

                  {/* KHMER DICTATION (សរសេរតាមអាន) */}
                  {q.type === 'KHMER_DICTATION' && (
                    <div className="space-y-4">
                      <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                            <Headphones className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                            <span>ឧបករណ៍អានសរសេរតាមអាន</span>
                            <span className="text-xs font-mono font-normal text-slate-500 dark:text-slate-400 tabular-nums">
                              (បានស្ដាប់ {listenCounts[q.id] || 0} ដង)
                            </span>
                          </div>

                          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800">
                            <button
                              type="button"
                              onClick={() => setDictationSlow((p) => ({ ...p, [q.id]: true }))}
                              className={`px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                                isDictationSlow
                                  ? 'bg-white dark:bg-slate-950 text-blue-700 dark:text-sky-400 shadow-sm'
                                  : 'text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              យឺត (សរសេរតាមអាន)
                            </button>
                            <button
                              type="button"
                              onClick={() => setDictationSlow((p) => ({ ...p, [q.id]: false }))}
                              className={`px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                                !isDictationSlow
                                  ? 'bg-white dark:bg-slate-950 text-blue-700 dark:text-sky-400 shadow-sm'
                                  : 'text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              ល្បឿនធម្មតា
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              handleSpeakDictation(
                                q.id,
                                q.speechText || q.correctAnswer,
                                q.audioLanguage || 'km-KH'
                              )
                            }
                            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                          >
                            <Volume2 className="w-4 h-4" />
                            <span>ចាក់អានអត្ថបទទាំងមូល</span>
                          </button>

                          {(q.dictationSegments || []).map((seg, sIdx) => (
                            <button
                              key={sIdx}
                              type="button"
                              onClick={() =>
                                handleSpeakDictation(q.id, seg, q.audioLanguage || 'km-KH')
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-blue-500 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
                            >
                              <Volume2 className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
                              <span>ស្ដាប់ឃ្លាទី {sIdx + 1}</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <textarea
                          rows={4}
                          disabled={isLocked}
                          value={textAnswers[q.id] || ''}
                          onChange={(e) =>
                            setTextAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                          }
                          placeholder="សរសេរតាមអានភាសាខ្មែរដែលអ្នកបានស្ដាប់នៅទីនេះ..."
                          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 py-3 text-base leading-relaxed text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
                        />
                        <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
                          <span>AI នឹងត្រួតពិនិត្យអក្ខរាវិរុទ្ធ ជើងអក្សរ និងវណ្ណយុត្តិខ្មែរដោយស្វ័យប្រវត្តិ</span>
                          <span className="font-mono tabular-nums">
                            {(textAnswers[q.id] || '').length} តួអក្សរ
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* KHMER ESSAY (សំណេរតែងសេចក្ដី) */}
                  {q.type === 'KHMER_ESSAY' && (
                    <div className="space-y-3">
                      {q.rubricHint && (
                        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-4 py-3 text-xs text-slate-700 dark:text-slate-300">
                          <strong className="text-slate-900 dark:text-white">លក្ខណៈវិនិច្ឆ័យដាក់ពិន្ទុ៖ </strong>
                          {q.rubricHint}
                        </div>
                      )}
                      <textarea
                        rows={7}
                        disabled={isLocked}
                        value={textAnswers[q.id] || ''}
                        onChange={(e) =>
                          setTextAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                        }
                        placeholder="សរសេរតែងសេចក្ដីរបស់អ្នកនៅទីនេះ (សេចក្ដីផ្ដើម · តួសេចក្ដី · សេចក្ដីបញ្ចប់)..."
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 py-3 text-base leading-relaxed text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
                      />
                      <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span>ចែកកថាខណ្ឌឱ្យបានស្អាត (សេចក្ដីផ្ដើម តួសេចក្ដី សេចក្ដីបញ្ចប់)</span>
                        <span className="font-mono tabular-nums">
                          {(textAnswers[q.id] || '').length} តួអក្សរ
                        </span>
                      </div>
                    </div>
                  )}

                  {/* LISTENING TTS PLAYER (LISTEN_WRITE / LISTEN_ANSWER / MCQ_AUDIO) */}
                  {(q.type.startsWith('LISTEN') || q.type === 'MCQ_AUDIO') && q.speechText && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
                        <Headphones className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                        <span>ស្ដាប់អត្ថបទសំឡេង រួចឆ្លើយសំណួរខាងក្រោម</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            speakText(q.speechText || '', q.audioLanguage || q.language, {
                              slow: true
                            })
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                          <span>ស្ដាប់យឺតៗ</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            speakText(q.speechText || '', q.audioLanguage || q.language, {
                              slow: false
                            })
                          }
                          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                        >
                          <Volume2 className="w-4 h-4" />
                          <span>ចាក់សំឡេងស្ដាប់</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* MCQ & TRUE_FALSE */}
                  {(q.type === 'MCQ_TEXT' ||
                    q.type === 'MCQ_IMAGE' ||
                    q.type === 'MCQ_AUDIO' ||
                    q.type === 'TRUE_FALSE' ||
                    q.type === 'READING') && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {(shuffledOptionsMap[q.id] || q.options || ['TRUE', 'FALSE']).map((opt) => {
                        const checked = textAnswers[q.id] === opt;
                        const labelText =
                          q.type === 'TRUE_FALSE'
                            ? opt === 'TRUE'
                              ? 'ត្រូវ (TRUE)'
                              : 'ខុស (FALSE)'
                            : opt;
                        return (
                          <label
                            key={opt}
                            className={`flex items-center gap-3 min-h-[50px] rounded-xl border-2 px-4 py-3 cursor-pointer transition-all ${
                              checked
                                ? 'border-blue-600 dark:border-sky-400 bg-blue-50/70 dark:bg-sky-950/40 text-slate-900 dark:text-white'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 hover:border-blue-300 dark:hover:border-slate-600'
                            }`}
                          >
                            <input
                              type="radio"
                              name={`q-${q.id}`}
                              disabled={isLocked}
                              checked={checked}
                              onChange={() => {
                                playUiSound('click');
                                setTextAnswers((prev) => ({ ...prev, [q.id]: opt }));
                              }}
                              className="w-4 h-4 accent-blue-600 shrink-0"
                            />
                            <div className="text-base font-medium">
                              <MathRichText text={labelText} className="!space-y-0" />
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  )}

                  {/* FILL IN THE BLANK */}
                  {q.type === 'FILL' && (
                    <div className="text-base sm:text-lg leading-loose text-slate-900 dark:text-slate-100">
                      {q.text.split(/(\{\{\s*input\d*\s*\}\})/gi).map((part, idx) => {
                        const match = part.match(/\{\{\s*input(\d*)\s*\}\}/i);
                        if (!match) {
                          return (
                            <span key={idx} className="inline">
                              <MathRichText text={part} className="inline [&>p]:inline" />
                            </span>
                          );
                        }
                        const inputNum = match[1] ? Number(match[1]) : 1;
                        return (
                          <input
                            key={idx}
                            type="text"
                            disabled={isLocked}
                            value={fillAnswers[q.id]?.[inputNum] || ''}
                            onChange={(e) =>
                              setFillAnswers((prev) => ({
                                ...prev,
                                [q.id]: { ...(prev[q.id] || {}), [inputNum]: e.target.value }
                              }))
                            }
                            placeholder="..."
                            className="inline-block w-32 sm:w-40 mx-1.5 px-3 py-1 rounded-lg border-2 border-blue-500 dark:border-sky-400 bg-white dark:bg-slate-950 text-center font-semibold text-blue-700 dark:text-sky-300 focus:outline-none"
                          />
                        );
                      })}
                    </div>
                  )}

                  {/* MATCHING */}
                  {q.type === 'MATCHING' && (
                    <MatchingQuestionCard
                      question={q}
                      value={matchAnswers[q.id] || {}}
                      disabled={isLocked}
                      onChange={(next) => setMatchAnswers((prev) => ({ ...prev, [q.id]: next }))}
                    />
                  )}

                  {/* DRAG_DROP / DRAG_ANSWER */}
                  {(q.type === 'DRAG_DROP' || q.type === 'DRAG_ANSWER') && (
                    <div className="space-y-3">
                      <div className="min-h-[64px] rounded-xl border-2 border-dashed border-blue-400 dark:border-sky-500 bg-blue-50/40 dark:bg-sky-950/20 p-3 flex flex-wrap items-center gap-2">
                        {(dragSelected[q.id] || []).length === 0 ? (
                          <span className="text-xs text-slate-400 dark:text-slate-500 mx-auto">
                            ចុចលើពាក្យខាងក្រោមដើម្បីដាក់ចូលប្រអប់ចម្លើយតាមលំដាប់...
                          </span>
                        ) : (
                          (dragSelected[q.id] || []).map((item) => (
                            <button
                              key={item.uid}
                              type="button"
                              disabled={isLocked}
                              onClick={() => {
                                playUiSound('click');
                                setDragSelected((prev) => ({
                                  ...prev,
                                  [q.id]: (prev[q.id] || []).filter((x) => x.uid !== item.uid)
                                }));
                              }}
                              className="rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-2 text-sm font-semibold cursor-pointer transition-colors"
                            >
                              {item.word}
                            </button>
                          ))
                        )}
                      </div>

                      <div className="flex flex-wrap gap-2 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                        {(dragPools[q.id] || [])
                          .filter((w) => !(dragSelected[q.id] || []).some((s) => s.uid === w.uid))
                          .map((item) => (
                            <button
                              key={item.uid}
                              type="button"
                              disabled={isLocked}
                              onClick={() => {
                                playUiSound('click');
                                speakText(item.word, q.language);
                                setDragSelected((prev) => ({
                                  ...prev,
                                  [q.id]: [...(prev[q.id] || []), item]
                                }));
                              }}
                              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-blue-500 px-3.5 py-2 text-sm font-semibold text-slate-800 dark:text-slate-100 cursor-pointer transition-colors"
                            >
                              {item.word}
                            </button>
                          ))}
                      </div>
                    </div>
                  )}

                  {/* MATH FRACTION */}
                  {q.type === 'MATH_FRACTION' && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-5">
                        <div className="inline-flex flex-col items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-4">
                          <input
                            type="text"
                            disabled={isLocked}
                            value={fractionAnswers[q.id]?.num || ''}
                            onChange={(e) =>
                              setFractionAnswers((prev) => ({
                                ...prev,
                                [q.id]: { num: e.target.value, den: prev[q.id]?.den || '' }
                              }))
                            }
                            placeholder="ភាគយក"
                            className="w-28 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-center font-mono text-base font-bold text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
                          />
                          <div className="w-32 h-0.5 bg-slate-900 dark:bg-slate-200" />
                          <input
                            type="text"
                            disabled={isLocked}
                            value={fractionAnswers[q.id]?.den || ''}
                            onChange={(e) =>
                              setFractionAnswers((prev) => ({
                                ...prev,
                                [q.id]: { num: prev[q.id]?.num || '', den: e.target.value }
                              }))
                            }
                            placeholder="ភាគបែង"
                            className="w-28 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-center font-mono text-base font-bold text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
                          />
                        </div>

                        <div className="flex-1 min-w-[220px] space-y-2">
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            ឬសរសេររូបមន្ត LaTeX ផ្ទាល់ (ឧ. \frac&#123;11&#125;&#123;12&#125;)៖
                          </div>
                          <input
                            type="text"
                            disabled={isLocked}
                            value={textAnswers[q.id] || ''}
                            onChange={(e) =>
                              setTextAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                            }
                            placeholder="ឧ. \frac{11}{12} ឬ 11/12"
                            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 font-mono text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* MATH SYSTEM OF EQUATIONS */}
                  {q.type === 'MATH_SYSTEM' && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-4">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-base font-bold text-slate-800 dark:text-slate-200">
                            x =
                          </span>
                          <input
                            type="text"
                            disabled={isLocked}
                            value={systemAnswers[q.id]?.x || ''}
                            onChange={(e) =>
                              setSystemAnswers((prev) => ({
                                ...prev,
                                [q.id]: { x: e.target.value, y: prev[q.id]?.y || '' }
                              }))
                            }
                            placeholder="តម្លៃ x"
                            className="w-28 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-center font-mono text-base font-bold text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
                          />
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="font-mono text-base font-bold text-slate-800 dark:text-slate-200">
                            y =
                          </span>
                          <input
                            type="text"
                            disabled={isLocked}
                            value={systemAnswers[q.id]?.y || ''}
                            onChange={(e) =>
                              setSystemAnswers((prev) => ({
                                ...prev,
                                [q.id]: { x: prev[q.id]?.x || '', y: e.target.value }
                              }))
                            }
                            placeholder="តម្លៃ y"
                            className="w-28 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-center font-mono text-base font-bold text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* MATH EXPRESSION */}
                  {q.type === 'MATH_EXPRESSION' && (
                    <div className="space-y-2.5">
                      <input
                        type="text"
                        disabled={isLocked}
                        value={textAnswers[q.id] || ''}
                        onChange={(e) =>
                          setTextAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                        }
                        placeholder="វាយចម្លើយ ប្រើក្ដាររូបមន្ត ឬសរសេរដៃលើក្ដារគណិតវិទ្យាខាងក្រោម..."
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 py-3 font-mono text-base text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
                      />
                      {(textAnswers[q.id] || '').trim() && (
                        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-2 text-center">
                          <MathFormulaPreview
                            latex={textAnswers[q.id] || ''}
                            displayMode={false}
                            className="text-lg"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {/* MATH STEP BY STEP, SHORT ANSWER, KHMER SKILL, LISTEN ANSWER */}
                  {(q.type === 'MATH_STEP_BY_STEP' ||
                    q.type === 'SHORT_ANSWER' ||
                    q.type === 'KHMER_SKILL' ||
                    q.type === 'LISTEN_ANSWER' ||
                    q.type === 'LISTEN_WRITE' ||
                    q.type === 'LISTEN_TRANSLATE') && (
                    <div className="space-y-2.5">
                      <textarea
                        rows={q.type === 'MATH_STEP_BY_STEP' ? 4 : 3}
                        disabled={isLocked}
                        value={textAnswers[q.id] || ''}
                        onChange={(e) =>
                          setTextAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                        }
                        placeholder={
                          q.type === 'MATH_STEP_BY_STEP'
                            ? 'សរសេរជំហានដោះស្រាយលំហាត់ ឬបើក «ក្ដារសរសេរដៃ» ខាងក្រោម...'
                            : q.type.startsWith('LISTEN')
                            ? 'សរសេរចម្លើយតាមអ្វីដែលអ្នកបានស្ដាប់...'
                            : 'សរសេរចម្លើយរបស់អ្នកនៅទីនេះ (AI នឹងពិនិត្យ និងដាក់ពិន្ទុ)...'
                        }
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 py-3 text-sm sm:text-base text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
                      />
                      {q.type === 'MATH_STEP_BY_STEP' && (textAnswers[q.id] || '').trim() && (
                        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-3">
                          <div className="text-[11px] font-medium text-slate-400 mb-1">
                            ការបង្ហាញរូបមន្ត៖
                          </div>
                          <MathRichText text={textAnswers[q.id] || ''} />
                        </div>
                      )}
                    </div>
                  )}

                  {/* Math Formula Keyboard & Handwriting Scratchpad Toggles */}
                  {isMathQuestion && !isLocked && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            setOpenKeyboardId((curr) => (curr === q.id ? null : q.id))
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-blue-500 px-3 py-1.5 text-xs font-semibold text-blue-700 dark:text-sky-400 cursor-pointer"
                        >
                          <Sigma className="w-4 h-4" />
                          <span>
                            {openKeyboardId === q.id
                              ? 'លាក់ក្ដាររូបមន្ត'
                              : 'បើកក្ដាររូបមន្តគណិតវិទ្យា'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setOpenScratchpadId((curr) => (curr === q.id ? null : q.id))
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-blue-500 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 cursor-pointer"
                        >
                          <PenTool className="w-4 h-4" />
                          <span>
                            {openScratchpadId === q.id
                              ? 'លាក់ក្ដារសរសេរដៃ'
                              : handwritingAnswers[q.id]
                              ? 'កែប្រែក្ដារសរសេរគណិតវិទ្យាដោយដៃ (មានរូបភាពរួច)'
                              : 'សរសេរគណិតវិទ្យាដោយដៃ (AI អាន និងកែ)'}
                          </span>
                        </button>
                      </div>

                      {openKeyboardId === q.id && (
                        <MathKeyboard
                          value={textAnswers[q.id] || ''}
                          onChange={(next) =>
                            setTextAnswers((prev) => ({ ...prev, [q.id]: next }))
                          }
                          wrapInDollar={q.type === 'MATH_STEP_BY_STEP'}
                        />
                      )}

                      {openScratchpadId === q.id && (
                        <MathScratchpad
                          disabled={isLocked}
                          onChangeDataUrl={(dataUrl) =>
                            setHandwritingAnswers((prev) => ({ ...prev, [q.id]: dataUrl }))
                          }
                        />
                      )}
                    </div>
                  )}

                  {/* Post-Submission Answer Review */}
                  {review && (
                    <div
                      className={`rounded-xl border p-4 space-y-2 text-sm ${
                        review.questionScore === review.points
                          ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30'
                          : review.questionScore > 0
                          ? 'border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30'
                          : 'border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/30'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                        <span className="inline-flex items-center gap-1.5">
                          {review.questionScore === review.points ? (
                            <>
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                              <span className="text-emerald-800 dark:text-emerald-300">ត្រឹមត្រូវ</span>
                            </>
                          ) : review.questionScore > 0 ? (
                            <>
                              <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                              <span className="text-amber-800 dark:text-amber-300">ត្រឹមត្រូវផ្នែកខ្លះ</span>
                            </>
                          ) : (
                            <>
                              <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                              <span className="text-rose-800 dark:text-rose-300">មិនត្រឹមត្រូវ</span>
                            </>
                          )}
                        </span>
                        <span className="font-mono tabular-nums text-slate-900 dark:text-white">
                          +{review.questionScore} / {review.points} ពិន្ទុ
                        </span>
                      </div>

                      <div className="text-slate-700 dark:text-slate-200">
                        <span className="font-semibold">ចម្លើយសិស្ស៖ </span>
                        {review.studentAnswer ? (
                          <span className="text-blue-700 dark:text-sky-300">
                            {review.studentAnswer}
                          </span>
                        ) : (
                          <span className="italic text-rose-600 dark:text-rose-400">មិនបានឆ្លើយ</span>
                        )}
                      </div>

                      <div className="text-slate-700 dark:text-slate-200">
                        <span className="font-semibold">ចម្លើយគំរូ៖ </span>
                        <span className="text-emerald-700 dark:text-emerald-300">
                          {review.correctAnswer}
                        </span>
                      </div>

                      {review.aiEvaluated && review.aiReason && (
                        <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
                          <Sparkles className="w-4 h-4 text-blue-600 dark:text-sky-400 shrink-0 mt-0.5" />
                          <span>
                            <strong>Gemini AI៖</strong> {review.aiReason}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ))}

      {/* Submit Action Bar */}
      {!submittedRecord && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-sm text-slate-600 dark:text-slate-300">
            {gradingStage ? (
              <span className="font-semibold text-blue-700 dark:text-sky-400">{gradingStage}</span>
            ) : (
              <span>
                បានឆ្លើយ <strong className="font-mono tabular-nums">{answeredCount}</strong> ក្នុងចំណោម{' '}
                <strong className="font-mono tabular-nums">{orderedQuestions.length}</strong> សំណួរ
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={handleSubmitExam}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 px-7 py-3 text-sm font-bold text-white transition-colors cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>{submitting ? 'កំពុងពិនិត្យចម្លើយ...' : 'បញ្ជូនចម្លើយប្រឡង'}</span>
          </button>
        </div>
      )}
    </div>
  );
};
