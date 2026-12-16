package mcpserver

import (
	"context"
	"encoding/json"
	"errors"
	"net/url"
	"strings"
	"testing"

	"github.com/modelcontextprotocol/go-sdk/mcp"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tests"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	// Bring test_pb_data up to the current schema.
	_ "main/migrations"
)

const testDataDir = "../../test_pb_data"

type fixture struct {
	app        *tests.TestApp
	user       *core.Record
	other      *core.Record
	linkA      *core.Record // user's, tagged "go", unread, starred
	linkB      *core.Record // user's, read
	otherLink  *core.Record // other user's, also tagged "go"
	highlightA *core.Record
}

func newFixture(t *testing.T) *fixture {
	t.Helper()
	app, err := tests.NewTestApp(testDataDir)
	require.NoError(t, err)
	t.Cleanup(app.Cleanup)

	f := &fixture{app: app}
	f.user, err = app.FindAuthRecordByEmail("users", "test@example.com")
	require.NoError(t, err)
	f.other, err = app.FindAuthRecordByEmail("users", "test2@example.com")
	require.NoError(t, err)

	// Clear pre-existing links so counts are deterministic.
	existing, err := app.FindAllRecords("links")
	require.NoError(t, err)
	for _, r := range existing {
		require.NoError(t, app.Delete(r))
	}

	goTag := save(t, app, "tags", map[string]any{"user": f.user.Id, "name": "Go", "slug": "go"})
	otherGoTag := save(t, app, "tags", map[string]any{"user": f.other.Id, "name": "Go", "slug": "go"})

	f.linkA = save(t, app, "links", map[string]any{
		"user":             f.user.Id,
		"title":            "Concurrency in Go",
		"original_url":     "https://example.com/go?utm=x",
		"cleaned_url":      "https://example.com/go",
		"hostname":         "example.com",
		"excerpt":          "Goroutines and channels",
		"summary":          "A summary about goroutines.",
		"raw_text_content": "0123456789abcdefghij",
		"tags":             []string{goTag.Id},
		"starred_at":       "2025-01-02 00:00:00.000Z",
		"added_to_library": "2025-01-02 00:00:00.000Z",
	})
	f.linkB = save(t, app, "links", map[string]any{
		"user":             f.user.Id,
		"title":            "Baking bread",
		"original_url":     "https://bread.example/loaf",
		"cleaned_url":      "https://bread.example/loaf",
		"hostname":         "bread.example",
		"raw_text_content": "Flour, water, salt and a secret ingredient.",
		"last_viewed_at":   "2025-01-03 00:00:00.000Z",
		"added_to_library": "2025-01-01 00:00:00.000Z",
	})
	f.otherLink = save(t, app, "links", map[string]any{
		"user":             f.other.Id,
		"title":            "Other user's Go article",
		"original_url":     "https://example.com/private",
		"cleaned_url":      "https://example.com/private",
		"summary":          "private summary",
		"tags":             []string{otherGoTag.Id},
		"added_to_library": "2025-01-05 00:00:00.000Z",
	})
	f.highlightA = save(t, app, "highlights", map[string]any{
		"user":              f.user.Id,
		"link":              f.linkA.Id,
		"highlighted_text":  "Don't communicate by sharing memory",
		"serialized_range":  "r1",
		"tags":              []string{goTag.Id},
		"link_backup_title": "stale title",
		"link_backup_url":   "https://stale.example",
	})
	save(t, app, "highlights", map[string]any{
		"user":             f.other.Id,
		"link":             f.otherLink.Id,
		"highlighted_text": "other user's highlight",
		"serialized_range": "r2",
	})
	return f
}

func save(t *testing.T, app core.App, collection string, data map[string]any) *core.Record {
	t.Helper()
	c, err := app.FindCollectionByNameOrId(collection)
	require.NoError(t, err)
	r := core.NewRecord(c)
	for k, v := range data {
		r.Set(k, v)
	}
	require.NoError(t, app.Save(r), "saving %s", collection)
	return r
}

// connect returns a client session for an MCP server bound to user.
func connect(t *testing.T, app core.App, user *core.Record) *mcp.ClientSession {
	t.Helper()
	ctx := context.Background()
	ct, st := mcp.NewInMemoryTransports()
	_, err := NewServer(app, user.Id, nil).Connect(ctx, st, nil)
	require.NoError(t, err)
	cs, err := mcp.NewClient(&mcp.Implementation{Name: "test"}, nil).Connect(ctx, ct, nil)
	require.NoError(t, err)
	t.Cleanup(func() { cs.Close() })
	return cs
}

