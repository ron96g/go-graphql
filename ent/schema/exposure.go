package schema

import (
	"entgo.io/contrib/entgql"
	"entgo.io/ent"
	"entgo.io/ent/schema"
	"entgo.io/ent/schema/edge"
	"entgo.io/ent/schema/field"
	"entgo.io/ent/schema/index"

	privacymixin "github.com/ron96g/go-graphql/ent/schema/mixin"
)

// ApiExposure holds the schema definition for an exposed API.
// It represents a REST API that an Application exposes for others to subscribe to.
type ApiExposure struct {
	ent.Schema
}

func (ApiExposure) Mixin() []ent.Mixin {
	return []ent.Mixin{
		privacymixin.PrivacyMixin{},
	}
}

func (ApiExposure) Fields() []ent.Field {
	return []ent.Field{
		field.String("type"),
		field.String("basePath"),
	}
}

func (ApiExposure) Edges() []ent.Edge {
	return []ent.Edge{
		edge.From("owner", Application.Type).
			Ref("exposed_apis").
			Required().
			Unique(),
		edge.From("subscriptions", ApiSubscription.Type).
			Ref("target").
			Annotations(entgql.RelayConnection()),
	}
}

func (ApiExposure) Annotations() []schema.Annotation {
	return []schema.Annotation{
		entgql.QueryField(),
		entgql.RelayConnection(),
	}
}

// Indexes of the ApiExposure.
func (ApiExposure) Indexes() []ent.Index {
	return []ent.Index{
		// basePath is unique within an application
		index.Fields("basePath").Edges("owner").Unique(),
	}
}

// EventExposure holds the schema definition for an exposed Event.
// It represents an event type that an Application exposes for others to subscribe to.
type EventExposure struct {
	ent.Schema
}

func (EventExposure) Mixin() []ent.Mixin {
	return []ent.Mixin{
		privacymixin.PrivacyMixin{},
	}
}

func (EventExposure) Fields() []ent.Field {
	return []ent.Field{
		field.String("type"),
		field.String("eventType"),
	}
}

func (EventExposure) Edges() []ent.Edge {
	return []ent.Edge{
		edge.From("owner", Application.Type).
			Ref("exposed_events").
			Required().
			Unique(),
		edge.From("subscriptions", EventSubscription.Type).
			Ref("target").
			Annotations(entgql.RelayConnection()),
	}
}

func (EventExposure) Annotations() []schema.Annotation {
	return []schema.Annotation{
		entgql.QueryField(),
		entgql.RelayConnection(),
	}
}

// Indexes of the EventExposure.
func (EventExposure) Indexes() []ent.Index {
	return []ent.Index{
		// eventType is unique within an application
		index.Fields("eventType").Edges("owner").Unique(),
	}
}
