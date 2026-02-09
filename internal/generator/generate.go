package generator

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/ron96g/go-graphql/ent"
	"github.com/ron96g/go-graphql/ent/approval"
	"github.com/ron96g/go-graphql/ent/approvalrequest"
	"github.com/ron96g/go-graphql/ent/team"
	"github.com/ron96g/go-graphql/internal/viewer"
)

// ExposureSet holds created exposures for linking to subscriptions
type ExposureSet struct {
	API   []*ent.ApiExposure
	Event []*ent.EventExposure
}

// ApprovalConfig controls how approvals are generated for subscriptions
type ApprovalConfig struct {
	AutoApproveAll bool // If true, all requests are granted
	ApproveRatio   int  // Approve every Nth subscription (when AutoApproveAll is false)
	RejectRatio    int  // Reject every Nth subscription (when AutoApproveAll is false)
}

// HistoryConfig controls approval history generation
type HistoryConfig struct {
	WithHistory     bool            // Generate approval history
	HistoryStatuses []string        // Sequence of past statuses (e.g., ["REJECTED", "GRANTED"])
	FinalStatus     approval.Status // Final approval status (GRANTED, PAUSED, REJECTED)
	Comments        []string        // Comments for each historical request
}

// Generator handles test data creation
type Generator struct {
	client *ent.Client
	ctx    context.Context
}

// New creates a new Generator with system context (bypasses privacy rules)
func New(ctx context.Context, client *ent.Client) *Generator {
	return &Generator{
		client: client,
		ctx:    viewer.SystemContext(ctx),
	}
}

// GenerateAll creates all test data. This function is idempotent -- it uses
// upsert operations so it can be called multiple times without error.
func (g *Generator) GenerateAll() {
	// Create platform teams and their applications with exposures
	hyperion := g.createPlatformTeam("hyperion", "eni")
	pandora := g.createPlatformTeam("pandora", "eni")

	// Hyperion main API service
	hyperionApp := g.createApplication("hyp-api", "gcp", hyperion)
	hyperionExposures := g.createExposures(hyperionApp)

	// Additional Hyperion applications
	hyperionAuth := g.createApplication("hyp-auth", "gcp", hyperion)
	hyperionAuthExposures := g.createAuthExposures(hyperionAuth)

	hyperionAnalytics := g.createApplication("hyp-analytics", "aws", hyperion)
	hyperionAnalyticsExposures := g.createAnalyticsExposures(hyperionAnalytics)

	hyperionNotify := g.createApplication("hyp-notify", "gcp", hyperion)
	hyperionNotifyExposures := g.createNotificationExposures(hyperionNotify)

	// Pandora services
	pandoraApp := g.createApplication("pandora-api", "gcp", pandora)
	pandoraExposures := g.createExposures(pandoraApp)

	// Create consumer applications with various approval states
	fooApp := g.createApplication("foo", "aws", hyperion)
	barApp := g.createApplication("bar", "gcp", pandora)

	// Create subscriptions with different approval patterns
	g.createSubscriptions(fooApp, hyperionExposures, ApprovalConfig{AutoApproveAll: true})
	g.createSubscriptions(barApp, pandoraExposures, ApprovalConfig{ApproveRatio: 2, RejectRatio: 3})

	// Create subscriptions with approval history
	g.createSubscriptionsWithHistory(fooApp, hyperionAuthExposures)
	g.createSubscriptionsWithHistory(barApp, hyperionAnalyticsExposures)

	// Create subscriptions with different final approval states
	g.createSubscriptionsWithVariedApprovals(fooApp, hyperionNotifyExposures)

	// Create customer teams with applications (all pending approval)
	customerTeams := []string{"foo--team1", "foo--team2", "bar--team1", "bar--team2"}
	for _, name := range customerTeams {
		g.createCustomerTeamWithApps(name, 2, hyperionExposures)
	}

	// Add a customer team subscribing to multiple Hyperion services
	enterpriseTeam := g.createCustomerTeam("enterprise", "acme")
	enterpriseApp := g.createApplication("acme-portal", "aws", enterpriseTeam)
	g.createSubscriptionsWithHistory(enterpriseApp, hyperionExposures)
	g.createSubscriptionsWithVariedApprovals(enterpriseApp, hyperionAuthExposures)
}

