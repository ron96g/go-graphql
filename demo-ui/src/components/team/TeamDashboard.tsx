import { useEffect, useState } from "react";
import { useQuery, useMutation } from "@apollo/client/react";
import { Link, useParams } from "react-router-dom";
import { GET_TEAM } from "../../graphql/queries";
import { ROTATE_TEAM_SECRET, ROTATE_TEAM_TOKEN } from "../../graphql/mutations";
import type { TeamQueryResult, TeamQueryVariables, ApplicationSummary } from "../../graphql/types";
import { LoadingSpinner } from "../ui/LoadingSpinner";
import { ErrorMessage } from "../ui/ErrorMessage";
import { useBreadcrumb } from "../Layout";

const PAGE_SIZE = 20;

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
          className={`p-2 rounded transition-colors ${copied ? "text-[var(--color-success)] bg-[var(--color-success-bg)]" : "text-secondary hover:text-primary hover:bg-tertiary"}`}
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

interface ApplicationCardProps {
  application: ApplicationSummary;
}

// Helper to count subscriptions by their latest request status
function countByLatestStatus(
  subscriptions: Array<{ node: { approvalRequests: { edges: Array<{ node: { status: string } }> } } }> | undefined,
  status: string
): number {
  if (!subscriptions) return 0;
  return subscriptions.filter(sub => {
    const latestRequest = sub.node.approvalRequests.edges[0]?.node;
    return latestRequest?.status === status;
  }).length;
}

