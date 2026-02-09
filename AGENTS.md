# AGENTS.md — Go GraphQL Project

## Project Summary

A GraphQL API/Event marketplace with team-based multi-tenancy, an approval workflow for cross-team subscriptions, and a React demo UI. Teams own Applications, which expose APIs/Events that other teams' Applications can subscribe to — subject to approval.

Designed to be consumed by a **Kubernetes Operator** (separate repo) that imports `github.com/ron96g/go-graphql/ent` as a Go module dependency and reconciles CRDs into the shared database via the Ent client directly.

## Tech Stack

| Layer | Technology | Version |
|-------|-----------|---------|
| Language | Go | 1.24 |
| ORM / Codegen | Ent | v0.14.5 |
| Ent-GraphQL integration | entgql (entgo.io/contrib) | v0.7.0 |
| GraphQL server | gqlgen | v0.17.84 |
| Database | SQLite (in-memory, `file:ent?mode=memory`) | - |
| CORS | rs/cors | v1.11.1 |
| Frontend | React + TypeScript + Vite | 19.2 / ~5.9 / ^7.2 |
| GraphQL client | Apollo Client | ^4.0.9 |
| CSS | Tailwind CSS v4 | ^4.1.17 |
| Routing | react-router-dom | ^7.10.1 |

## Build & Run

```bash
# Generate all Ent + gqlgen code (MUST run after schema/graphql changes)
go generate .

# Build and vet
go build ./...
go vet ./...

# Start server (port 8081, GraphQL Playground at /)
go run cmd/main.go

# Demo UI
cd demo-ui && npm install && npm run dev   # dev server
cd demo-ui && npm run build                # production build (tsc + vite)
```

## Directory Structure

```
cmd/main.go                          # Server entrypoint, middleware chain, handler setup
generate.go                          # go:generate directives for ent + gqlgen
gqlgen.yml                           # gqlgen codegen config
ent.graphql                          # AUTO-GENERATED — do not edit
mutate.graphql                       # Custom mutations, enums, type extensions

ent/
  entc.go                            # Ent codegen config (feature flags: privacy, sql/upsert)
  schema/
    team.go                          # Team entity (only entity with MutationCreate)
    application.go                   # Application entity
    exposure.go                      # ApiExposure + EventExposure entities
    subscription.go                  # ApiSubscription + EventSubscription entities
    approval.go                      # ApprovalRequest + Approval entities
    mixin/privacy.go                 # Shared mixin: DenyIfNoViewer + DenyIfNoTeams
  # Everything else under ent/ is auto-generated

internal/
  access/
    team.go                          # UserTeamAccess interface
    dummy.go                         # DummyUserTeamAccess (hardcoded dev mappings)
  generator/
    generate.go                      # Idempotent seed data (upserts, uses SystemContext)
  interceptor/
    team_filter.go                   # Global query interceptor — filters by viewer's teams
  middleware/
    viewer.go                        # HTTP middleware: extracts X-User-Identity, resolves teams, 401 on failure
  resolvers/
    resolver.go                      # Resolver struct, NewSchema(), helpers (requireViewer, generateSecret)
    ent.resolvers.go                 # Query resolvers (hand-edited stubs)
    mutate.resolvers.go              # Mutation resolvers (hand-edited stubs)
    ent.generated.go                 # AUTO-GENERATED
    mutate.generated.go              # AUTO-GENERATED
    prelude.generated.go             # AUTO-GENERATED
    root_.generated.go               # AUTO-GENERATED
    model/
      models.generated.go            # AUTO-GENERATED
      team_info.go                   # Custom TeamInfo model for ownerTeam resolver
  rule/
    rule.go                          # Privacy rules: DenyIfNoViewer, DenyIfNoTeams
  viewer/
    viewer.go                        # Viewer struct, context helpers, SystemContext (privacy bypass)

demo-ui/src/
  main.tsx                           # ApolloProvider + React root
  App.tsx                            # BrowserRouter + Routes
  index.css                          # Tailwind + CSS variables (magenta brand #e20074)
  lib/apollo.ts                      # Apollo Client config (localhost:8081, hardcoded X-User-Identity)
  graphql/
    queries.ts                       # GET_TEAMS, GET_TEAM, GET_APPLICATION, GET_TEAMS_WITH_APPLICATIONS
    mutations.ts                     # All mutation definitions (transitions, rotations)
    types.ts                         # TypeScript interfaces for all GraphQL types
  hooks/useDeepLinkHighlight.ts      # URL hash-based element highlighting
  components/
    Layout.tsx                       # Header, breadcrumbs, dark mode toggle, footer
    teams/TeamsDashboard.tsx         # Teams grid page
    team/TeamDashboard.tsx           # Single team with credentials + ApplicationCards
    application/
      ApplicationDetail.tsx          # App detail with CopyableField, tabs, rotate button
      ExposuresSection.tsx           # Exposures tab (Grant/Reject/Pause/Resume buttons)
      SubscriptionsSection.tsx       # Subscriptions tab
      ApprovalHistory.tsx            # Approval request timeline
    ui/                              # Reusable UI components (modals, badges, spinners, etc.)
```

