# Security Audit: GraphQL Edge Traversal & Access Escalation

**Date**: 2025-12-10
**Scope**: Ent privacy rules, query interceptors, GraphQL edge resolution
**Severity Scale**: Critical / High / Medium / Low / Info

---

## Executive Summary

This audit examines the GraphQL server implementation for potential access escalation vulnerabilities through edge traversal. The system uses Ent ORM with privacy rules and a team-based multi-tenancy model. **Several critical and high-severity vulnerabilities were identified** that could allow unauthorized data access across tenant boundaries.

---

## Architecture Overview

### Security Layers
1. **Viewer Middleware** (`internal/middleware/viewer.go`) - Extracts user identity and team memberships
2. **Privacy Rules** (`internal/rule/rule.go`) - Deny access if no viewer or no teams
3. **Query Interceptor** (`internal/interceptor/team_filter.go`) - Filters queries by team membership
4. **Privacy Mixin** (`ent/schema/mixin/privacy.go`) - Applied to all entity schemas

### Entity Relationships
```
Team (1) ──→ (N) Application (1) ──→ (N) ApiSubscription ──→ (1) ApiExposure
                    │                    └──→ (N) ApprovalRequest ──→ (1) Approval
                    │
                    └──→ (N) EventSubscription ──→ (1) EventExposure
                              └──→ (N) ApprovalRequest ──→ (1) Approval
```

---

## Critical Findings

### 1. [CRITICAL] Missing Team Filter for Exposures (ApiExposure, EventExposure)

**Location**: `internal/interceptor/team_filter.go:17-45`

**Issue**: The `TeamFilterInterceptor` only applies team-based filtering to:
- `TeamQuery`
- `ApplicationQuery`
- `ApiSubscriptionQuery`
- `EventSubscriptionQuery`

**Missing**: `ApiExposureQuery`, `EventExposureQuery`, `ApprovalQuery`, `ApprovalRequestQuery`

**Exploit Scenario**:
```graphql
# Attacker from Team A can see ALL exposures from ALL teams
query {
  apiExposures(first: 100) {
    edges {
      node {
        id
        basepath
        type
        owner {
          name
          clientid
          clientsecret  # Sensitive credential exposure!
          owner {
            name
            contactEmail
          }
        }
      }
    }
  }
}
```

**Impact**: Full enumeration of all API/Event exposures across all tenants, including sensitive application credentials.

**Severity**: **CRITICAL**

---

### 2. [CRITICAL] Edge Traversal Bypasses Team Filtering

**Location**: `ent/gql_edge.go` - All edge resolver methods

**Issue**: When traversing edges from an already-loaded entity, the interceptor doesn't re-apply team filtering. The edge resolvers either:
1. Return pre-loaded edges directly (no filtering)
2. Execute a new query starting from the entity context

**Exploit Scenario**:
```graphql
# Step 1: Query my team's subscription (filtered correctly)
query {
  apiSubscriptions(first: 1) {
    edges {
      node {
        id
        # Step 2: Traverse to target exposure (NOT my team's)
        target {
          id
          basepath
          # Step 3: Traverse to exposure's owner (another team's application!)
          owner {
            id
            name
            clientid
            clientsecret  # CREDENTIAL LEAK
            owner {
              name  # Other team's name
              contactEmail
            }
          }
          # Step 4: See ALL subscribers to this exposure
          subscriptions(first: 100) {
            edges {
              node {
                owner {
                  name
                  clientid
                  clientsecret  # More credential leaks!
                }
              }
            }
          }
        }
      }
    }
  }
}
```

**Impact**:
- View any team's applications, credentials, and contact information
- Enumerate all subscribers to any exposure
- Complete bypass of tenant isolation through relationship chains

**Severity**: **CRITICAL**

---

### 3. [CRITICAL] Node/Nodes Query Direct Object Access

**Location**: `internal/resolvers/ent.resolvers.go:17-24`, `ent/gql_node.go:116-206`

**Issue**: The `node(id: ID!)` and `nodes(ids: [ID!]!)` queries allow direct access to any entity by ID without team-based authorization.

