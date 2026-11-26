import { useId, type SelectHTMLAttributes } from 'react';
type Props = SelectHTMLAttributes<HTMLSelectElement> & { label: string; error?: string };
export function Select({ label, error, id, children, ...props }: Props) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  return (
    <div className="field">
      <label htmlFor={fieldId}>{label}</label>
      <select
        id={fieldId}
        aria-invalid={!!error}
        aria-describedby={error ? fieldId + '-error' : undefined}
        {...props}
      >
        {children}
      </select>
      {error && (
        <small id={fieldId + '-error'} className="field-error">
          {error}
        </small>
      )}
    </div>
  );
}
