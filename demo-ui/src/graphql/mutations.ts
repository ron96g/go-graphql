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
