import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import { SEED_EXAM_RECORDS, SEED_LESSONS } from './src/data/seedData.ts';
import type { ExamRecord, LessonItem, VideoLink } from './src/types.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');

interface StoredStudent {
  id: string;
  name: string;
  grade: string;
  passwordSalt: string;
  passwordHash: string;
}

interface StoredOwner {
  displayName: string;
  passwordSalt: string;
  passwordHash: string;
}

interface AppStore {
  ownerCredential?: StoredOwner | null;
  lessons: LessonItem[];
  students: StoredStudent[];
  records: ExamRecord[];
}

interface SessionPayload {
  role: 'owner' | 'student';
  name: string;
  studentId?: string;
  grade?: string;
  exp: number;
}

const SESSION_SIGNING_KEY =
  (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim()) ||
  crypto.randomBytes(32).toString('hex');

function signSessionToken(payload: Omit<SessionPayload, 'exp'>): string {
  const full: SessionPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 12 // 12 hours
  };
  const encoded = Buffer.from(JSON.stringify(full), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string): SessionPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', SESSION_SIGNING_KEY)
      .update(encoded)
      .digest();
    const actualSig = Buffer.from(sig, 'base64url');
    if (expectedSig.length !== actualSig.length) return null;
    if (!crypto.timingSafeEqual(expectedSig, actualSig)) return null;
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as SessionPayload;
    if (!payload.exp || Date.now() > payload.exp) return null;
    if (payload.role !== 'owner' && payload.role !== 'student') return null;
    return payload;
  } catch {
    return null;
  }
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = crypto.createHash('sha256').update(a).digest();
  const bufB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(bufA, bufB);
}

function getAuthFromRequest(req: express.Request): SessionPayload | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  if (!token) return null;
  return verifySessionToken(token);
}

function requireAuth(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): void {
  const auth = getAuthFromRequest(req);
  if (!auth) {
    res.status(401).json({ error: 'សូមចូលគណនីជាមុនសិន។' });
    return;
  }
  (req as express.Request & { authUser?: SessionPayload }).authUser = auth;
  next();
}

function requireOwner(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): void {
  const auth = getAuthFromRequest(req);
  if (!auth || auth.role !== 'owner') {
    res.status(403).json({
      error: 'មុខងារនេះសម្រាប់តែគណនីម្ចាស់ / គ្រូបង្រៀនប៉ុណ្ណោះ។ សូមចូលគណនីគ្រូជាមុនសិន។'
    });
    return;
  }
  (req as express.Request & { authUser?: SessionPayload }).authUser = auth;
  next();
}

function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, actualSalt, 32).toString('hex');
  return { salt: actualSalt, hash };
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const computed = crypto.scryptSync(password, salt, 32);
  const expected = Buffer.from(expectedHash, 'hex');
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}

function createInitialStudents(): StoredStudent[] {
  const names = [
    { id: 'stu-1', name: 'សុខ ដារ៉ា', grade: 'ថ្នាក់ទី ៩A' },
    { id: 'stu-2', name: 'ចាន់ សុភា', grade: 'ថ្នាក់ទី ៩A' },
    { id: 'stu-3', name: 'លី ម៉េងហួរ', grade: 'ថ្នាក់ទី ៩B' },
    { id: 'stu-4', name: 'កែវ វិសាល', grade: 'ថ្នាក់ទី ៨A' },
    { id: 'stu-5', name: 'ពេជ្រ ស្រីនាង', grade: 'ថ្នាក់ទី ៨B' }
  ];
  return names.map((s) => {
    const { salt, hash } = hashPassword('1234');
    return {
      ...s,
      passwordSalt: salt,
      passwordHash: hash
    };
  });
}

function ensureSafeStorePath(): string {
  const resolved = path.resolve(STORE_PATH);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid store path');
  }
  return resolved;
}

function loadStore(): AppStore {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const safePath = ensureSafeStorePath();
    if (fs.existsSync(safePath)) {
      const raw = fs.readFileSync(safePath, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<AppStore>;
      const existingLessons = Array.isArray(parsed.lessons) ? parsed.lessons : [];
      const existingIds = new Set(existingLessons.map((l) => l.id));
      const missingSeeds = SEED_LESSONS.filter((s) => !existingIds.has(s.id));
      const mergedLessons =
        existingLessons.length > 0 ? [...existingLessons, ...missingSeeds] : SEED_LESSONS;

      const merged: AppStore = {
        ownerCredential: parsed.ownerCredential || null,
        lessons: mergedLessons,
        students: Array.isArray(parsed.students) && parsed.students.length > 0 ? parsed.students : createInitialStudents(),
        records: Array.isArray(parsed.records) ? parsed.records : SEED_EXAM_RECORDS
      };
      if (missingSeeds.length > 0) {
        saveStore(merged);
      }
      return merged;
    }
  } catch (err) {
    console.error('Failed to read store, falling back to seed data:', err);
  }
  const initial: AppStore = {
    ownerCredential: null,
    lessons: SEED_LESSONS,
    students: createInitialStudents(),
    records: SEED_EXAM_RECORDS
  };
  saveStore(initial);
  return initial;
}

