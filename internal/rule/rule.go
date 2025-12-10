package rule

import (
	"context"

	"entgo.io/ent/privacy"

	"github.com/ron96g/go-graphql/internal/viewer"
)

// DenyIfNoViewer denies access if no viewer is present in the context.
func DenyIfNoViewer() privacy.QueryMutationRule {
	return privacy.ContextQueryMutationRule(func(ctx context.Context) error {
		v := viewer.FromContext(ctx)
		if v == nil {
			return privacy.Denyf("viewer-context is missing")
		}
		return privacy.Skip
	})
}

// DenyIfNoTeams denies access if the viewer has no team memberships.
func DenyIfNoTeams() privacy.QueryMutationRule {
	return privacy.ContextQueryMutationRule(func(ctx context.Context) error {
		v := viewer.FromContext(ctx)
		if v == nil {
			return privacy.Denyf("viewer-context is missing")
		}
		if len(v.Teams) == 0 {
			return privacy.Denyf("viewer has no team access")
		}
		return privacy.Skip
	})
}
