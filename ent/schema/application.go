package schema

import (
	"entgo.io/contrib/entgql"
	"entgo.io/ent"
	"entgo.io/ent/schema"
	"entgo.io/ent/schema/edge"
	"entgo.io/ent/schema/field"
)

// Application holds the schema definition for the Application entity.
type Application struct {
	ent.Schema
}

// Fields of the Application.
func (Application) Fields() []ent.Field {
	return []ent.Field{
		field.Text("name").
			NotEmpty().
			MinLen(3).
			MaxLen(15).
			Annotations(entgql.OrderField("NAME")),
		field.Text("zone").
			NotEmpty().
			Annotations(entgql.OrderField("ZONE")),
		field.Text("clientId").
			Immutable().
			NotEmpty(),
		field.Text("clientSecret").
			NotEmpty(),
	}
}

// Edges of the Application.
func (Application) Edges() []ent.Edge {
	return []ent.Edge{
		edge.From("owner", Team.Type).
			Ref("applications").
			Required().
			Annotations().
			Unique(),
		edge.To("subscribed_apis", ApiSubscription.Type).
			Annotations(
				entgql.RelayConnection(),
			),
		edge.To("subscribed_events", EventSubscription.Type).
			Annotations(
				entgql.RelayConnection(),
			),
	}
}

func (Application) Annotations() []schema.Annotation {
	return []schema.Annotation{
		entgql.QueryField(),
		entgql.MultiOrder(),
		entgql.RelayConnection(),
	}
}