function saveStore(store: AppStore): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const safePath = ensureSafeStorePath();
  const tmpPath = `${safePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf-8');
  fs.renameSync(tmpPath, safePath);
}

let store: AppStore = loadStore();

const ALLOWED_VIDEO_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
  'tiktok.com',
  'www.tiktok.com',
  'm.tiktok.com',
  'vm.tiktok.com',
  'vt.tiktok.com',
  'facebook.com',
  'www.facebook.com',
  'm.facebook.com',
  'web.facebook.com',
  'fb.watch'
]);

function isSafeVideoUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    return ALLOWED_VIDEO_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

function sanitizeVideos(videos: unknown): VideoLink[] {
  if (!Array.isArray(videos)) return [];
  return videos
    .filter((v): v is VideoLink => Boolean(v && typeof v === 'object'))
    .map((v, idx) => ({
      id: typeof v.id === 'string' && v.id.trim() ? v.id.trim() : `vid-${Date.now()}-${idx}`,
      title: String(v.title || `វីដេអូទី ${idx + 1}`).slice(0, 160),
      url: String(v.url || '').trim(),
      platform:
        v.platform === 'tiktok' || v.platform === 'facebook' || v.platform === 'youtube'
          ? v.platform
          : detectPlatform(String(v.url || '')),
      notes: typeof v.notes === 'string' ? v.notes.slice(0, 400) : ''
    }))
    .filter((v) => v.url === '' || isSafeVideoUrl(v.url));
}

function detectPlatform(url: string): 'youtube' | 'tiktok' | 'facebook' {
  const lower = url.toLowerCase();
  if (lower.includes('tiktok.com')) return 'tiktok';
  if (lower.includes('facebook.com') || lower.includes('fb.watch')) return 'facebook';
  return 'youtube';
}

// Gemini AI clients (module scope)
function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build'
      }
    }
  });
}

function getTtsClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build'
      }
    }
  });
}

const aiClient = getAiClient();
const ttsClient = getTtsClient();

const ttsCache = new Map<string, string>();

const app = express();
app.use(express.json({ limit: '15mb' }));

// --- API: Authentication & Role Separation (Owner vs Student) ---
app.get('/api/auth/status', (_req, res) => {
  const envPass = (process.env.OWNER_PASSCODE || '').trim();
  const envPasscodeActive = envPass.length > 0;
  const ownerConfigured = envPasscodeActive || Boolean(store.ownerCredential?.passwordHash);
  res.json({
    ownerConfigured,
    envPasscodeActive,
    ownerName: store.ownerCredential?.displayName || 'លោកគ្រូ កែវ សំណាង'
  });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  const auth = (req as express.Request & { authUser?: SessionPayload }).authUser!;
  res.json({
    user: {
      role: auth.role,
      name: auth.name,
      studentId: auth.studentId,
      grade: auth.grade
    }
  });
});

app.post('/api/auth/owner-setup', (req, res) => {
  const envPass = (process.env.OWNER_PASSCODE || '').trim();
  if (envPass.length > 0 || store.ownerCredential?.passwordHash) {
    res.status(403).json({ error: 'គណនីម្ចាស់ត្រូវបានកំណត់រួចរាល់ហើយ។ សូមចូលប្រើដោយប្រើលេខសម្ងាត់ម្ចាស់។' });
    return;
  }
  const { displayName, password } = req.body as { displayName?: string; password?: string };
  const cleanPass = String(password || '').trim();
  const cleanName = String(displayName || 'លោកគ្រូ កែវ សំណាង').trim().slice(0, 80);
  if (cleanPass.length < 4) {
    res.status(400).json({ error: 'សូមកំណត់លេខសម្ងាត់ម្ចាស់យ៉ាងតិច ៤ តួអក្សរ។' });
    return;
  }
  const { salt, hash } = hashPassword(cleanPass);
  store.ownerCredential = {
    displayName: cleanName || 'លោកគ្រូ កែវ សំណាង',
    passwordSalt: salt,
    passwordHash: hash
  };
  saveStore(store);

  const user = { role: 'owner' as const, name: store.ownerCredential.displayName };
  const token = signSessionToken(user);
  res.json({ success: true, token, user });
});

app.post('/api/auth/owner-login', (req, res) => {
  const { password } = req.body as { password?: string };
  const cleanPass = String(password || '').trim();
  if (!cleanPass) {
    res.status(400).json({ error: 'សូមបញ្ចូលលេខសម្ងាត់គណនីម្ចាស់ / គ្រូបង្រៀន។' });
    return;
  }
  const envPass = (process.env.OWNER_PASSCODE || '').trim();
  let ok = false;
  if (envPass.length > 0) {
    ok = timingSafeStringEqual(cleanPass, envPass);
  } else if (store.ownerCredential?.passwordHash) {
    ok = verifyPassword(
      cleanPass,
      store.ownerCredential.passwordSalt,
      store.ownerCredential.passwordHash
    );
  } else {
    res.status(400).json({ error: 'មិនទាន់មានលេខសម្ងាត់ម្ចាស់ទេ។ សូមបង្កើតគណនីម្ចាស់ជាមុនសិន។' });
    return;
  }

  if (!ok) {
    res.status(401).json({ error: 'លេខសម្ងាត់គណនីម្ចាស់មិនត្រឹមត្រូវទេ។' });
    return;
  }
  const ownerName = store.ownerCredential?.displayName || 'លោកគ្រូ កែវ សំណាង';
  const user = { role: 'owner' as const, name: ownerName };
  const token = signSessionToken(user);
  res.json({ success: true, token, user });
});

app.post('/api/auth/owner-change-password', requireOwner, (req, res) => {
  const envPass = (process.env.OWNER_PASSCODE || '').trim();
  if (envPass.length > 0) {
    res.status(400).json({
      error: 'លេខសម្ងាត់ម្ចាស់កំពុងគ្រប់គ្រងដោយ OWNER_PASSCODE ក្នុង Settings > Secrets។'
    });
    return;
  }
  const { displayName, newPassword } = req.body as { displayName?: string; newPassword?: string };
  const cleanPass = String(newPassword || '').trim();
  if (cleanPass.length < 4) {
    res.status(400).json({ error: 'លេខសម្ងាត់ថ្មីត្រូវមានយ៉ាងតិច ៤ តួអក្សរ។' });
    return;
  }
  const cleanName =
    String(displayName || store.ownerCredential?.displayName || 'លោកគ្រូ កែវ សំណាង')
      .trim()
      .slice(0, 80) || 'លោកគ្រូ កែវ សំណាង';
  const { salt, hash } = hashPassword(cleanPass);
  store.ownerCredential = {
    displayName: cleanName,
    passwordSalt: salt,
    passwordHash: hash
  };
  saveStore(store);
  res.json({ success: true, ownerName: cleanName });
});

// --- API: Lessons ---
app.get('/api/lessons', (_req, res) => {
  res.json({ lessons: store.lessons });
});

app.post('/api/lessons', requireOwner, (req, res) => {
  const body = req.body as Partial<LessonItem>;
  if (!body.lesson || !body.level || !body.lessonData?.title) {
    res.status(400).json({ error: 'សូមបំពេញឈ្មោះមេរៀន កម្រិត និងចំណងជើងមេរៀន។' });
    return;
  }
  const now = new Date().toISOString();
  const id = body.id && typeof body.id === 'string' && body.id.trim()
    ? body.id.trim()
    : `lsn-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  const newLesson: LessonItem = {
    id,
    lesson: String(body.lesson).trim().slice(0, 180),
    level: String(body.level).trim().slice(0, 100),
    subject:
      body.subject === 'Mathematics' ||
      body.subject === 'Khmer' ||
      body.subject === 'Science' ||
      body.subject === 'SocialStudies' ||
      body.subject === 'English'
        ? body.subject
        : 'Mathematics',
    teacherName: String(body.teacherName || 'លោកគ្រូ កែវ សំណាង').slice(0, 100),
    durationMinutes: Math.max(5, Math.min(180, Number(body.durationMinutes) || 45)),
    defaultTeachingAid:
      body.defaultTeachingAid === 'fraction' ||
      body.defaultTeachingAid === 'grapher' ||
      body.defaultTeachingAid === 'flashcards' ||
      body.defaultTeachingAid === 'whiteboard'
        ? body.defaultTeachingAid
        : 'whiteboard',
    videos: sanitizeVideos(body.videos),
    lessonData: {
      title: String(body.lessonData.title || body.lesson).slice(0, 220),
      objectives: String(body.lessonData.objectives || ''),
      content: String(body.lessonData.content || ''),
      formula_summary: String(body.lessonData.formula_summary || ''),
      examples: String(body.lessonData.examples || ''),
      notes: String(body.lessonData.notes || ''),
      common_errors: String(body.lessonData.common_errors || '')
    },
    flashcards: Array.isArray(body.flashcards) ? body.flashcards : [],
    questions: Array.isArray(body.questions) ? body.questions : [],
    updatedAt: now
  };

  const existingIdx = store.lessons.findIndex((l) => l.id === id);
  if (existingIdx >= 0) {
    store.lessons[existingIdx] = newLesson;
  } else {
    store.lessons.unshift(newLesson);
  }
  saveStore(store);
  res.json({ lesson: newLesson });
});

