import { useState } from "react";
import { useQuery } from "@apollo/client/react";
import { GET_TEAMS_WITH_APPLICATIONS } from "../graphql/queries";
import type {
  Application,
  PageInfo,
  Team,
  TeamsQueryResult,
  TeamsQueryVariables,
} from "../graphql/types";
import { ApplicationDetailModal } from "./ApplicationDetailModal";

const PAGE_SIZE_OPTIONS = [5, 10, 20, 50];
const DEFAULT_PAGE_SIZE = 5;

function ApplicationCard({
  application,
  onClick,
}: {
  application: Application;
  onClick: () => void;
}) {
  const apiCount = application.subscribedApis.totalCount;
  const eventCount = application.subscribedEvents.totalCount;

  return (
    <button
      onClick={onClick}
      className="w-full text-left bg-white border border-gray-200 rounded-lg p-3 shadow-sm hover:border-blue-300 hover:shadow-md transition-all cursor-pointer"
    >
      <div className="flex items-center justify-between mb-2">
        <h4 className="font-medium text-gray-900">{application.name}</h4>
        <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded">
          {application.zone}
        </span>
      </div>
      <div className="flex gap-2">
        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800">
          {apiCount} API{apiCount !== 1 ? "s" : ""}
        </span>
        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-800">
          {eventCount} Event{eventCount !== 1 ? "s" : ""}
        </span>
      </div>
    </button>
  );
}

function TeamCard({
  team,
  onApplicationClick,
}: {
  team: Team;
  onApplicationClick: (app: Application) => void;
}) {
  const applications = team.applications.edges.map((e) => e.node);

  return (
    <div className="bg-gray-50 border border-gray-300 rounded-xl p-5 mb-4">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="text-lg font-bold text-gray-900">{team.name}</h3>
          <p className="text-sm text-gray-600">{team.group}</p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`px-2 py-1 rounded-full text-xs font-semibold ${
              team.type === "PLATFORM"
                ? "bg-purple-100 text-purple-800"
                : "bg-orange-100 text-orange-800"
            }`}
          >
            {team.type}
          </span>
        </div>
      </div>

      {applications.length > 0 ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {applications.map((app) => (
            <ApplicationCard
              key={app.id}
              application={app}
              onClick={() => onApplicationClick(app)}
            />
          ))}
        </div>
      ) : (
        <p className="text-gray-500 text-sm italic">No applications</p>
      )}
    </div>
  );
}

function Pagination({
  pageInfo,
  totalCount,
  pageSize,
  currentCount,
  onPageSizeChange,
  onNextPage,
  onPreviousPage,
  loading,
}: {
  pageInfo: PageInfo;
  totalCount: number;
  pageSize: number;
  currentCount: number;
  onPageSizeChange: (size: number) => void;
  onNextPage: () => void;
  onPreviousPage: () => void;
  loading: boolean;
}) {
  return (
    <div className="flex items-center justify-between bg-white border border-gray-200 rounded-lg px-4 py-3 mt-4">
      <div className="flex items-center gap-4">
        <span className="text-sm text-gray-600">
          Showing <span className="font-medium">{currentCount}</span> of{" "}
          <span className="font-medium">{totalCount}</span>
        </span>
        <div className="flex items-center gap-2">
          <label htmlFor="pageSize" className="text-sm text-gray-600">
            Per page:
          </label>
          <select
            id="pageSize"
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            disabled={loading}
          >
            {PAGE_SIZE_OPTIONS.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={onPreviousPage}
          disabled={!pageInfo.hasPreviousPage || loading}
          className="px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          Previous
        </button>
        <button
          onClick={onNextPage}
          disabled={!pageInfo.hasNextPage || loading}
          className="px-3 py-1.5 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          Next
        </button>
      </div>
    </div>
  );
}

export function TeamsView() {
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [cursors, setCursors] = useState<{
    after?: string;
    before?: string;
    direction: "forward" | "backward";
  }>({ direction: "forward" });
  const [selectedApplication, setSelectedApplication] =
    useState<Application | null>(null);

  const variables: TeamsQueryVariables =
    cursors.direction === "forward"
      ? { first: pageSize, after: cursors.after }
      : { last: pageSize, before: cursors.before };

  const { loading, error, data } = useQuery<
    TeamsQueryResult,
    TeamsQueryVariables
  >(GET_TEAMS_WITH_APPLICATIONS, {
    variables,
    fetchPolicy: "cache-and-network",
  });

  const handleNextPage = () => {
    if (data?.teams.pageInfo.endCursor) {
      setCursors({
        after: data.teams.pageInfo.endCursor,
        direction: "forward",
      });
    }
  };

  const handlePreviousPage = () => {
    if (data?.teams.pageInfo.startCursor) {
      setCursors({
        before: data.teams.pageInfo.startCursor,
        direction: "backward",
      });
    }
  };

  const handlePageSizeChange = (newSize: number) => {
    setPageSize(newSize);
    setCursors({ direction: "forward" });
  };

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <span className="ml-2 text-gray-600">Loading teams...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4 m-4">
        <h3 className="text-red-800 font-semibold">Error loading teams</h3>
        <p className="text-red-600 text-sm mt-1">{error.message}</p>
        <p className="text-red-500 text-xs mt-2">
          Make sure the GraphQL server is running on http://localhost:8081
        </p>
      </div>
    );
  }

  const teams = data?.teams.edges.map((e) => e.node) ?? [];
  const pageInfo = data?.teams.pageInfo ?? {
    hasNextPage: false,
    hasPreviousPage: false,
    startCursor: null,
    endCursor: null,
  };
  const totalCount = data?.teams.totalCount ?? 0;

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <h2 className="text-2xl font-bold text-gray-900">Teams</h2>
          {loading && (
            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600"></div>
          )}
        </div>
        <span className="text-sm text-gray-500">
          {totalCount} team{totalCount !== 1 ? "s" : ""}
        </span>
      </div>

      {teams.length === 0 ? (
        <p className="text-gray-500 text-center py-8">No teams found</p>
      ) : (
        <>
          {teams.map((team) => (
            <TeamCard
              key={team.id}
              team={team}
              onApplicationClick={setSelectedApplication}
            />
          ))}

          <Pagination
            pageInfo={pageInfo}
            totalCount={totalCount}
            pageSize={pageSize}
            currentCount={teams.length}
            onPageSizeChange={handlePageSizeChange}
            onNextPage={handleNextPage}
            onPreviousPage={handlePreviousPage}
            loading={loading}
          />
        </>
      )}

      {selectedApplication && (
        <ApplicationDetailModal
          application={selectedApplication}
          onClose={() => setSelectedApplication(null)}
        />
      )}
    </div>
  );
}
