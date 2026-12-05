import React, { useEffect, useRef, useState } from 'react';
import { Eraser, PenTool, RotateCcw } from 'lucide-react';

interface MathScratchpadProps {
  disabled?: boolean;
  onChangeDataUrl: (dataUrl: string) => void;
}

export const MathScratchpad: React.FC<MathScratchpadProps> = ({
  disabled = false,
  onChangeDataUrl
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [penColor, setPenColor] = useState('#0f172a');
  const [isEraser, setIsEraser] = useState(false);
  const [hasStrokes, setHasStrokes] = useState(false);

  // Fill clean white background so Gemini Vision can read handwriting crisply
  const resetWhiteCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  };

  useEffect(() => {
    resetWhiteCanvas();
  }, []);

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (disabled) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    canvas.setPointerCapture(e.pointerId);
    const { x, y } = getPoint(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = isEraser ? 20 : 3.2;
    ctx.strokeStyle = isEraser ? '#ffffff' : penColor;
    setDrawing(true);
    setHasStrokes(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing || disabled) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const { x, y } = getPoint(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    if (!drawing) return;
    setDrawing(false);
    const canvas = canvasRef.current;
    if (canvas) {
      onChangeDataUrl(canvas.toDataURL('image/png'));
    }
  };

  const handleClear = () => {
    resetWhiteCanvas();
    setHasStrokes(false);
    onChangeDataUrl('');
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/90 p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100">
          <PenTool className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
          <span>ក្ដារសរសេរគណិតវិទ្យាដោយដៃ (Gemini AI អាចអាន និងដាក់ពិន្ទុបាន)</span>
        </div>

        {!disabled && (
          <div className="flex items-center gap-1.5">
            {[
              { color: '#0f172a', label: 'ខ្មៅ' },
              { color: '#2563eb', label: 'ខៀវ' },
              { color: '#dc2626', label: 'ក្រហម' }
            ].map((item) => (
              <button
                key={item.color}
                type="button"
                onClick={() => {
                  setPenColor(item.color);
                  setIsEraser(false);
                }}
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold cursor-pointer ${
                  !isEraser && penColor === item.color
                    ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-sky-950/60 dark:text-sky-300'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                <span>{item.label}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => setIsEraser((e) => !e)}
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold cursor-pointer ${
                isEraser
                  ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-sky-950/60 dark:text-sky-300'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Eraser className="w-3 h-3" />
              <span>លុប</span>
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>សម្អាត</span>
            </button>
          </div>
        )}
      </div>

      <div
        className="relative rounded-lg border border-slate-300 dark:border-slate-700 bg-white overflow-hidden touch-none"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(148,163,184,0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.18) 1px, transparent 1px)',
          backgroundSize: '22px 22px'
        }}
      >
        <canvas
          ref={canvasRef}
          width={860}
          height={260}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          className="w-full h-[210px] sm:h-[240px] cursor-crosshair block"
        />
        {!hasStrokes && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-slate-400">
            សរសេរប្រភាគ ឫស ស្វ័យគុណ ឬជំហានដោះស្រាយប្រព័ន្ធសមីការនៅទីនេះ...
          </div>
        )}
      </div>
    </div>
  );
};