// call invokes a tool and decodes its structured output into out. It returns
// the tool error text when the tool reported one.
func call(t *testing.T, cs *mcp.ClientSession, tool string, args map[string]any, out any) error {
	t.Helper()
	res, err := cs.CallTool(context.Background(), &mcp.CallToolParams{Name: tool, Arguments: args})
	require.NoError(t, err)
	if res.IsError {
		var msgs []string
		for _, c := range res.Content {
			if tc, ok := c.(*mcp.TextContent); ok {
				msgs = append(msgs, tc.Text)
			}
		}
		return errors.New(strings.Join(msgs, "\n"))
	}
	raw, err := json.Marshal(res.StructuredContent)
	require.NoError(t, err)
	require.NoError(t, json.Unmarshal(raw, out))
	return nil
}

func linkIDs(links []Link) []string {
	ids := []string{}
	for _, l := range links {
		ids = append(ids, l.ID)
	}
	return ids
}

func TestListTools(t *testing.T) {
	f := newFixture(t)
	cs := connect(t, f.app, f.user)
	res, err := cs.ListTools(context.Background(), nil)
	require.NoError(t, err)
	var names []string
	for _, tool := range res.Tools {
		names = append(names, tool.Name)
	}
	assert.ElementsMatch(t, []string{"search_links", "get_link", "list_tags", "get_highlights", "save_link"}, names)
}

func TestSearchLinks(t *testing.T) {
	f := newFixture(t)
	cs := connect(t, f.app, f.user)

	cases := []struct {
		name string
		args map[string]any
		want []string
	}{
		{"no filters, newest first, own links only", nil, []string{f.linkA.Id, f.linkB.Id}},
		{"query matches title", map[string]any{"query": "bread"}, []string{f.linkB.Id}},
		{"query matches summary", map[string]any{"query": "goroutines"}, []string{f.linkA.Id}},
		{"query skips content by default", map[string]any{"query": "secret ingredient"}, []string{}},
		{"query searches content when asked", map[string]any{"query": "secret ingredient", "search_content": true}, []string{f.linkB.Id}},
		{"other user's text never matches", map[string]any{"query": "private"}, []string{}},
		{"tag by name", map[string]any{"tag": "Go"}, []string{f.linkA.Id}},
		{"tag by slug", map[string]any{"tag": "go"}, []string{f.linkA.Id}},
		{"unread", map[string]any{"read_state": "unread"}, []string{f.linkA.Id}},
		{"read", map[string]any{"read_state": "read"}, []string{f.linkB.Id}},
		{"starred", map[string]any{"starred": true}, []string{f.linkA.Id}},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			var out SearchLinksOutput
			require.NoError(t, call(t, cs, "search_links", c.args, &out))
			assert.Equal(t, c.want, linkIDs(out.Links))
		})
	}

	t.Run("fields", func(t *testing.T) {
		var out SearchLinksOutput
		require.NoError(t, call(t, cs, "search_links", map[string]any{"tag": "go"}, &out))
		require.Len(t, out.Links, 1)
		l := out.Links[0]
		assert.Equal(t, "Concurrency in Go", l.Title)
		assert.Equal(t, "https://example.com/go", l.URL)
		assert.Equal(t, []string{"Go"}, l.Tags)
		assert.False(t, l.Read)
		assert.True(t, l.Starred)
		assert.Equal(t, "2025-01-02T00:00:00Z", l.AddedAt)
	})

	t.Run("paging", func(t *testing.T) {
		var page1, page2 SearchLinksOutput
		require.NoError(t, call(t, cs, "search_links", map[string]any{"limit": 1}, &page1))
		assert.Equal(t, []string{f.linkA.Id}, linkIDs(page1.Links))
		assert.Equal(t, 1, page1.NextOffset)
		require.NoError(t, call(t, cs, "search_links", map[string]any{"limit": 1, "offset": 1}, &page2))
		assert.Equal(t, []string{f.linkB.Id}, linkIDs(page2.Links))
		assert.Zero(t, page2.NextOffset)
	})

	t.Run("invalid read_state", func(t *testing.T) {
		err := call(t, cs, "search_links", map[string]any{"read_state": "sometimes"}, &SearchLinksOutput{})
		assert.ErrorContains(t, err, "read_state")
	})
}

