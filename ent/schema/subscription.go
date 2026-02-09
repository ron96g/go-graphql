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

type ApiSubscription struct {
	ent.Schema
}

// Mixin adds shared mixins to the ApiSubscription schema.
func (ApiSubscription) Mixin() []ent.Mixin {
	return []ent.Mixin{
		privacymixin.PrivacyMixin{},
	}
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
			Unique(),
		edge.To("target", ApiExposure.Type).
			Unique().
			Required(),
		edge.To("approval_requests", ApprovalRequest.Type).
			Annotations(entgql.RelayConnection()),
		edge.To("approval", Approval.Type).
			Unique(),
	}
}

func (ApiSubscription) Annotations() []schema.Annotation {
	return []schema.Annotation{
		entgql.QueryField(),
		entgql.RelayConnection(),
	}
}

// Indexes of the ApiSubscription.
func (ApiSubscription) Indexes() []ent.Index {
	return []ent.Index{
		// An application can subscribe to a given API exposure at most once
		index.Edges("owner", "target").Unique(),
	}
}

type EventSubscription struct {
	ent.Schema
}

// Mixin adds shared mixins to the EventSubscription schema.
func (EventSubscription) Mixin() []ent.Mixin {
	return []ent.Mixin{
		privacymixin.PrivacyMixin{},
	}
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
			Unique(),
		edge.To("target", EventExposure.Type).
			Unique().
			Required(),
		edge.To("approval_requests", ApprovalRequest.Type).
			Annotations(entgql.RelayConnection()),
		edge.To("approval", Approval.Type).
			Unique(),
	}
}

func (EventSubscription) Annotations() []schema.Annotation {
	return []schema.Annotation{
		entgql.QueryField(),
		entgql.RelayConnection(),
	}
}

// Indexes of the EventSubscription.
func (EventSubscription) Indexes() []ent.Index {
	return []ent.Index{
		// An application can subscribe to a given event exposure at most once
		index.Edges("owner", "target").Unique(),
	}
}