app.patch('/api/lessons/:id/videos', requireOwner, (req, res) => {
  const { id } = req.params;
  const idx = store.lessons.findIndex((l) => l.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'រកមិនឃើញមេរៀននេះទេ។' });
    return;
  }
  const rawVideos = (req.body as { videos?: unknown })?.videos;
  if (!Array.isArray(rawVideos)) {
    res.status(400).json({ error: 'ទម្រង់បញ្ជីវីដេអូមិនត្រឹមត្រូវ។' });
    return;
  }
  const invalidUrls = rawVideos.filter(
    (v: { url?: string }) => v && typeof v.url === 'string' && v.url.trim() !== '' && !isSafeVideoUrl(v.url)
  );
  if (invalidUrls.length > 0) {
    res.status(400).json({
      error: 'Link វីដេអូត្រូវតែមកពី YouTube, TikTok ឬ Facebook តែប៉ុណ្ណោះ (https://...)។'
    });
    return;
  }
  store.lessons[idx] = {
    ...store.lessons[idx],
    videos: sanitizeVideos(rawVideos),
    updatedAt: new Date().toISOString()
  };
  saveStore(store);
  res.json({ lesson: store.lessons[idx] });
});

app.delete('/api/lessons/:id', requireOwner, (req, res) => {
  const { id } = req.params;
  const before = store.lessons.length;
  store.lessons = store.lessons.filter((l) => l.id !== id);
  if (store.lessons.length === before) {
    res.status(404).json({ error: 'រកមិនឃើញមេរៀន។' });
    return;
  }
  saveStore(store);
  res.json({ success: true });
});

