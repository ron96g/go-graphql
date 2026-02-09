import { InfoModal, InfoSection, InfoRow } from "./InfoModal";
import type { ApiSubscription, EventSubscription } from "../../graphql/types";

type Subscription = ApiSubscription | EventSubscription;

interface SubscriptionInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
  subscription: Subscription | null;
}

// Type guard to check if subscription is ApiSubscription
function isApiSubscription(sub: Subscription): sub is ApiSubscription {
  return "basepath" in sub;
}

export function SubscriptionInfoModal({ isOpen, onClose, subscription }: SubscriptionInfoModalProps) {
  if (!subscription) return null;

  const isApi = isApiSubscription(subscription);
  const targetOwner = subscription.target?.owner;
  const targetTeam = targetOwner?.ownerTeam;

  const icon = (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
      />
    </svg>
  );

  return (
    <InfoModal
      isOpen={isOpen}
      onClose={onClose}
      title={isApi ? "API Subscription Details" : "Event Subscription Details"}
      icon={icon}
    >
      {/* Subscription Info */}
      <InfoSection title="Subscription">
        <InfoRow
          label="Type"
          value={
            <span className={`inline-flex items-center gap-1.5 ${isApi ? "text-[var(--color-api)]" : "text-[var(--color-event)]"}`}>
              <span className={`w-2 h-2 rounded-full ${isApi ? "bg-[var(--color-api)]" : "bg-[var(--color-event)]"}`} />
              {isApi ? "API" : "Event"}
            </span>
          }
        />
        <InfoRow
          label={isApi ? "Base Path" : "Event Type"}
          value={
            <code className="text-xs bg-tertiary px-1.5 py-0.5 rounded font-mono">
              {isApi ? subscription.basepath : (subscription as EventSubscription).eventtype}
            </code>
          }
        />
      </InfoSection>

      {/* Target Exposure Info */}
      {subscription.target && (
        <InfoSection title="Target Exposure">
          <InfoRow
            label={isApi ? "Endpoint" : "Event Type"}
            value={
              <code className="text-xs bg-tertiary px-1.5 py-0.5 rounded font-mono">
                {isApi ? subscription.target.basepath : (subscription.target as any).eventtype}
              </code>
            }
          />
          {targetOwner && (
            <>
              <InfoRow label="Exposed By App" value={targetOwner.name} />
              <InfoRow
                label="App ID"
                value={
                  targetOwner.appID ? (
                    <code className="text-xs bg-tertiary px-1.5 py-0.5 rounded font-mono">
                      {targetOwner.appID}
                    </code>
                  ) : null
                }
              />
            </>
          )}
        </InfoSection>
      )}

      {/* Owner Team Contact */}
      {targetTeam && (
        <InfoSection title="Exposure Owner Team">
          <InfoRow label="Team" value={targetTeam.name} />
          <InfoRow
            label="Contact Email"
            value={
              targetTeam.contactEmail ? (
                <a
                  href={`mailto:${targetTeam.contactEmail}`}
                  className="text-[var(--color-cyan)] hover:underline"
                >
                  {targetTeam.contactEmail}
                </a>
              ) : null
            }
          />
        </InfoSection>
      )}

      {/* Approval Status */}
      {subscription.approval && (
        <InfoSection title="Approval">
          <InfoRow
            label="Status"
            value={
              <span className={`inline-flex items-center gap-1.5 ${
                subscription.approval.status === "GRANTED"
                  ? "text-[var(--color-success)]"
                  : subscription.approval.status === "PAUSED"
                  ? "text-[var(--color-warning)]"
                  : "text-[var(--color-error)]"
              }`}>
                {subscription.approval.status}
              </span>
            }
          />
          <InfoRow
            label="Granted At"
            value={new Date(subscription.approval.grantedAt).toLocaleString()}
          />
        </InfoSection>
      )}
    </InfoModal>
  );
}
