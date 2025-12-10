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
	WithHistory     bool              // Generate approval history
	HistoryStatuses []string          // Sequence of past statuses (e.g., ["REJECTED", "GRANTED"])
	FinalStatus     approval.Status   // Final approval status (GRANTED, PAUSED, REJECTED)
	Comments        []string          // Comments for each historical request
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

// GenerateAll creates all test data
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

// createPlatformTeam creates a platform team
func (g *Generator) createPlatformTeam(name, group string) *ent.Team {
	return g.client.Team.Create().
		SetName(name).
		SetGroup(group).
		SetType(team.TypePlatform).
		SetContactEmail(fmt.Sprintf("%s-team@%s.com", name, group)).
		SaveX(g.ctx)
}

// createCustomerTeam creates a customer team
func (g *Generator) createCustomerTeam(name, group string) *ent.Team {
	return g.client.Team.Create().
		SetName(name).
		SetGroup(group).
		SetContactEmail(fmt.Sprintf("support@%s.io", group)).
		SaveX(g.ctx)
}

// createApplication creates an application owned by a team
func (g *Generator) createApplication(name, zone string, owner *ent.Team) *ent.Application {
	return g.client.Application.Create().
		SetName(name).
		SetClientId(name + "-client").
		SetClientSecret(name + "-secret").
		SetZone(zone).
		SetOwner(owner).
		SetAppID(fmt.Sprintf("appid-%s-%06d", name, time.Now().UnixNano()%1000000)).
		SaveX(g.ctx)
}

// createExposures creates API and Event exposures for an application
func (g *Generator) createExposures(app *ent.Application) *ExposureSet {
	apiPaths := []string{"/api/users/v1", "/api/orders/v1", "/api/products/v1", "/api/inventory/v1"}
	apis := g.client.ApiExposure.MapCreateBulk(apiPaths, func(c *ent.ApiExposureCreate, i int) {
		c.SetType("rest").SetBasePath(apiPaths[i]).SetOwner(app)
	}).SaveX(g.ctx)

	eventTypes := []string{"user.created", "order.placed", "product.updated", "inventory.changed"}
	events := g.client.EventExposure.MapCreateBulk(eventTypes, func(c *ent.EventExposureCreate, i int) {
		c.SetType("kafka").SetEventType(eventTypes[i]).SetOwner(app)
	}).SaveX(g.ctx)

	return &ExposureSet{API: apis, Event: events}
}

// createAuthExposures creates authentication-related exposures
func (g *Generator) createAuthExposures(app *ent.Application) *ExposureSet {
	apiPaths := []string{"/api/auth/v1", "/api/tokens/v1", "/api/sessions/v1"}
	apis := g.client.ApiExposure.MapCreateBulk(apiPaths, func(c *ent.ApiExposureCreate, i int) {
		c.SetType("rest").SetBasePath(apiPaths[i]).SetOwner(app)
	}).SaveX(g.ctx)

	eventTypes := []string{"auth.login", "auth.logout", "token.refreshed"}
	events := g.client.EventExposure.MapCreateBulk(eventTypes, func(c *ent.EventExposureCreate, i int) {
		c.SetType("kafka").SetEventType(eventTypes[i]).SetOwner(app)
	}).SaveX(g.ctx)

	return &ExposureSet{API: apis, Event: events}
}

// createAnalyticsExposures creates analytics-related exposures
func (g *Generator) createAnalyticsExposures(app *ent.Application) *ExposureSet {
	apiPaths := []string{"/api/metrics/v1", "/api/reports/v1", "/api/dashboards/v1"}
	apis := g.client.ApiExposure.MapCreateBulk(apiPaths, func(c *ent.ApiExposureCreate, i int) {
		c.SetType("rest").SetBasePath(apiPaths[i]).SetOwner(app)
	}).SaveX(g.ctx)

	eventTypes := []string{"metrics.collected", "report.generated", "alert.triggered"}
	events := g.client.EventExposure.MapCreateBulk(eventTypes, func(c *ent.EventExposureCreate, i int) {
		c.SetType("kafka").SetEventType(eventTypes[i]).SetOwner(app)
	}).SaveX(g.ctx)

	return &ExposureSet{API: apis, Event: events}
}

// createNotificationExposures creates notification-related exposures
func (g *Generator) createNotificationExposures(app *ent.Application) *ExposureSet {
	apiPaths := []string{"/api/notifications/v1", "/api/templates/v1"}
	apis := g.client.ApiExposure.MapCreateBulk(apiPaths, func(c *ent.ApiExposureCreate, i int) {
		c.SetType("rest").SetBasePath(apiPaths[i]).SetOwner(app)
	}).SaveX(g.ctx)

	eventTypes := []string{"notification.sent", "notification.failed"}
	events := g.client.EventExposure.MapCreateBulk(eventTypes, func(c *ent.EventExposureCreate, i int) {
		c.SetType("kafka").SetEventType(eventTypes[i]).SetOwner(app)
	}).SaveX(g.ctx)

	return &ExposureSet{API: apis, Event: events}
}

// createCustomerTeamWithApps creates a customer team with N applications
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

// createSubscriptions creates both API and Event subscriptions with approvals
func (g *Generator) createSubscriptions(app *ent.Application, exposures *ExposureSet, cfg ApprovalConfig) {
	g.createAPISubscriptions(app, exposures, cfg)
	g.createEventSubscriptions(app, exposures, cfg)
}

// createAPISubscriptions creates API subscriptions with approval requests
func (g *Generator) createAPISubscriptions(app *ent.Application, exposures *ExposureSet, cfg ApprovalConfig) {
	for i, exposure := range exposures.API {
		sub := g.client.ApiSubscription.Create().
			SetType("api").
			SetBasePath(exposure.BasePath).
			SetOwner(app).
			SetTarget(exposure).
			SaveX(g.ctx)

		status := g.determineApprovalStatus(i, cfg)
		req := g.createAPIApprovalRequest(sub, status)

		if status == approvalrequest.StatusGranted {
			g.createAPIApproval(sub, req)
		}
	}
}

// createEventSubscriptions creates Event subscriptions with approval requests
func (g *Generator) createEventSubscriptions(app *ent.Application, exposures *ExposureSet, cfg ApprovalConfig) {
	for i, exposure := range exposures.Event {
		sub := g.client.EventSubscription.Create().
			SetType("event").
			SetEventType(exposure.EventType).
			SetOwner(app).
			SetTarget(exposure).
			SaveX(g.ctx)

		status := g.determineApprovalStatus(i, cfg)
		req := g.createEventApprovalRequest(sub, status)

		if status == approvalrequest.StatusGranted {
			g.createEventApproval(sub, req)
		}
	}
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

// createSubscriptionsWithHistory creates subscriptions with approval request history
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

		sub := g.client.ApiSubscription.Create().
			SetType("api").
			SetBasePath(exposure.BasePath).
			SetOwner(app).
			SetTarget(exposure).
			SaveX(g.ctx)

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

		sub := g.client.EventSubscription.Create().
			SetType("event").
			SetEventType(exposure.EventType).
			SetOwner(app).
			SetTarget(exposure).
			SaveX(g.ctx)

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

// createSubscriptionsWithVariedApprovals creates subscriptions with different approval states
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

		sub := g.client.ApiSubscription.Create().
			SetType("api").
			SetBasePath(exposure.BasePath).
			SetOwner(app).
			SetTarget(exposure).
			SaveX(g.ctx)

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

		sub := g.client.EventSubscription.Create().
			SetType("event").
			SetEventType(exposure.EventType).
			SetOwner(app).
			SetTarget(exposure).
			SaveX(g.ctx)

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
