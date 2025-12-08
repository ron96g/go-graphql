export interface ApiSubscription {
  id: string;
  type: string;
  basepath: string;
}

export interface EventSubscription {
  id: string;
  type: string;
  eventtype: string;
}

export interface Application {
  id: string;
  name: string;
  zone: string;
  clientid: string;
  clientsecret: string;
  subscribedApis: {
    edges: Array<{ node: ApiSubscription }>;
    totalCount: number;
  };
  subscribedEvents: {
    edges: Array<{ node: EventSubscription }>;
    totalCount: number;
  };
}

export interface Team {
  id: string;
  name: string;
  group: string;
  type: "CUSTOMER" | "PLATFORM";
  createdAt: string;
  applications: {
    edges: Array<{ node: Application }>;
    totalCount: number;
  };
}

export interface PageInfo {
  hasNextPage: boolean;
  hasPreviousPage: boolean;
  startCursor: string | null;
  endCursor: string | null;
}

export interface TeamsQueryResult {
  teams: {
    edges: Array<{ cursor: string; node: Team }>;
    pageInfo: PageInfo;
    totalCount: number;
  };
}

export interface TeamsQueryVariables {
  first?: number;
  after?: string;
  last?: number;
  before?: string;
}
