// Package mcpserver exposes a user's Lynx library over the Model Context
// Protocol (streamable HTTP transport), so MCP clients can search, read and
// save links.
package mcpserver

import (
	"context"
	"net/http"

	"github.com/modelcontextprotocol/go-sdk/mcp"
	"github.com/pocketbase/pocketbase/core"
)

const serverVersion = "0.1.0"

const instructions = `Lynx is a read-it-later library. Use search_links to find saved articles,
get_link to read one (summary or full text, paged), list_tags to see how the
library is organized, get_highlights for passages the user highlighted, and
save_link to add a new URL to the library.`

type ctxKey struct{}

// WithUser returns a context carrying the authenticated user record. The MCP
// handler reads it to scope every tool call to that user.
func WithUser(ctx context.Context, user *core.Record) context.Context {
	return context.WithValue(ctx, ctxKey{}, user)
}

func userFromContext(ctx context.Context) *core.Record {
	user, _ := ctx.Value(ctxKey{}).(*core.Record)
	return user
}

// NewHandler returns an http.Handler serving MCP over streamable HTTP. Each
// request must carry the authenticated user in its context (see WithUser);
// requests without one get a 400.
func NewHandler(app core.App) http.Handler {
	cache := mcp.NewSchemaCache()
	return mcp.NewStreamableHTTPHandler(func(r *http.Request) *mcp.Server {
		user := userFromContext(r.Context())
		if user == nil {
			return nil
		}
		return NewServer(app, user.Id, cache)
	}, &mcp.StreamableHTTPOptions{
		// No session store: every request builds a server bound to its user.
		Stateless: true,
		// Plain JSON responses; nothing here streams, and it keeps reverse
		// proxies out of the way.
		JSONResponse: true,
		// The protection rejects localhost connections whose Host header isn't
		// localhost, which breaks the usual reverse-proxy deployment. DNS
		// rebinding can't reach this endpoint anyway: every request must
		// present an explicit X-API-KEY or Authorization header, which a
		// rebound browser page does not have.
		DisableLocalhostProtection: true,
	})
}

// NewServer builds an MCP server whose tools only see userID's records.
func NewServer(app core.App, userID string, cache *mcp.SchemaCache) *mcp.Server {
	server := mcp.NewServer(
		&mcp.Implementation{Name: "lynx", Title: "Lynx", Version: serverVersion},
		&mcp.ServerOptions{Instructions: instructions, SchemaCache: cache},
	)
	registerTools(server, &library{app: app, userID: userID})
	return server
}