// createPlatformTeam creates or updates a platform team (preserves secrets on conflict).
func (g *Generator) createPlatformTeam(name, group string) *ent.Team {
	email := fmt.Sprintf("%s-team@%s.com", name, group)
	id := g.client.Team.Create().
		SetName(name).
		SetGroup(group).
		SetType(team.TypePlatform).
		SetContactEmail(email).
		SetClientSecret(name + "-secret").
		SetToken(name + "-token").
		OnConflictColumns("name").
		Update(func(u *ent.TeamUpsert) {
			u.SetGroup(group)
			u.SetType(team.TypePlatform)
			u.SetContactEmail(email)
			// Do NOT update clientSecret or token -- preserve existing values
		}).
		IDX(g.ctx)
	return g.client.Team.GetX(g.ctx, id)
}

// createCustomerTeam creates or updates a customer team (preserves secrets on conflict).
func (g *Generator) createCustomerTeam(name, group string) *ent.Team {
	email := fmt.Sprintf("support@%s.io", group)
	id := g.client.Team.Create().
		SetName(name).
		SetGroup(group).
		SetContactEmail(email).
		SetClientSecret(name + "-secret").
		SetToken(name + "-token").
		OnConflictColumns("name").
		Update(func(u *ent.TeamUpsert) {
			u.SetGroup(group)
			u.SetContactEmail(email)
			// Do NOT update clientSecret or token -- preserve existing values
		}).
		IDX(g.ctx)
	return g.client.Team.GetX(g.ctx, id)
}

// createApplication creates or updates an application (preserves clientSecret on conflict).
func (g *Generator) createApplication(name, zone string, owner *ent.Team) *ent.Application {
	appID := fmt.Sprintf("appid-%s-%06d", name, time.Now().UnixNano()%1000000)
	id := g.client.Application.Create().
		SetName(name).
		SetClientId(name+"-client").
		SetClientSecret(name+"-secret").
		SetZone(zone).
		SetOwner(owner).
		SetAppID(appID).
		OnConflictColumns("name", "team_applications").
		Update(func(u *ent.ApplicationUpsert) {
			u.SetZone(zone)
			u.SetAppID(appID)
			// Do NOT update clientSecret -- preserve existing values
			// clientId is Immutable, cannot be updated
		}).
		IDX(g.ctx)
	return g.client.Application.GetX(g.ctx, id)
}

// createExposures creates API and Event exposures for an application (idempotent).
func (g *Generator) createExposures(app *ent.Application) *ExposureSet {
	apiPaths := []string{"/api/users/v1", "/api/orders/v1", "/api/products/v1", "/api/inventory/v1"}
	g.client.ApiExposure.MapCreateBulk(apiPaths, func(c *ent.ApiExposureCreate, i int) {
		c.SetType("rest").SetBasePath(apiPaths[i]).SetOwner(app)
	}).OnConflictColumns("base_path", "application_exposed_apis").
		UpdateNewValues().
		ExecX(g.ctx)

	eventTypes := []string{"user.created", "order.placed", "product.updated", "inventory.changed"}
	g.client.EventExposure.MapCreateBulk(eventTypes, func(c *ent.EventExposureCreate, i int) {
		c.SetType("kafka").SetEventType(eventTypes[i]).SetOwner(app)
	}).OnConflictColumns("event_type", "application_exposed_events").
		UpdateNewValues().
		ExecX(g.ctx)

	// Query back entities from DB to get correct IDs
	apis := app.QueryExposedApis().AllX(g.ctx)
	events := app.QueryExposedEvents().AllX(g.ctx)

	return &ExposureSet{API: apis, Event: events}
}