**Exploit Scenario**:
```graphql
# Guess or enumerate IDs (Ent uses predictable integer IDs)
query {
  node(id: "123456789") {
    ... on Application {
      name
      clientid
      clientsecret
      owner {
        name
        contactEmail
      }
    }
  }
}

# Batch enumeration attack
query {
  nodes(ids: ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]) {
    ... on Application {
      id
      name
      clientsecret
    }
  }
}
```

**Impact**: Direct access to any entity in the database regardless of team membership.

**Severity**: **CRITICAL**

---

### 4. [HIGH] Approval/ApprovalRequest Access Without Authorization

**Location**: Missing from `TeamFilterInterceptor`

**Issue**: `ApprovalQuery` and `ApprovalRequestQuery` have no team-based filtering in the interceptor.

**Exploit Scenario**:
```graphql
query {
  approvalRequests(first: 100) {
    edges {
      node {
        id
        status
        comment  # May contain sensitive approval reasons
        apiSubscription {
          owner { name clientsecret }
        }
        eventSubscription {
          owner { name clientsecret }
        }
      }
    }
  }
}
```

**Impact**: View all approval workflows, including comments and linked subscriptions from any team.

**Severity**: **HIGH**

---

### 5. [HIGH] Mutation Authorization Bypass

**Location**: `internal/resolvers/mutate.resolvers.go`

**Issue**: The `TransitionApprovalRequest` and `TransitionApproval` mutations do not verify the caller's team membership against the approval's owning team. Any authenticated user can:

1. Grant/reject approval requests for exposures they don't own
2. Pause/resume approvals for subscriptions to their exposures

**Exploit Scenario**:
```graphql
# Attacker can approve their own subscription request to victim's API
mutation {
  transitionApprovalRequest(
    id: 12345,  # Approval request for victim's exposure
    action: GRANT,
    comment: "Approved by attacker"
  ) {
    id
    status
  }
}
```

**Impact**: Unauthorized approval of access requests, bypassing the intended approval workflow.

**Severity**: **HIGH**

---

### 6. [MEDIUM] Sensitive Data Exposure in GraphQL Schema

**Location**: `ent.graphql:272-273`

**Issue**: `clientid` and `clientsecret` fields are exposed in the GraphQL schema without field-level authorization.

```graphql
type Application implements Node {
  clientid: String!
  clientsecret: String!  # Should never be queryable!
}
```

**Impact**: Once an Application is accessed (through any of the above vulnerabilities), credentials are immediately leaked.

**Severity**: **MEDIUM** (amplifies other vulnerabilities)

---

### 7. [MEDIUM] Privacy Rules Only Check Viewer Existence

**Location**: `internal/rule/rule.go:12-34`

**Issue**: The privacy rules (`DenyIfNoViewer`, `DenyIfNoTeams`) only verify that a viewer exists and has team memberships. They do **not** verify that the queried entity belongs to one of the viewer's teams.

**Code Analysis**:
```go
// This only checks IF viewer has teams, not WHICH teams
func DenyIfNoTeams() privacy.QueryMutationRule {
    return privacy.ContextQueryMutationRule(func(ctx context.Context) error {
        v := viewer.FromContext(ctx)
        if v == nil {
            return privacy.Denyf("viewer-context is missing")
        }
        if len(v.Teams) == 0 {
            return privacy.Denyf("viewer has no team access")
        }
        return privacy.Skip  // Always skips to next rule!
    })
}
```

**Impact**: Privacy rules provide authentication but not authorization.

**Severity**: **MEDIUM**

---

### 8. [LOW] Incomplete Query Resolver Implementation

**Location**: `internal/resolvers/ent.resolvers.go:27-60`

**Issue**: Several query resolvers panic with "not implemented":
- `APIExposures`
- `Approvals`
- `ApprovalRequests`
- `EventExposures`

While this prevents direct queries, the data is still accessible through edge traversal.

**Severity**: **LOW** (other vulnerabilities provide access anyway)

---

### 9. [INFO] SystemContext Bypass Function

**Location**: `internal/viewer/viewer.go:55-59`

