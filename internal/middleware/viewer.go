package middleware

import (
	"net/http"

	"github.com/ron96g/go-graphql/internal/access"
	"github.com/ron96g/go-graphql/internal/viewer"
)

// ViewerMiddleware extracts user information from the request and injects
// a Viewer into the context with their team memberships.
func ViewerMiddleware(teamAccess access.UserTeamAccess) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			ctx := r.Context()

			// Extract user identity from request (adjust based on your auth mechanism)
			// Examples: JWT claims, session, header, etc.
			identity := extractUserIdentity(r)
			if identity == "" {
				// No authenticated user - reject the request
				http.Error(w, `{"errors":[{"message":"unauthorized: missing authentication"}]}`, http.StatusUnauthorized)
				return
			}

			// Get user's teams from your access service
			teams, err := teamAccess.GetAllUserTeams(ctx, identity)
			if err != nil {
				// Failed to resolve teams - reject the request
				http.Error(w, `{"errors":[{"message":"unauthorized: failed to resolve team access"}]}`, http.StatusUnauthorized)
				return
			}

			// Create viewer and inject into context
			v := &viewer.Viewer{
				Email: identity,
				Teams: teams,
			}
			ctx = viewer.NewContext(ctx, v)

			next.ServeHTTP(w, r.WithContext(ctx))
		})
	}
}

// extractUserIdentity extracts the user's identity from the request.
// Customize this based on your authentication mechanism.
func extractUserIdentity(r *http.Request) string {
	// Option 1: From header (e.g., set by auth proxy or gateway)
	if identity := r.Header.Get("X-User-Identity"); identity != "" {
		return identity
	}

	// TODO: implement actual check using JWT

	// Option 2: From JWT claims (if using JWT authentication)
	// claims := r.Context().Value("claims").(jwt.Claims)
	// return claims.Email

	// Option 3: From session
	// session := r.Context().Value("session").(*Session)
	// return session.Email

	return ""
}
