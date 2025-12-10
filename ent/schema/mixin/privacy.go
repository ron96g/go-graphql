package mixin

import (
	"entgo.io/ent"
	"entgo.io/ent/privacy"
	"entgo.io/ent/schema/mixin"

	"github.com/ron96g/go-graphql/internal/rule"
)

// PrivacyMixin adds team-based privacy policy to schemas.
type PrivacyMixin struct {
	mixin.Schema
}

// Policy defines the default privacy policy requiring viewer with team access.
func (PrivacyMixin) Policy() ent.Policy {
	return privacy.Policy{
		Query: privacy.QueryPolicy{
			rule.DenyIfNoViewer(),
			rule.DenyIfNoTeams(),
		},
		Mutation: privacy.MutationPolicy{
			rule.DenyIfNoViewer(),
			rule.DenyIfNoTeams(),
		},
	}
}
