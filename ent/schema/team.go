package schema

import (
	"time"

	"entgo.io/contrib/entgql"
	"entgo.io/ent"
	"entgo.io/ent/schema"
	"entgo.io/ent/schema/edge"
	"entgo.io/ent/schema/field"

	privacymixin "github.com/ron96g/go-graphql/ent/schema/mixin"
)

// Team holds the schema definition for the Team entity.
type Team struct {
	ent.Schema
}

// Mixin adds shared mixins to the Team schema.
func (Team) Mixin() []ent.Mixin {
	return []ent.Mixin{
		privacymixin.PrivacyMixin{},
	}
}

// Fields of the Team.
func (Team) Fields() []ent.Field {
	return []ent.Field{
		field.Text("name").
			NotEmpty().
			Unique().
			MinLen(3).
			MaxLen(15).
			Annotations(entgql.OrderField("NAME")),
		field.Text("group").
			NotEmpty().
			MinLen(3).
			MaxLen(15).
			Annotations(entgql.OrderField("GROUP")),
		field.Time("created_at").Default(time.Now).
			Immutable().
			Annotations(entgql.OrderField("CREATED_AT")),
		field.Enum("type").
			NamedValues("Customer", "CUSTOMER", "Platform", "PLATFORM").
			Default("CUSTOMER"),
		field.String("contact_email").
			Optional().
			Nillable().
			Comment("Team contact email address"),
		field.Text("clientSecret").
			NotEmpty().
			Annotations(entgql.Skip(entgql.SkipMutationCreateInput, entgql.SkipMutationUpdateInput, entgql.SkipWhereInput)),
		field.Text("token").
			NotEmpty().
			Annotations(entgql.Skip(entgql.SkipMutationCreateInput, entgql.SkipMutationUpdateInput, entgql.SkipWhereInput)),
	}
}

// Edges of the Team.
func (Team) Edges() []ent.Edge {
	return []ent.Edge{
		edge.To("applications", Application.Type).
			Annotations(
				entgql.RelayConnection(),
			),
	}
}

func (Team) Annotations() []schema.Annotation {
	return []schema.Annotation{
		entgql.QueryField(),
		entgql.Mutations(entgql.MutationCreate()),
		entgql.MultiOrder(),
		entgql.RelayConnection(),
	}
}
