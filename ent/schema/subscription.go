package schema

import (
	"entgo.io/contrib/entgql"
	"entgo.io/ent"
	"entgo.io/ent/schema"
	"entgo.io/ent/schema/edge"
	"entgo.io/ent/schema/field"
)

type ApiSubscription struct {
	ent.Schema
}

func (ApiSubscription) Fields() []ent.Field {
	return []ent.Field{
		field.String("type"),
		field.String("basePath"),
	}
}

func (ApiSubscription) Edges() []ent.Edge {
	return []ent.Edge{
		edge.From("owner", Application.Type).
			Ref("subscribed_apis").
			Required().
			Annotations().
			Unique(),
	}
}

func (ApiSubscription) Annotations() []schema.Annotation {
	return []schema.Annotation{
		entgql.QueryField(),
		entgql.Mutations(entgql.MutationCreate(), entgql.MutationUpdate()),
		entgql.RelayConnection(),
	}
}

type EventSubscription struct {
	ent.Schema
}

func (EventSubscription) Fields() []ent.Field {
	return []ent.Field{
		field.String("type"),
		field.String("eventType"),
	}
}

func (EventSubscription) Edges() []ent.Edge {
	return []ent.Edge{
		edge.From("owner", Application.Type).
			Ref("subscribed_events").
			Required().
			Annotations().
			Unique(),
	}
}

func (EventSubscription) Annotations() []schema.Annotation {
	return []schema.Annotation{
		entgql.QueryField(),
		entgql.Mutations(entgql.MutationCreate(), entgql.MutationUpdate()),
		entgql.RelayConnection(),
	}
}
