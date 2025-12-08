import { gql } from "@apollo/client";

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
