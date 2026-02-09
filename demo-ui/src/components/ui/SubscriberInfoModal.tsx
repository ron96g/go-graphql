import { InfoModal, InfoSection, InfoRow } from "./InfoModal";
import type { SubscriberInfo } from "../../graphql/types";

interface SubscriberInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
  subscriber: SubscriberInfo | null;
}

export function SubscriberInfoModal({ isOpen, onClose, subscriber }: SubscriberInfoModalProps) {
  if (!subscriber) return null;

  const subscriberApp = subscriber.owner;
  const subscriberTeam = subscriberApp.ownerTeam;

  const icon = (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
      />
    </svg>
  );

  return (
    <InfoModal
      isOpen={isOpen}
      onClose={onClose}
      title="Subscriber Details"
      icon={icon}
    >
      {/* Subscriber Application */}
      <InfoSection title="Subscriber Application">
        <InfoRow label="Application" value={subscriberApp.name} />
        <InfoRow
          label="App ID"
          value={
            subscriberApp.appID ? (
              <code className="text-xs bg-tertiary px-1.5 py-0.5 rounded font-mono">
                {subscriberApp.appID}
              </code>
            ) : null
          }
        />
      </InfoSection>

      {/* Subscriber Team */}
      {subscriberTeam && (
        <InfoSection title="Subscriber Team">
          <InfoRow label="Team" value={subscriberTeam.name} />
          <InfoRow
            label="Contact Email"
            value={
              subscriberTeam.contactEmail ? (
                <a
                  href={`mailto:${subscriberTeam.contactEmail}`}
                  className="text-[var(--color-cyan)] hover:underline"
                >
                  {subscriberTeam.contactEmail}
                </a>
              ) : null
            }
          />
        </InfoSection>
      )}

      {/* Approval Status */}
      {subscriber.approval && (
        <InfoSection title="Approval">
          <InfoRow
            label="Status"
            value={
              <span className={`inline-flex items-center gap-1.5 ${
                subscriber.approval.status === "GRANTED"
                  ? "text-[var(--color-success)]"
                  : subscriber.approval.status === "PAUSED"
                  ? "text-[var(--color-warning)]"
                  : "text-[var(--color-error)]"
              }`}>
                {subscriber.approval.status}
              </span>
            }
          />
          <InfoRow
            label="Granted At"
            value={new Date(subscriber.approval.grantedAt).toLocaleString()}
          />
        </InfoSection>
      )}

      {/* Latest Request */}
      {subscriber.approvalRequests.edges[0]?.node && (
        <InfoSection title="Latest Request">
          <InfoRow
            label="Status"
            value={subscriber.approvalRequests.edges[0].node.status}
          />
          {subscriber.approvalRequests.edges[0].node.requestedAt && (
            <InfoRow
              label="Requested At"
              value={new Date(subscriber.approvalRequests.edges[0].node.requestedAt).toLocaleString()}
            />
          )}
        </InfoSection>
      )}
    </InfoModal>
  );
}
