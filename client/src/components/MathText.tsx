import React from 'react';
import katex from 'katex';

interface MathTextProps {
  text: string;
  className?: string;
}

export const MathText: React.FC<MathTextProps> = ({ text, className = '' }) => {
  if (!text) return null;

  // Split by $$...$$ first, then $...$, then ```...```
  const tokens = text.split(/(```[\s\S]*?```|\$\$[\s\S]*?\$\$|\$[^$\n]+\$)/g);

  return (
    <div className={`space-y-1.5 leading-relaxed ${className}`}>
      {tokens.map((tok, idx) => {
        if (tok.startsWith('```') && tok.endsWith('```')) {
          const inner = tok.slice(3, -3).replace(/^[a-z]+\n/, '');
          return (
            <pre
              key={idx}
              className="overflow-x-auto rounded-lg bg-slate-900 p-2.5 font-mono text-xs text-emerald-300 dark:bg-slate-950"
            >
              <code>{inner}</code>
            </pre>
          );
        }
        if (tok.startsWith('$$') && tok.endsWith('$$')) {
          const expr = tok.slice(2, -2).trim();
          try {
            const html = katex.renderToString(expr, { displayMode: true, throwOnError: false });
            return (
              <div
                key={idx}
                className="overflow-x-auto py-1"
                dangerouslySetInnerHTML={{ __html: html }}
              />
            );
          } catch {
            return <code key={idx}>{expr}</code>;
          }
        }
        if (tok.startsWith('$') && tok.endsWith('$')) {
          const expr = tok.slice(1, -1).trim();
          try {
            const html = katex.renderToString(expr, { displayMode: false, throwOnError: false });
            return (
              <span
                key={idx}
                className="inline-block align-middle"
                dangerouslySetInnerHTML={{ __html: html }}
              />
            );
          } catch {
            return <code key={idx}>{expr}</code>;
          }
        }
        return <span key={idx}>{tok}</span>;
      })}
    </div>
  );
};
