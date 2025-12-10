# Go GraphQL Project

GraphQL API service with Ent ORM, privacy rules, and team-based multi-tenancy.

## Build Commands

```bash
# Generate Ent and gqlgen code (run after schema changes)
go generate .

# Run the server (starts on :8080)
go run cmd/main.go

# Build
go build ./...

# Run demo UI (React)
cd demo-ui && npm install && npm run dev
```

## Architecture

### Stack
- **Go 1.24** with Ent ORM and gqlgen
- **SQLite** database (in-memory for development)
- **React + Apollo Client** demo UI

### Core Patterns

**Viewer Context Pattern**
- Auth middleware extracts `X-User-Identity` header (JSON with user info and teams)
- Viewer stored in context via `internal/viewer/viewer.go`
- All queries/mutations have access to viewer's team memberships

**Privacy Rules (Row-Level Security)**
- Schemas use `privacymixin.PrivacyMixin{}` for consistent privacy rules
- Rules defined in `internal/rule/rule.go` (DenyIfNoViewer, DenyIfNoTeams)
- Generated privacy wrappers in `ent/privacy/privacy.go`

**Query Interceptors**
- `internal/interceptor/team_filter.go` - Filters queries by viewer's teams
- Applied globally in `cmd/main.go` via `ent.Intercept()`

### Directory Structure

```
cmd/main.go              # Server entrypoint, middleware setup
ent/
  schema/                # Ent entity definitions (Team, Application, etc.)
  schema/mixin/          # Shared schema mixins (privacy)
  entc.go                # Ent codegen configuration
internal/
  generator/             # gqlgen code generation
  interceptor/           # Query interceptors (team filtering)
  middleware/            # HTTP middleware (viewer extraction)
  resolvers/             # GraphQL resolvers
  resolvers/model/       # Custom GraphQL model types (enums)
  rule/                  # Privacy rules
  viewer/                # Viewer context utilities
*.graphql                # GraphQL schema files
```

## Development Workflow

### Adding a New Entity

1. Create schema in `ent/schema/new_entity.go`:
   ```go
   package schema

   import (
       "entgo.io/contrib/entgql"
       "entgo.io/ent"
       "entgo.io/ent/schema"
       privacymixin "github.com/ron96g/go-graphql/ent/schema/mixin"
   )

   type NewEntity struct {
       ent.Schema
   }

   func (NewEntity) Mixin() []ent.Mixin {
       return []ent.Mixin{
           privacymixin.PrivacyMixin{},
       }
   }
   ```

2. Run `go generate .` to generate Ent code and GraphQL types

3. Add custom mutations to `mutate.graphql` if needed

4. Implement resolvers in `internal/resolvers/` (stubs auto-generated)

### Adding Custom Mutations

1. Define mutation in `mutate.graphql`:
   ```graphql
   type Mutation {
       myNewMutation(input: MyInput!): MyOutput!
   }
   ```

2. Run `go generate .`

3. Implement in `internal/resolvers/mutate.resolvers.go`

### GraphQL Schema Files
- `ent.graphql` - Auto-generated from Ent schemas (do not edit)
- `mutate.graphql` - Custom mutations and enums

## Key Entities

- **Team** - Organization with type (Customer/Platform), owns Applications
- **Application** - Has ApiExposures and EventExposures
- **ApiExposure/EventExposure** - APIs/Events exposed by an application
- **ApiSubscription/EventSubscription** - Subscriptions to exposures by other teams
- **ApprovalRequest** - Pending/Granted/Rejected approval for subscriptions
- **Approval** - Granted access linking subscription to approval request

## Testing the API

GraphQL Playground available at `http://localhost:8080/graphiql`

Required header for authentication:
```json
{
  "X-User-Identity": "{\"sub\":\"user1\",\"email\":\"user@example.com\",\"teams\":[1,2]}"
}
```

## Code Generation

The project uses two code generators:

1. **Ent** - Generates ORM code, privacy hooks, GraphQL types
2. **gqlgen** - Generates GraphQL resolvers

Both are triggered by running `go generate .` from project root.

**IMPORTANT FOR CLAUDE CODE AGENTS**: After modifying Ent schemas or GraphQL definitions, the agent must ask the user to run `go generate .` and wait for completion before continuing. Never attempt to run code generation automatically - always defer to the user.

### gqlgen Configuration
- Config: `gqlgen.yml`
- Models generated to: `internal/resolvers/model/`
- Resolvers generated to: `internal/resolvers/`
