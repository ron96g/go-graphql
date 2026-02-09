import { useState } from "react";
import { useMutation } from "@apollo/client/react";
import type { ApiExposure, EventExposure, SubscriberInfo, ApprovalStatus } from "../../graphql/types";
import { TRANSITION_APPROVAL_REQUEST, TRANSITION_APPROVAL } from "../../graphql/mutations";
import { StatusBadge } from "../ui/StatusBadge";
import { CopyLinkButton } from "../ui/CopyLinkButton";
import { InfoButton } from "../ui/InfoButton";
import { ApprovalModal, type ApprovalActionType } from "../ui/ApprovalModal";
import { SubscriberInfoModal } from "../ui/SubscriberInfoModal";

interface ExposuresSectionProps {
  apiExposures: ApiExposure[];
  eventExposures: EventExposure[];
  onApprovalAction?: () => void;
}

interface SubscribersListProps {
  subscribers: SubscriberInfo[];
  onApprovalAction?: () => void;
}

interface ModalState {
  isOpen: boolean;
  action: ApprovalActionType;
  requestId: string;
  subscriberName: string;
}

type ApprovalTransitionAction = "GRANT" | "REJECT" | "PAUSE" | "RESUME";

function SubscribersList({ subscribers, onApprovalAction }: SubscribersListProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [modalState, setModalState] = useState<ModalState>({
    isOpen: false,
    action: "GRANT",
    requestId: "",
    subscriberName: "",
  });
  const [selectedSubscriber, setSelectedSubscriber] = useState<SubscriberInfo | null>(null);

  // Mutation for pending approval requests
  const [transitionApprovalRequest, { loading: requestLoading }] = useMutation(TRANSITION_APPROVAL_REQUEST, {
    onCompleted: () => {
      setModalState((prev) => ({ ...prev, isOpen: false }));
      onApprovalAction?.();
    },
    onError: (error) => {
      console.error("Failed to transition approval request:", error);
      alert(`Failed to transition approval request: ${error.message}`);
    },
  });

  // Mutation for existing approvals
  const [transitionApproval, { loading: approvalLoading }] = useMutation(TRANSITION_APPROVAL, {
    onCompleted: () => {
      onApprovalAction?.();
    },
    onError: (error) => {
      console.error("Failed to transition approval:", error);
      alert(`Failed to transition approval: ${error.message}`);
    },
  });

  const loading = requestLoading || approvalLoading;

  const openModal = (action: ApprovalActionType, requestId: string, subscriberName: string) => {
    setModalState({
      isOpen: true,
      action,
      requestId,
      subscriberName,
    });
  };

  const closeModal = () => {
    setModalState((prev) => ({ ...prev, isOpen: false }));
  };

  const handleConfirm = (action: ApprovalActionType, comment: string) => {
    transitionApprovalRequest({
      variables: {
        id: modalState.requestId,
        action,
        comment: comment || undefined,
      },
    });
  };

  const handleApprovalTransition = (approvalId: string, action: ApprovalTransitionAction) => {
    transitionApproval({
      variables: {
        id: approvalId,
        action,
      },
    });
  };

  if (subscribers.length === 0) {
    return <p className="text-xs text-muted italic">No subscribers</p>;
  }

  const visibleSubscribers = isExpanded ? subscribers : subscribers.slice(0, 3);
  const hasMore = subscribers.length > 3;

  // Render action buttons based on approval status
  const renderApprovalActions = (approvalId: string, status: ApprovalStatus) => {
    switch (status) {
      case "GRANTED":
        return (
          <>
            <button
              onClick={() => handleApprovalTransition(approvalId, "PAUSE")}
              disabled={loading}
              className="px-2 py-0.5 text-xs font-medium rounded bg-[var(--color-warning-bg)] text-[var(--color-warning)] hover:opacity-80 disabled:opacity-50 transition-opacity"
              title="Pause access"
            >
              Pause
            </button>
            <button
              onClick={() => handleApprovalTransition(approvalId, "REJECT")}
              disabled={loading}
              className="px-2 py-0.5 text-xs font-medium rounded bg-[var(--color-error-bg)] text-[var(--color-error)] hover:opacity-80 disabled:opacity-50 transition-opacity"
              title="Revoke access"
            >
              Revoke
            </button>
          </>
        );
      case "PAUSED":
        return (
          <button
            onClick={() => handleApprovalTransition(approvalId, "RESUME")}
            disabled={loading}
            className="px-2 py-0.5 text-xs font-medium rounded bg-[var(--color-success-bg)] text-[var(--color-success)] hover:opacity-80 disabled:opacity-50 transition-opacity"
            title="Resume access"
          >
            Resume
          </button>
        );
      case "REJECTED":
        return (
          <button
            onClick={() => handleApprovalTransition(approvalId, "GRANT")}
            disabled={loading}
            className="px-2 py-0.5 text-xs font-medium rounded bg-[var(--color-success-bg)] text-[var(--color-success)] hover:opacity-80 disabled:opacity-50 transition-opacity"
            title="Re-grant access"
          >
            Grant
          </button>
        );
      default:
        return null;
    }
  };

  return (
    <>
      <div className="mt-2">
        <div className="space-y-2">
          {visibleSubscribers.map((sub) => {
            const latestRequest = sub.approvalRequests.edges[0]?.node;
            const isPending = !sub.approval && latestRequest?.status === "PENDING";
            const approvalStatus = sub.approval?.status;

            // Determine display status
            const displayStatus = sub.approval
              ? sub.approval.status
              : latestRequest?.status === "PENDING"
              ? "PENDING"
              : latestRequest?.status === "REJECTED"
              ? "REJECTED"
              : "NO_APPROVAL";

            return (
              <div
                key={sub.id}
                className="flex items-center justify-between bg-card rounded px-2 py-1.5"
              >
                <div className="flex items-center gap-1">
                  <span className="text-xs font-medium text-primary">
                    {sub.owner.ownerTeam?.name ?? sub.owner.name}
                    {sub.owner.ownerTeam && (
                      <span className="text-muted font-normal"> ({sub.owner.name})</span>
                    )}
                  </span>
                  <InfoButton onClick={() => setSelectedSubscriber(sub)} title="Show subscriber details" />
                </div>
                <div className="flex items-center gap-2">
                  {/* Pending request actions (with modal for comment) */}
                  {isPending && latestRequest && (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => openModal("GRANT", latestRequest.id, sub.owner.ownerTeam?.name ?? sub.owner.name)}
                        disabled={loading}
                        className="px-2 py-0.5 text-xs font-medium rounded bg-[var(--color-success-bg)] text-[var(--color-success)] hover:opacity-80 disabled:opacity-50 transition-opacity"
                        title="Grant access"
                      >
                        Grant
                      </button>
                      <button
                        onClick={() => openModal("REJECT", latestRequest.id, sub.owner.ownerTeam?.name ?? sub.owner.name)}
                        disabled={loading}
                        className="px-2 py-0.5 text-xs font-medium rounded bg-[var(--color-error-bg)] text-[var(--color-error)] hover:opacity-80 disabled:opacity-50 transition-opacity"
                        title="Reject access"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                  {/* Existing approval actions (no modal needed) */}
                  {sub.approval && approvalStatus && (
                    <div className="flex items-center gap-1">
                      {renderApprovalActions(sub.approval.id, approvalStatus)}
                    </div>
                  )}
                  <StatusBadge status={displayStatus as any} />
                </div>
              </div>
            );
          })}
        </div>

        {hasMore && (
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="mt-2 text-xs text-magenta hover:opacity-80"
          >
            {isExpanded
              ? "Show less"
              : `Show ${subscribers.length - 3} more subscriber${
                  subscribers.length - 3 !== 1 ? "s" : ""
                }`}
          </button>
        )}
      </div>

      <ApprovalModal
        isOpen={modalState.isOpen}
        onClose={closeModal}
        onConfirm={handleConfirm}
        action={modalState.action}
        subscriberName={modalState.subscriberName}
        isLoading={requestLoading}
      />

      <SubscriberInfoModal
        isOpen={selectedSubscriber !== null}
        onClose={() => setSelectedSubscriber(null)}
        subscriber={selectedSubscriber}
      />
    </>
  );
}

interface ExposureCardProps<T> {
  exposure: T;
  onApprovalAction?: () => void;
}

function ApiExposureCard({ exposure, onApprovalAction }: ExposureCardProps<ApiExposure>) {
  const subscribers = exposure.subscriptions?.edges.map((e) => e.node) ?? [];
  const totalSubscribers = exposure.subscriptions?.totalCount ?? 0;
  const elementId = `exp-api-${exposure.id}`;

  return (
    <div
      id={elementId}
      className="bg-[var(--color-api-exposure-bg)] border border-[var(--color-api-exposure)] border-opacity-30 rounded-lg p-4"
    >
      <div className="flex items-start justify-between mb-2">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <span className="font-medium text-primary">{exposure.type}</span>
            <span className="badge-api-exposure text-xs px-2 py-0.5 rounded">
              API Exposure
            </span>
            <CopyLinkButton elementId={elementId} />
          </div>
          <p className="text-sm text-secondary font-mono">{exposure.basepath}</p>
        </div>
        <span className="text-xs text-muted">
          {totalSubscribers} subscriber{totalSubscribers !== 1 ? "s" : ""}
        </span>
      </div>

      <div className="mt-3 pt-3 border-t border-[var(--color-api-exposure)] border-opacity-20">
        <p className="text-xs font-medium text-secondary mb-2">Subscribers</p>
        <SubscribersList subscribers={subscribers} onApprovalAction={onApprovalAction} />
      </div>
    </div>
  );
}

function EventExposureCard({ exposure, onApprovalAction }: ExposureCardProps<EventExposure>) {
  const subscribers = exposure.subscriptions?.edges.map((e) => e.node) ?? [];
  const totalSubscribers = exposure.subscriptions?.totalCount ?? 0;
  const elementId = `exp-event-${exposure.id}`;

  return (
    <div
      id={elementId}
      className="bg-[var(--color-event-exposure-bg)] border border-[var(--color-event-exposure)] border-opacity-30 rounded-lg p-4"
    >
      <div className="flex items-start justify-between mb-2">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <span className="font-medium text-primary">{exposure.type}</span>
            <span className="badge-event-exposure text-xs px-2 py-0.5 rounded">
              Event Exposure
            </span>
            <CopyLinkButton elementId={elementId} />
          </div>
          <p className="text-sm text-secondary font-mono">{exposure.eventtype}</p>
        </div>
        <span className="text-xs text-muted">
          {totalSubscribers} subscriber{totalSubscribers !== 1 ? "s" : ""}
        </span>
      </div>

      <div className="mt-3 pt-3 border-t border-[var(--color-event-exposure)] border-opacity-20">
        <p className="text-xs font-medium text-secondary mb-2">Subscribers</p>
        <SubscribersList subscribers={subscribers} onApprovalAction={onApprovalAction} />
      </div>
    </div>
  );
}

export function ExposuresSection({
  apiExposures,
  eventExposures,
  onApprovalAction,
}: ExposuresSectionProps) {
  const totalCount = apiExposures.length + eventExposures.length;

  if (totalCount === 0) {
    return (
      <div className="bg-tertiary rounded-lg p-6 text-center">
        <p className="text-muted">No exposures</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* API Exposures */}
      {apiExposures.length > 0 && (
        <div>
          <h4 className="text-sm font-semibold text-secondary mb-3 flex items-center gap-2">
            <span className="w-2 h-2 bg-[var(--color-api-exposure)] rounded-full"></span>
            API Exposures ({apiExposures.length})
          </h4>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {apiExposures.map((exp) => (
              <ApiExposureCard key={exp.id} exposure={exp} onApprovalAction={onApprovalAction} />
            ))}
          </div>
        </div>
      )}

      {/* Event Exposures */}
      {eventExposures.length > 0 && (
        <div>
          <h4 className="text-sm font-semibold text-secondary mb-3 flex items-center gap-2">
            <span className="w-2 h-2 bg-[var(--color-event-exposure)] rounded-full"></span>
            Event Exposures ({eventExposures.length})
          </h4>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {eventExposures.map((exp) => (
              <EventExposureCard key={exp.id} exposure={exp} onApprovalAction={onApprovalAction} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
