import React, { useEffect, useState } from 'react';
import 'katex/dist/katex.min.css';

interface MathTextProps {
  text: string;
  className?: string;
}

const mathExpressionPattern = /(\$\$[\s\S]+?\$\$|\$[^$\n]+\$)/g;

export const MathText: React.FC<MathTextProps> = ({ text, className }) => {
  const parts = text.split(mathExpressionPattern).filter(Boolean);
  const [katexRenderer, setKatexRenderer] = useState<Pick<typeof import('katex'), 'renderToString'>>();
  const [rendererLoadFailed, setRendererLoadFailed] = useState(false);
  const hasMath = parts.some((part) => part.startsWith('$') && part.endsWith('$'));

  useEffect(() => {
    if (!hasMath || katexRenderer || rendererLoadFailed) return;
    let active = true;
    void import('katex')
      .then((module) => {
        if (active) setKatexRenderer(module.default);
      })
      .catch(() => {
        if (active) setRendererLoadFailed(true);
      });
    return () => {
      active = false;
    };
  }, [hasMath, katexRenderer, rendererLoadFailed]);

  return (
    <span className={className}>
      {parts.map((part, index) => {
        const displayMode = part.startsWith('$$') && part.endsWith('$$');
        const isMath = displayMode || (part.startsWith('$') && part.endsWith('$'));
        if (!isMath) return <React.Fragment key={index}>{part}</React.Fragment>;
        if (!katexRenderer) {
          return (
            <span
              key={index}
              title={rendererLoadFailed ? 'Persamaan gagal dimuat dalam format matematika.' : undefined}
            >
              {part}
            </span>
          );
        }

        const expression = displayMode ? part.slice(2, -2) : part.slice(1, -1);
        const rendered = katexRenderer.renderToString(expression, {
          displayMode,
          throwOnError: false,
          trust: false,
        });
        return (
          <span
            key={index}
            className={displayMode ? 'block overflow-x-auto py-1' : 'inline-block max-w-full align-middle'}
            dangerouslySetInnerHTML={{ __html: rendered }}
          />
        );
      })}
    </span>
  );
};
