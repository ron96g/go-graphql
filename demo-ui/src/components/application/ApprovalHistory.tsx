import { useState } from "react";
import type { ApprovalRequest } from "../../graphql/types";
import { StatusBadge } from "../ui/StatusBadge";

interface ApprovalHistoryProps {
  requests: ApprovalRequest[];
  totalCount: number;
}

export function ApprovalHistory({ requests, totalCount }: ApprovalHistoryProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  if (requests.length === 0) {
    return (
      <p className="text-xs text-muted italic">No approval requests</p>
    );
  }

  const latestRequest = requests[0];
  const olderRequests = requests.slice(1);

  return (
    <div className="mt-2">
      {/* Latest request - always visible */}
      <div className="flex items-center gap-2 text-xs">
        <StatusBadge status={latestRequest.status} />
        <span className="text-secondary">
          {new Date(latestRequest.requestedAt).toLocaleDateString()}
        </span>
        {latestRequest.resolvedAt && (
          <span className="text-muted">
            → {new Date(latestRequest.resolvedAt).toLocaleDateString()}
          </span>
        )}
      </div>
      {latestRequest.comment && (
        <div className="mt-1.5 text-xs text-secondary bg-tertiary rounded px-2 py-1.5 border-l-2 border-[var(--color-magenta)]">
          <p className="whitespace-pre-wrap break-words">{latestRequest.comment}</p>
        </div>
      )}

      {/* Expandable history */}
      {olderRequests.length > 0 && (
        <div className="mt-2">
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="text-xs text-magenta hover:opacity-80 flex items-center gap-1"
          >
            <svg
              className={`w-3 h-3 transition-transform ${isExpanded ? "rotate-90" : ""}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 5l7 7-7 7"
              />
            </svg>
            {isExpanded ? "Hide" : "Show"} {olderRequests.length} older request
            {olderRequests.length !== 1 ? "s" : ""}
            {totalCount > requests.length && ` (${totalCount} total)`}
          </button>

          {isExpanded && (
            <div className="mt-2 pl-3 border-l-2 border-default space-y-3">
              {olderRequests.map((req) => (
                <div key={req.id}>
                  <div className="flex items-center gap-2 text-xs">
                    <StatusBadge status={req.status} />
                    <span className="text-secondary">
                      {new Date(req.requestedAt).toLocaleDateString()}
                    </span>
                    {req.resolvedAt && (
                      <span className="text-muted">
                        → {new Date(req.resolvedAt).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                  {req.comment && (
                    <div className="mt-1 text-xs text-muted bg-tertiary rounded px-2 py-1 border-l-2 border-[var(--color-muted)]">
                      <p className="whitespace-pre-wrap break-words">{req.comment}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
