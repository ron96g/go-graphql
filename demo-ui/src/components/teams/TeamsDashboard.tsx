import { useState } from "react";
import { useQuery } from "@apollo/client/react";
import { Link } from "react-router-dom";
import { GET_TEAMS } from "../../graphql/queries";
import type { TeamsQueryResult, TeamsQueryVariables } from "../../graphql/types";
import { LoadingSpinner } from "../ui/LoadingSpinner";
import { ErrorMessage } from "../ui/ErrorMessage";

const PAGE_SIZE = 10;

interface TeamCardProps {
  team: {
    id: string;
    name: string;
    group: string;
    type: "CUSTOMER" | "PLATFORM";
    createdAt: string;
    applications: { totalCount: number };
  };
}

function TeamCard({ team }: TeamCardProps) {
  return (
    <Link
      to={`/teams/${team.id}`}
      className="card block p-5 hover:border-[var(--color-magenta)] hover:shadow-md transition-all"
    >
      <div className="flex items-start justify-between mb-3">
        <div>
          <h3 className="text-lg font-bold text-primary">{team.name}</h3>
          <p className="text-sm text-secondary">{team.group}</p>
        </div>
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

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-secondary">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
            />
          </svg>
          <span className="text-sm">
            {team.applications.totalCount} application
            {team.applications.totalCount !== 1 ? "s" : ""}
          </span>
        </div>
        <span className="text-xs text-muted">
          Created {new Date(team.createdAt).toLocaleDateString()}
        </span>
      </div>
    </Link>
  );
}

export function TeamsDashboard() {
  const [cursor, setCursor] = useState<string | undefined>();

  const { loading, error, data, fetchMore } = useQuery<TeamsQueryResult, TeamsQueryVariables>(
    GET_TEAMS,
    {
      variables: { first: PAGE_SIZE, after: cursor },
      fetchPolicy: "cache-and-network",
    }
  );

  const handleLoadMore = () => {
    if (data?.teams.pageInfo.endCursor) {
      fetchMore({
        variables: { first: PAGE_SIZE, after: data.teams.pageInfo.endCursor },
        updateQuery: (prev, { fetchMoreResult }) => {
          if (!fetchMoreResult) return prev;
          return {
            teams: {
              ...fetchMoreResult.teams,
              edges: [...prev.teams.edges, ...fetchMoreResult.teams.edges],
            },
          };
        },
      });
      setCursor(data.teams.pageInfo.endCursor);
    }
  };

  if (loading && !data) {
    return <LoadingSpinner message="Loading teams..." />;
  }

  if (error) {
    return (
      <ErrorMessage
        title="Error loading teams"
        message={error.message}
        hint="Make sure the GraphQL server is running on http://localhost:8081"
      />
    );
  }

  const teams = data?.teams.edges.map((e) => e.node) ?? [];
  const totalCount = data?.teams.totalCount ?? 0;
  const hasMore = data?.teams.pageInfo.hasNextPage ?? false;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold text-primary">Teams</h2>
          <p className="text-sm text-muted mt-1">
            Select a team to view its applications
          </p>
        </div>
        <span className="text-sm text-secondary">
          {totalCount} team{totalCount !== 1 ? "s" : ""}
        </span>
      </div>

      {teams.length === 0 ? (
        <p className="text-muted text-center py-8">No teams found</p>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {teams.map((team) => (
              <TeamCard key={team.id} team={team} />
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