## Entity Model

```
Team (CUSTOMER | PLATFORM)
 └── Applications (1:N)
      ├── ExposedApis (1:N) ──── ApiSubscriptions (1:N, from other apps)
      ├── ExposedEvents (1:N) ── EventSubscriptions (1:N, from other apps)
      ├── SubscribedApis (1:N, to other apps' exposures)
      └── SubscribedEvents (1:N, to other apps' exposures)

Subscriptions → ApprovalRequests (1:N, history)
             → Approval (1:1, current access state)
```

### Unique Constraints

| Entity | Unique On |
|--------|-----------|
| Team | `name` |
| Application | `(name, owner_team)` |
| ApiExposure | `(basePath, owner_application)` |
| EventExposure | `(eventType, owner_application)` |
| ApiSubscription | `(owner_application, target_exposure)` |
| EventSubscription | `(owner_application, target_exposure)` |

## Authentication & Authorization

### Middleware Chain (cmd/main.go)

```
Request → CORS (rs/cors AllowAll) → ViewerMiddleware → GraphQL Handler
```

CORS **must** run before ViewerMiddleware — otherwise preflight OPTIONS requests (which lack `X-User-Identity`) get rejected with 401.

### Viewer Pattern

1. `ViewerMiddleware` extracts the `X-User-Identity` header (email string in dev, JSON in production)
2. Calls `UserTeamAccess.GetAllUserTeams()` to resolve the user's team memberships
3. Creates `viewer.Viewer{Email, Teams}` and injects into `context.Context`
4. Returns HTTP 401 if identity is missing or team resolution fails

### Privacy Layer (Row-Level Security)

All schemas include `privacymixin.PrivacyMixin{}` which adds:
- `DenyIfNoViewer()` — rejects if no viewer in context
- `DenyIfNoTeams()` — rejects if viewer has no team memberships

### Query Interceptor (team_filter.go)

Registered globally on the Ent client. Filters **every query** so users only see data belonging to their teams:

| Query Type | Filter Logic |
|-----------|-------------|
| Team | `WhereNameIn(viewer.Teams)` |
| Application | owner Team name in viewer.Teams |
| ApiExposure / EventExposure | owner Application → owner Team in viewer.Teams |
| ApiSubscription / EventSubscription | owner Application → owner Team in viewer.Teams |
| ApprovalRequest / Approval | OR: subscriber's team OR exposure-owning team in viewer.Teams |

The interceptor has a `default` deny case — any new entity type **must** be explicitly added.

### SystemContext

`viewer.SystemContext()` returns a context with `privacy.Allow` that bypasses all privacy rules. Used only by the seed generator.

## GraphQL API

### Schema Files

- `ent.graphql` — **auto-generated** from Ent schemas. Never edit.
- `mutate.graphql` — custom mutations, enums, type extensions. Hand-edited.

### Mutations

Only `Team` has an auto-generated `CreateTeamInput` (via `entgql.MutationCreate()`). All other mutations are manually defined:

