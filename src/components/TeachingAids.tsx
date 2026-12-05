import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eraser,
  Grid,
  PenTool,
  RotateCcw,
  Shuffle,
  Volume2
} from 'lucide-react';
import type { FlashcardItem, TeachingAidType } from '../types';
import { MathRichText, MathFormulaPreview } from './MathRichText';
import { playUiSound, speakText } from '../utils/audio';

interface TeachingAidsProps {
  defaultAid: TeachingAidType;
  flashcards: FlashcardItem[];
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

const FractionVisualizer: React.FC = () => {
  const [n1, setN1] = useState(1);
  const [d1, setD1] = useState(2);
  const [n2, setN2] = useState(1);
  const [d2, setD2] = useState(3);

  const sumNumRaw = n1 * d2 + n2 * d1;
  const sumDenRaw = d1 * d2;
  const div = gcd(sumNumRaw, sumDenRaw);
  const sumNum = sumNumRaw / div;
  const sumDen = sumDenRaw / div;
  const decimalVal = (sumNum / sumDen).toFixed(3);

  const renderPie = (num: number, den: number, color: string) => {
    const slices = [];
    const filled = Math.min(num, den);
    for (let i = 0; i < den; i++) {
      const startAngle = (i / den) * 2 * Math.PI - Math.PI / 2;
      const endAngle = ((i + 1) / den) * 2 * Math.PI - Math.PI / 2;
      const x1 = 60 + 50 * Math.cos(startAngle);
      const y1 = 60 + 50 * Math.sin(startAngle);
      const x2 = 60 + 50 * Math.cos(endAngle);
      const y2 = 60 + 50 * Math.sin(endAngle);
      const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;
      const dPath = `M 60 60 L ${x1} ${y1} A 50 50 0 ${largeArc} 1 ${x2} ${y2} Z`;
      slices.push(
        <path
          key={i}
          d={dPath}
          fill={i < filled ? color : 'transparent'}
          className="stroke-slate-300 dark:stroke-slate-600 transition-colors"
          strokeWidth={1.5}
        />
      );
    }
    return (
      <svg viewBox="0 0 120 120" className="w-28 h-28 mx-auto">
        <circle cx="60" cy="60" r="50" className="fill-slate-100 dark:fill-slate-800" />
        {slices}
      </svg>
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">ប្រភាគទី ១</span>
            <MathFormulaPreview latex={`\\frac{${n1}}{${d1}}`} displayMode={false} className="text-blue-600 dark:text-sky-400 font-semibold" />
          </div>
          {renderPie(n1, d1, '#2563eb')}
          <div className="space-y-2 text-xs">
            <label className="flex items-center justify-between text-slate-600 dark:text-slate-300">
              <span>ភាគយក (a)</span>
              <span className="font-mono tabular-nums font-semibold">{n1}</span>
            </label>
            <input
              type="range"
              min={0}
              max={d1}
              value={Math.min(n1, d1)}
              onChange={(e) => setN1(Number(e.target.value))}
              className="w-full accent-blue-600"
            />
            <label className="flex items-center justify-between text-slate-600 dark:text-slate-300">
              <span>ភាគបែង (b)</span>
              <span className="font-mono tabular-nums font-semibold">{d1}</span>
            </label>
            <input
              type="range"
              min={1}
              max={12}
              value={d1}
              onChange={(e) => {
                const nextD = Number(e.target.value);
                setD1(nextD);
                if (n1 > nextD) setN1(nextD);
              }}
              className="w-full accent-blue-600"
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">ប្រភាគទី ២</span>
            <MathFormulaPreview latex={`\\frac{${n2}}{${d2}}`} displayMode={false} className="text-emerald-600 dark:text-emerald-400 font-semibold" />
          </div>
          {renderPie(n2, d2, '#059669')}
          <div className="space-y-2 text-xs">
            <label className="flex items-center justify-between text-slate-600 dark:text-slate-300">
              <span>ភាគយក (c)</span>
              <span className="font-mono tabular-nums font-semibold">{n2}</span>
            </label>
            <input
              type="range"
              min={0}
              max={d2}
              value={Math.min(n2, d2)}
              onChange={(e) => setN2(Number(e.target.value))}
              className="w-full accent-emerald-600"
            />
            <label className="flex items-center justify-between text-slate-600 dark:text-slate-300">
              <span>ភាគបែង (d)</span>
              <span className="font-mono tabular-nums font-semibold">{d2}</span>
            </label>
            <input
              type="range"
              min={1}
              max={12}
              value={d2}
              onChange={(e) => {
                const nextD = Number(e.target.value);
                setD2(nextD);
                if (n2 > nextD) setN2(nextD);
              }}
              className="w-full accent-emerald-600"
            />
          </div>
        </div>
      </div>

      <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 space-y-4">
        <h4 className="text-base font-bold text-slate-900 dark:text-white">
          លទ្ធផលផលបូក និងការសម្រួលប្រភាគ
        </h4>
        <div className="rounded-lg bg-slate-50 dark:bg-slate-950 p-4 overflow-x-auto text-center">
          <MathFormulaPreview
            latex={`\\frac{${n1}}{${d1}} + \\frac{${n2}}{${d2}} = \\frac{${n1 * d2} + ${n2 * d1}}{${sumDenRaw}} = \\frac{${sumNum}}{${sumDen}}`}
            displayMode={true}
          />
        </div>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
            <div className="text-xs text-slate-500 dark:text-slate-400">តម្លៃទសភាគ</div>
            <div className="text-lg font-mono font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
              {decimalVal}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
            <div className="text-xs text-slate-500 dark:text-slate-400">ភាគរយ</div>
            <div className="text-lg font-mono font-bold tabular-nums text-blue-600 dark:text-sky-400 mt-0.5">
              {((sumNum / sumDen) * 100).toFixed(1)}%
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const SystemEquationGrapher: React.FC = () => {
  // Line 1: a1*x + b1*y = c1, Line 2: a2*x + b2*y = c2
  const [a1, setA1] = useState(2);
  const [b1, setB1] = useState(1);
  const [c1, setC1] = useState(7);

  const [a2, setA2] = useState(1);
  const [b2, setB2] = useState(-1);
  const [c2, setC2] = useState(2);

  const det = a1 * b2 - a2 * b1;
  const hasUnique = Math.abs(det) > 0.0001;
  const ix = hasUnique ? (c1 * b2 - c2 * b1) / det : null;
  const iy = hasUnique ? (a1 * c2 - a2 * c1) / det : null;

  const size = 320;
  const range = 8;
  const toSvgX = (x: number) => ((x + range) / (2 * range)) * size;
  const toSvgY = (y: number) => ((range - y) / (2 * range)) * size;

  const computeLinePoints = (a: number, b: number, c: number) => {
    if (Math.abs(b) > 0.001) {
      const yLeft = (c - a * -range) / b;
      const yRight = (c - a * range) / b;
      return { x1: toSvgX(-range), y1: toSvgY(yLeft), x2: toSvgX(range), y2: toSvgY(yRight) };
    }
    if (Math.abs(a) > 0.001) {
      const xVal = c / a;
      return { x1: toSvgX(xVal), y1: 0, x2: toSvgX(xVal), y2: size };
    }
    return null;
  };

  const line1 = computeLinePoints(a1, b1, c1);
  const line2 = computeLinePoints(a2, b2, c2);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-4 flex flex-col items-center">
        <svg viewBox={`0 0 ${size} ${size}`} className="w-full max-w-[340px] h-auto border border-slate-200 dark:border-slate-800 rounded-lg bg-slate-50 dark:bg-slate-900">
          {/* Grid lines */}
          {Array.from({ length: 17 }, (_, i) => i - 8).map((v) => (
            <React.Fragment key={v}>
              <line
                x1={toSvgX(v)}
                y1={0}
                x2={toSvgX(v)}
                y2={size}
                className={v === 0 ? 'stroke-slate-500 dark:stroke-slate-400' : 'stroke-slate-200 dark:stroke-slate-800'}
                strokeWidth={v === 0 ? 1.5 : 1}
              />
              <line
                x1={0}
                y1={toSvgY(v)}
                x2={size}
                y2={toSvgY(v)}
                className={v === 0 ? 'stroke-slate-500 dark:stroke-slate-400' : 'stroke-slate-200 dark:stroke-slate-800'}
                strokeWidth={v === 0 ? 1.5 : 1}
              />
            </React.Fragment>
          ))}
          {line1 && (
            <line
              x1={line1.x1}
              y1={line1.y1}
              x2={line1.x2}
              y2={line1.y2}
              stroke="#2563eb"
              strokeWidth={2.5}
            />
          )}
          {line2 && (
            <line
              x1={line2.x1}
              y1={line2.y1}
              x2={line2.x2}
              y2={line2.y2}
              stroke="#059669"
              strokeWidth={2.5}
            />
          )}
          {ix !== null && iy !== null && Math.abs(ix) <= range && Math.abs(iy) <= range && (
            <g>
              <circle cx={toSvgX(ix)} cy={toSvgY(iy)} r={6} fill="#dc2626" stroke="#ffffff" strokeWidth={2} />
              <text
                x={Math.min(size - 75, Math.max(8, toSvgX(ix) + 10))}
                y={Math.max(18, toSvgY(iy) - 10)}
                className="fill-rose-600 dark:fill-rose-400 text-[11px] font-mono font-bold"
              >
                ({ix.toFixed(1)}, {iy.toFixed(1)})
              </text>
            </g>
          )}
        </svg>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-4 text-xs text-slate-600 dark:text-slate-300">
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-blue-600 inline-block" />
            សមីការទី ១: {a1}x + ({b1})y = {c1}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-emerald-600 inline-block" />
            សមីការទី ២: {a2}x + ({b2})y = {c2}
          </span>
        </div>
      </div>

      <div className="lg:col-span-5 space-y-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
            ប្រព័ន្ធសមីការបច្ចុប្បន្ន
          </div>
          <div className="text-center py-2">
            <MathFormulaPreview
              latex={`\\begin{cases} ${a1}x ${b1 >= 0 ? '+' : ''}${b1}y = ${c1} \\\\ ${a2}x ${b2 >= 0 ? '+' : ''}${b2}y = ${c2} \\end{cases}`}
            />
          </div>
          <div className="mt-2 rounded-lg bg-slate-50 dark:bg-slate-950 p-3 text-sm font-semibold text-center">
            {hasUnique && ix !== null && iy !== null ? (
              <span className="text-emerald-700 dark:text-emerald-400 font-mono tabular-nums">
                ចំណុចប្រសព្វ (ឫស)៖ x = {Number(ix.toFixed(2))}, y = {Number(iy.toFixed(2))}
              </span>
            ) : (
              <span className="text-amber-700 dark:text-amber-400">
                បន្ទាត់ស្របគ្នា ឬត្រួតស៊ីគ្នា (គ្មានឫសតែមួយទេ)
              </span>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-3 text-xs">
          <div className="font-semibold text-blue-700 dark:text-sky-400">កែមេគុណសមីការទី ១ (a₁x + b₁y = c₁)</div>
          <div className="grid grid-cols-3 gap-2">
            {[
              { label: 'a₁', val: a1, set: setA1 },
              { label: 'b₁', val: b1, set: setB1 },
              { label: 'c₁', val: c1, set: setC1 }
            ].map((item) => (
              <label key={item.label} className="space-y-1">
                <span className="flex justify-between font-mono">
                  <span>{item.label}</span>
                  <span className="tabular-nums font-bold">{item.val}</span>
                </span>
                <input
                  type="range"
                  min={-8}
                  max={10}
                  value={item.val}
                  onChange={(e) => item.set(Number(e.target.value))}
                  className="w-full accent-blue-600"
                />
              </label>
            ))}
          </div>

          <div className="font-semibold text-emerald-700 dark:text-emerald-400 pt-2 border-t border-slate-100 dark:border-slate-800">
            កែមេគុណសមីការទី ២ (a₂x + b₂y = c₂)
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[
              { label: 'a₂', val: a2, set: setA2 },
              { label: 'b₂', val: b2, set: setB2 },
              { label: 'c₂', val: c2, set: setC2 }
            ].map((item) => (
              <label key={item.label} className="space-y-1">
                <span className="flex justify-between font-mono">
                  <span>{item.label}</span>
                  <span className="tabular-nums font-bold">{item.val}</span>
                </span>
                <input
                  type="range"
                  min={-8}
                  max={10}
                  value={item.val}
                  onChange={(e) => item.set(Number(e.target.value))}
                  className="w-full accent-emerald-600"
                />
              </label>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

const FlashcardDeck: React.FC<{ flashcards: FlashcardItem[] }> = ({ flashcards }) => {
  const [cards, setCards] = useState<FlashcardItem[]>(flashcards);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    setCards(flashcards);
    setIndex(0);
    setFlipped(false);
  }, [flashcards]);

  if (cards.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
        មេរៀននេះមិនទាន់មានប័ណ្ណពាក្យ ឬរូបមន្តនៅឡើយទេ។ អ្នកអាចបន្ថែមក្នុងផ្ទាំង «បង្កើតមេរៀន»។
      </div>
    );
  }

  const card = cards[index % cards.length];

  const handleShuffle = () => {
    playUiSound('click');
    const copy = [...cards];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    setCards(copy);
    setIndex(0);
    setFlipped(false);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <div
        role="button"
        tabIndex={0}
        onClick={() => {
          playUiSound('click');
          setFlipped((f) => !f);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setFlipped((f) => !f);
          }
        }}
        className="min-h-[220px] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-8 flex flex-col items-center justify-center text-center cursor-pointer transition-all hover:border-blue-400 dark:hover:border-sky-500 shadow-sm"
      >
        <div className="text-xs font-medium text-slate-400 dark:text-slate-500 mb-3">
          {flipped ? 'ចម្លើយ / អត្ថន័យ (ចុចដើម្បីបង្វិលវិញ)' : 'សំណួរ / រូបមន្ត (ចុចលើកាតដើម្បីមើលចម្លើយ)'}
        </div>
        <div className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
          <MathRichText text={flipped ? card.back : card.front} />
        </div>
        {card.hint && !flipped && (
          <div className="mt-4 text-xs text-slate-500 dark:text-slate-400">
            ជំនួយ៖ {card.hint}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setIndex((i) => (i - 1 + cards.length) % cards.length);
              setFlipped(false);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>មុន</span>
          </button>
          <span className="text-sm font-mono tabular-nums text-slate-600 dark:text-slate-300 px-2">
            {index + 1} / {cards.length}
          </span>
          <button
            type="button"
            onClick={() => {
              setIndex((i) => (i + 1) % cards.length);
              setFlipped(false);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
          >
            <span>បន្ទាប់</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => speakText(flipped ? card.back : card.front, card.lang)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-medium text-blue-700 dark:text-sky-400 hover:bg-blue-50 dark:hover:bg-slate-700 cursor-pointer"
          >
            <Volume2 className="w-4 h-4" />
            <span>ស្ដាប់សំឡេង</span>
          </button>
          <button
            type="button"
            onClick={handleShuffle}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
          >
            <Shuffle className="w-4 h-4" />
            <span>ច្របល់</span>
          </button>
        </div>
      </div>
    </div>
  );
};

const ClassroomWhiteboard: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [color, setColor] = useState('#2563eb');
  const [eraser, setEraser] = useState(false);
  const [showGrid, setShowGrid] = useState(true);

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height
    };
  };

  const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    canvas.setPointerCapture(e.pointerId);
    const { x, y } = getPos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = eraser ? 18 : 3;
    ctx.globalCompositeOperation = eraser ? 'destination-out' : 'source-over';
    ctx.strokeStyle = color;
    setDrawing(true);
  };

  const moveDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const { x, y } = getPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDraw = () => setDrawing(false);

  const clearBoard = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {[
            { c: '#2563eb', name: 'ខៀវ' },
            { c: '#0f172a', name: 'ខ្មៅ' },
            { c: '#dc2626', name: 'ក្រហម' },
            { c: '#059669', name: 'បៃតង' }
          ].map((item) => (
            <button
              key={item.c}
              type="button"
              onClick={() => {
                setColor(item.c);
                setEraser(false);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                !eraser && color === item.c
                  ? 'border-blue-600 bg-blue-50 dark:bg-sky-950/50 text-blue-700 dark:text-sky-300'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              <span className="w-3 h-3 rounded-full" style={{ backgroundColor: item.c }} />
              <span>{item.name}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => setEraser((e) => !e)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
              eraser
                ? 'border-blue-600 bg-blue-50 dark:bg-sky-950/50 text-blue-700 dark:text-sky-300'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            <Eraser className="w-3.5 h-3.5" />
            <span>ជ័រលុប</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowGrid((g) => !g)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <Grid className="w-3.5 h-3.5" />
            <span>{showGrid ? 'លាក់ក្រឡា' : 'បង្ហាញក្រឡា'}</span>
          </button>
          <button
            type="button"
            onClick={clearBoard}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>សម្អាតក្ដារ</span>
          </button>
        </div>
      </div>

      <div
        className="relative rounded-xl border border-slate-200 dark:border-slate-700 bg-white overflow-hidden touch-none"
        style={
          showGrid
            ? {
                backgroundImage:
                  'linear-gradient(to right, rgba(148,163,184,0.2) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.2) 1px, transparent 1px)',
                backgroundSize: '24px 24px'
              }
            : undefined
        }
      >
        <canvas
          ref={canvasRef}
          width={960}
          height={360}
          onPointerDown={startDraw}
          onPointerMove={moveDraw}
          onPointerUp={stopDraw}
          onPointerLeave={stopDraw}
          className="w-full h-[280px] sm:h-[340px] cursor-crosshair block"
        />
        <div className="pointer-events-none absolute bottom-2 right-3 inline-flex items-center gap-1 text-[11px] text-slate-400">
          <PenTool className="w-3 h-3" />
          <span>គូសពន្យល់ផ្ទាល់លើក្ដារខៀន</span>
        </div>
      </div>
    </div>
  );
};

export const TeachingAids: React.FC<TeachingAidsProps> = ({ defaultAid, flashcards }) => {
  const [activeAid, setActiveAid] = useState<TeachingAidType>(defaultAid);

  useEffect(() => {
    setActiveAid(defaultAid);
  }, [defaultAid]);

  const tabs: Array<{ id: TeachingAidType; label: string }> = [
    { id: 'fraction', label: 'ឧបករណ៍ប្រភាគ' },
    { id: 'grapher', label: 'ក្រាបប្រព័ន្ធសមីការ' },
    { id: 'flashcards', label: 'ប័ណ្ណពាក្យ / រូបមន្ត' },
    { id: 'whiteboard', label: 'ក្ដារខៀនពន្យល់' }
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            សម្ភារៈឧបទេសអន្តរកម្ម (Interactive Teaching Aids)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            ជ្រើសរើសឧបករណ៍ជំនួយបង្រៀន និងពន្យល់មេរៀនឱ្យកាន់តែងាយយល់
          </p>
        </div>

        <div className="flex flex-wrap gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveAid(t.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeAid === t.id
                  ? 'bg-white dark:bg-slate-950 text-blue-700 dark:text-sky-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {activeAid === 'fraction' && <FractionVisualizer />}
      {activeAid === 'grapher' && <SystemEquationGrapher />}
      {activeAid === 'flashcards' && <FlashcardDeck flashcards={flashcards} />}
      {activeAid === 'whiteboard' && <ClassroomWhiteboard />}
    </div>
  );
};