func TestGetLink(t *testing.T) {
	f := newFixture(t)
	cs := connect(t, f.app, f.user)

	t.Run("summary by default", func(t *testing.T) {
		var out GetLinkOutput
		require.NoError(t, call(t, cs, "get_link", map[string]any{"id": f.linkA.Id}, &out))
		assert.Equal(t, "Concurrency in Go", out.Title)
		assert.Equal(t, "A summary about goroutines.", out.Summary)
		assert.Empty(t, out.Text)
	})

	t.Run("text is paged", func(t *testing.T) {
		var out GetLinkOutput
		require.NoError(t, call(t, cs, "get_link", map[string]any{"id": f.linkA.Id, "content": "text", "max_chars": 8, "offset": 4}, &out))
		assert.Equal(t, "456789ab", out.Text)
		assert.Equal(t, 20, out.TotalChars)
		assert.Equal(t, 12, out.NextOffset)

		var rest GetLinkOutput
		require.NoError(t, call(t, cs, "get_link", map[string]any{"id": f.linkA.Id, "content": "text", "offset": 12}, &rest))
		assert.Equal(t, "cdefghij", rest.Text)
		assert.Zero(t, rest.NextOffset)
	})

	t.Run("other user's link is not found", func(t *testing.T) {
		err := call(t, cs, "get_link", map[string]any{"id": f.otherLink.Id}, &GetLinkOutput{})
		assert.ErrorContains(t, err, "not found")
	})
}

func TestListTags(t *testing.T) {
	f := newFixture(t)
	cs := connect(t, f.app, f.user)
	var out ListTagsOutput
	require.NoError(t, call(t, cs, "list_tags", nil, &out))
	require.Len(t, out.Tags, 1)
	assert.Equal(t, "Go", out.Tags[0].Name)
	assert.Equal(t, 1, out.Tags[0].LinkCount)
	assert.Equal(t, 1, out.Tags[0].HighlightCount)
}

func TestGetHighlights(t *testing.T) {
	f := newFixture(t)
	cs := connect(t, f.app, f.user)

	var out GetHighlightsOutput
	require.NoError(t, call(t, cs, "get_highlights", nil, &out))
	require.Len(t, out.Highlights, 1)
	h := out.Highlights[0]
	assert.Equal(t, f.highlightA.Id, h.ID)
	assert.Equal(t, "Don't communicate by sharing memory", h.Text)
	assert.Equal(t, []string{"Go"}, h.Tags)
	assert.Equal(t, f.linkA.Id, h.LinkID)
	assert.Equal(t, "Concurrency in Go", h.LinkTitle, "live link title wins over the backup")
	assert.Equal(t, "https://example.com/go", h.LinkURL)

	for _, args := range []map[string]any{
		{"link_id": f.linkA.Id}, {"tag": "go"}, {"query": "sharing memory"},
	} {
		require.NoError(t, call(t, cs, "get_highlights", args, &out))
		assert.Len(t, out.Highlights, 1, "args %v", args)
	}
	for _, args := range []map[string]any{
		{"link_id": f.linkB.Id}, {"link_id": f.otherLink.Id}, {"query": "other user"},
	} {
		require.NoError(t, call(t, cs, "get_highlights", args, &out))
		assert.Empty(t, out.Highlights, "args %v", args)
	}
}

func TestSaveLink(t *testing.T) {
	f := newFixture(t)
	cs := connect(t, f.app, f.user)

	original := parseURL
	t.Cleanup(func() { parseURL = original })
	var gotUser, gotURL string
	parseURL = func(app core.App, userID string, u *url.URL, feedItem *core.Record) (*core.Record, error) {
		gotUser, gotURL = userID, u.String()
		// Runs on the server's goroutine, so report errors rather than require.
		c, err := app.FindCollectionByNameOrId("links")
		if err != nil {
			return nil, err
		}
		r := core.NewRecord(c)
		r.Load(map[string]any{
			"user": userID, "title": "Saved", "original_url": u.String(),
			"cleaned_url": u.String(), "added_to_library": "2025-02-01 00:00:00.000Z",
		})
		return r, app.Save(r)
	}

	var out SaveLinkOutput
	require.NoError(t, call(t, cs, "save_link", map[string]any{"url": "https://new.example/post"}, &out))
	assert.Equal(t, f.user.Id, gotUser)
	assert.Equal(t, "https://new.example/post", gotURL)
	assert.Equal(t, "Saved", out.Title)
	assert.NotEmpty(t, out.ID)

	for _, bad := range []string{"not a url", "ftp://example.com/file", "/relative"} {
		err := call(t, cs, "save_link", map[string]any{"url": bad}, &SaveLinkOutput{})
		assert.ErrorContains(t, err, "http or https", bad)
	}
}
