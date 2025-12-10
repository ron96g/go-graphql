import type { ApprovalRequestStatus, ApprovalStatus } from "../../graphql/types";

interface StatusBadgeProps {
  status: ApprovalRequestStatus | ApprovalStatus | "APPROVED" | "NO_APPROVAL";
  size?: "sm" | "md";
}

export function StatusBadge({ status, size = "sm" }: StatusBadgeProps) {
  const sizeClasses = size === "sm" ? "px-2 py-0.5 text-xs" : "px-3 py-1 text-sm";

  const statusConfig: Record<string, { className: string; label: string }> = {
    PENDING: { className: "status-pending", label: "Pending" },
    GRANTED: { className: "status-approved", label: "Granted" },
    APPROVED: { className: "status-approved", label: "Approved" },
    PAUSED: { className: "status-pending", label: "Paused" },
    REJECTED: { className: "status-rejected", label: "Rejected" },
    NO_APPROVAL: { className: "bg-tertiary text-muted", label: "No Approval" },
  };

  const config = statusConfig[status] ?? { className: "bg-tertiary text-muted", label: status };

  return (
    <span
      className={`inline-flex items-center rounded-full font-medium ${config.className} ${sizeClasses}`}
    >
      {config.label}
    </span>
  );
}
