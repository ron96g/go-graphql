package generator

import (
	"context"
	"fmt"
	"strings"

	"github.com/ron96g/go-graphql/ent"
	"github.com/ron96g/go-graphql/ent/team"
)

func CreateTeamWithApplications(ctx context.Context, client *ent.Client, teamName string, appN int) {
	parts := strings.Split(teamName, "--")
	team := client.Team.Create().
		SetName(teamName).
		SetGroup(parts[0]).
		SaveX(ctx)

	for appI := range appN {
		name := fmt.Sprintf("%s-%d", teamName, appI)
		app := client.Application.Create().
			SetName(name).
			SetClientId(name + "--client").
			SetClientSecret("ineedcoffee").
			SetZone("aws").
			SetOwner(team).
			SaveX(ctx)

		AddApiSubsToApp(ctx, client, app)
	}
}

func GenerateX(ctx context.Context, client *ent.Client) {
	eniHyperionTeam := client.Team.Create().
		SetName("hyperion").
		SetGroup("eni").
		SetType(team.TypePlatform).
		SaveX(ctx)

	hyperionDummyAppsN := 10
	apps := make([]*ent.ApplicationCreate, 0, hyperionDummyAppsN)
	for i, app := range apps {
		app.SetZone("gcp").SetName(fmt.Sprintf("%s-%d", eniHyperionTeam.Name, i)).SetOwner(eniHyperionTeam)
	}
	client.Application.CreateBulk(apps...).SaveX(ctx)

	eniPandoraTeam := client.Team.Create().
		SetName("pandora").
		SetGroup("eni").
		SetType(team.TypePlatform).
		SaveX(ctx)

	teamNames := []string{"foo--team1", "foo--team2", "foo--team3", "bar--team1", "bar--team2", "bar--team3", "baz--team1", "baz--team2", "baz--team3"}
	for _, teamName := range teamNames {
		CreateTeamWithApplications(ctx, client, teamName, 2)
	}

	fooApplication := client.Application.Create().
		SetName("foo").
		SetClientId("foo-client").
		SetClientSecret("ineedcoffee").
		SetZone("aws").
		SetOwner(eniHyperionTeam).
		SaveX(ctx)

	barApplication := client.Application.Create().
		SetName("bar").
		SetClientId("bar-client").
		SetClientSecret("topsecret").
		SetZone("gcp").
		SetOwner(eniPandoraTeam).
		SaveX(ctx)

	AddApiSubsToApp(ctx, client, fooApplication)

	fooEventTypes := []string{"some-event-v1"}
	client.EventSubscription.MapCreateBulk(fooEventTypes, func(eventSub *ent.EventSubscriptionCreate, i int) {
		eventSub.SetType("event").SetEventType(fooEventTypes[i]).SetOwner(fooApplication)
	}).SaveX(ctx)

	barBasePaths := []string{"/eni/bar/v1", "/eni/bar/v2", "/eni/bar/v3"}
	client.ApiSubscription.MapCreateBulk(barBasePaths, func(apiSub *ent.ApiSubscriptionCreate, i int) {
		apiSub.SetType("api").SetBasePath(barBasePaths[i]).SetOwner(barApplication)
	}).SaveX(ctx)

	barEventTypes := []string{"some-event-v1"}
	client.EventSubscription.MapCreateBulk(barEventTypes, func(eventSub *ent.EventSubscriptionCreate, i int) {
		eventSub.SetType("event").SetEventType(barEventTypes[i]).SetOwner(barApplication)
	}).SaveX(ctx)
}

func AddApiSubsToApp(ctx context.Context, client *ent.Client, app *ent.Application) {

	fooBasePaths := make([]string, 0, 20)
	for i := range 20 {
		fooBasePaths = append(fooBasePaths, fmt.Sprintf("eni/foo/v%d", i))
	}
	client.ApiSubscription.MapCreateBulk(fooBasePaths, func(apiSub *ent.ApiSubscriptionCreate, i int) {
		apiSub.SetType("api").SetBasePath(fooBasePaths[i]).SetOwner(app)
	}).SaveX(ctx)
}
