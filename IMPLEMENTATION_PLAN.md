# Implementation Plan: Production Readiness

This document outlines a phased plan to bring the go-graphql project to production readiness.
Phases are ordered by priority -- security and stability first, then operational concerns.

> **Notation:** `file:line` references point to the current source locations.

---

## Phase 1: Critical Security Fixes

These vulnerabilities are actively exploitable and must be resolved before any deployment.

### 1.1 Remove `clientSecret` from GraphQL Schema

**Severity:** CRITICAL
**File:** `ent/schema/application.go:39-40`

The `clientSecret` field is fully exposed in GraphQL -- queryable as output, settable in inputs,
and filterable via WHERE predicates (`clientsecretHasPrefix`, `clientsecretContains`, etc.).
An attacker can read secrets directly or brute-force them character-by-character via filter predicates.

**Fix:**
- Add `.Sensitive()` to mark the field in Ent (redacts from logs/serialization).
- Add `.Annotations(entgql.Skip(entgql.SkipAll))` to remove it from the GraphQL schema entirely
  (output, inputs, and WHERE filters).
- Run `go generate .` to regenerate.

```go
field.Text("clientSecret").
    NotEmpty().
    Sensitive().
    Annotations(entgql.Skip(entgql.SkipAll)),
```

**Verify:** Confirm `clientsecret` no longer appears in `ent.graphql` after regeneration.

---

### 1.2 Complete the Team Filter Interceptor

**Severity:** CRITICAL
**File:** `internal/interceptor/team_filter.go:27-40`

The interceptor only filters 4 of 8 entity types. `ApiExposure`, `EventExposure`,
`ApprovalRequest`, and `Approval` queries are completely unfiltered -- any authenticated
user can access all records of these types across all tenants.

**Currently unhandled types and their required filter chains:**

| Entity | Filter Path |
|--------|-------------|
| `ApiExposureQuery` | `hasOwnerWith(application.HasOwnerWith(team.NameIn(...)))` |
| `EventExposureQuery` | `hasOwnerWith(application.HasOwnerWith(team.NameIn(...)))` |
| `ApprovalRequestQuery` | `hasAPISubscriptionWith(owner -> owner -> team)` OR `hasEventSubscriptionWith(owner -> owner -> team)` |
| `ApprovalQuery` | `hasAPISubscriptionWith(owner -> owner -> team)` OR `hasEventSubscriptionWith(owner -> owner -> team)` |

**Fix:**
- Add switch cases for all 4 missing query types.
- Add a `default` case that denies (or at minimum logs) unhandled query types.
- Import the necessary predicate packages (`apiexposure`, `eventexposure`, `approvalrequest`, `approval`).

**Design consideration for ApprovalRequest/Approval:** These entities sit between two teams
(the subscriber and the exposure owner). Decide whether to show them to both sides or only
one. Recommended: filter with OR logic so both the subscribing team and the owning team can
see the record.

---

### 1.3 Add Authorization Checks to All Mutations

**Severity:** CRITICAL
**Files:**
- `internal/resolvers/mutate.resolvers.go:26-28` (DeleteTeam)
- `internal/resolvers/mutate.resolvers.go:32-38` (TransitionApprovalRequest)
- `internal/resolvers/mutate.resolvers.go:130-132` (TransitionApproval)

No mutation verifies that the caller's teams own the entity being modified.

**Specific issues:**

| Mutation | Line | Issue |
|----------|------|-------|
| `DeleteTeam` | :26-28 | Any user can delete any team by ID |
| `TransitionApprovalRequest` | :32-38 | Any user can grant/reject any approval request (self-approval of own subscriptions) |
| `TransitionApproval` | :130-132 | Any user can pause/resume/revoke any approval |
| `CreateTeam` | :21-23 | Any authenticated user can create arbitrary teams (may be intentional, but should be gated by role) |

**Fix for each:**
- **DeleteTeam:** Query the team first, verify `viewer.HasTeam(team.Name)` before deleting.
- **TransitionApprovalRequest:** After fetching the request, traverse to the target exposure's
  owning team and verify the viewer belongs to that team. The `mutate.graphql:26` documentation
  already states this intent but it's not enforced.
- **TransitionApproval:** Same pattern -- traverse to the related subscription's target exposure
  owner and verify team membership.
- **CreateTeam:** Decide on policy -- either restrict to admin roles or allow self-service
  team creation with appropriate auditing.