// createAuthExposures creates authentication-related exposures (idempotent).
func (g *Generator) createAuthExposures(app *ent.Application) *ExposureSet {
	apiPaths := []string{"/api/auth/v1", "/api/tokens/v1", "/api/sessions/v1"}
	g.client.ApiExposure.MapCreateBulk(apiPaths, func(c *ent.ApiExposureCreate, i int) {
		c.SetType("rest").SetBasePath(apiPaths[i]).SetOwner(app)
	}).OnConflictColumns("base_path", "application_exposed_apis").
		UpdateNewValues().
		ExecX(g.ctx)

	eventTypes := []string{"auth.login", "auth.logout", "token.refreshed"}
	g.client.EventExposure.MapCreateBulk(eventTypes, func(c *ent.EventExposureCreate, i int) {
		c.SetType("kafka").SetEventType(eventTypes[i]).SetOwner(app)
	}).OnConflictColumns("event_type", "application_exposed_events").
		UpdateNewValues().
		ExecX(g.ctx)

	apis := app.QueryExposedApis().AllX(g.ctx)
	events := app.QueryExposedEvents().AllX(g.ctx)

	return &ExposureSet{API: apis, Event: events}
}

// createAnalyticsExposures creates analytics-related exposures (idempotent).
func (g *Generator) createAnalyticsExposures(app *ent.Application) *ExposureSet {
	apiPaths := []string{"/api/metrics/v1", "/api/reports/v1", "/api/dashboards/v1"}
	g.client.ApiExposure.MapCreateBulk(apiPaths, func(c *ent.ApiExposureCreate, i int) {
		c.SetType("rest").SetBasePath(apiPaths[i]).SetOwner(app)
	}).OnConflictColumns("base_path", "application_exposed_apis").
		UpdateNewValues().
		ExecX(g.ctx)

	eventTypes := []string{"metrics.collected", "report.generated", "alert.triggered"}
	g.client.EventExposure.MapCreateBulk(eventTypes, func(c *ent.EventExposureCreate, i int) {
		c.SetType("kafka").SetEventType(eventTypes[i]).SetOwner(app)
	}).OnConflictColumns("event_type", "application_exposed_events").
		UpdateNewValues().
		ExecX(g.ctx)

	apis := app.QueryExposedApis().AllX(g.ctx)
	events := app.QueryExposedEvents().AllX(g.ctx)

	return &ExposureSet{API: apis, Event: events}
}

// createNotificationExposures creates notification-related exposures (idempotent).
func (g *Generator) createNotificationExposures(app *ent.Application) *ExposureSet {
	apiPaths := []string{"/api/notifications/v1", "/api/templates/v1"}
	g.client.ApiExposure.MapCreateBulk(apiPaths, func(c *ent.ApiExposureCreate, i int) {
		c.SetType("rest").SetBasePath(apiPaths[i]).SetOwner(app)
	}).OnConflictColumns("base_path", "application_exposed_apis").
		UpdateNewValues().
		ExecX(g.ctx)

	eventTypes := []string{"notification.sent", "notification.failed"}
	g.client.EventExposure.MapCreateBulk(eventTypes, func(c *ent.EventExposureCreate, i int) {
		c.SetType("kafka").SetEventType(eventTypes[i]).SetOwner(app)
	}).OnConflictColumns("event_type", "application_exposed_events").
		UpdateNewValues().
		ExecX(g.ctx)

	apis := app.QueryExposedApis().AllX(g.ctx)
	events := app.QueryExposedEvents().AllX(g.ctx)

	return &ExposureSet{API: apis, Event: events}
}

// createCustomerTeamWithApps creates a customer team with N applications (idempotent).
func (g *Generator) createCustomerTeamWithApps(teamName string, appCount int, exposures *ExposureSet) {
	parts := strings.Split(teamName, "--")
	team := g.createCustomerTeam(teamName, parts[0])

	for i := range appCount {
		// Keep app names short (max 15 chars)
		appName := fmt.Sprintf("%s-app%d", parts[1], i)
		app := g.createApplication(appName, "aws", team)
		g.createAPISubscriptions(app, exposures, ApprovalConfig{}) // All pending
	}
}

