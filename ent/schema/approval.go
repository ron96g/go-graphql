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

// ApprovalRequest represents a request for access approval.
// An Application can request access to an Exposure, which needs to be granted or rejected
// by the team that owns the Exposure.
type ApprovalRequest struct {
	ent.Schema
}

func (ApprovalRequest) Mixin() []ent.Mixin {
	return []ent.Mixin{
		privacymixin.PrivacyMixin{},
	}
}

func (ApprovalRequest) Fields() []ent.Field {
	return []ent.Field{
		field.Enum("status").
			NamedValues(
				"Pending", "PENDING",
				"Granted", "GRANTED",
				"Rejected", "REJECTED",
			).
			Default("PENDING"),
		field.Enum("subscription_type").
			NamedValues(
				"Api", "API",
				"Event", "EVENT",
			),
		field.Time("requested_at").
			Default(time.Now).
			Immutable().
			Annotations(entgql.OrderField("REQUESTED_AT")),
		field.Time("resolved_at").
			Optional().
			Nillable(),
		field.String("comment").
			Optional().
			Nillable().
			Comment("Optional comment provided when granting/rejecting (e.g., 'LGTM')"),
	}
}

func (ApprovalRequest) Edges() []ent.Edge {
	return []ent.Edge{
		// The API subscription this request is for (mutually exclusive with event_subscription)
		edge.From("api_subscription", ApiSubscription.Type).
			Ref("approval_requests").
			Unique(),
		// The Event subscription this request is for (mutually exclusive with api_subscription)
		edge.From("event_subscription", EventSubscription.Type).
			Ref("approval_requests").
			Unique(),
		// The approval that was created/updated when this request was granted
		edge.To("approval", Approval.Type).
			Unique(),
	}
}

func (ApprovalRequest) Annotations() []schema.Annotation {
	return []schema.Annotation{
		entgql.QueryField(),
		entgql.Mutations(entgql.MutationCreate(), entgql.MutationUpdate()),
		entgql.MultiOrder(),
		entgql.RelayConnection(),
	}
}

// Approval represents the current active approval state for a Subscription.
// It gets created or updated when an ApprovalRequest is granted.
// There is at most one Approval per Subscription.
type Approval struct {
	ent.Schema
}

func (Approval) Mixin() []ent.Mixin {
	return []ent.Mixin{
		privacymixin.PrivacyMixin{},
	}
}

func (Approval) Fields() []ent.Field {
	return []ent.Field{
		field.Enum("status").
			NamedValues(
				"Granted", "GRANTED",
				"Paused", "PAUSED",
				"Rejected", "REJECTED",
			).
			Default("GRANTED"),
		field.Enum("subscription_type").
			NamedValues(
				"Api", "API",
				"Event", "EVENT",
			),
		field.Time("granted_at").
			Default(time.Now).
			UpdateDefault(time.Now).
			Annotations(entgql.OrderField("GRANTED_AT")),
	}
}

func (Approval) Edges() []ent.Edge {
	return []ent.Edge{
		// The API subscription this approval is for (mutually exclusive with event_subscription)
		edge.From("api_subscription", ApiSubscription.Type).
			Ref("approval").
			Unique(),
		// The Event subscription this approval is for (mutually exclusive with api_subscription)
		edge.From("event_subscription", EventSubscription.Type).
			Ref("approval").
			Unique(),
		// The approval request that led to this approval (the most recent granted one)
		edge.From("granted_by", ApprovalRequest.Type).
			Ref("approval").
			Unique(),
	}
}

func (Approval) Annotations() []schema.Annotation {
	return []schema.Annotation{
		entgql.QueryField(),
		entgql.RelayConnection(),
	}
}
