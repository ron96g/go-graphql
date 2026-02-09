// Base types
export interface PageInfo {
  hasNextPage: boolean;
  hasPreviousPage: boolean;
  startCursor: string | null;
  endCursor: string | null;
}

// Approval types
export type ApprovalRequestStatus = "PENDING" | "GRANTED" | "REJECTED";
export type ApprovalStatus = "GRANTED" | "PAUSED" | "REJECTED";
export type SubscriptionType = "API" | "EVENT";

export interface ApprovalRequest {
  id: string;
  status: ApprovalRequestStatus;
  subscriptionType: SubscriptionType;
  requestedAt: string;
  resolvedAt: string | null;
  comment: string | null;
}

export interface Approval {
  id: string;
  status: ApprovalStatus;
  subscriptionType: SubscriptionType;
  grantedAt: string;
}

// Subscriber info from exposure's subscriptions
export interface SubscriberInfo {
  id: string;
  owner: {
    id: string;
    name: string;
    appID?: string | null;
    ownerTeam?: {
      id: string;
      name: string;
      contactEmail?: string | null;
    };
  };
  approval: Approval | null;
  approvalRequests: {
    edges: Array<{ node: ApprovalRequest }>;
  };
}

// Exposure types
export interface ApiExposure {
  id: string;
  type: string;
  basepath: string;
  owner?: {
    id: string;
    name: string;
    appID?: string | null;
    ownerTeam?: {
      id: string;
      name: string;
      contactEmail?: string | null;
    };
  };
  subscriptions?: {
    edges: Array<{ node: SubscriberInfo }>;
    totalCount: number;
  };
}

export interface EventExposure {
  id: string;
  type: string;
  eventtype: string;
  owner?: {
    id: string;
    name: string;
    appID?: string | null;
    ownerTeam?: {
      id: string;
      name: string;
      contactEmail?: string | null;
    };
  };
  subscriptions?: {
    edges: Array<{ node: SubscriberInfo }>;
    totalCount: number;
  };
}

// Subscription types
export interface ApiSubscription {
  id: string;
  type: string;
  basepath: string;
  target?: {
    id: string;
    basepath: string;
    owner?: {
      id: string;
      name: string;
      appID?: string | null;
      ownerTeam?: {
        id: string;
        name: string;
        contactEmail?: string | null;
      };
    };
  };
  approval?: Approval | null;
  approvalRequests?: {
    edges: Array<{ node: ApprovalRequest }>;
    totalCount: number;
  };
}

export interface EventSubscription {
  id: string;
  type: string;
  eventtype: string;
  target?: {
    id: string;
    eventtype: string;
    owner?: {
      id: string;
      name: string;
      appID?: string | null;
      ownerTeam?: {
        id: string;
        name: string;
        contactEmail?: string | null;
      };
    };
  };
  approval?: Approval | null;
  approvalRequests?: {
    edges: Array<{ node: ApprovalRequest }>;
    totalCount: number;
  };
}

// Application type
export interface Application {
  id: string;
  name: string;
  zone: string;
  clientid: string;
  clientsecret: string;
  appID?: string | null;
  ownerTeam?: {
    id: string;
    name: string;
    contactEmail?: string | null;
  };
  subscribedApis: {
    edges: Array<{ node: ApiSubscription }>;
    totalCount: number;
  };
  subscribedEvents: {
    edges: Array<{ node: EventSubscription }>;
    totalCount: number;
  };
  exposedApis?: {
    edges: Array<{ node: ApiExposure }>;
    totalCount: number;
  };
  exposedEvents?: {
    edges: Array<{ node: EventExposure }>;
    totalCount: number;
  };
}

// Unapproved subscription with latest request status
interface UnapprovedSubscription {
  id: string;
  approvalRequests: {
    edges: Array<{ node: { status: ApprovalRequestStatus } }>;
  };
}

// Exposure with unapproved subscriptions
interface ExposureWithUnapprovedSubs {
  id: string;
  subscriptions?: {
    edges: Array<{ node: UnapprovedSubscription }>;
  };
}

// Application summary for team dashboard (includes approval status data)
export interface ApplicationSummary {
  id: string;
  name: string;
  zone: string;
  subscribedApis: { totalCount: number };
  subscribedEvents: { totalCount: number };
  exposedApis?: {
    totalCount: number;
    edges?: Array<{ node: ExposureWithUnapprovedSubs }>;
  };
  exposedEvents?: {
    totalCount: number;
    edges?: Array<{ node: ExposureWithUnapprovedSubs }>;
  };
  // Subscriber side: unapproved subscriptions with their latest request
  unapprovedApiSubscriptions?: {
    edges: Array<{ node: UnapprovedSubscription }>;
  };
  unapprovedEventSubscriptions?: {
    edges: Array<{ node: UnapprovedSubscription }>;
  };
  // Subscriber side: subscriptions with paused approval
  pausedApiSubscriptions?: { totalCount: number };
  pausedEventSubscriptions?: { totalCount: number };
  // Subscriber side: subscriptions with rejected/revoked approval
  revokedApiSubscriptions?: { totalCount: number };
  revokedEventSubscriptions?: { totalCount: number };
}

// Team type
export interface Team {
  id: string;
  name: string;
  group: string;
  type: "CUSTOMER" | "PLATFORM";
  createdAt: string;
  contactEmail?: string | null;
  clientsecret?: string;
  token?: string;
  applications: {
    edges: Array<{ node: Application | ApplicationSummary }>;
    totalCount: number;
    pageInfo?: PageInfo;
  };
}

// Query result types
export interface TeamsQueryResult {
  teams: {
    edges: Array<{ cursor: string; node: Team }>;
    pageInfo: PageInfo;
    totalCount: number;
  };
}

export interface TeamQueryResult {
  node: Team;
}

export interface ApplicationQueryResult {
  node: Application;
}

// Query variable types
export interface TeamsQueryVariables {
  first?: number;
  after?: string;
  last?: number;
  before?: string;
}

export interface TeamQueryVariables {
  id: string;
  appsFirst?: number;
  appsAfter?: string;
}

export interface ApplicationQueryVariables {
  id: string;
}
