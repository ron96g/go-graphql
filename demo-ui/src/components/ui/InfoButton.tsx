interface InfoButtonProps {
  onClick: (e: React.MouseEvent) => void;
  className?: string;
  title?: string;
}

export function InfoButton({ onClick, className = "", title = "Show details" }: InfoButtonProps) {
  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onClick(e);
  };

  return (
    <button
      onClick={handleClick}
      className={`p-1 rounded hover:bg-secondary transition-colors text-muted hover:text-[var(--color-cyan)] ${className}`}
      title={title}
    >
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
        />
      </svg>
    </button>
  );
}