// --- API: Students & Login ---
app.get('/api/students', (_req, res) => {
  res.json({
    students: store.students.map((s) => ({
      id: s.id,
      name: s.name,
      grade: s.grade
    }))
  });
});

app.post('/api/students', requireOwner, (req, res) => {
  const { name, grade, password } = req.body as {
    name?: string;
    grade?: string;
    password?: string;
  };
  const cleanName = String(name || '').trim();
  const cleanPassword = String(password || '').trim();
  if (!cleanName || cleanPassword.length < 2) {
    res.status(400).json({ error: 'សូមបញ្ចូលឈ្មោះសិស្ស និងលេខសម្ងាត់យ៉ាងតិច ២ តួអក្សរ។' });
    return;
  }
  const exists = store.students.some((s) => s.name.toLowerCase() === cleanName.toLowerCase());
  if (exists) {
    res.status(409).json({ error: 'ឈ្មោះសិស្សនេះមានរួចហើយ។' });
    return;
  }
  const { salt, hash } = hashPassword(cleanPassword);
  const newStudent: StoredStudent = {
    id: `stu-${Date.now()}`,
    name: cleanName.slice(0, 80),
    grade: String(grade || 'ថ្នាក់ទូទៅ').slice(0, 40),
    passwordSalt: salt,
    passwordHash: hash
  };
  store.students.push(newStudent);
  saveStore(store);
  res.json({
    student: { id: newStudent.id, name: newStudent.name, grade: newStudent.grade }
  });
});

app.patch('/api/students/:id', requireOwner, (req, res) => {
  const { id } = req.params;
  const idx = store.students.findIndex((s) => s.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'រកមិនឃើញគណនីសិស្ស។' });
    return;
  }
  const { name, grade, password } = req.body as {
    name?: string;
    grade?: string;
    password?: string;
  };
  const current = store.students[idx];
  const nextName = name ? String(name).trim().slice(0, 80) : current.name;
  const nextGrade = grade !== undefined ? String(grade).trim().slice(0, 40) : current.grade;
  let nextSalt = current.passwordSalt;
  let nextHash = current.passwordHash;
  if (password && String(password).trim().length >= 2) {
    const hashed = hashPassword(String(password).trim());
    nextSalt = hashed.salt;
    nextHash = hashed.hash;
  }
  store.students[idx] = {
    ...current,
    name: nextName || current.name,
    grade: nextGrade,
    passwordSalt: nextSalt,
    passwordHash: nextHash
  };
  saveStore(store);
  res.json({
    student: {
      id: store.students[idx].id,
      name: store.students[idx].name,
      grade: store.students[idx].grade
    }
  });
});

