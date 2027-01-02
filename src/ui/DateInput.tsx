import { useEffect, useState, type InputHTMLAttributes } from 'react';
import { parseUkDate, toUkNumeric } from '../domain/dates';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange'> & {
  /** ISO date (yyyy-mm-dd), or '' for none. */
  value: string;
  /** Called with the ISO date, or '' when the box is cleared. Same shape as a native input's
   * change event, so it can replace <input type="date"> directly. */
  onChange(e: { target: { value: string } }): void;
};

/** A date box that always reads and writes UK style (dd/mm/yyyy), whatever the browser's
 * language. The browser's own date box follows its locale, which can put the month first. */
export function DateInput({ value, onChange, onBlur, className, ...rest }: Props) {
  const [text, setText] = useState(toUkNumeric(value));
  const [bad, setBad] = useState(false);
  // Follow changes made elsewhere, unless the box holds the same date already.
  useEffect(() => {
    // A half-typed date cleared the value: keep what was typed on screen so it can be fixed.
    if (!value && text.trim() && !parseUkDate(text)) return;
    if (parseUkDate(text) !== value) setText(toUkNumeric(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <input
      {...rest}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      placeholder="dd/mm/yyyy"
      className={[className, 'date-input', bad ? 'invalid' : ''].filter(Boolean).join(' ')}
      aria-invalid={bad || rest['aria-invalid'] || undefined}
      value={text}
      onChange={(e) => {
        const t = e.target.value;
        setText(t);
        const iso = parseUkDate(t);
        if (iso) {
          setBad(false);
          onChange({ target: { value: iso } });
        } else if (!t.trim()) {
          setBad(false);
          onChange({ target: { value: '' } });
        }
      }}
      onBlur={(e) => {
        const iso = parseUkDate(text);
        if (iso) setText(toUkNumeric(iso));
        setBad(!!text.trim() && !iso);
        // A date that doesn't read as one must not leave the last good date behind it.
        if (text.trim() && !iso && value) onChange({ target: { value: '' } });
        onBlur?.(e);
      }}
    />
  );
}
