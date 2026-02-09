import { useState } from "react";
import type { ApiSubscription, EventSubscription } from "../../graphql/types";
import { StatusBadge } from "../ui/StatusBadge";
import { CopyLinkButton } from "../ui/CopyLinkButton";
import { InfoButton } from "../ui/InfoButton";
import { SubscriptionInfoModal } from "../ui/SubscriptionInfoModal";
import { ApprovalHistory } from "./ApprovalHistory";

interface SubscriptionsSectionProps {
  apiSubscriptions: ApiSubscription[];
  eventSubscriptions: EventSubscription[];
}

function ApiSubscriptionCard({ subscription, onShowInfo }: { subscription: ApiSubscription; onShowInfo: (sub: ApiSubscription) => void }) {
  const approval = subscription.approval;
  const requests = subscription.approvalRequests?.edges.map((e) => e.node) ?? [];
  const totalRequests = subscription.approvalRequests?.totalCount ?? 0;
  const elementId = `sub-api-${subscription.id}`;

  return (
    <div
      id={elementId}
      className="bg-[var(--color-api-bg)] border border-[var(--color-api)] border-opacity-30 rounded-lg p-4"
    >
      <div className="flex items-start justify-between mb-2">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <span className="font-medium text-primary">{subscription.type}</span>
            <span className="badge-api text-xs px-2 py-0.5 rounded">API</span>
            <CopyLinkButton elementId={elementId} />
            <InfoButton onClick={() => onShowInfo(subscription)} title="Show subscription details" />
          </div>
          <p className="text-sm text-secondary font-mono">{subscription.basepath}</p>
        </div>
        {approval ? (
          <StatusBadge status={approval.status} />
        ) : (
          <StatusBadge status="NO_APPROVAL" />
        )}
      </div>

      {subscription.target && (
        <div className="mt-2 text-xs text-secondary">
          <span className="font-medium">Target:</span>{" "}
          <span className="font-mono">{subscription.target.basepath}</span>
          {subscription.target.owner?.ownerTeam && (
            <span className="ml-2 text-muted">
              (by {subscription.target.owner.ownerTeam.name})
            </span>
          )}
        </div>
      )}

      <div className="mt-3 pt-3 border-t border-[var(--color-api)] border-opacity-20">
        <p className="text-xs font-medium text-secondary mb-1">Approval History</p>
        <ApprovalHistory requests={requests} totalCount={totalRequests} />
      </div>
    </div>
  );
}

function EventSubscriptionCard({ subscription, onShowInfo }: { subscription: EventSubscription; onShowInfo: (sub: EventSubscription) => void }) {
  const approval = subscription.approval;
  const requests = subscription.approvalRequests?.edges.map((e) => e.node) ?? [];
  const totalRequests = subscription.approvalRequests?.totalCount ?? 0;
  const elementId = `sub-event-${subscription.id}`;

  return (
    <div
      id={elementId}
      className="bg-[var(--color-event-bg)] border border-[var(--color-event)] border-opacity-30 rounded-lg p-4"
    >
      <div className="flex items-start justify-between mb-2">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <span className="font-medium text-primary">{subscription.type}</span>
            <span className="badge-event text-xs px-2 py-0.5 rounded">Event</span>
            <CopyLinkButton elementId={elementId} />
            <InfoButton onClick={() => onShowInfo(subscription)} title="Show subscription details" />
          </div>
          <p className="text-sm text-secondary font-mono">{subscription.eventtype}</p>
        </div>
        {approval ? (
          <StatusBadge status={approval.status} />
        ) : (
          <StatusBadge status="NO_APPROVAL" />
        )}
      </div>

      {subscription.target && (
        <div className="mt-2 text-xs text-secondary">
          <span className="font-medium">Target:</span>{" "}
          <span className="font-mono">{subscription.target.eventtype}</span>
          {subscription.target.owner?.ownerTeam && (
            <span className="ml-2 text-muted">
              (by {subscription.target.owner.ownerTeam.name})
            </span>
          )}
        </div>
      )}

      <div className="mt-3 pt-3 border-t border-[var(--color-event)] border-opacity-20">
        <p className="text-xs font-medium text-secondary mb-1">Approval History</p>
        <ApprovalHistory requests={requests} totalCount={totalRequests} />
      </div>
    </div>
  );
}

export function SubscriptionsSection({
  apiSubscriptions,
  eventSubscriptions,
}: SubscriptionsSectionProps) {
  const [selectedSubscription, setSelectedSubscription] = useState<ApiSubscription | EventSubscription | null>(null);
  const totalCount = apiSubscriptions.length + eventSubscriptions.length;

  if (totalCount === 0) {
    return (
      <div className="bg-tertiary rounded-lg p-6 text-center">
        <p className="text-muted">No subscriptions</p>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-6">
        {/* API Subscriptions */}
        {apiSubscriptions.length > 0 && (
          <div>
            <h4 className="text-sm font-semibold text-secondary mb-3 flex items-center gap-2">
              <span className="w-2 h-2 bg-[var(--color-api)] rounded-full"></span>
              API Subscriptions ({apiSubscriptions.length})
            </h4>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {apiSubscriptions.map((sub) => (
                <ApiSubscriptionCard key={sub.id} subscription={sub} onShowInfo={setSelectedSubscription} />
              ))}
            </div>
          </div>
        )}

        {/* Event Subscriptions */}
        {eventSubscriptions.length > 0 && (
          <div>
            <h4 className="text-sm font-semibold text-secondary mb-3 flex items-center gap-2">
              <span className="w-2 h-2 bg-[var(--color-event)] rounded-full"></span>
              Event Subscriptions ({eventSubscriptions.length})
            </h4>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {eventSubscriptions.map((sub) => (
                <EventSubscriptionCard key={sub.id} subscription={sub} onShowInfo={setSelectedSubscription} />
              ))}
            </div>
          </div>
        )}
      </div>

      <SubscriptionInfoModal
        isOpen={selectedSubscription !== null}
        onClose={() => setSelectedSubscription(null)}
        subscription={selectedSubscription}
      />
    </>
  );
}