// createSubscriptions creates both API and Event subscriptions with approvals (idempotent).
func (g *Generator) createSubscriptions(app *ent.Application, exposures *ExposureSet, cfg ApprovalConfig) {
	g.createAPISubscriptions(app, exposures, cfg)
	g.createEventSubscriptions(app, exposures, cfg)
}

// createAPISubscriptions creates API subscriptions with approval requests (idempotent).
func (g *Generator) createAPISubscriptions(app *ent.Application, exposures *ExposureSet, cfg ApprovalConfig) {
	for i, exposure := range exposures.API {
		sub := g.upsertAPISubscription(app, exposure)

		// Skip approval creation if this subscription already has approval requests
		if sub.QueryApprovalRequests().CountX(g.ctx) > 0 {
			continue
		}

		status := g.determineApprovalStatus(i, cfg)
		req := g.createAPIApprovalRequest(sub, status)

		if status == approvalrequest.StatusGranted {
			g.createAPIApproval(sub, req)
		}
	}
}

// createEventSubscriptions creates Event subscriptions with approval requests (idempotent).
func (g *Generator) createEventSubscriptions(app *ent.Application, exposures *ExposureSet, cfg ApprovalConfig) {
	for i, exposure := range exposures.Event {
		sub := g.upsertEventSubscription(app, exposure)

		// Skip approval creation if this subscription already has approval requests
		if sub.QueryApprovalRequests().CountX(g.ctx) > 0 {
			continue
		}

		status := g.determineApprovalStatus(i, cfg)
		req := g.createEventApprovalRequest(sub, status)

		if status == approvalrequest.StatusGranted {
			g.createEventApproval(sub, req)
		}
	}
}

// upsertAPISubscription creates or updates an API subscription (idempotent).
func (g *Generator) upsertAPISubscription(app *ent.Application, exposure *ent.ApiExposure) *ent.ApiSubscription {
	id := g.client.ApiSubscription.Create().
		SetType("api").
		SetBasePath(exposure.BasePath).
		SetOwner(app).
		SetTarget(exposure).
		OnConflictColumns("application_subscribed_apis", "api_subscription_target").
		UpdateNewValues().
		IDX(g.ctx)
	return g.client.ApiSubscription.GetX(g.ctx, id)
}

// upsertEventSubscription creates or updates an Event subscription (idempotent).
func (g *Generator) upsertEventSubscription(app *ent.Application, exposure *ent.EventExposure) *ent.EventSubscription {
	id := g.client.EventSubscription.Create().
		SetType("event").
		SetEventType(exposure.EventType).
		SetOwner(app).
		SetTarget(exposure).
		OnConflictColumns("application_subscribed_events", "event_subscription_target").
		UpdateNewValues().
		IDX(g.ctx)
	return g.client.EventSubscription.GetX(g.ctx, id)
}

// determineApprovalStatus determines the approval status based on config and index
func (g *Generator) determineApprovalStatus(index int, cfg ApprovalConfig) approvalrequest.Status {
	if cfg.AutoApproveAll {
		return approvalrequest.StatusGranted
	}
	if cfg.ApproveRatio > 0 && index%cfg.ApproveRatio == 0 {
		return approvalrequest.StatusGranted
	}
	if cfg.RejectRatio > 0 && index%cfg.RejectRatio == 0 {
		return approvalrequest.StatusRejected
	}
	return approvalrequest.StatusPending
}

// createAPIApprovalRequest creates an approval request for an API subscription
func (g *Generator) createAPIApprovalRequest(sub *ent.ApiSubscription, status approvalrequest.Status) *ent.ApprovalRequest {
	builder := g.client.ApprovalRequest.Create().
		SetSubscriptionType(approvalrequest.SubscriptionTypeApi).
		SetStatus(status).
		SetAPISubscription(sub)

	if status != approvalrequest.StatusPending {
		builder.SetResolvedAt(time.Now())
	}

	return builder.SaveX(g.ctx)
}