app.delete('/api/students/:id', requireOwner, (req, res) => {
  const { id } = req.params;
  store.students = store.students.filter((s) => s.id !== id);
  saveStore(store);
  res.json({ success: true });
});

app.post('/api/auth/student-login', (req, res) => {
  const { studentName, password } = req.body as {
    studentName?: string;
    password?: string;
  };
  const cleanName = String(studentName || '').trim();
  const cleanPassword = String(password || '').trim();
  if (!cleanName || !cleanPassword) {
    res.status(400).json({ success: false, message: 'សូមជ្រើសរើសឈ្មោះសិស្ស និងបញ្ចូលលេខសម្ងាត់។' });
    return;
  }
  const student = store.students.find((s) => s.name === cleanName);
  if (!student) {
    res.status(401).json({ success: false, message: 'រកមិនឃើញឈ្មោះសិស្សក្នុងបញ្ជី។' });
    return;
  }
  if (!verifyPassword(cleanPassword, student.passwordSalt, student.passwordHash)) {
    res.status(401).json({ success: false, message: 'លេខសម្ងាត់មិនត្រឹមត្រូវទេ (លំនាំដើម: 1234)។' });
    return;
  }
  const user = {
    role: 'student' as const,
    name: student.name,
    studentId: student.id,
    grade: student.grade
  };
  const token = signSessionToken(user);
  res.json({
    success: true,
    token,
    user,
    student: { id: student.id, name: student.name, grade: student.grade }
  });
});

// --- API: Exam Records & Reports ---
app.get('/api/records', requireAuth, (req, res) => {
  const auth = (req as express.Request & { authUser?: SessionPayload }).authUser!;
  if (auth.role === 'owner') {
    res.json({ records: store.records });
    return;
  }
  // Students only see their own exam records
  const ownRecords = store.records.filter((r) => r.studentName === auth.name);
  res.json({ records: ownRecords });
});

app.post('/api/records', requireAuth, (req, res) => {
  const auth = (req as express.Request & { authUser?: SessionPayload }).authUser!;
  const body = req.body as Partial<ExamRecord>;
  if (!body.lesson) {
    res.status(400).json({ error: 'ទិន្នន័យប្រឡងមិនគ្រប់គ្រាន់។' });
    return;
  }
  const verifiedStudentName =
    auth.role === 'student'
      ? auth.name
      : String(body.studentName || auth.name).slice(0, 80);

  const newRecord: ExamRecord = {
    id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    lessonId: String(body.lessonId || ''),
    lesson: String(body.lesson).slice(0, 180),
    level: String(body.level || '').slice(0, 100),
    subject: String(body.subject || 'Mathematics').slice(0, 50),
    studentName: verifiedStudentName,
    score: Number(body.score) || 0,
    total: Number(body.total) || 0,
    percentage: Number(body.percentage) || 0,
    timeSpentSeconds: Math.max(0, Number(body.timeSpentSeconds) || 0),
    submittedAt: new Date().toISOString(),
    reviews: Array.isArray(body.reviews) ? body.reviews : []
  };
  store.records.unshift(newRecord);
  saveStore(store);
  res.json({ record: newRecord });
});

app.delete('/api/records/:id', requireOwner, (req, res) => {
  const { id } = req.params;
  store.records = store.records.filter((r) => r.id !== id);
  saveStore(store);
  res.json({ success: true });
});

