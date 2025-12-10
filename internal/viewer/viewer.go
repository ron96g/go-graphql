package viewer

import (
	"context"

	"entgo.io/ent/privacy"
)

// viewerKey is the context key for the Viewer.
type viewerKey struct{}

// Viewer represents the authenticated user and their team memberships.
type Viewer struct {
	Email string
	Teams []string // Team names the user belongs to
}

// NewContext returns a new context with the viewer attached.
func NewContext(ctx context.Context, v *Viewer) context.Context {
	return context.WithValue(ctx, viewerKey{}, v)
}

// FromContext returns the Viewer from the context, or nil if not present.
func FromContext(ctx context.Context) *Viewer {
	v, _ := ctx.Value(viewerKey{}).(*Viewer)
	return v
}

// HasTeam checks if the viewer belongs to the specified team.
func (v *Viewer) HasTeam(teamName string) bool {
	if v == nil {
		return false
	}
	for _, t := range v.Teams {
		if t == teamName {
			return true
		}
	}
	return false
}

// HasAnyTeam checks if the viewer belongs to any of the specified teams.
func (v *Viewer) HasAnyTeam(teamNames ...string) bool {
	if v == nil {
		return false
	}
	for _, name := range teamNames {
		if v.HasTeam(name) {
			return true
		}
	}
	return false
}

// SystemContext returns a context that bypasses all privacy rules.
// Use this for system operations like data seeding, migrations, or background jobs.
func SystemContext(ctx context.Context) context.Context {
	return privacy.DecisionContext(ctx, privacy.Allow)
}
