package interceptor

import (
	"context"
	"fmt"

	"entgo.io/ent"

	entgen "github.com/ron96g/go-graphql/ent"
	"github.com/ron96g/go-graphql/ent/apiexposure"
	"github.com/ron96g/go-graphql/ent/apisubscription"
	"github.com/ron96g/go-graphql/ent/application"
	"github.com/ron96g/go-graphql/ent/approval"
	"github.com/ron96g/go-graphql/ent/approvalrequest"
	"github.com/ron96g/go-graphql/ent/eventexposure"
	"github.com/ron96g/go-graphql/ent/eventsubscription"
	"github.com/ron96g/go-graphql/ent/team"
	"github.com/ron96g/go-graphql/internal/viewer"
)

// teamFilter is a reusable predicate: application owned by one of the viewer's teams.
func appOwnedByTeams(teams []string) func(*entgen.ApplicationQuery) {
	return func(q *entgen.ApplicationQuery) {
		q.Where(application.HasOwnerWith(team.NameIn(teams...)))
	}
}

// TeamFilterInterceptor returns an interceptor that filters queries based on team membership.
func TeamFilterInterceptor() ent.Interceptor {
	return ent.InterceptFunc(func(next ent.Querier) ent.Querier {
		return ent.QuerierFunc(func(ctx context.Context, query ent.Query) (ent.Value, error) {
			v := viewer.FromContext(ctx)
			if v == nil || len(v.Teams) == 0 {
				// Let privacy rules handle the denial
				return next.Query(ctx, query)
			}

			teams := v.Teams

			// Apply team filter based on query type
			switch q := query.(type) {
			case *entgen.TeamQuery:
				q.Where(team.NameIn(teams...))

			case *entgen.ApplicationQuery:
				q.Where(application.HasOwnerWith(team.NameIn(teams...)))

			case *entgen.ApiExposureQuery:
				q.Where(apiexposure.HasOwnerWith(
					application.HasOwnerWith(team.NameIn(teams...)),
				))

			case *entgen.EventExposureQuery:
				q.Where(eventexposure.HasOwnerWith(
					application.HasOwnerWith(team.NameIn(teams...)),
				))

			case *entgen.ApiSubscriptionQuery:
				q.Where(apisubscription.HasOwnerWith(
					application.HasOwnerWith(team.NameIn(teams...)),
				))

			case *entgen.EventSubscriptionQuery:
				q.Where(eventsubscription.HasOwnerWith(
					application.HasOwnerWith(team.NameIn(teams...)),
				))

			case *entgen.ApprovalRequestQuery:
				// Visible to both the subscribing team and the exposure-owning team
				q.Where(approvalrequest.Or(
					// Subscriber's team owns the API subscription
					approvalrequest.HasAPISubscriptionWith(
						apisubscription.HasOwnerWith(
							application.HasOwnerWith(team.NameIn(teams...)),
						),
					),
					// Subscriber's team owns the Event subscription
					approvalrequest.HasEventSubscriptionWith(
						eventsubscription.HasOwnerWith(
							application.HasOwnerWith(team.NameIn(teams...)),
						),
					),
					// Exposure owner's team (API path)
					approvalrequest.HasAPISubscriptionWith(
						apisubscription.HasTargetWith(
							apiexposure.HasOwnerWith(
								application.HasOwnerWith(team.NameIn(teams...)),
							),
						),
					),
					// Exposure owner's team (Event path)
					approvalrequest.HasEventSubscriptionWith(
						eventsubscription.HasTargetWith(
							eventexposure.HasOwnerWith(
								application.HasOwnerWith(team.NameIn(teams...)),
							),
						),
					),
				))

			case *entgen.ApprovalQuery:
				// Visible to both the subscribing team and the exposure-owning team
				q.Where(approval.Or(
					// Subscriber's team owns the API subscription
					approval.HasAPISubscriptionWith(
						apisubscription.HasOwnerWith(
							application.HasOwnerWith(team.NameIn(teams...)),
						),
					),
					// Subscriber's team owns the Event subscription
					approval.HasEventSubscriptionWith(
						eventsubscription.HasOwnerWith(
							application.HasOwnerWith(team.NameIn(teams...)),
						),
					),
					// Exposure owner's team (API path)
					approval.HasAPISubscriptionWith(
						apisubscription.HasTargetWith(
							apiexposure.HasOwnerWith(
								application.HasOwnerWith(team.NameIn(teams...)),
							),
						),
					),
					// Exposure owner's team (Event path)
					approval.HasEventSubscriptionWith(
						eventsubscription.HasTargetWith(
							eventexposure.HasOwnerWith(
								application.HasOwnerWith(team.NameIn(teams...)),
							),
						),
					),
				))

			default:
				return nil, fmt.Errorf("team filter: unsupported query type %T", query)
			}

			return next.Query(ctx, query)
		})
	})
}