---

### 1.4 Remove or Restrict Dangerous Auto-Generated Mutations

**Severity:** CRITICAL
**Files:**
- `ent/schema/approval.go:75` -- `entgql.Mutations(entgql.MutationCreate(), entgql.MutationUpdate())`
- `ent/schema/subscription.go:50,92` -- `entgql.Mutations(entgql.MutationCreate(), entgql.MutationUpdate())`
- `ent/schema/exposure.go:47,86` -- `entgql.Mutations(entgql.MutationCreate(), entgql.MutationUpdate())`

The auto-generated `CreateApprovalRequestInput` includes a `status` field, allowing an
attacker to create an approval request with `status: GRANTED` and bypass the workflow entirely.

Similarly, subscription and exposure create/update inputs accept `ownerID`, allowing entity
reassignment across teams.

**Fix (recommended approach -- remove auto-generated mutations, use custom mutations only):**
- Remove `entgql.MutationCreate()` and `entgql.MutationUpdate()` from `ApprovalRequest`,
  `Approval`, `ApiSubscription`, `EventSubscription`, `ApiExposure`, and `EventExposure`.
- Create explicit custom mutations in `mutate.graphql` for each operation that needs to exist,
  with proper authorization logic in the resolvers.
- This follows the principle of explicit over implicit for security-sensitive operations.

**Alternative (keep auto-generated mutations with field restrictions):**
- Use `entgql.Skip(entgql.SkipMutationCreateInput)` on sensitive fields like `status`.
- Add resolver-level authorization hooks.

---

### 1.5 Introduce `TeamInfo` Type for Cross-Tenant Edge Traversal

**Severity:** CRITICAL
**Files:**
- `ent/schema/application.go:51-54` (owner edge to Team)
- `ent.graphql:278` (generated `owner: Team!` field)
- `mutate.graphql` (new definitions)

**Problem:** `Application.owner` is the **only** edge in the entire schema that resolves to
`Team`. Every cross-tenant path (32 identified paths) funnels through it. When a user
traverses edges (e.g., subscription -> target -> exposure -> owner app -> owner team), they
reach an external team and currently see all Team fields: `name`, `group`, `createdAt`, `type`,
`contactEmail`, and the `applications` edge (which can be traversed further).

The API must differentiate between:
- **Viewer's teams** (teams the user belongs to) -- full `Team` with all fields
- **External teams** (teams referenced via edge traversal) -- reduced `TeamInfo` with only
  safe metadata (e.g., `name`, `contactEmail`)

