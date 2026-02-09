import { gql } from "@apollo/client";

export const TRANSITION_APPROVAL_REQUEST = gql`
  mutation TransitionApprovalRequest($id: ID!, $action: ApprovalAction!, $comment: String) {
    transitionApprovalRequest(id: $id, action: $action, comment: $comment) {
      id
      status
      resolvedAt
      comment
    }
  }
`;

export const TRANSITION_APPROVAL = gql`
  mutation TransitionApproval($id: ID!, $action: ApprovalTransitionAction!) {
    transitionApproval(id: $id, action: $action) {
      id
      status
    }
  }
`;

export const ROTATE_APPLICATION_SECRET = gql`
  mutation RotateApplicationSecret($id: ID!) {
    rotateApplicationSecret(id: $id) {
      id
      clientsecret
    }
  }
`;

export const ROTATE_TEAM_SECRET = gql`
  mutation RotateTeamSecret($id: ID!) {
    rotateTeamSecret(id: $id) {
      id
      clientsecret
    }
  }
`;

export const ROTATE_TEAM_TOKEN = gql`
  mutation RotateTeamToken($id: ID!) {
    rotateTeamToken(id: $id) {
      id
      token
    }
  }
`;
