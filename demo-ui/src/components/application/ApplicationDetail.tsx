import { useQuery, useMutation } from "@apollo/client/react";
import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { GET_APPLICATION } from "../../graphql/queries";
import { ROTATE_APPLICATION_SECRET } from "../../graphql/mutations";
import type { ApplicationQueryResult, ApplicationQueryVariables } from "../../graphql/types";
import { useDeepLinkHighlight } from "../../hooks/useDeepLinkHighlight";
import { useBreadcrumb } from "../Layout";
import { CopyLinkButton } from "../ui/CopyLinkButton";
import { ErrorMessage } from "../ui/ErrorMessage";
import { LoadingSpinner } from "../ui/LoadingSpinner";
import { ExposuresSection } from "./ExposuresSection";
import { SubscriptionsSection } from "./SubscriptionsSection";

type TabType = "subscriptions" | "exposures";

// Helper to determine which tab should be active based on URL hash
function getTabFromHash(hash: string): TabType {
  if (hash.startsWith("#exp")) {
    return "exposures";
  }
  if (hash.startsWith("#sub")) {
    return "subscriptions";
  }
  return "subscriptions"; // default
}

function CopyableField({ label, value, isSecret = false }: { label: string; value: string; isSecret?: boolean }) {
  const [isVisible, setIsVisible] = useState(!isSecret);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div>
      <span className="text-xs text-muted">{label}</span>
      <div className="flex items-center gap-2 mt-1">
        <div className="flex-1 font-mono text-sm bg-tertiary px-3 py-2 rounded border border-default text-primary truncate">
          {isSecret && !isVisible ? "••••••••••••••••••••••••" : value}
        </div>
        {isSecret && (
          <button
            onClick={() => setIsVisible(!isVisible)}
            className="p-2 text-secondary hover:text-primary hover:bg-tertiary rounded transition-colors"
            title={isVisible ? "Hide" : "Show"}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {isVisible ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
              ) : (
                <>
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </>
              )}
            </svg>
          </button>
        )}
        <button
          onClick={handleCopy}
          className={`p-2 rounded transition-colors ${copied ? "text-[var(--color-success)] bg-[var(--color-success-bg)]" : "text-secondary hover:text-primary hover:bg-tertiary"
            }`}
          title={copied ? "Copied!" : "Copy"}
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            {copied ? (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            ) : (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
            )}
          </svg>
        </button>
      </div>
    </div>
  );
}