function ApplicationCard({ application }: ApplicationCardProps) {
  const apiSubCount = application.subscribedApis.totalCount;
  const eventSubCount = application.subscribedEvents.totalCount;
  const apiExpCount = application.exposedApis?.totalCount ?? 0;
  const eventExpCount = application.exposedEvents?.totalCount ?? 0;

  // Subscriber side: count my unapproved subscriptions where latest request is REJECTED
  const rejectedApiSubs = countByLatestStatus(application.unapprovedApiSubscriptions?.edges, "REJECTED");
  const rejectedEventSubs = countByLatestStatus(application.unapprovedEventSubscriptions?.edges, "REJECTED");
  const rejectedRequestCount = rejectedApiSubs + rejectedEventSubs;

  // Subscriber side: count subscriptions with paused approval
  const pausedCount = (application.pausedApiSubscriptions?.totalCount ?? 0) +
    (application.pausedEventSubscriptions?.totalCount ?? 0);

  // Subscriber side: count subscriptions with revoked/rejected approval
  const revokedCount = (application.revokedApiSubscriptions?.totalCount ?? 0) +
    (application.revokedEventSubscriptions?.totalCount ?? 0);

  // Exposer side: count unapproved subscriptions to my exposures where latest request is PENDING
  const pendingApiExposureSubs = (application.exposedApis?.edges ?? []).reduce((sum, exp) => {
    return sum + countByLatestStatus(exp.node.subscriptions?.edges, "PENDING");
  }, 0);
  const pendingEventExposureSubs = (application.exposedEvents?.edges ?? []).reduce((sum, exp) => {
    return sum + countByLatestStatus(exp.node.subscriptions?.edges, "PENDING");
  }, 0);
  const pendingCount = pendingApiExposureSubs + pendingEventExposureSubs;

  const hasExposures = apiExpCount > 0 || eventExpCount > 0;
  const hasAlerts = rejectedRequestCount > 0 || pendingCount > 0 || pausedCount > 0 || revokedCount > 0;

  return (
    <Link
      to={`/applications/${application.id}`}
      className={`card block p-4 hover:border-[var(--color-magenta)] hover:shadow-md transition-all ${
        hasAlerts ? "ring-2 ring-[var(--color-warning)] ring-opacity-50" : ""
      }`}
    >
      <div className="flex items-center justify-between mb-3">
        <h4 className="font-semibold text-primary">{application.name}</h4>
        <div className="flex items-center gap-2 flex-wrap">
          {/* Alert indicators */}
          {pendingCount > 0 && (
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-[var(--color-warning-bg)] text-[var(--color-warning)]"
              title={`${pendingCount} pending approval${pendingCount !== 1 ? "s" : ""} to review`}
            >
              <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
              </svg>
              {pendingCount}
            </span>
          )}
          {rejectedRequestCount > 0 && (
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-[var(--color-error-bg)] text-[var(--color-error)]"
              title={`${rejectedRequestCount} rejected request${rejectedRequestCount !== 1 ? "s" : ""}`}
            >
              <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
              {rejectedRequestCount}
            </span>
          )}
          {pausedCount > 0 && (
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-[var(--color-warning-bg)] text-[var(--color-warning)]"
              title={`${pausedCount} paused approval${pausedCount !== 1 ? "s" : ""}`}
            >
              <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
              {pausedCount}
            </span>
          )}
          {revokedCount > 0 && (
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-[var(--color-error-bg)] text-[var(--color-error)]"
              title={`${revokedCount} revoked approval${revokedCount !== 1 ? "s" : ""}`}
            >
              <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M13.477 14.89A6 6 0 015.11 6.524l8.367 8.368zm1.414-1.414L6.524 5.11a6 6 0 008.367 8.367zM18 10a8 8 0 11-16 0 8 8 0 0116 0z" clipRule="evenodd" />
              </svg>
              {revokedCount}
            </span>
          )}
          <span className="text-xs bg-tertiary text-secondary px-2 py-0.5 rounded">
            {application.zone}
          </span>
        </div>
      </div>

      <div className="space-y-2">
        <div>
          <p className="text-xs text-muted mb-1">Subscriptions</p>
          <div className="flex gap-2">
            <span className="badge-api inline-flex items-center px-2 py-0.5 rounded text-xs font-medium">
              {apiSubCount} API{apiSubCount !== 1 ? "s" : ""}
            </span>
            <span className="badge-event inline-flex items-center px-2 py-0.5 rounded text-xs font-medium">
              {eventSubCount} Event{eventSubCount !== 1 ? "s" : ""}
            </span>
          </div>
        </div>

        {hasExposures && (
          <div>
            <p className="text-xs text-muted mb-1">Exposures</p>
            <div className="flex gap-2">
              {apiExpCount > 0 && (
                <span className="badge-api-exposure inline-flex items-center px-2 py-0.5 rounded text-xs font-medium">
                  {apiExpCount} API{apiExpCount !== 1 ? "s" : ""}
                </span>
              )}
              {eventExpCount > 0 && (
                <span className="badge-event-exposure inline-flex items-center px-2 py-0.5 rounded text-xs font-medium">
                  {eventExpCount} Event{eventExpCount !== 1 ? "s" : ""}
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </Link>
  );
}

export function TeamDashboard() {
  const { teamId } = useParams<{ teamId: string }>();
  const { setTeamInfo, setAppInfo } = useBreadcrumb();

  const { loading, error, data, fetchMore, refetch } = useQuery<TeamQueryResult, TeamQueryVariables>(
    GET_TEAM,
    {
      variables: { id: teamId!, appsFirst: PAGE_SIZE },
      skip: !teamId,
      fetchPolicy: "cache-and-network",
    }
  );

  const [rotateTeamSecret, { loading: rotatingSecret }] = useMutation(ROTATE_TEAM_SECRET, {
    onCompleted: () => refetch(),
    onError: (err) => alert(`Failed to rotate team secret: ${err.message}`),
  });

  const [rotateTeamToken, { loading: rotatingToken }] = useMutation(ROTATE_TEAM_TOKEN, {
    onCompleted: () => refetch(),
    onError: (err) => alert(`Failed to rotate team token: ${err.message}`),
  });

  const handleLoadMore = () => {
    const pageInfo = data?.node?.applications?.pageInfo;
    if (pageInfo?.endCursor) {
      fetchMore({
        variables: { id: teamId!, appsFirst: PAGE_SIZE, appsAfter: pageInfo.endCursor },
        updateQuery: (prev, { fetchMoreResult }) => {
          if (!fetchMoreResult?.node) return prev;
          return {
            node: {
              ...fetchMoreResult.node,
              applications: {
                ...fetchMoreResult.node.applications,
                edges: [
                  ...(prev.node?.applications?.edges ?? []),
                  ...fetchMoreResult.node.applications.edges,
                ],
              },
            },
          };
        },
      });
    }
  };

  const team = data?.node;

  // Update breadcrumb context when team data loads
  useEffect(() => {
    if (team) {
      setTeamInfo({ id: team.id, name: team.name });
      setAppInfo(null);
    }
    return () => {
      setTeamInfo(null);
    };
  }, [team, setTeamInfo, setAppInfo]);

  if (loading && !data) {
    return <LoadingSpinner message="Loading team..." />;
  }

  if (error) {
    return (
      <ErrorMessage
        title="Error loading team"
        message={error.message}
        hint="Make sure the GraphQL server is running on http://localhost:8081"
      />
    );
  }

  if (!team) {
    return <ErrorMessage title="Team not found" message="The requested team does not exist." />;
  }

  const applications = (team.applications?.edges?.map((e) => e.node) ?? []) as ApplicationSummary[];
  const totalCount = team.applications?.totalCount ?? 0;
  const hasMore = team.applications?.pageInfo?.hasNextPage ?? false;

  // Calculate team-level summary using the same logic as ApplicationCard
  const totalPending = applications.reduce((sum, app) => {
    const pendingApi = (app.exposedApis?.edges ?? []).reduce((s, exp) =>
      s + countByLatestStatus(exp.node.subscriptions?.edges, "PENDING"), 0);
    const pendingEvent = (app.exposedEvents?.edges ?? []).reduce((s, exp) =>
      s + countByLatestStatus(exp.node.subscriptions?.edges, "PENDING"), 0);
    return sum + pendingApi + pendingEvent;
  }, 0);

  const totalRejectedRequests = applications.reduce((sum, app) => {
    const rejectedApi = countByLatestStatus(app.unapprovedApiSubscriptions?.edges, "REJECTED");
    const rejectedEvent = countByLatestStatus(app.unapprovedEventSubscriptions?.edges, "REJECTED");
    return sum + rejectedApi + rejectedEvent;
  }, 0);

  const totalPaused = applications.reduce((sum, app) => {
    return sum +
      (app.pausedApiSubscriptions?.totalCount ?? 0) +
      (app.pausedEventSubscriptions?.totalCount ?? 0);
  }, 0);

  const totalRevoked = applications.reduce((sum, app) => {
    return sum +
      (app.revokedApiSubscriptions?.totalCount ?? 0) +
      (app.revokedEventSubscriptions?.totalCount ?? 0);
  }, 0);

  return (
    <div>
      <div className="mb-6">
        <div className="flex items-center gap-3 mb-2">
          <h2 className="text-2xl font-bold text-primary">{team.name}</h2>
          <span
            className={`px-2 py-1 rounded-full text-xs font-semibold ${
              team.type === "PLATFORM"
                ? "badge-api-exposure"
                : "badge-event-exposure"
            }`}
          >
            {team.type}
          </span>
        </div>
        <p className="text-secondary">{team.group}</p>
        <div className="flex items-center gap-4 mt-2 flex-wrap">
          <p className="text-sm text-muted">
            {totalCount} application{totalCount !== 1 ? "s" : ""}
          </p>
          {/* Team-level approval summary */}
          {totalPending > 0 && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-[var(--color-warning-bg)] text-[var(--color-warning)]">
              <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
              </svg>
              {totalPending} pending approval{totalPending !== 1 ? "s" : ""}
            </span>
          )}
          {totalRejectedRequests > 0 && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-[var(--color-error-bg)] text-[var(--color-error)]">
              <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
              {totalRejectedRequests} rejected request{totalRejectedRequests !== 1 ? "s" : ""}
            </span>
          )}
          {totalPaused > 0 && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-[var(--color-warning-bg)] text-[var(--color-warning)]">
              <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
              {totalPaused} paused approval{totalPaused !== 1 ? "s" : ""}
            </span>
          )}
          {totalRevoked > 0 && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-[var(--color-error-bg)] text-[var(--color-error)]">
              <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M13.477 14.89A6 6 0 015.11 6.524l8.367 8.368zm1.414-1.414L6.524 5.11a6 6 0 008.367 8.367zM18 10a8 8 0 11-16 0 8 8 0 0116 0z" clipRule="evenodd" />
              </svg>
              {totalRevoked} revoked approval{totalRevoked !== 1 ? "s" : ""}
            </span>
          )}
        </div>
      </div>

      {/* Team Credentials */}
      {(team.clientsecret || team.token) && (
        <div className="card p-4 mb-6">
          <h3 className="text-sm font-semibold text-primary mb-3">Team Credentials</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {team.clientsecret && (
              <div>
                <CopyableField label="Client Secret" value={team.clientsecret} isSecret />
                <button
                  onClick={() => rotateTeamSecret({ variables: { id: team.id } })}
                  disabled={rotatingSecret}
                  className="mt-2 inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded bg-[var(--color-magenta)] text-white hover:opacity-80 disabled:opacity-50 transition-opacity"
                  title="Rotate team client secret"
                >
                  <svg className={`w-3 h-3 ${rotatingSecret ? "animate-spin" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  {rotatingSecret ? "Rotating..." : "Rotate"}
                </button>
              </div>
            )}
            {team.token && (
              <div>
                <CopyableField label="Token" value={team.token} isSecret />
                <button
                  onClick={() => rotateTeamToken({ variables: { id: team.id } })}
                  disabled={rotatingToken}
                  className="mt-2 inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded bg-[var(--color-magenta)] text-white hover:opacity-80 disabled:opacity-50 transition-opacity"
                  title="Rotate team token"
                >
                  <svg className={`w-3 h-3 ${rotatingToken ? "animate-spin" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  {rotatingToken ? "Rotating..." : "Rotate"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {applications.length === 0 ? (
        <p className="text-muted text-center py-8">No applications in this team</p>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {applications.map((app) => (
              <ApplicationCard key={app.id} application={app} />
            ))}
          </div>

          {hasMore && (
            <div className="mt-6 text-center">
              <button
                onClick={handleLoadMore}
                disabled={loading}
                className="btn-magenta disabled:opacity-50"
              >
                {loading ? "Loading..." : "Load More"}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