// --- API: Gemini AI Grading (Math + Handwriting Vision + Khmer Dictation/Essay/Skill + Science + Social Studies) ---
app.post('/api/ai/grade', async (req, res) => {
  const { items } = req.body as {
    items?: Array<{
      id: string;
      type: string;
      subject?: string;
      question: string;
      studentAnswer: string;
      correctAnswer: string;
      rubricHint?: string;
      handwritingBase64?: string;
    }>;
  };

  if (!Array.isArray(items) || items.length === 0) {
    res.json({ results: [] });
    return;
  }

  if (!aiClient) {
    res.status(503).json({
      error: 'GEMINI_API_KEY មិនទាន់បានកំណត់នៅលើ Server ទេ។ សូមពិនិត្យ Settings > Secrets។'
    });
    return;
  }

  try {
    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

    const metadataItems = items.map((item, idx) => ({
      id: item.id,
      imageIndex: item.handwritingBase64 ? idx + 1 : null,
      type: item.type,
      subject: item.subject || 'General',
      question: item.question,
      studentAnswer: item.studentAnswer,
      correctAnswer: item.correctAnswer,
      rubricHint: item.rubricHint || ''
    }));

    items.forEach((item, idx) => {
      if (item.handwritingBase64 && item.handwritingBase64.length > 50) {
        parts.push({
          text: `[រូបភាពសរសេរដោយដៃរបស់សិស្ស សម្រាប់សំណួរ ID=${item.id} (រូបទី ${idx + 1})]:`
        });
        parts.push({
          inlineData: {
            mimeType: 'image/png',
            data: item.handwritingBase64
          }
        });
      }
    });

    const prompt = `អ្នកជាគ្រូបង្រៀនជំនាញលើមុខវិជ្ជា គណិតវិទ្យា, ភាសាខ្មែរ, វិទ្យាសាស្ត្រ និងសិក្សាសង្គម។ សូមពិនិត្យ និងដាក់ពិន្ទុចម្លើយសិស្សខាងក្រោមដោយយុត្តិធម៌ និងច្បាស់លាស់។

គោលការណ៍ដាក់ពិន្ទុតាមប្រភេទសំណួរ៖
1. គណិតវិទ្យា (MATH_FRACTION, MATH_SYSTEM, MATH_EXPRESSION, MATH_STEP_BY_STEP)៖
   - បើមានរូបភាពសរសេរដោយដៃ (imageIndex) សូមអានរូបមន្ត និងជំហានដោះស្រាយក្នុងរូបភាពនោះរួមជាមួយអត្ថបទ។
   - ពិនិត្យភាពសមមូលគណិតវិទ្យា (ឧ. 1/2 = \\frac{1}{2} = 0.5, x=3,y=1 = (3,1), 5\\sqrt{2} = 5sqrt(2))។
   - ផ្ដល់ពិន្ទុផ្នែកខ្លះ (scorePercent 0–100) បើជំហានដោះស្រាយត្រូវផ្នែកខ្លះ។
2. ភាសាខ្មែរ — សរសេរតាមអាន (KHMER_DICTATION)៖
   - ផ្ទៀងផ្ទាត់អក្ខរាវិរុទ្ធខ្មែរ ជើងអក្សរ ស្រៈ និងវណ្ណយុត្តិ ធៀបនឹងចម្លើយគំរូ។
   - កាត់ពិន្ទុតាមចំនួនពាក្យខុស ឬបាត់ពាក្យ ហើយប្រាប់ពាក្យខុស និងពាក្យត្រឹមត្រូវយ៉ាងច្បាស់ក្នុង reason។
3. ភាសាខ្មែរ — សំណេរ (KHMER_ESSAY)៖
   - ដាក់ពិន្ទុតាមខ្លឹមសារត្រឹមត្រូវតាមប្រធានបទ គ្រោងសេចក្ដី (សេចក្ដីផ្ដើម តួសេចក្ដី សេចក្ដីបញ្ចប់) អក្ខរាវិរុទ្ធ និងវេយ្យាករណ៍។ ផ្ដល់មតិកែលម្អខ្លីល្អជាភាសាខ្មែរ។
4. ភាសាខ្មែរ ស្ដាប់/បំណិន (LISTEN_ANSWER, KHMER_SKILL) និង វិទ្យាសាស្ត្រ/សិក្សាសង្គម (SHORT_ANSWER)៖
   - ផ្ដោតលើគំនិតត្រឹមត្រូវ ការពន្យល់ច្បាស់លាស់ និងអំណះអំណាងសំខាន់ៗ មិនចាំបាច់ពាក្យដូចគ្នា ១០០% ទេ។
5. សរសេរហេតុផល (reason) ជាភាសាខ្មែរឱ្យសិស្សងាយយល់ និងរៀនពីកំហុស។

បញ្ជីសំណួរត្រូវពិនិត្យ (JSON):
${JSON.stringify(metadataItems, null, 2)}`;

    parts.push({ text: prompt });

    const response = await aiClient.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: { parts },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              scorePercent: { type: Type.NUMBER, description: '0 to 100' },
              reason: { type: Type.STRING, description: 'Concise, helpful Khmer feedback and corrections' }
            },
            required: ['id', 'scorePercent', 'reason']
          }
        }
      }
    });

    const parsed = JSON.parse((response.text ?? '[]').trim());
    res.json({ results: Array.isArray(parsed) ? parsed : [] });
  } catch (err) {
    console.error('AI Grading Error:', err);
    res.status(502).json({
      error: 'មានបញ្ហាក្នុងការហៅ Gemini AI ដើម្បីត្រួតពិនិត្យចម្លើយ។ សូមព្យាយាមម្ដងទៀត។'
    });
  }
});

