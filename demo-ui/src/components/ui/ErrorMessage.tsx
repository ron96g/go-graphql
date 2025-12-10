interface ErrorMessageProps {
  title?: string;
  message: string;
  hint?: string;
}

export function ErrorMessage({
  title = "Error",
  message,
  hint,
}: ErrorMessageProps) {
  return (
    <div className="bg-[var(--color-error-bg)] border border-[var(--color-error)] rounded-lg p-4 m-4">
      <h3 className="text-[var(--color-error)] font-semibold">{title}</h3>
      <p className="text-[var(--color-error)] opacity-80 text-sm mt-1">{message}</p>
      {hint && <p className="text-[var(--color-error)] opacity-60 text-xs mt-2">{hint}</p>}
    </div>
  );
}