| Mutation | Auth Check |
|----------|-----------|
| `createTeam(input: CreateTeamInput!)` | Viewer must exist; auto-generates clientSecret + token |
| `deleteTeam(id: ID!)` | Viewer must belong to the team |
| `transitionApprovalRequest(id, action, comment)` | Viewer must own the exposure's team |
| `transitionApproval(id, action)` | Viewer must own the exposure's team |
| `rotateApplicationSecret(id)` | Viewer must belong to the app's team |
| `rotateTeamSecret(id)` | Viewer must belong to the team |
| `rotateTeamToken(id)` | Viewer must belong to the team |

### Approval State Machine

```
ApprovalRequest: PENDING → GRANTED (creates Approval)
                 PENDING → REJECTED

Approval: GRANTED ↔ REJECTED
          GRANTED ↔ PAUSED
```

### TeamInfo Pattern

The `Application.owner` edge to `Team` is hidden from GraphQL (`entgql.SkipType`). Instead, `mutate.graphql` extends Application with `ownerTeam: TeamInfo!` which returns a reduced view (`id`, `name`, `contactEmail`) — safe for cross-tenant visibility.

### Sensitive Field Handling

`clientSecret` and `token` fields on Team and Application:
- Removed `.Sensitive()` (which implicitly triggers `SkipType` in entgql, hiding the field entirely)
- Instead use `entgql.Skip(SkipMutationCreateInput, SkipMutationUpdateInput, SkipWhereInput)` — readable in queries, not settable via mutations, not filterable
- New values are generated server-side via `rotateXxx` mutations using `crypto/rand`

### GraphQL Field Name Casing

entgql generates **lowercase** field names. Check `ent.graphql` for exact casing:
- `clientsecret` (not `clientSecret`)
- `clientid` (not `clientId`)
- `basepath` (not `basePath`)
- `eventtype` (not `eventType`)

## Code Generation

Two generators, both triggered by `go generate .`:

1. **Ent** — generates ORM code, privacy hooks, GraphQL types, mutation inputs
2. **gqlgen** — generates GraphQL resolver stubs

### Feature Flags (ent/entc.go)

- `privacy` — enables privacy policy enforcement
- `sql/upsert` — enables `OnConflictColumns()` for idempotent upserts

### After Schema Changes

1. Edit schema in `ent/schema/*.go` and/or `mutate.graphql`
2. Run `go generate .`
3. Implement resolver stubs in `ent.resolvers.go` or `mutate.resolvers.go`
4. Verify: `go build ./...` and `go vet ./...`

## Critical Rules

1. **Never put helper functions in `*.resolvers.go`** — gqlgen regenerates those files. Put helpers in `resolver.go`.
2. **Never edit `ent.graphql`** — it's auto-generated. Custom types/mutations go in `mutate.graphql`.
3. **Never edit `*.generated.go`** files — they're auto-generated.
4. **Team filter interceptor must handle all entity types** — add new cases when adding entities, or the default deny case will reject queries.
5. **CORS must wrap ViewerMiddleware**, not the other way around — preflight OPTIONS requests have no auth headers.
6. **Ent `.Sensitive()` implicitly hides fields from GraphQL** — it triggers `SkipType` in entgql. Use explicit `Skip()` annotations instead if the field should be readable.
7. **Seed data uses upserts** (`OnConflictColumns`) for idempotency — safe to re-run on every server start (in-memory DB).

## Demo UI Patterns

### Mutation Patterns

**Modal-based** (needs user input): `useMutation` with modal state, `ApprovalModal` component, `onCompleted: closeModal + refetch`.

**Direct** (simple action): `useMutation` with inline button, `onCompleted: refetch`, `onError: alert`.

### Data Refresh

Parent passes `onApprovalAction` callback or uses `refetch()` from `useQuery`. No manual Apollo cache updates.

### Button Styling

Small inline: `px-2 py-0.5 text-xs font-medium rounded` + CSS variable colors + `hover:opacity-80 disabled:opacity-50 transition-opacity`.

Larger: `.btn-magenta` class.

### CopyableField Component

Used in `ApplicationDetail.tsx` and `TeamDashboard.tsx` (duplicated inline). Provides show/hide toggle for secrets and copy-to-clipboard.

## K8s Operator Integration

The operator (separate repo) imports `github.com/ron96g/go-graphql/ent` and uses the Ent client directly against the shared database. Unique constraints on all entities enable safe upsert patterns via `OnConflictColumns()`. The operator does **not** go through the GraphQL API.