**Approach:** Replace `Application.owner: Team!` with `Application.ownerTeam: TeamInfo!`
in the GraphQL schema. Full `Team` remains available only through the root `teams` query
and `node()` (both filtered to the viewer's teams by the interceptor).

**Implementation steps:**

**Step 1:** Skip the `owner` edge on Application from GraphQL generation.

In `ent/schema/application.go`, add `entgql.Skip(entgql.SkipType)` to the owner edge:
```go
edge.From("owner", Team.Type).
    Ref("applications").
    Required().
    Unique().
    Annotations(entgql.Skip(entgql.SkipType)),
```

This removes `owner: Team!` from the generated `ent.graphql`. The Ent Go edge still exists
for internal use (queries, interceptor traversals, etc.) -- only the GraphQL exposure is
removed.

**Step 2:** Define `TeamInfo` type and extend `Application` in `mutate.graphql`:
```graphql
"""
Reduced team information exposed through edge traversal.
For full team details, use the root `teams` query.
"""
type TeamInfo {
    id: ID!
    name: String!
    contactEmail: String
}

extend type Application {
    """
    The team that owns this application (reduced view).
    For full team details, use the root `teams` query.
    """
    ownerTeam: TeamInfo!
}
```

**Step 3:** Add model binding in `gqlgen.yml`:
```yaml
models:
  TeamInfo:
    model:
      - github.com/ron96g/go-graphql/internal/resolvers/model.TeamInfo
```

**Step 4:** Create the `TeamInfo` Go model and implement the resolver.

In `internal/resolvers/model/team_info.go`:
```go
type TeamInfo struct {
    ID           int     `json:"id"`
    Name         string  `json:"name"`
    ContactEmail *string `json:"contactEmail,omitempty"`
}
```

In `internal/resolvers/mutate.resolvers.go` (or a new resolver file), implement the
`Application.ownerTeam` resolver:
```go
func (r *applicationResolver) OwnerTeam(ctx context.Context, obj *ent.Application) (*model.TeamInfo, error) {
    team, err := obj.QueryOwner().Only(ctx)
    if err != nil {
        return nil, fmt.Errorf("failed to load owner team: %w", err)
    }
    return &model.TeamInfo{
        ID:           team.ID,
        Name:         team.Name,
        ContactEmail: team.ContactEmail,
    }, nil
}
```

**Step 5:** Run `go generate .` and verify:
- `ent.graphql` no longer has `owner: Team!` on the `Application` type.
- `mutate.graphql` adds `ownerTeam: TeamInfo!` via `extend type Application`.
- The root `teams` query still returns full `Team` (with all fields and `applications` edge).

**Result -- data visibility by access path:**

| Access Path | Returns | Fields |
|-------------|---------|--------|
| `teams` (root query) | `Team` | All: id, name, group, createdAt, type, contactEmail, applications |
| `node(id)` for Team ID | `Team` | All (interceptor-filtered to viewer's teams) |
| `Application.ownerTeam` | `TeamInfo` | Reduced: id, name, contactEmail |
| Any deeper edge path | `TeamInfo` | Through Application.ownerTeam only |

**Edge traversal attack mitigation:**

Before (current):
```graphql
# Attacker traverses to external team, sees everything
{ apiSubscriptions(first: 100) { edges { node {
  target { owner { owner { name group type applications { ... } } } }
}}}}
```

After (with this fix):
```graphql
# ownerTeam returns only safe fields, no further edges
{ apiSubscriptions(first: 100) { edges { node {
  target { owner { ownerTeam { name contactEmail } } }
}}}}
```

The `TeamInfo` type has no `applications` edge, so traversal terminates -- attackers cannot
walk back from TeamInfo to Application to discover more resources.

---

### 1.6 Prevent Remaining Edge Traversal Privilege Escalation

**Severity:** CRITICAL
**Context:** Even with TeamInfo (1.5) and the completed interceptor (1.2), additional
edge traversal concerns remain.

**Remaining attack vectors:**

**Vector 1: Relay `node()` interface ID enumeration**
```graphql
# Sequential IDs allow enumeration of all unfiltered entities
query { node(id: 42) { ... on ApiExposure { type basePath } } }
query { node(id: 43) { ... on ApprovalRequest { status comment } } }
```

**Vector 2: Exposure -> subscriptions -> other subscribers' applications**
```graphql
# My exposure -> all subscribers -> their app details
{ teams(first: 10) { edges { node {
  applications(first: 100) { edges { node {
    exposedApis(first: 100) { edges { node {
      subscriptions(first: 100) { edges { node {
        owner { name ownerTeam { name } }
      }}}
    }}}
  }}}
}}}}
```

**Fix strategy (defense in depth):**

1. **Fix 1.1 first** -- removing `clientSecret` from the schema eliminates the most
   damaging data in traversal paths.
2. **Fix 1.2** -- the interceptor fires on *all* queries for a type, including those
   initiated by edge loading. Ensure all 8 entity types are filtered.
3. **Fix 1.5** -- `TeamInfo` terminates the traversal chain at Team, preventing
   further edge walking.
4. **Consider entity-level privacy rules** -- add per-entity `Policy()` methods that
   check team ownership at the Ent level. This provides defense-in-depth even if the
   interceptor is misconfigured.
5. **Consider query depth limits** -- see Phase 5.2.

**Design decision for cross-tenant visibility:**

Subscriptions inherently cross tenant boundaries (team A subscribes to team B's exposure).
With fixes 1.1, 1.2, and 1.5, the acceptable cross-tenant data becomes:
- Exposure metadata (type, basePath) -- visible (catalog data).
- Exposure owner application name -- visible (for context).
- Exposure owner team: name, contactEmail -- visible (via `TeamInfo`).
- Exposure owner team: group, type, createdAt, applications -- **not visible** (`TeamInfo`
  excludes these, and the `applications` edge is absent).
- Other subscribers -- controlled by the interceptor (1.2).
- Application credentials -- **never visible** (1.1 removes `clientSecret` entirely).

---

### 1.6 Fix Unauthenticated Request Handling

**Severity:** HIGH
**File:** `internal/middleware/viewer.go:20-25`

When the `X-User-Identity` header is missing, the request silently continues without a viewer.
Privacy rules deny downstream, but the error messages are opaque and there's no HTTP 401
response.

**Fix:**
- Return a clear HTTP 401 Unauthorized response when authentication fails.
- Return an appropriate error (not just silent continuation) when team access lookup fails
  (`viewer.go:29-32`).
- Log authentication failures for security monitoring.

---

## Phase 2: Stability & Reliability

### 2.1 Implement Missing Query Resolvers

**Severity:** CRITICAL (server crash on invocation)
**File:** `internal/resolvers/ent.resolvers.go:28,50,55,60`

Four resolvers panic with `"not implemented"`, which crashes the server process:
- `APIExposures` (line 28)
- `Approvals` (line 50)
- `ApprovalRequests` (line 55)
- `EventExposures` (line 60)

**Fix:** Either implement them following the pattern of existing resolvers (e.g., `Teams`
at line 72), or remove the corresponding `entgql.QueryField()` annotations from the schemas
if these top-level queries are not needed.

---

### 2.2 Graceful Shutdown

**Severity:** CRITICAL
**File:** `cmd/main.go:74`

The server uses `http.ListenAndServe` directly with no signal handling. In-flight requests
are dropped on SIGTERM, and the database connection (`client.Close()`) is never called.

**Fix:**
- Use `http.Server` with configured timeouts.
- Handle `SIGTERM`/`SIGINT` via `signal.NotifyContext`.
- Call `server.Shutdown(ctx)` with a deadline for draining.
- Call `client.Close()` in a deferred cleanup.

```go
server := &http.Server{
    Addr:              ":8081",
    ReadTimeout:       15 * time.Second,
    WriteTimeout:      30 * time.Second,
    IdleTimeout:       60 * time.Second,
    ReadHeaderTimeout: 5 * time.Second,
}

ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
defer stop()

go func() {
    if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
        log.Fatalf("server error: %v", err)
    }
}()

<-ctx.Done()
shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
defer cancel()
server.Shutdown(shutdownCtx)
client.Close()
```

---

### 2.3 HTTP Server Timeouts

**Severity:** HIGH
**File:** `cmd/main.go:74`

No `ReadTimeout`, `WriteTimeout`, `IdleTimeout`, or `ReadHeaderTimeout` are configured.
The server is vulnerable to slowloris and connection exhaustion attacks.

**Fix:** Covered by 2.2 -- use `http.Server` with explicit timeouts.

---

### 2.4 Health Check Endpoints

**Severity:** HIGH
**File:** `cmd/main.go` (absent)

No `/health` or `/ready` endpoints exist for load balancer probes or orchestrator liveness checks.

**Fix:**
- Add `/health` (liveness) -- returns 200 if the process is running.
- Add `/ready` (readiness) -- returns 200 if the database is reachable.

---

### 2.5 Remove Debug Client from Resolvers

**Severity:** MEDIUM
**Files:** `internal/resolvers/ent.resolvers.go:33,41,65,73`, `internal/resolvers/mutate.resolvers.go:22,27`

All resolvers use `r.client.Debug()` which logs every SQL query. This adds overhead and
creates noisy logs in production.

**Fix:**
- Make debug mode configurable (e.g., via an environment variable or config flag).
- Use `r.client` directly in production; only use `.Debug()` in development.

---

### 2.6 Remove Seed Data from Production Startup

**Severity:** HIGH
**File:** `cmd/main.go:43`

`generator.GenerateX()` runs unconditionally on every server start, populating the database
with test data. This also uses `SaveX` (panics on error) in 29 places
(`internal/generator/generate.go`).

**Fix:**
- Gate behind a `--seed` flag or environment variable.
- Alternatively, move to a separate `cmd/seed/main.go` command.
- Replace `SaveX` with `Save` and proper error handling in the generator.

---

## Phase 3: Configuration & Infrastructure

### 3.1 Configuration Management

**Severity:** HIGH
**File:** `cmd/main.go` (hardcoded values throughout)

Currently hardcoded:
- Port: `:8081` (line 74)
- Database DSN: `file:ent?mode=memory&...` (line 32)
- Query cache size: `1000` (line 57)
- APQ cache size: `100` (line 61)
- WebSocket keepalive: `10s` (line 51)

**Fix:**
- Use environment variables for all configuration values.
- Consider a config struct with defaults and env var overrides (e.g., `envconfig` or `viper`).
- At minimum: `PORT`, `DATABASE_DSN`, `LOG_LEVEL`, `ENABLE_PLAYGROUND`, `ENABLE_INTROSPECTION`,
  `SEED_DATA`.

---

### 3.2 Production Database

**Severity:** CRITICAL (for actual production use)
**File:** `cmd/main.go:32`

In-memory SQLite means all data is lost on restart, cannot scale horizontally, and has a
single-writer limitation.

**Fix:**
- Switch to PostgreSQL (recommended) or MySQL.
- Update `go.mod` with the appropriate driver.
- Configure connection pooling (max open/idle connections, connection lifetime).
- Update the Ent Open call to use the production driver.

---

### 3.3 Database Migrations

**Severity:** HIGH
**File:** `cmd/main.go:36-41`

Currently uses `client.Schema.Create()` (auto-migration) with no versioning, rollback
capability, or migration history.

**Fix:**
- Integrate Atlas versioned migrations via `entc.go`.
- Generate migration files: `atlas migrate diff`.
- Apply migrations at startup or via a separate migration command.
- Store migration history in the database.

---

### 3.4 Containerization

**Severity:** MEDIUM

No Dockerfile exists.

**Fix:**
- Create a multi-stage Dockerfile (build stage with Go, runtime stage with minimal base).
- Add `.dockerignore` for build context optimization.
- Consider adding a `docker-compose.yml` for local development with PostgreSQL.

---

## Phase 4: Authentication & Authorization

### 4.1 JWT Authentication

**Severity:** CRITICAL (for production deployment)
**File:** `internal/middleware/viewer.go:49-66`

The `extractUserIdentity` function reads the raw `X-User-Identity` header with no
signature verification. Any client can impersonate any user.

**Fix:**
- Implement JWT validation with signature verification (RS256/ES256).
- Validate standard claims: `exp`, `iss`, `aud`.
- Extract user identity from JWT claims (e.g., `sub` or `email`).
- Support JWKS endpoint for key rotation.
- The existing `X-User-Identity` header approach may remain valid if an upstream API gateway
  performs JWT validation and injects the header, but this trust boundary must be documented
  and the header must not be settable by clients directly.

---

### 4.2 Real Team Access Service

**Severity:** CRITICAL (for production deployment)
**File:** `internal/access/dummy.go:18-24`

`DummyUserTeamAccess` grants hardcoded team memberships to any email.

**Fix:**
- Implement `UserTeamAccess` against a real data source (database query, external service, or
  JWT claims).
- If teams come from JWT claims, the interface can parse them from the token directly.
- Add caching with TTL if the lookup is expensive.

---

### 4.3 CORS Restriction

**Severity:** HIGH
**File:** `cmd/main.go:72`

`cors.AllowAll()` permits any origin.

**Fix:**
- Configure allowed origins from environment variable.
- In production, restrict to known frontend domains.

---

### 4.4 Disable Introspection and Playground in Production

**Severity:** HIGH
**Files:** `cmd/main.go:59,69-71`

GraphQL introspection and the playground are unconditionally enabled.

**Fix:**
- Gate `extension.Introspection{}` behind a config flag (disable in production).
- Only register the playground handler in development mode.

---

## Phase 5: GraphQL Hardening

### 5.1 Query Complexity Limits

**Severity:** HIGH
**File:** `cmd/main.go` (absent)

No query complexity limits exist. Attackers can craft deeply nested queries that consume
excessive server resources.

**Fix:**
- Add `extension.FixedComplexityLimit(N)` as a baseline.
- Consider custom per-field complexity functions for expensive edges (e.g., relay connections
  with high `first` values).

```go
srv.Use(extension.FixedComplexityLimit(300))
```

---

### 5.2 Query Depth Limits

**Severity:** HIGH

Deeply nested edge traversals (e.g., `team -> apps -> subs -> target -> owner -> subs -> ...`)
can recurse without bound.

**Fix:**
- Implement a query depth limiter middleware (gqlgen doesn't include one by default;
  use a third-party package or custom middleware).
- Recommended max depth: 8-10 levels.

---

### 5.3 Pagination Caps

**Severity:** HIGH
**File:** `internal/resolvers/ent.resolvers.go` (all paginated resolvers)

The `first`/`last` pagination arguments have no maximum. A client can request
`first: 999999999` to retrieve entire tables.

**Fix:**
- Add a max page size check in each resolver (or a shared middleware/wrapper).
- Recommended max: 100 items per page.

```go
const maxPageSize = 100

func clampPageSize(first *int, last *int) {
    if first != nil && *first > maxPageSize { *first = maxPageSize }
    if last != nil && *last > maxPageSize { *last = maxPageSize }
}
```

---

### 5.4 Rate Limiting

**Severity:** MEDIUM

No rate limiting on any endpoint.

**Fix:**
- Add per-IP rate limiting middleware (e.g., `golang.org/x/time/rate` with a token bucket
  per IP).
- Consider per-user rate limiting based on the authenticated viewer.
- Apply rate limits at the HTTP level before GraphQL processing.

---

### 5.5 Input Validation

**Severity:** MEDIUM
**Files:** `ent/schema/subscription.go:26-28,66-69`, `ent/schema/exposure.go:27-29,65-68`

Fields like `type`, `basePath`, and `eventType` on subscriptions and exposures have no
validation constraints (no MinLen, MaxLen, regex).

**Fix:**
- Add `.NotEmpty()`, `.MinLen()`, `.MaxLen()` to all string fields.
- Consider `.Match(regexp)` for fields with known formats (e.g., basePath should look like
  a URL path).

---

## Phase 6: Observability

### 6.1 Structured Logging

**Severity:** HIGH
**Files:** `cmd/main.go:73`, `internal/access/dummy.go:19`, `internal/middleware/viewer.go`

Only `log.Println`/`log.Fatal` from stdlib. No structured fields, no log levels.

**Fix:**
- Adopt `log/slog` (stdlib, Go 1.21+) or `zerolog`/`zap`.
- Use structured fields: `slog.Info("request processed", "duration", d, "status", s)`.
- Configure log level from environment variable.
- Replace all `log.Println`/`log.Fatal` calls.

---

### 6.2 Request ID / Correlation ID

**Severity:** MEDIUM

No request ID middleware.

**Fix:**
- Add middleware that generates a UUID for each request and injects it into the context.
- Include the request ID in all log entries and error responses.
- Propagate via `X-Request-ID` response header.

---

### 6.3 Metrics

**Severity:** HIGH

No metrics of any kind.

**Fix:**
- Expose a `/metrics` endpoint with Prometheus-format metrics.
- Track: request count, latency histograms (by operation), error rates, active connections,
  query complexity distribution.
- Consider using OpenTelemetry for vendor-neutral instrumentation.

---

### 6.4 Distributed Tracing

**Severity:** MEDIUM

No tracing integration.

**Fix:**
- Integrate OpenTelemetry SDK.
- Add spans for: HTTP handling, GraphQL resolution, database queries (Ent supports OTel
  driver wrappers).
- Export traces to a collector (Jaeger, Tempo, etc.).

---

### 6.5 Audit Logging

**Severity:** HIGH (for compliance)
**File:** `internal/resolvers/mutate.resolvers.go`

State-changing operations (approval transitions, team creation/deletion) are not logged.

**Fix:**
- Log all mutations with: actor (viewer email), action, target entity ID, timestamp,
  before/after state.
- Use structured logging (6.1) with a dedicated "audit" log level or logger.
- Consider writing audit logs to a separate, append-only store.

---

## Phase 7: Testing

### 7.1 Privacy Rule Unit Tests

**Priority:** HIGH
**File:** `internal/rule/rule.go`

Zero tests exist in the entire project.

**Tests needed:**
- `DenyIfNoViewer`: no viewer in context -> deny; viewer present -> skip.
- `DenyIfNoTeams`: viewer with no teams -> deny; viewer with teams -> skip.
- Edge cases: nil context values, empty teams slice.

---

### 7.2 Team Filter Interceptor Tests

**Priority:** HIGH
**File:** `internal/interceptor/team_filter.go`

**Tests needed:**
- Each entity type is filtered correctly.
- Viewer with teams A,B only sees entities belonging to teams A,B.
- No viewer -> privacy rules deny (interceptor passes through).
- Default case behavior for unhandled query types.

---

### 7.3 Resolver Integration Tests

**Priority:** HIGH
**Files:** `internal/resolvers/ent.resolvers.go`, `internal/resolvers/mutate.resolvers.go`

**Tests needed:**
- All queries return only data belonging to the viewer's teams.
- All mutations enforce ownership checks.
- Approval state machine transitions (valid and invalid).
- Edge traversal does not leak cross-tenant data.
- Pagination works correctly with filters applied.

Use `enttest` (generated in `ent/enttest/enttest.go`) for setting up test clients with
in-memory SQLite.

---

### 7.4 Security Tests (Edge Traversal)

**Priority:** HIGH

**Tests needed:**
Explicitly test each attack vector from Phase 1.5:
- Query subscription -> traverse `target` -> verify cross-tenant app fields are not exposed.
- Query exposure -> traverse `subscriptions` -> verify other teams' subscriber details
  are filtered.
- `node(id)` queries for entities outside viewer's teams -> verify denial.
- Mutation authorization: attempt to transition an approval request for a different team
  -> verify denial.
- Attempt to create an ApprovalRequest with `status: GRANTED` -> verify denial.

---

### 7.5 Middleware Tests

**Priority:** MEDIUM
**File:** `internal/middleware/viewer.go`

**Tests needed:**
- Valid `X-User-Identity` header -> viewer in context.
- Missing header -> no viewer (or 401 after fix 1.6).
- Team access lookup failure -> appropriate error handling.

---

## Summary

| Phase | Priority | Scope | Estimated Effort |
|-------|----------|-------|-----------------|
| **1. Critical Security** | P0 | Fix exploitable vulnerabilities | 2-3 days |
| **2. Stability** | P0 | Prevent crashes, add graceful shutdown | 1-2 days |
| **3. Configuration** | P1 | Externalize config, production DB, migrations | 2-3 days |
| **4. Authentication** | P1 | JWT, real team access, CORS | 2-3 days |
| **5. GraphQL Hardening** | P2 | Complexity limits, pagination caps, rate limiting | 1-2 days |
| **6. Observability** | P2 | Logging, metrics, tracing, audit trail | 2-3 days |
| **7. Testing** | P2 | Unit, integration, and security tests | 3-5 days |
| **8. K8s Operator Upsert** | P1 | Unique constraints, upsert support, idempotent seeding | 1-2 days |

**Recommended execution order:** 1 -> 2 -> 8 -> 4 -> 3 -> 7 -> 5 -> 6

Start with security (Phase 1) since it addresses exploitable vulnerabilities. Follow with
stability (Phase 2) so the server doesn't crash. Phase 8 (operator upsert support) comes
next since it establishes the unique constraints and idempotent data model the operator
depends on. Then authentication (Phase 4) since all security fixes are moot without real
auth. Infrastructure (Phase 3) and testing (Phase 7) follow, with hardening (Phase 5) and
observability (Phase 6) rounding out the plan. Testing should ideally be written alongside
each fix, but is listed separately for visibility.

---

## Phase 8: Kubernetes Operator Upsert Support

A separate Kubernetes operator watches Custom Resources (CRDs) and reconciles them into
this project's shared database using the Ent client. The operator imports
`github.com/ron96g/go-graphql/ent` as a Go module dependency. Each entity type has a 1:1
mapping to a CR type. The operator needs **upsert** (create-or-update) semantics so that
reconciliation loops are idempotent.

### 8.1 Enable `sql/upsert` Feature Flag

**Status:** DONE
**File:** `ent/entc.go:26`

The `sql/upsert` feature flag has been enabled:

```go
entc.FeatureNames("privacy", "sql/upsert"),
```

This generates `OnConflict`/`OnConflictColumns` methods and `*Upsert` types
(`*_upsert.go` files) for all entities. Available in Ent since v0.9.0; this project
uses v0.14.5.

---

### 8.2 Add Unique Constraint on `Team.name`

**File:** `ent/schema/team.go:30-34`

K8s namespaces are cluster-unique, and `metadata.namespace` + `metadata.name` maps to
`Team.name`. Add `.Unique()` to the `name` field so the operator can use
`OnConflictColumns("name")`.

```go
field.Text("name").
    NotEmpty().
    Unique().
    MinLen(3).
    MaxLen(15).
    Annotations(entgql.OrderField("NAME")),
```

---

### 8.3 Add Composite Unique Indexes

Each entity below the Team level is identified by its natural key **within the scope of
its parent**. Ent expresses this as a composite unique index on field(s) + edge FK.

**File:** `ent/schema/application.go`

Application is unique by `(name, owner)`:

```go
func (Application) Indexes() []ent.Index {
    return []ent.Index{
        index.Fields("name").Edges("owner").Unique(),
    }
}
```

DB column: `(name, team_applications)` -- UNIQUE.

**File:** `ent/schema/exposure.go`

ApiExposure is unique by `(basePath, owner)`:

```go
func (ApiExposure) Indexes() []ent.Index {
    return []ent.Index{
        index.Fields("basePath").Edges("owner").Unique(),
    }
}
```

DB column: `(base_path, application_exposed_apis)` -- UNIQUE.

EventExposure is unique by `(eventType, owner)`:

```go
func (EventExposure) Indexes() []ent.Index {
    return []ent.Index{
        index.Fields("eventType").Edges("owner").Unique(),
    }
}
```

DB column: `(event_type, application_exposed_events)` -- UNIQUE.

**File:** `ent/schema/subscription.go`

ApiSubscription is unique by `(owner, target)` -- an application can subscribe to
a given API exposure at most once:

```go
func (ApiSubscription) Indexes() []ent.Index {
    return []ent.Index{
        index.Edges("owner", "target").Unique(),
    }
}
```

DB columns: `(application_subscribed_apis, api_subscription_target)` -- UNIQUE.

EventSubscription follows the same pattern:

```go
func (EventSubscription) Indexes() []ent.Index {
    return []ent.Index{
        index.Edges("owner", "target").Unique(),
    }
}
```

DB columns: `(application_subscribed_events, event_subscription_target)` -- UNIQUE.

---

### 8.4 Update Seed Generator for Idempotency

**File:** `internal/generator/generate.go`

The seed generator currently uses `SaveX` (create-only, panics on unique constraint
violation). After adding the unique constraints in 8.2/8.3, running the generator twice
would panic on duplicate data.

**Fix:**
- Convert Team creation to use `OnConflictColumns("name")` with `UpdateNewValues()`
  (or selective `Update*` calls) to preserve server-generated secrets on conflict.
- Convert Application creation to use `OnConflictColumns("name", "team_applications")`
  to upsert by (name, owner).
- Convert exposure creation to use `OnConflictColumns` with the appropriate field + FK
  column pair.
- Convert subscription creation to use `OnConflictColumns` with the two FK columns.
- ApprovalRequest and Approval do **not** need unique indexes -- they are child records
  created once per subscription event and are not reconciled by the operator.

**Key detail for secrets:** When upserting Team and Application, use selective `Update()`
callbacks that only update non-secret fields. This prevents overwriting `clientSecret` and
`token` with seed values when the generator runs on a database that already has
crypto-generated secrets from the rotate mutations.

```go
// Example: Team upsert preserving secrets
g.client.Team.Create().
    SetName(name).
    SetGroup(group).
    SetType(team.TypePlatform).
    SetContactEmail(email).
    SetClientSecret(name + "-secret").
    SetToken(name + "-token").
    OnConflictColumns("name").
    Update(func(u *ent.TeamUpsert) {
        u.SetGroup(group)
        u.SetType(team.TypePlatform)
        u.SetContactEmail(email)
    }).
    IDX(g.ctx)
```

**Note:** `MapCreateBulk` with `OnConflict` requires using `Exec` instead of `Save` in
bulk mode, so exposure creation will need adjustment.

---

### 8.5 Run `go generate .` and Verify

After all schema changes:

1. Run `go generate .` to regenerate Ent code (new indexes, upsert types).
2. Run `go build ./...` to verify compilation.
3. Run `go vet ./...` to check for issues.
4. Verify that `ent/migrate/schema.go` now includes the new unique indexes.
5. Start the server with `go run cmd/main.go` to confirm the seed generator works
   idempotently (no panics on schema auto-migration with the new constraints).

---

### Summary of Operator Upsert Columns

| Entity | Conflict Columns | DB Columns |
|--------|-----------------|------------|
| Team | `name` | `name` |
| Application | `name`, `team_applications` | `name`, `team_applications` |
| ApiExposure | `base_path`, `application_exposed_apis` | `base_path`, `application_exposed_apis` |
| EventExposure | `event_type`, `application_exposed_events` | `event_type`, `application_exposed_events` |
| ApiSubscription | `application_subscribed_apis`, `api_subscription_target` | `application_subscribed_apis`, `api_subscription_target` |
| EventSubscription | `application_subscribed_events`, `event_subscription_target` | `application_subscribed_events`, `event_subscription_target` |
