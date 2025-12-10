import { useState, useEffect, useRef } from "react";

export type ApprovalActionType = "GRANT" | "REJECT";

interface ApprovalModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (action: ApprovalActionType, comment: string) => void;
  action: ApprovalActionType;
  subscriberName: string;
  isLoading?: boolean;
}

export function ApprovalModal({
  isOpen,
  onClose,
  onConfirm,
  action,
  subscriberName,
  isLoading = false,
}: ApprovalModalProps) {
  const [comment, setComment] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Reset comment and focus input when modal opens
  useEffect(() => {
    if (isOpen) {
      setComment("");
      // Focus the textarea after a short delay to ensure modal is rendered
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Handle escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen && !isLoading) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [isOpen, isLoading, onClose]);

  if (!isOpen) return null;

  const isGrant = action === "GRANT";
  const title = isGrant ? "Grant Access" : "Reject Access";
  const description = isGrant
    ? `Grant access to ${subscriberName}?`
    : `Reject access for ${subscriberName}?`;
  const confirmText = isGrant ? "Grant" : "Reject";
  const confirmClass = isGrant
    ? "bg-[var(--color-success)] hover:bg-[var(--color-success)] hover:opacity-90"
    : "bg-[var(--color-error)] hover:bg-[var(--color-error)] hover:opacity-90";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirm(action, comment.trim());
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={isLoading ? undefined : onClose}
      />

      {/* Modal */}
      <div className="relative bg-card border border-default rounded-lg shadow-xl w-full max-w-md mx-4 animate-in fade-in zoom-in-95 duration-200">
        <form onSubmit={handleSubmit}>
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-default">
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center ${
                  isGrant
                    ? "bg-[var(--color-success-bg)] text-[var(--color-success)]"
                    : "bg-[var(--color-error-bg)] text-[var(--color-error)]"
                }`}
              >
                {isGrant ? (
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                ) : (
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                )}
              </div>
              <h3 className="text-lg font-semibold text-primary">{title}</h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="text-muted hover:text-primary transition-colors disabled:opacity-50"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Body */}
          <div className="p-4 space-y-4">
            <p className="text-secondary">{description}</p>

            <div>
              <label htmlFor="comment" className="block text-sm font-medium text-secondary mb-2">
                Comment (optional)
              </label>
              <textarea
                ref={inputRef}
                id="comment"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder={isGrant ? 'e.g., "LGTM", "Approved for production use"' : 'e.g., "Policy violation", "Requires security review"'}
                className="w-full px-3 py-2 bg-tertiary border border-default rounded-lg text-primary placeholder-muted focus:outline-none focus:ring-2 focus:ring-[var(--color-magenta)] focus:border-transparent resize-none"
                rows={3}
                disabled={isLoading}
              />
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 p-4 border-t border-default">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="px-4 py-2 text-sm font-medium text-secondary hover:text-primary bg-tertiary hover:bg-tertiary/80 rounded-lg transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className={`px-4 py-2 text-sm font-medium text-white rounded-lg transition-all disabled:opacity-50 flex items-center gap-2 ${confirmClass}`}
            >
              {isLoading && (
                <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
              )}
              {confirmText}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
