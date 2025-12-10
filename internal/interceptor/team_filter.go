package interceptor

import (
	"context"

	"entgo.io/ent"

	entgen "github.com/ron96g/go-graphql/ent"
	"github.com/ron96g/go-graphql/ent/apisubscription"
	"github.com/ron96g/go-graphql/ent/application"
	"github.com/ron96g/go-graphql/ent/eventsubscription"
	"github.com/ron96g/go-graphql/ent/team"
	"github.com/ron96g/go-graphql/internal/viewer"
)

// TeamFilterInterceptor returns an interceptor that filters queries based on team membership.
func TeamFilterInterceptor() ent.Interceptor {
	return ent.InterceptFunc(func(next ent.Querier) ent.Querier {
		return ent.QuerierFunc(func(ctx context.Context, query ent.Query) (ent.Value, error) {
			v := viewer.FromContext(ctx)
			if v == nil || len(v.Teams) == 0 {
				// Let privacy rules handle the denial
				return next.Query(ctx, query)
			}

			// Apply team filter based on query type
			switch q := query.(type) {
			case *entgen.TeamQuery:
				q.Where(team.NameIn(v.Teams...))
			case *entgen.ApplicationQuery:
				q.Where(application.HasOwnerWith(team.NameIn(v.Teams...)))
			case *entgen.ApiSubscriptionQuery:
				q.Where(apisubscription.HasOwnerWith(
					application.HasOwnerWith(team.NameIn(v.Teams...)),
				))
			case *entgen.EventSubscriptionQuery:
				q.Where(eventsubscription.HasOwnerWith(
					application.HasOwnerWith(team.NameIn(v.Teams...)),
				))
			}

			return next.Query(ctx, query)
		})
	})
}
