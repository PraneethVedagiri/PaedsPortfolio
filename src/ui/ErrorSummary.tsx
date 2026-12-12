import { useEffect, useRef } from 'react';

export interface Problem {
  /** The id of the field to jump to. */
  field: string;
  text: string;
}

/** NHS-style error summary: shown after a save attempt, focused so screen readers announce it,
 * with a link to each field that needs fixing. */
export function ErrorSummary({ problems }: { problems: Problem[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const key = problems.map((p) => p.text).join('|');
  useEffect(() => {
    if (key) ref.current?.focus();
  }, [key]);
  if (!problems.length) return null;
  return (
    <div className="error-summary" role="alert" tabIndex={-1} ref={ref}>
      <h3>There is a problem</h3>
      <ul>
        {problems.map((p) => (
          <li key={p.field + p.text}>
            <a
              href={`#${p.field}`}
              onClick={(e) => {
                e.preventDefault();
                document.getElementById(p.field)?.focus();
              }}
            >
              {p.text}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function FieldError({ text }: { text?: string }) {
  return text ? <span className="field-error">{text}</span> : null;
}
