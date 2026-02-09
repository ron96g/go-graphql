package resolvers

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"fmt"

	"github.com/99designs/gqlgen/graphql"
	"github.com/ron96g/go-graphql/ent"
	"github.com/ron96g/go-graphql/internal/viewer"
)

// This file will not be regenerated automatically.
//
// It serves as dependency injection for your app, add any dependencies you require
// here.

type Resolver struct{ client *ent.Client }

// NewSchema creates a graphql executable schema.
func NewSchema(client *ent.Client) graphql.ExecutableSchema {
	return NewExecutableSchema(Config{
		Resolvers: &Resolver{client},
	})
}

// requireViewer extracts the viewer from context or returns an error.
func requireViewer(ctx context.Context) (*viewer.Viewer, error) {
	v := viewer.FromContext(ctx)
	if v == nil {
		return nil, fmt.Errorf("unauthorized: no authenticated user")
	}
	if len(v.Teams) == 0 {
		return nil, fmt.Errorf("unauthorized: user has no team access")
	}
	return v, nil
}

// generateSecret generates a cryptographically random hex-encoded secret of the given byte length.
func generateSecret(byteLen int) (string, error) {
	b := make([]byte, byteLen)
	if _, err := rand.Read(b); err != nil {
		return "", fmt.Errorf("failed to generate random secret: %w", err)
	}
	return hex.EncodeToString(b), nil
}