// --- API: Gemini AI Lesson Inspection, Upload & Structuring ---
app.post('/api/ai/organize-lesson', async (req, res) => {
  const { rawText, fileName, mimeType, fileBase64, subjectHint } = req.body as {
    rawText?: string;
    fileName?: string;
    mimeType?: string;
    fileBase64?: string;
    subjectHint?: string;
  };

  if (!rawText?.trim() && !fileBase64) {
    res.status(400).json({ error: 'សូមបញ្ចូលអត្ថបទមេរៀន ឬអាប់ឡូតឯកសារជាមុនសិន។' });
    return;
  }

  if (!aiClient) {
    res.status(503).json({
      error: 'GEMINI_API_KEY មិនទាន់បានកំណត់នៅលើ Server ទេ។ សូមពិនិត្យ Settings > Secrets។'
    });
    return;
  }

  try {
    const instruction = `អ្នកជាអ្នកជំនាញរៀបចំកម្មវិធីសិក្សា និងវិញ្ញាសាប្រឡងសម្រាប់មុខវិជ្ជា៖ គណិតវិទ្យា (Mathematics), ភាសាខ្មែរ (Khmer), វិទ្យាសាស្ត្រ (Science), និងសិក្សាសង្គម (SocialStudies)។
ភារកិច្ចរបស់អ្នក៖
1. ត្រួតពិនិត្យខ្លឹមសារដែលគ្រូបានអាប់ឡូត ឬសរសេរចូល (កែអក្ខរាវិរុទ្ធខ្មែរ ផ្ទៀងផ្ទាត់រូបមន្តគណិតវិទ្យា/វិទ្យាសាស្ត្រឱ្យត្រឹមត្រូវ ហើយបម្លែងរូបមន្តទាំងអស់ទៅជា LaTeX ដូចជា $\\frac{a}{b}$, $\\sqrt{x}$, $x^2$, $$\\begin{cases}...\\end{cases}$$)។
2. រៀបចំជាស្លាយមេរៀនពេញលេញ (title, objectives, content, formula_summary, examples, notes, common_errors)។
3. បង្កើត Flashcards ៣-៥ សន្លឹកសម្រាប់សម្ភារៈឧបទេស។
4. បង្កើត ឬស្រង់វិញ្ញាសាប្រឡងយ៉ាងតិច ៤-៦ សំណួរ ដែលមានប្រភេទសមស្របតាមមុខវិជ្ជា៖
   - គណិតវិទ្យា (Mathematics)៖ ប្រើ MATH_FRACTION, MATH_SYSTEM, MATH_EXPRESSION, MATH_STEP_BY_STEP, MCQ_TEXT, TRUE_FALSE, FILL
   - ភាសាខ្មែរ (Khmer)៖ ប្រើ KHMER_DICTATION (ដាក់ speechText និង dictationSegments), LISTEN_ANSWER (ដាក់ speechText), KHMER_SKILL, KHMER_ESSAY (ដាក់ rubricHint), MCQ_TEXT
   - វិទ្យាសាស្ត្រ (Science)៖ ប្រើ MCQ_TEXT, FILL, TRUE_FALSE, MATH_EXPRESSION, SHORT_ANSWER
   - សិក្សាសង្គម (SocialStudies)៖ ប្រើ MCQ_TEXT, TRUE_FALSE, FILL, SHORT_ANSWER
5. បង្ហាញរបាយការណ៍ត្រួតពិនិត្យ (summaryReport និង correctionsMade) ជាភាសាខ្មែរ។
មុខវិជ្ជាដែលស្នើ៖ ${subjectHint || 'ស្វ័យប្រវត្តិ (Mathematics | Khmer | Science | SocialStudies)'}
ឈ្មោះឯកសារ៖ ${fileName || 'អត្ថបទបញ្ចូលផ្ទាល់'}`;

    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
    if (fileBase64 && mimeType) {
      parts.push({
        inlineData: {
          mimeType,
          data: fileBase64
        }
      });
    }
    parts.push({
      text: `${instruction}\n\nខ្លឹមសារមេរៀនដើម៖\n${rawText || '(សូមអានពីឯកសារភ្ជាប់ខាងលើ)'}`
    });

    const response = await aiClient.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: { parts },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summaryReport: { type: Type.STRING, description: 'Summary of AI review in Khmer' },
            correctionsMade: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'List of fixes/improvements AI performed'
            },
            lesson: {
              type: Type.OBJECT,
              properties: {
                lesson: { type: Type.STRING },
                level: { type: Type.STRING },
                subject: {
                  type: Type.STRING,
                  description: 'Mathematics | Khmer | Science | SocialStudies | English'
                },
                teacherName: { type: Type.STRING },
                durationMinutes: { type: Type.NUMBER },
                defaultTeachingAid: {
                  type: Type.STRING,
                  description: 'fraction | grapher | flashcards | whiteboard'
                },
                lessonData: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    objectives: { type: Type.STRING },
                    content: { type: Type.STRING },
                    formula_summary: { type: Type.STRING },
                    examples: { type: Type.STRING },
                    notes: { type: Type.STRING },
                    common_errors: { type: Type.STRING }
                  },
                  required: ['title', 'objectives', 'content', 'formula_summary', 'examples', 'notes', 'common_errors']
                },
                flashcards: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      front: { type: Type.STRING },
                      back: { type: Type.STRING },
                      hint: { type: Type.STRING }
                    },
                    required: ['id', 'front', 'back']
                  }
                },
                questions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      type: { type: Type.STRING },
                      sectionTitle: { type: Type.STRING },
                      points: { type: Type.NUMBER },
                      title: { type: Type.STRING },
                      text: { type: Type.STRING },
                      speechText: { type: Type.STRING },
                      dictationSegments: { type: Type.ARRAY, items: { type: Type.STRING } },
                      rubricHint: { type: Type.STRING },
                      options: { type: Type.ARRAY, items: { type: Type.STRING } },
                      dragWords: { type: Type.ARRAY, items: { type: Type.STRING } },
                      correctAnswer: { type: Type.STRING },
                      language: { type: Type.STRING }
                    },
                    required: ['id', 'type', 'points', 'text', 'correctAnswer']
                  }
                }
              },
              required: ['lesson', 'level', 'subject', 'lessonData', 'flashcards', 'questions']
            }
          },
          required: ['summaryReport', 'correctionsMade', 'lesson']
        }
      }
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    if (parsed.lesson && !Array.isArray(parsed.lesson.videos)) {
      parsed.lesson.videos = [];
    }
    res.json(parsed);
  } catch (err) {
    console.error('AI Organize Lesson Error:', err);
    res.status(502).json({
      error: 'Gemini AI មិនអាចវិភាគឯកសារបានទេ។ សូមពិនិត្យទំហំឯកសារ ឬព្យាយាមម្ដងទៀត។'
    });
  }
});

