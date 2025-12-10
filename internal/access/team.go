package access

import (
	"context"
)

type UserTeamAccess interface {
	// GetAllUserTeams returns the names of all teams that the user is part of
	GetAllUserTeams(ctx context.Context, email string) ([]string, error)
}
