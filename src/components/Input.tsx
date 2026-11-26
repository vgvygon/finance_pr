import { useId, type InputHTMLAttributes } from 'react';
type Props = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
  hint?: string;
};
export function Input({ label, error, hint, id, ...props }: Props) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  return (
    <div className="field">
      <label htmlFor={fieldId}>{label}</label>
      <input
        id={fieldId}
        aria-invalid={!!error}
        aria-describedby={error || hint ? fieldId + '-message' : undefined}
        {...props}
      />
      {(error || hint) && (
        <small id={fieldId + '-message'} className={error ? 'field-error' : 'muted'}>
          {error || hint}
        </small>
      )}
    </div>
  );
}
