package access

import (
	"context"
	"log"
)

var _ UserTeamAccess = &DummyUserTeamAccess{}

type DummyUserTeamAccess struct {
}

func NewDummyUserTeamAccess() *DummyUserTeamAccess {
	return &DummyUserTeamAccess{}
}

// GetAllUserTeams implements UserTeamAccess.
func (d *DummyUserTeamAccess) GetAllUserTeams(ctx context.Context, email string) ([]string, error) {
	log.Printf("checking access of user %q", email)
	if email == "foo.bar@baz.com" {
		return []string{"hyperion", "pandora"}, nil
	}
	return []string{"foo--team1", "foo--team2", "foo--team3"}, nil
}
