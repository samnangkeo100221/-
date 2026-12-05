export type VideoPlatform = 'youtube' | 'tiktok' | 'facebook';

export interface VideoLink {
  id: string;
  title: string;
  url: string;
  platform: VideoPlatform;
  notes?: string;
}

export interface FlashcardItem {
  id: string;
  front: string;
  back: string;
  hint?: string;
  lang?: 'km-KH' | 'en-US';
}

export type TeachingAidType = 'fraction' | 'grapher' | 'flashcards' | 'whiteboard';

export type SubjectType =
  | 'Mathematics'
  | 'Khmer'
  | 'Science'
  | 'SocialStudies'
  | 'English';

export const SUBJECT_LABELS: Record<SubjectType, string> = {
  Mathematics: 'គណិតវិទ្យា',
  Khmer: 'ភាសាខ្មែរ',
  Science: 'វិទ្យាសាស្ត្រ',
  SocialStudies: 'សិក្សាសង្គម',
  English: 'ភាសាអង់គ្លេស'
};

export interface LessonSlideContent {
  title: string;
  objectives: string;
  content: string;
  formula_summary: string;
  examples: string;
  notes: string;
  common_errors: string;
}

export type QuestionType =
  | 'MCQ_TEXT'
  | 'MCQ_IMAGE'
  | 'MCQ_AUDIO'
  | 'TRUE_FALSE'
  | 'FILL'
  | 'SHORT_ANSWER'
  | 'MATCHING'
  | 'DRAG_DROP'
  | 'DRAG_ANSWER'
  | 'LISTEN_WRITE'
  | 'LISTEN_ANSWER'
  | 'LISTEN_TRANSLATE'
  | 'READING'
  | 'MATH_FRACTION'
  | 'MATH_SYSTEM'
  | 'MATH_EXPRESSION'
  | 'MATH_STEP_BY_STEP'
  | 'KHMER_DICTATION'
  | 'KHMER_ESSAY'
  | 'KHMER_SKILL';

export interface MatchingData {
  left: string[];
  right: string[];
}

export interface ExamQuestion {
  id: string;
  type: QuestionType;
  sectionTitle?: string;
  points: number;
  title?: string;
  text: string;
  mediaURL?: string;
  speechText?: string;
  dictationSegments?: string[];
  rubricHint?: string;
  options?: string[];
  correctAnswer: string;
  matchingData?: MatchingData;
  matchingAnswer?: Record<string, number>;
  dragWords?: string[];
  language?: 'km-KH' | 'en-US';
  audioLanguage?: 'km-KH' | 'en-US';
}

export interface LessonItem {
  id: string;
  lesson: string;
  level: string;
  subject: SubjectType;
  teacherName: string;
  durationMinutes: number;
  defaultTeachingAid: TeachingAidType;
  videos: VideoLink[];
  lessonData: LessonSlideContent;
  flashcards: FlashcardItem[];
  questions: ExamQuestion[];
  updatedAt: string;
}

export interface StudentPublic {
  id: string;
  name: string;
  grade?: string;
}

export interface QuestionReview {
  id: string;
  type: QuestionType;
  questionTitle?: string;
  questionText: string;
  points: number;
  questionScore: number;
  correct: boolean;
  studentAnswer: string;
  hasHandwriting?: boolean;
  correctAnswer: string;
  aiEvaluated: boolean;
  aiReason: string;
}

export interface ExamRecord {
  id: string;
  lessonId: string;
  lesson: string;
  level: string;
  subject: string;
  studentName: string;
  score: number;
  total: number;
  percentage: number;
  timeSpentSeconds: number;
  submittedAt: string;
  reviews: QuestionReview[];
}

export interface AIOrganizeResult {
  summaryReport: string;
  correctionsMade: string[];
  lesson: Omit<LessonItem, 'id' | 'updatedAt'>;
}

export type UserRole = 'owner' | 'student';

export interface AuthUser {
  role: UserRole;
  name: string;
  studentId?: string;
  grade?: string;
}

export interface AuthStatus {
  ownerConfigured: boolean;
  envPasscodeActive: boolean;
  ownerName: string;
}