// createEventApprovalRequest creates an approval request for an Event subscription
func (g *Generator) createEventApprovalRequest(sub *ent.EventSubscription, status approvalrequest.Status) *ent.ApprovalRequest {
	builder := g.client.ApprovalRequest.Create().
		SetSubscriptionType(approvalrequest.SubscriptionTypeEvent).
		SetStatus(status).
		SetEventSubscription(sub)

	if status != approvalrequest.StatusPending {
		builder.SetResolvedAt(time.Now())
	}

	return builder.SaveX(g.ctx)
}

// createAPIApproval creates an approval for an API subscription
func (g *Generator) createAPIApproval(sub *ent.ApiSubscription, req *ent.ApprovalRequest) *ent.Approval {
	return g.client.Approval.Create().
		SetSubscriptionType("API").
		SetAPISubscription(sub).
		SetGrantedBy(req).
		SaveX(g.ctx)
}

// createEventApproval creates an approval for an Event subscription
func (g *Generator) createEventApproval(sub *ent.EventSubscription, req *ent.ApprovalRequest) *ent.Approval {
	return g.client.Approval.Create().
		SetSubscriptionType("EVENT").
		SetEventSubscription(sub).
		SetGrantedBy(req).
		SaveX(g.ctx)
}

// createSubscriptionsWithHistory creates subscriptions with approval request history (idempotent).
func (g *Generator) createSubscriptionsWithHistory(app *ent.Application, exposures *ExposureSet) {
	// Define different history patterns
	histories := []struct {
		pastStatuses []approvalrequest.Status
		comments     []string
		finalStatus  approvalrequest.Status
		finalComment string
	}{
		{
			// Initially rejected, then approved
			pastStatuses: []approvalrequest.Status{approvalrequest.StatusRejected},
			comments:     []string{"Missing security documentation"},
			finalStatus:  approvalrequest.StatusGranted,
			finalComment: "Documentation provided, LGTM",
		},
		{
			// Multiple rejections before approval
			pastStatuses: []approvalrequest.Status{approvalrequest.StatusRejected, approvalrequest.StatusRejected},
			comments:     []string{"Incomplete request", "Still missing required fields"},
			finalStatus:  approvalrequest.StatusGranted,
			finalComment: "All requirements met",
		},
		{
			// Simple approval with comment
			pastStatuses: []approvalrequest.Status{},
			comments:     []string{},
			finalStatus:  approvalrequest.StatusGranted,
			finalComment: "Approved for production use",
		},
	}

	for i, exposure := range exposures.API {
		history := histories[i%len(histories)]

		sub := g.upsertAPISubscription(app, exposure)

		// Skip approval creation if this subscription already has approval requests
		if sub.QueryApprovalRequests().CountX(g.ctx) > 0 {
			continue
		}

		// Create historical requests (older ones first)
		baseTime := time.Now().Add(-time.Duration(len(history.pastStatuses)+1) * 24 * time.Hour)
		for j, status := range history.pastStatuses {
			reqTime := baseTime.Add(time.Duration(j) * 24 * time.Hour)
			g.client.ApprovalRequest.Create().
				SetSubscriptionType(approvalrequest.SubscriptionTypeApi).
				SetStatus(status).
				SetAPISubscription(sub).
				SetRequestedAt(reqTime).
				SetResolvedAt(reqTime.Add(2 * time.Hour)).
				SetComment(history.comments[j]).
				SaveX(g.ctx)
		}

		// Create final request
		finalReq := g.client.ApprovalRequest.Create().
			SetSubscriptionType(approvalrequest.SubscriptionTypeApi).
			SetStatus(history.finalStatus).
			SetAPISubscription(sub).
			SetResolvedAt(time.Now()).
			SetComment(history.finalComment).
			SaveX(g.ctx)

		if history.finalStatus == approvalrequest.StatusGranted {
			g.createAPIApproval(sub, finalReq)
		}
	}

	// Also add history to some event subscriptions
	for i, exposure := range exposures.Event {
		if i >= 2 {
			break // Only add history to first 2 event subscriptions
		}

		sub := g.upsertEventSubscription(app, exposure)

		// Skip approval creation if this subscription already has approval requests
		if sub.QueryApprovalRequests().CountX(g.ctx) > 0 {
			continue
		}

		// Create a rejection followed by approval
		rejectedTime := time.Now().Add(-48 * time.Hour)
		g.client.ApprovalRequest.Create().
			SetSubscriptionType(approvalrequest.SubscriptionTypeEvent).
			SetStatus(approvalrequest.StatusRejected).
			SetEventSubscription(sub).
			SetRequestedAt(rejectedTime).
			SetResolvedAt(rejectedTime.Add(time.Hour)).
			SetComment("Event schema mismatch").
			SaveX(g.ctx)

		// Final approval
		finalReq := g.client.ApprovalRequest.Create().
			SetSubscriptionType(approvalrequest.SubscriptionTypeEvent).
			SetStatus(approvalrequest.StatusGranted).
			SetEventSubscription(sub).
			SetResolvedAt(time.Now()).
			SetComment("Schema updated, approved").
			SaveX(g.ctx)

		g.createEventApproval(sub, finalReq)
	}
}

