package model

// TeamInfo provides a reduced view of a Team for cross-tenant contexts.
// Only safe, non-sensitive fields are exposed when viewing teams
// through edge traversals (e.g., Application.ownerTeam).
type TeamInfo struct {
	ID           int     `json:"id"`
	Name         string  `json:"name"`
	ContactEmail *string `json:"contactEmail,omitempty"`
}
