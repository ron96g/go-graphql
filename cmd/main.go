package main

import (
	"context"
	"log"
	"net/http"

	"entgo.io/ent/dialect"
	"github.com/99designs/gqlgen/graphql/handler"
	"github.com/99designs/gqlgen/graphql/handler/extension"
	"github.com/99designs/gqlgen/graphql/handler/transport"
	"github.com/99designs/gqlgen/graphql/playground"
	"github.com/ron96g/go-graphql/ent"
	"github.com/ron96g/go-graphql/ent/migrate"
	"github.com/ron96g/go-graphql/internal/generator"
	"github.com/ron96g/go-graphql/internal/resolvers"

	_ "github.com/mattn/go-sqlite3"
	"github.com/rs/cors"
)

func main() {
	// Create ent.Client and run the schema migration.
	client, err := ent.Open(dialect.SQLite, "file:ent?mode=memory&cache=shared&_fk=1")
	if err != nil {
		log.Fatal("opening ent client", err)
	}
	if err := client.Schema.Create(
		context.Background(),
		migrate.WithGlobalUniqueID(true),
	); err != nil {
		log.Fatal("opening ent client", err)
	}

	generator.GenerateX(context.Background(), client)

	// Configure the server and start listening on :8081.
	srv := handler.NewDefaultServer(resolvers.NewSchema(client))
	srv.AddTransport(transport.Options{})
	srv.AddTransport(transport.GET{})
	srv.AddTransport(transport.POST{})

	srv.Use(extension.Introspection{})

	// srv.SetQueryCache(lru.New[*ast.QueryDocument](1000))
	// srv.Use(extension.AutomaticPersistedQuery{
	// 	Cache: lru.New[string](100),
	// })

	http.Handle("/",
		playground.Handler("Go Graphql", "/query"),
	)
	http.Handle("/query", cors.AllowAll().Handler(srv))
	log.Println("listening on :8081")
	if err := http.ListenAndServe(":8081", nil); err != nil {
		log.Fatal("http server terminated", err)
	}
}