// --- API: Server-side Gemini TTS (for Khmer & English speech) ---
app.post('/api/tts', async (req, res) => {
  const { text, lang, slow } = req.body as { text?: string; lang?: string; slow?: boolean };
  const cleanText = String(text || '').trim().slice(0, 700);
  if (!cleanText) {
    res.status(400).json({ error: 'Text is required' });
    return;
  }

  const cacheKey = `${lang || 'km-KH'}::${slow ? 'slow' : 'normal'}::${cleanText}`;
  const cached = ttsCache.get(cacheKey);
  if (cached) {
    res.json({ audioBase64: cached, mimeType: 'audio/wav' });
    return;
  }

  if (!ttsClient) {
    res.status(503).json({ error: 'TTS not configured' });
    return;
  }

  try {
    const isKhmer = String(lang || '').toLowerCase().startsWith('km') || /[\u1780-\u17FF]/.test(cleanText);
    const styleDesc = isKhmer
      ? slow
        ? 'Very clear, slow, carefully articulated Khmer teacher reading dictation phrase by phrase for students to write down'
        : 'Clear, calm Khmer classroom teacher reading aloud naturally'
      : slow
      ? 'Very clear, slow English teacher reading dictation clearly'
      : 'Clear, friendly English teacher with crisp pronunciation';

    const response = await ttsClient.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: cleanText,
              speechMetadata: {
                style: styleDesc
              }
            }
          ]
        }
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' }
          }
        }
      }
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      res.status(502).json({ error: 'No audio returned from TTS' });
      return;
    }
    if (ttsCache.size > 80) {
      const firstKey = ttsCache.keys().next().value;
      if (firstKey) ttsCache.delete(firstKey);
    }
    ttsCache.set(cacheKey, base64Audio);
    res.json({ audioBase64: base64Audio, mimeType: 'audio/wav' });
  } catch (err) {
    console.error('Gemini TTS Error:', err);
    res.status(502).json({ error: 'TTS generation failed' });
  }
});

// --- Vite Dev / Production Static Serving ---
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer();
