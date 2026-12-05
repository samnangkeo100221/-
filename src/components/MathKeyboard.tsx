import React, { useState } from 'react';
import { Delete, RotateCcw, Sigma } from 'lucide-react';
import { MathFormulaPreview } from './MathRichText';
import { playUiSound } from '../utils/audio';

interface MathKeyboardProps {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  compact?: boolean;
  wrapInDollar?: boolean;
}

interface KeyDef {
  label: string;
  insert: string;
  title?: string;
}

const KEY_GROUPS: Record<string, { label: string; keys: KeyDef[] }> = {
  basic: {
    label: 'ប្រភាគ & មូលដ្ឋាន',
    keys: [
      { label: 'a/b', insert: '\\frac{}{}', title: 'ប្រភាគ' },
      { label: '+', insert: ' + ' },
      { label: '−', insert: ' - ' },
      { label: '×', insert: ' \\times ' },
      { label: '÷', insert: ' \\div ' },
      { label: '=', insert: ' = ' },
      { label: '≠', insert: ' \\neq ' },
      { label: '±', insert: ' \\pm ' },
      { label: '( )', insert: '()' },
      { label: '1/2', insert: '\\frac{1}{2}' },
      { label: '3/4', insert: '\\frac{3}{4}' },
      { label: '%', insert: '\\%' }
    ]
  },
  powers: {
    label: 'ឫស & ស្វ័យគុណ',
    keys: [
      { label: 'x²', insert: '^2', title: 'ស្វ័យគុណ ២' },
      { label: 'x³', insert: '^3', title: 'ស្វ័យគុណ ៣' },
      { label: 'xⁿ', insert: '^{}', title: 'ស្វ័យគុណ n' },
      { label: '√x', insert: '\\sqrt{}', title: 'ឫសការេ' },
      { label: '∛x', insert: '\\sqrt[3]{}', title: 'ឫសគូប' },
      { label: 'ⁿ√x', insert: '\\sqrt[n]{}', title: 'ឫសទី n' },
      { label: 'a⁻ⁿ', insert: '^{-1}', title: 'និទស្សន្តអវិជ្ជមាន' },
      { label: '10ⁿ', insert: '10^{}' },
      { label: 'eˣ', insert: 'e^{x}' },
      { label: 'xᵢ', insert: '_{}' }
    ]
  },
  systems: {
    label: 'ប្រព័ន្ធសមីការ & ពិជគណិត',
    keys: [
      {
        label: '{ ប្រព័ន្ធ ២',
        insert: '\\begin{cases} x + y =  \\\\ x - y =  \\end{cases}',
        title: 'ប្រព័ន្ធសមីការ ២ អញ្ញាត'
      },
      { label: 'x', insert: 'x' },
      { label: 'y', insert: 'y' },
      { label: 'z', insert: 'z' },
      { label: '(x, y)', insert: '(x, y)' },
      { label: '≤', insert: ' \\le ' },
      { label: '≥', insert: ' \\ge ' },
      { label: '<', insert: ' < ' },
      { label: '>', insert: ' > ' },
      { label: '⇒', insert: ' \\Rightarrow ' },
      { label: '⇔', insert: ' \\Leftrightarrow ' },
      { label: '≈', insert: ' \\approx ' },
      { label: '∞', insert: '\\infty' }
    ]
  },
  trig: {
    label: 'ធរណីមាត្រ & ត្រីកោណមាត្រ',
    keys: [
      { label: 'π', insert: '\\pi' },
      { label: '°', insert: '^\\circ' },
      { label: 'θ', insert: '\\theta' },
      { label: 'α', insert: '\\alpha' },
      { label: 'β', insert: '\\beta' },
      { label: 'Δ', insert: '\\Delta' },
      { label: 'sin', insert: '\\sin()' },
      { label: 'cos', insert: '\\cos()' },
      { label: 'tan', insert: '\\tan()' },
      { label: 'log', insert: '\\log()' },
      { label: '∑', insert: '\\sum_{i=1}^{n} ' },
      { label: '∫', insert: '\\int_{a}^{b} ' }
    ]
  }
};

export const MathKeyboard: React.FC<MathKeyboardProps> = ({
  value,
  onChange,
  compact = false,
  wrapInDollar = false
}) => {
  const [activeGroup, setActiveGroup] = useState<string>('basic');

  const handleInsert = (snippet: string) => {
    playUiSound('click');
    const toInsert = wrapInDollar ? `$${snippet}$` : snippet;
    onChange(value + toInsert);
  };

  const handleBackspace = () => {
    playUiSound('click');
    onChange(value.slice(0, -1));
  };

  const handleClear = () => {
    playUiSound('click');
    onChange('');
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/90 p-3 sm:p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-100">
          <Sigma className="w-4 h-4 text-blue-600 dark:text-sky-400" />
          <span>ក្ដាររូបមន្តគណិតវិទ្យា</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleBackspace}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            <Delete className="w-3.5 h-3.5" />
            <span>លុប</span>
          </button>
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>សម្អាត</span>
          </button>
        </div>
      </div>

      {!compact && (
        <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 py-3 min-h-[56px] flex items-center justify-center overflow-x-auto">
          <MathFormulaPreview latex={value} displayMode={false} className="text-lg" />
        </div>
      )}

      {/* Category tabs */}
      <div className="flex flex-wrap gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800">
        {Object.entries(KEY_GROUPS).map(([key, group]) => (
          <button
            key={key}
            type="button"
            onClick={() => setActiveGroup(key)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeGroup === key
                ? 'bg-white dark:bg-slate-950 text-blue-700 dark:text-sky-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {group.label}
          </button>
        ))}
      </div>

      {/* Keys Grid */}
      <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
        {KEY_GROUPS[activeGroup].keys.map((k) => (
          <button
            key={k.label}
            type="button"
            title={k.title || k.insert}
            onClick={() => handleInsert(k.insert)}
            className="min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-2 text-sm font-mono font-semibold text-slate-800 dark:text-slate-100 hover:border-blue-500 dark:hover:border-sky-400 hover:bg-blue-50 dark:hover:bg-slate-700 active:scale-[0.97] transition-all cursor-pointer whitespace-nowrap truncate"
          >
            {k.label}
          </button>
        ))}
      </div>
    </div>
  );
};