export function ApplicationDetail() {
  const { applicationId } = useParams<{ applicationId: string }>();
  const location = useLocation();
  const [activeTab, setActiveTab] = useState<TabType>(() => getTabFromHash(location.hash));
  const { setTeamInfo, setAppInfo } = useBreadcrumb();

  // Update active tab when URL hash changes (e.g., from deep link navigation)
  useEffect(() => {
    const tabFromHash = getTabFromHash(location.hash);
    setActiveTab(tabFromHash);
  }, [location.hash]);

  // Enable deep link highlighting
  useDeepLinkHighlight();

  const { loading, error, data, refetch } = useQuery<ApplicationQueryResult, ApplicationQueryVariables>(
    GET_APPLICATION,
    {
      variables: { id: applicationId! },
      skip: !applicationId,
      fetchPolicy: "cache-and-network",
    }
  );

  const [rotateSecret, { loading: rotatingSecret }] = useMutation(ROTATE_APPLICATION_SECRET, {
    onCompleted: () => refetch(),
    onError: (err) => alert(`Failed to rotate secret: ${err.message}`),
  });

  const application = data?.node;

  // Update breadcrumb context when application data loads
  // NOTE: useEffect must be called before any conditional returns to satisfy React's rules of hooks
  useEffect(() => {
    if (application) {
      setAppInfo({ name: application.name });
      if (application.ownerTeam) {
        setTeamInfo({ id: application.ownerTeam.id, name: application.ownerTeam.name });
      }
    }
    return () => {
      setAppInfo(null);
    };
  }, [application, setTeamInfo, setAppInfo]);

  if (loading && !data) {
    return <LoadingSpinner message="Loading application..." />;
  }

  if (error) {
    return (
      <ErrorMessage
        title="Error loading application"
        message={error.message}
        hint="Make sure the GraphQL server is running on http://localhost:8081"
      />
    );
  }

  if (!application) {
    return <ErrorMessage title="Application not found" message="The requested application does not exist." />;
  }

  const apiSubs = application.subscribedApis?.edges.map((e) => e.node) ?? [];
  const eventSubs = application.subscribedEvents?.edges.map((e) => e.node) ?? [];
  const apiExps = application.exposedApis?.edges.map((e) => e.node) ?? [];
  const eventExps = application.exposedEvents?.edges.map((e) => e.node) ?? [];

  const subscriptionCount = apiSubs.length + eventSubs.length;
  const exposureCount = apiExps.length + eventExps.length;

  const appElementId = `app-${application.id}`;

  return (
    <div>
      {/* Header */}
      <div id={appElementId} className="card p-6 mb-6">
        <div className="flex items-start justify-between mb-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-2xl font-bold text-primary">{application.name}</h2>
              <CopyLinkButton elementId={appElementId} />
            </div>
            {application.ownerTeam && (
              <Link
                to={`/teams/${application.ownerTeam.id}`}
                className="text-sm text-magenta hover:opacity-80"
              >
                {application.ownerTeam.name}
              </Link>
            )}
          </div>
          <span className="text-sm bg-tertiary text-secondary px-3 py-1 rounded-full">
            {application.zone}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <CopyableField label="Client ID" value={application.clientid} />
          <div>
            <CopyableField label="Client Secret" value={application.clientsecret} isSecret />
            <button
              onClick={() => rotateSecret({ variables: { id: application.id } })}
              disabled={rotatingSecret}
              className="mt-2 inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded bg-[var(--color-magenta)] text-white hover:opacity-80 disabled:opacity-50 transition-opacity"
              title="Rotate client secret"
            >
              <svg className={`w-3 h-3 ${rotatingSecret ? "animate-spin" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              {rotatingSecret ? "Rotating..." : "Rotate"}
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-4 gap-4 mt-6 pt-6 border-t border-default">
          <div className="text-center">
            <span className="text-2xl font-bold text-[var(--color-api)]">{apiSubs.length}</span>
            <p className="text-xs text-muted mt-1">API Subs</p>
          </div>
          <div className="text-center">
            <span className="text-2xl font-bold text-[var(--color-event)]">{eventSubs.length}</span>
            <p className="text-xs text-muted mt-1">Event Subs</p>
          </div>
          <div className="text-center">
            <span className="text-2xl font-bold text-[var(--color-api-exposure)]">{apiExps.length}</span>
            <p className="text-xs text-muted mt-1">API Exps</p>
          </div>
          <div className="text-center">
            <span className="text-2xl font-bold text-[var(--color-event-exposure)]">{eventExps.length}</span>
            <p className="text-xs text-muted mt-1">Event Exps</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-default mb-6">
        <button
          onClick={() => setActiveTab("subscriptions")}
          className={`px-6 py-3 text-sm font-medium border-b-2 transition-colors ${activeTab === "subscriptions"
              ? "border-[var(--color-magenta)] text-magenta"
              : "border-transparent text-secondary hover:text-primary"
            }`}
        >
          Subscriptions ({subscriptionCount})
        </button>
        <button
          onClick={() => setActiveTab("exposures")}
          className={`px-6 py-3 text-sm font-medium border-b-2 transition-colors ${activeTab === "exposures"
              ? "border-[var(--color-magenta)] text-magenta"
              : "border-transparent text-secondary hover:text-primary"
            }`}
        >
          Exposures ({exposureCount})
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === "subscriptions" ? (
        <SubscriptionsSection apiSubscriptions={apiSubs} eventSubscriptions={eventSubs} />
      ) : (
        <ExposuresSection
          apiExposures={apiExps}
          eventExposures={eventExps}
          onApprovalAction={() => refetch()}
        />
      )}
    </div>
  );
}