// createSubscriptionsWithVariedApprovals creates subscriptions with different approval states (idempotent).
func (g *Generator) createSubscriptionsWithVariedApprovals(app *ent.Application, exposures *ExposureSet) {
	// Create subscriptions with different approval statuses: GRANTED, PAUSED, REJECTED
	approvalStates := []approval.Status{
		approval.StatusGranted,
		approval.StatusPaused,
		approval.StatusRejected,
		approval.StatusGranted, // repeat for more entries
	}

	for i, exposure := range exposures.API {
		state := approvalStates[i%len(approvalStates)]

		sub := g.upsertAPISubscription(app, exposure)

		// Skip approval creation if this subscription already has approval requests
		if sub.QueryApprovalRequests().CountX(g.ctx) > 0 {
			continue
		}

		// All start as granted requests
		req := g.client.ApprovalRequest.Create().
			SetSubscriptionType(approvalrequest.SubscriptionTypeApi).
			SetStatus(approvalrequest.StatusGranted).
			SetAPISubscription(sub).
			SetResolvedAt(time.Now().Add(-24 * time.Hour)).
			SetComment("Initial approval").
			SaveX(g.ctx)

		// Create approval with the specific state
		g.client.Approval.Create().
			SetSubscriptionType("API").
			SetStatus(state).
			SetAPISubscription(sub).
			SetGrantedBy(req).
			SaveX(g.ctx)
	}

	for i, exposure := range exposures.Event {
		state := approvalStates[(i+1)%len(approvalStates)] // Offset for variety

		sub := g.upsertEventSubscription(app, exposure)

		// Skip approval creation if this subscription already has approval requests
		if sub.QueryApprovalRequests().CountX(g.ctx) > 0 {
			continue
		}

		req := g.client.ApprovalRequest.Create().
			SetSubscriptionType(approvalrequest.SubscriptionTypeEvent).
			SetStatus(approvalrequest.StatusGranted).
			SetEventSubscription(sub).
			SetResolvedAt(time.Now().Add(-24 * time.Hour)).
			SetComment("Initial approval").
			SaveX(g.ctx)

		g.client.Approval.Create().
			SetSubscriptionType("EVENT").
			SetStatus(state).
			SetEventSubscription(sub).
			SetGrantedBy(req).
			SaveX(g.ctx)
	}
}

// GenerateX is the legacy entry point for backward compatibility
func GenerateX(ctx context.Context, client *ent.Client) {
	New(ctx, client).GenerateAll()
}