**Issue**: The `SystemContext` function creates a context that bypasses all privacy rules:

```go
func SystemContext(ctx context.Context) context.Context {
    return privacy.DecisionContext(ctx, privacy.Allow)
}
```

**Recommendation**: Ensure this is never callable from user-facing code paths. Add monitoring/logging for its usage.

**Severity**: **INFO** (intentional design, but potential risk if misused)

---

## Proof of Concept Attack Chains

### Attack Chain 1: Complete Data Exfiltration
```
1. Authenticate as any user with team membership
2. Query own subscriptions (filtered to my team)
3. Traverse `target` edge to victim's exposure
4. Traverse `owner` edge to victim's application
5. Exfiltrate clientid, clientsecret, team info
6. Traverse `subscriptions` to enumerate all subscribers
```

### Attack Chain 2: Approval Workflow Hijacking
```
1. Create subscription to victim's exposure (normal workflow)
2. Directly query approvalRequests to find your request ID
3. Call transitionApprovalRequest to self-approve
4. Gain unauthorized access to victim's API
```

### Attack Chain 3: ID Enumeration
```
1. Use node(id) query with sequential IDs
2. Extract all Applications, Teams, Approvals regardless of ownership
3. Collect all credentials and sensitive data
```

---

## Remediation Recommendations

### Immediate (Critical)

1. **Extend TeamFilterInterceptor** to cover all entity types:
   ```go
   case *entgen.ApiExposureQuery:
       q.Where(apiexposure.HasOwnerWith(
           application.HasOwnerWith(team.NameIn(v.Teams...)),
       ))
   case *entgen.EventExposureQuery:
       q.Where(eventexposure.HasOwnerWith(
           application.HasOwnerWith(team.NameIn(v.Teams...)),
       ))
   case *entgen.ApprovalQuery:
       // Filter based on linked subscription's team
   case *entgen.ApprovalRequestQuery:
       // Filter based on linked subscription's team
   ```

2. **Implement Edge-Level Authorization**: Add custom edge resolvers that verify team membership before returning cross-tenant relationships.

3. **Disable or Protect Node Queries**:
   ```go
   func (r *queryResolver) Node(ctx context.Context, id int) (ent.Noder, error) {
       // Verify team ownership before returning
       return nil, fmt.Errorf("direct node access disabled")
   }
   ```

4. **Add Mutation Authorization**: Verify team ownership in `TransitionApprovalRequest` and `TransitionApproval`.

### Short-term (High)

5. **Remove Sensitive Fields from Schema**:
   - Remove `clientsecret` from GraphQL schema entirely
   - Make `clientid` only accessible to owning team

6. **Implement Row-Level Privacy Rules** using Ent's filter-based privacy:
   ```go
   privacy.FilterFunc(func(ctx context.Context, f privacy.Filter) error {
       v := viewer.FromContext(ctx)
       f.Where(/* team membership predicate */)
       return nil
   })
   ```

### Long-term (Medium)

7. **Add Field-Level Authorization** using gqlgen directives or custom resolvers

8. **Implement Audit Logging** for all sensitive operations

9. **Add Rate Limiting** on queries to prevent enumeration attacks

10. **Use Opaque IDs** instead of sequential integers to prevent ID guessing

---

## Testing Recommendations

1. **Create Integration Tests** that verify:
   - Team A cannot see Team B's data through direct queries
   - Team A cannot see Team B's data through edge traversal
   - Node queries return 404 for cross-tenant entities
   - Mutations fail for cross-tenant operations

2. **Penetration Testing**: Engage security professionals to validate fixes

3. **Continuous Monitoring**: Alert on unusual query patterns (high cardinality queries, node enumeration)

---

## Conclusion

The current implementation has **critical security vulnerabilities** that allow complete bypass of tenant isolation. The combination of incomplete interceptor coverage, unrestricted edge traversal, and direct node access creates multiple attack vectors for data exfiltration and privilege escalation.

**Immediate action is required** before deploying to production. The team filter interceptor must be extended to all entity types, edge resolvers need authorization checks, and the node query should be disabled or protected.
