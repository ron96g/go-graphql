import { useEffect } from "react";

interface InfoModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}

export function InfoModal({ isOpen, onClose, title, icon, children }: InfoModalProps) {
  // Handle escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative bg-card border border-default rounded-lg shadow-xl w-full max-w-lg mx-4 animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-default">
          <div className="flex items-center gap-3">
            {icon && (
              <div className="w-10 h-10 rounded-full flex items-center justify-center bg-[var(--color-cyan-bg)] text-[var(--color-cyan)]">
                {icon}
              </div>
            )}
            <h3 className="text-lg font-semibold text-primary">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-muted hover:text-primary transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="p-4">
          {children}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end p-4 border-t border-default">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-secondary hover:text-primary bg-tertiary hover:bg-tertiary/80 rounded-lg transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

// Reusable info row component
interface InfoRowProps {
  label: string;
  value: React.ReactNode;
  icon?: React.ReactNode;
}

export function InfoRow({ label, value, icon }: InfoRowProps) {
  return (
    <div className="flex items-start gap-3 py-2">
      {icon && <span className="text-muted mt-0.5">{icon}</span>}
      <div className="flex-1 min-w-0">
        <dt className="text-xs font-medium text-muted uppercase tracking-wide">{label}</dt>
        <dd className="text-sm text-primary mt-0.5 break-words">{value || <span className="text-muted italic">Not set</span>}</dd>
      </div>
    </div>
  );
}

// Section header for grouping info
interface InfoSectionProps {
  title: string;
  children: React.ReactNode;
}

export function InfoSection({ title, children }: InfoSectionProps) {
  return (
    <div className="mb-4 last:mb-0">
      <h4 className="text-sm font-semibold text-secondary mb-2 pb-1 border-b border-default">{title}</h4>
      <dl className="space-y-1">
        {children}
      </dl>
    </div>
  );
}
