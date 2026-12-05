import katex from 'katex';
import React from 'react';

interface MathRichTextProps {
  text: string;
  className?: string;
}

function renderLatexToHtml(latex: string, displayMode: boolean): string {
  try {
    return katex.renderToString(latex.trim(), {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: false
    });
  } catch {
    return latex;
  }
}

function renderInlineSegment(segment: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  // Match inline math $...$ or **bold**
  const tokenRegex = /(\$[^$\n]+\$|\*\*[^*]+\*\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRegex.exec(segment)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(segment.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('$') && token.endsWith('$')) {
      const latex = token.slice(1, -1);
      const html = renderLatexToHtml(latex, false);
      nodes.push(
        <span
          key={`${keyPrefix}-m-${idx}`}
          className="inline-block align-middle mx-0.5"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={`${keyPrefix}-b-${idx}`} className="font-semibold text-slate-900 dark:text-white">
          {token.slice(2, -2)}
        </strong>
      );
    }
    lastIndex = match.index + token.length;
    idx++;
  }

  if (lastIndex < segment.length) {
    nodes.push(segment.slice(lastIndex));
  }
  return nodes;
}

export const MathRichText: React.FC<MathRichTextProps> = ({ text, className = '' }) => {
  if (!text) return null;

  // Split out display math $$...$$ first
  const blockParts = text.split(/(\$\$[\s\S]*?\$\$)/g);

  return (
    <div className={`space-y-2 leading-relaxed ${className}`}>
      {blockParts.map((part, pIdx) => {
        if (!part) return null;
        if (part.startsWith('$$') && part.endsWith('$$')) {
          const latex = part.slice(2, -2);
          const html = renderLatexToHtml(latex, true);
          return (
            <div
              key={`blk-${pIdx}`}
              className="my-2 overflow-x-auto py-1 text-center"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        }

        const lines = part.split('\n');
        return (
          <React.Fragment key={`txt-${pIdx}`}>
            {lines.map((line, lIdx) => {
              const trimmed = line.trim();
              if (!trimmed) {
                return <div key={`sp-${pIdx}-${lIdx}`} className="h-1" />;
              }
              if (trimmed.startsWith('- ')) {
                return (
                  <div key={`li-${pIdx}-${lIdx}`} className="flex items-start gap-2.5 pl-1">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600 dark:bg-sky-400" />
                    <span className="flex-1">{renderInlineSegment(trimmed.slice(2), `${pIdx}-${lIdx}`)}</span>
                  </div>
                );
              }
              return (
                <p key={`p-${pIdx}-${lIdx}`}>
                  {renderInlineSegment(line, `${pIdx}-${lIdx}`)}
                </p>
              );
            })}
          </React.Fragment>
        );
      })}
    </div>
  );
};

export const MathFormulaPreview: React.FC<{ latex: string; displayMode?: boolean; className?: string }> = ({
  latex,
  displayMode = true,
  className = ''
}) => {
  if (!latex.trim()) {
    return (
      <span className="text-sm text-slate-400 dark:text-slate-500">
        រូបមន្តនឹងបង្ហាញនៅទីនេះ...
      </span>
    );
  }
  const clean = latex.replace(/^\$\$|\$\$$/g, '').replace(/^\$|\$$/g, '');
  const html = renderLatexToHtml(clean, displayMode);
  return <span className={className} dangerouslySetInnerHTML={{ __html: html }} />;
};
