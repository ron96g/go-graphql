import { gql } from "@apollo/client";

// Teams list for dashboard
export const GET_TEAMS = gql`
  query GetTeams($first: Int, $after: Cursor, $last: Int, $before: Cursor) {
    teams(first: $first, after: $after, last: $last, before: $before) {
      edges {
        cursor
        node {
          id
          name
          group
          type
          createdAt
          applications {
            totalCount
          }
        }
      }
      pageInfo {
        hasNextPage
        hasPreviousPage
        startCursor
        endCursor
      }
      totalCount
    }
  }
`;

// Single team with applications - includes approval status for accessibility
export const GET_TEAM = gql`
  query GetTeam($id: ID!, $appsFirst: Int, $appsAfter: Cursor) {
    node(id: $id) {
      ... on Team {
        id
        name
        group
        type
        createdAt
        clientsecret
        token
        applications(first: $appsFirst, after: $appsAfter) {
          edges {
            node {
              id
              name
              zone
              subscribedApis {
                totalCount
              }
              subscribedEvents {
                totalCount
              }
              exposedApis {
                totalCount
              }
              exposedEvents {
                totalCount
              }
              # Subscriber side: fetch subscriptions without approval to check their latest request status
              unapprovedApiSubscriptions: subscribedApis(where: { not: { hasApproval: true } }) {
                edges {
                  node {
                    id
                    approvalRequests(first: 1, orderBy: { field: REQUESTED_AT, direction: DESC }) {
                      edges {
                        node {
                          status
                        }
                      }
                    }
                  }
                }
              }
              unapprovedEventSubscriptions: subscribedEvents(where: { not: { hasApproval: true } }) {
                edges {
                  node {
                    id
                    approvalRequests(first: 1, orderBy: { field: REQUESTED_AT, direction: DESC }) {
                      edges {
                        node {
                          status
                        }
                      }
                    }
                  }
                }
              }
              # Subscriber side: fetch subscriptions with paused approval
              pausedApiSubscriptions: subscribedApis(where: { hasApprovalWith: { status: PAUSED } }) {
                totalCount
              }
              pausedEventSubscriptions: subscribedEvents(where: { hasApprovalWith: { status: PAUSED } }) {
                totalCount
              }
              # Subscriber side: fetch subscriptions with rejected approval (revoked access)
              revokedApiSubscriptions: subscribedApis(where: { hasApprovalWith: { status: REJECTED } }) {
                totalCount
              }
              revokedEventSubscriptions: subscribedEvents(where: { hasApprovalWith: { status: REJECTED } }) {
                totalCount
              }
              # Exposer side: fetch subscriptions to my exposures that don't have approval
              exposedApis {
                edges {
                  node {
                    id
                    subscriptions(where: { not: { hasApproval: true } }) {
                      edges {
                        node {
                          id
                          approvalRequests(first: 1, orderBy: { field: REQUESTED_AT, direction: DESC }) {
                            edges {
                              node {
                                status
                              }
                            }
                          }
                        }
                      }
                    }
                  }
                }
              }
              exposedEvents {
                edges {
                  node {
                    id
                    subscriptions(where: { not: { hasApproval: true } }) {
                      edges {
                        node {
                          id
                          approvalRequests(first: 1, orderBy: { field: REQUESTED_AT, direction: DESC }) {
                            edges {
                              node {
                                status
                              }
                            }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
          pageInfo {
            hasNextPage
            endCursor
          }
          totalCount
        }
      }
    }
  }
`;

// Application detail with subscriptions, exposures, and approvals
export const GET_APPLICATION = gql`
  query GetApplication($id: ID!) {
    node(id: $id) {
      ... on Application {
        id
        name
        zone
        clientid
        clientsecret
        appID
        ownerTeam {
          id
          name
          contactEmail
        }
        subscribedApis(first: 50) {
          edges {
            node {
              id
              type
              basepath
              target {
                id
                basepath
                owner {
                  id
                  name
                  appID
                  ownerTeam {
                    id
                    name
                    contactEmail
                  }
                }
              }
              approval {
                id
                status
                grantedAt
              }
              approvalRequests(first: 10, orderBy: { field: REQUESTED_AT, direction: DESC }) {
                edges {
                  node {
                    id
                    status
                    requestedAt
                    resolvedAt
                    comment
                  }
                }
                totalCount
              }
            }
          }
          totalCount
        }
        subscribedEvents(first: 50) {
          edges {
            node {
              id
              type
              eventtype
              target {
                id
                eventtype
                owner {
                  id
                  name
                  appID
                  ownerTeam {
                    id
                    name
                    contactEmail
                  }
                }
              }
              approval {
                id
                status
                grantedAt
              }
              approvalRequests(first: 10, orderBy: { field: REQUESTED_AT, direction: DESC }) {
                edges {
                  node {
                    id
                    status
                    requestedAt
                    resolvedAt
                    comment
                  }
                }
                totalCount
              }
            }
          }
          totalCount
        }
        exposedApis(first: 50) {
          edges {
            node {
              id
              type
              basepath
              subscriptions(first: 20) {
                edges {
                  node {
                    id
                    owner {
                      id
                      name
                      appID
                      ownerTeam {
                        id
                        name
                        contactEmail
                      }
                    }
                    approval {
                      id
                      status
                      grantedAt
                    }
                    approvalRequests(first: 5, orderBy: { field: REQUESTED_AT, direction: DESC }) {
                      edges {
                        node {
                          id
                          status
                          requestedAt
                          resolvedAt
                        }
                      }
                    }
                  }
                }
                totalCount
              }
            }
          }
          totalCount
        }
        exposedEvents(first: 50) {
          edges {
            node {
              id
              type
              eventtype
              subscriptions(first: 20) {
                edges {
                  node {
                    id
                    owner {
                      id
                      name
                      appID
                      ownerTeam {
                        id
                        name
                        contactEmail
                      }
                    }
                    approval {
                      id
                      status
                      grantedAt
                    }
                    approvalRequests(first: 5, orderBy: { field: REQUESTED_AT, direction: DESC }) {
                      edges {
                        node {
                          id
                          status
                          requestedAt
                          resolvedAt
                        }
                      }
                    }
                  }
                }
                totalCount
              }
            }
          }
          totalCount
        }
      }
    }
  }
`;

// Legacy query for backward compatibility
export const GET_TEAMS_WITH_APPLICATIONS = gql`
  query GetTeamsWithApplications($first: Int, $after: Cursor, $last: Int, $before: Cursor) {
    teams(first: $first, after: $after, last: $last, before: $before) {
      edges {
        cursor
        node {
          id
          name
          group
          type
          createdAt
          applications(first: 10) {
            edges {
              node {
                id
                name
                zone
                clientid
                clientsecret
                subscribedApis(first: 10) {
                  edges {
                    node {
                      id
                      type
                      basepath
                    }
                  }
                  totalCount
                }
                subscribedEvents(first: 10) {
                  edges {
                    node {
                      id
                      type
                      eventtype
                    }
                  }
                  totalCount
                }
              }
            }
            totalCount
          }
        }
      }
      pageInfo {
        hasNextPage
        hasPreviousPage
        startCursor
        endCursor
      }
      totalCount
    }
  }
`;
