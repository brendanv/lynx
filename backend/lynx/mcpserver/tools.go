package mcpserver

import (
	"context"
	"errors"
	"fmt"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/modelcontextprotocol/go-sdk/mcp"
	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"

	"main/lynx/url_parser"
)

// parseURL saves a new link; replaced in tests to avoid network calls.
var parseURL = url_parser.HandleParseURLViaParams

const (
	defaultLimit    = 20
	maxLimit        = 100
	defaultMaxChars = 20000
	maxMaxChars     = 100000
)

// library runs queries against one user's records. Tool handlers query
// through app.FindRecordsByFilter, which bypasses collection API rules, so
// every query here must go through scoped() or ownedLink().
type library struct {
	app    core.App
	userID string
}

// scoped prefixes filter with the user constraint and adds the user param.
func (l *library) scoped(filter string, params dbx.Params) (string, dbx.Params) {
	if params == nil {
		params = dbx.Params{}
	}
	params["lynxUserId"] = l.userID
	if filter == "" {
		return "user = {:lynxUserId}", params
	}
	return "user = {:lynxUserId} && (" + filter + ")", params
}

func (l *library) find(collection, filter, sort string, limit, offset int, params dbx.Params) ([]*core.Record, error) {
	f, p := l.scoped(filter, params)
	return l.app.FindRecordsByFilter(collection, f, sort, limit, offset, p)
}

func (l *library) ownedLink(id string) (*core.Record, error) {
	f, p := l.scoped("id = {:id}", dbx.Params{"id": id})
	rec, err := l.app.FindFirstRecordByFilter("links", f, p)
	if err != nil {
		return nil, fmt.Errorf("link %q not found", id)
	}
	return rec, nil
}

// ---- Output types ----

type Link struct {
	ID              string   `json:"id"`
	Title           string   `json:"title"`
	URL             string   `json:"url"`
	Hostname        string   `json:"hostname,omitempty"`
	Author          string   `json:"author,omitempty"`
	Excerpt         string   `json:"excerpt,omitempty"`
	Tags            []string `json:"tags"`
	AddedAt         string   `json:"added_at,omitempty" jsonschema:"when the link was saved (RFC 3339)"`
	ArticleDate     string   `json:"article_date,omitempty" jsonschema:"publication date of the article (RFC 3339)"`
	Read            bool     `json:"read" jsonschema:"whether the user has opened the link"`
	Starred         bool     `json:"starred"`
	ReadingProgress float64  `json:"reading_progress" jsonschema:"fraction of the article scrolled through, 0 to 1"`
	ReadTime        string   `json:"read_time,omitempty"`
}

type Tag struct {
	ID             string `json:"id"`
	Name           string `json:"name"`
	Slug           string `json:"slug"`
	LinkCount      int    `json:"link_count"`
	HighlightCount int    `json:"highlight_count"`
}

type Highlight struct {
	ID        string   `json:"id"`
	Text      string   `json:"text"`
	Tags      []string `json:"tags"`
	CreatedAt string   `json:"created_at,omitempty"`
	LinkID    string   `json:"link_id,omitempty"`
	LinkTitle string   `json:"link_title,omitempty"`
	LinkURL   string   `json:"link_url,omitempty"`
}

// ---- Tools ----

type SearchLinksInput struct {
	Query         string `json:"query,omitempty" jsonschema:"text to match against title, excerpt, summary, author and hostname"`
	SearchContent bool   `json:"search_content,omitempty" jsonschema:"also match the query against the full article text (slower)"`
	Tag           string `json:"tag,omitempty" jsonschema:"only links with this tag (name or slug)"`
	ReadState     string `json:"read_state,omitempty" jsonschema:"'unread', 'read', or empty for both"`
	Starred       bool   `json:"starred,omitempty" jsonschema:"only starred links"`
	Sort          string `json:"sort,omitempty" jsonschema:"'added' (newest saved first, default) or 'article_date' (newest published first)"`
	Limit         int    `json:"limit,omitempty" jsonschema:"max results, default 20, max 100"`
	Offset        int    `json:"offset,omitempty" jsonschema:"number of results to skip, for paging"`
}

type SearchLinksOutput struct {
	Links      []Link `json:"links"`
	NextOffset int    `json:"next_offset,omitempty" jsonschema:"offset for the next page; absent when there are no more results"`
}

func (l *library) searchLinks(_ context.Context, _ *mcp.CallToolRequest, in SearchLinksInput) (*mcp.CallToolResult, SearchLinksOutput, error) {
	var filters []string
	params := dbx.Params{}

	if q := strings.TrimSpace(in.Query); q != "" {
		fields := []string{"title", "excerpt", "summary", "author", "hostname"}
		if in.SearchContent {
			fields = append(fields, "raw_text_content")
		}
		ors := make([]string, len(fields))
		for i, f := range fields {
			ors[i] = f + " ~ {:q}"
		}
		filters = append(filters, "("+strings.Join(ors, " || ")+")")
		params["q"] = q
	}
	if in.Tag != "" {
		filters = append(filters, "(tags.name ?= {:tag} || tags.slug ?= {:tag})")
		params["tag"] = in.Tag
	}
	switch in.ReadState {
	case "":
	case "unread":
		filters = append(filters, "last_viewed_at = null")
	case "read":
		filters = append(filters, "last_viewed_at != null")
	default:
		return nil, SearchLinksOutput{}, fmt.Errorf("read_state must be 'unread', 'read' or empty, got %q", in.ReadState)
	}
	if in.Starred {
		filters = append(filters, "starred_at != null")
	}

	var sort string
	switch in.Sort {
	case "", "added":
		sort = "-added_to_library,-created"
	case "article_date":
		sort = "-article_date,-created"
	default:
		return nil, SearchLinksOutput{}, fmt.Errorf("sort must be 'added' or 'article_date', got %q", in.Sort)
	}

	limit := clampLimit(in.Limit)
	offset := max(in.Offset, 0)
	// Fetch one extra row to learn whether another page exists.
	recs, err := l.find("links", strings.Join(filters, " && "), sort, limit+1, offset, params)
	if err != nil {
		return nil, SearchLinksOutput{}, fmt.Errorf("search failed: %w", err)
	}

	out := SearchLinksOutput{Links: []Link{}}
	if len(recs) > limit {
		recs = recs[:limit]
		out.NextOffset = offset + limit
	}
	if err := l.expandTags(recs); err != nil {
		return nil, SearchLinksOutput{}, err
	}
	for _, r := range recs {
		out.Links = append(out.Links, toLink(r))
	}
	return nil, out, nil
}

type GetLinkInput struct {
	ID       string `json:"id" jsonschema:"link id, as returned by search_links"`
	Content  string `json:"content,omitempty" jsonschema:"'summary' (default: AI summary if one exists), 'text' (full article text, paged) or 'none' (metadata only)"`
	MaxChars int    `json:"max_chars,omitempty" jsonschema:"with content 'text': max characters to return, default 20000, max 100000"`
	Offset   int    `json:"offset,omitempty" jsonschema:"with content 'text': character offset to start from"`
}

type GetLinkOutput struct {
	Link
	Summary    string `json:"summary,omitempty"`
	Text       string `json:"text,omitempty"`
	TotalChars int    `json:"total_chars,omitempty" jsonschema:"length of the full article text, in characters"`
	NextOffset int    `json:"next_offset,omitempty" jsonschema:"offset for the next chunk of text; absent when the text is complete"`
}

func (l *library) getLink(_ context.Context, _ *mcp.CallToolRequest, in GetLinkInput) (*mcp.CallToolResult, GetLinkOutput, error) {
	rec, err := l.ownedLink(in.ID)
	if err != nil {
		return nil, GetLinkOutput{}, err
	}
	if err := l.expandTags([]*core.Record{rec}); err != nil {
		return nil, GetLinkOutput{}, err
	}
	out := GetLinkOutput{Link: toLink(rec)}

	switch in.Content {
	case "", "summary":
		out.Summary = rec.GetString("summary")
	case "text":
		text := []rune(rec.GetString("raw_text_content"))
		maxChars := in.MaxChars
		if maxChars <= 0 {
			maxChars = defaultMaxChars
		}
		maxChars = min(maxChars, maxMaxChars)
		start := min(max(in.Offset, 0), len(text))
		end := min(start+maxChars, len(text))
		out.Text = string(text[start:end])
		out.TotalChars = len(text)
		if end < len(text) {
			out.NextOffset = end
		}
	case "none":
	default:
		return nil, GetLinkOutput{}, fmt.Errorf("content must be 'summary', 'text' or 'none', got %q", in.Content)
	}
	return nil, out, nil
}

type ListTagsInput struct{}

type ListTagsOutput struct {
	Tags []Tag `json:"tags"`
}

func (l *library) listTags(_ context.Context, _ *mcp.CallToolRequest, _ ListTagsInput) (*mcp.CallToolResult, ListTagsOutput, error) {
	recs, err := l.find("tags_metadata", "", "name", 0, 0, nil)
	if err != nil {
		return nil, ListTagsOutput{}, fmt.Errorf("listing tags failed: %w", err)
	}
	out := ListTagsOutput{Tags: []Tag{}}
	for _, r := range recs {
		out.Tags = append(out.Tags, Tag{
			ID:             r.Id,
			Name:           r.GetString("name"),
			Slug:           r.GetString("slug"),
			LinkCount:      jsonInt(r.GetString("link_count")),
			HighlightCount: jsonInt(r.GetString("highlight_count")),
		})
	}
	return nil, out, nil
}

type GetHighlightsInput struct {
	LinkID string `json:"link_id,omitempty" jsonschema:"only highlights from this link"`
	Tag    string `json:"tag,omitempty" jsonschema:"only highlights with this tag (name or slug)"`
	Query  string `json:"query,omitempty" jsonschema:"text to match against the highlighted text"`
	Limit  int    `json:"limit,omitempty" jsonschema:"max results, default 20, max 100"`
	Offset int    `json:"offset,omitempty" jsonschema:"number of results to skip, for paging"`
}

type GetHighlightsOutput struct {
	Highlights []Highlight `json:"highlights"`
	NextOffset int         `json:"next_offset,omitempty" jsonschema:"offset for the next page; absent when there are no more results"`
}

func (l *library) getHighlights(_ context.Context, _ *mcp.CallToolRequest, in GetHighlightsInput) (*mcp.CallToolResult, GetHighlightsOutput, error) {
	var filters []string
	params := dbx.Params{}
	if in.LinkID != "" {
		filters = append(filters, "link = {:link}")
		params["link"] = in.LinkID
	}
	if in.Tag != "" {
		filters = append(filters, "(tags.name ?= {:tag} || tags.slug ?= {:tag})")
		params["tag"] = in.Tag
	}
	if q := strings.TrimSpace(in.Query); q != "" {
		filters = append(filters, "highlighted_text ~ {:q}")
		params["q"] = q
	}

	limit := clampLimit(in.Limit)
	offset := max(in.Offset, 0)
	recs, err := l.find("highlights", strings.Join(filters, " && "), "-created", limit+1, offset, params)
	if err != nil {
		return nil, GetHighlightsOutput{}, fmt.Errorf("listing highlights failed: %w", err)
	}

	out := GetHighlightsOutput{Highlights: []Highlight{}}
	if len(recs) > limit {
		recs = recs[:limit]
		out.NextOffset = offset + limit
	}
	if errs := l.app.ExpandRecords(recs, []string{"tags", "link"}, nil); len(errs) > 0 {
		return nil, GetHighlightsOutput{}, fmt.Errorf("loading highlight details failed: %w", errors.Join(mapValues(errs)...))
	}
	for _, r := range recs {
		h := Highlight{
			ID:        r.Id,
			Text:      r.GetString("highlighted_text"),
			Tags:      tagNames(r),
			CreatedAt: formatDate(r, "created"),
			LinkID:    r.GetString("link"),
			LinkTitle: r.GetString("link_backup_title"),
			LinkURL:   r.GetString("link_backup_url"),
		}
		// Prefer the live link, but only if it is still this user's.
		if link := r.ExpandedOne("link"); link != nil && link.GetString("user") == l.userID {
			h.LinkTitle = link.GetString("title")
			h.LinkURL = linkURL(link)
		}
		out.Highlights = append(out.Highlights, h)
	}
	return nil, out, nil
}

type SaveLinkInput struct {
	URL string `json:"url" jsonschema:"absolute http(s) URL of the page to save"`
}

type SaveLinkOutput struct {
	Link
}

func (l *library) saveLink(_ context.Context, _ *mcp.CallToolRequest, in SaveLinkInput) (*mcp.CallToolResult, SaveLinkOutput, error) {
	u, err := url.Parse(strings.TrimSpace(in.URL))
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Host == "" {
		return nil, SaveLinkOutput{}, fmt.Errorf("url must be an absolute http or https URL, got %q", in.URL)
	}
	rec, err := parseURL(l.app, l.userID, u, nil)
	if err != nil {
		return nil, SaveLinkOutput{}, fmt.Errorf("saving %s failed: %w", u, err)
	}
	return nil, SaveLinkOutput{Link: toLink(rec)}, nil
}

func registerTools(server *mcp.Server, l *library) {
	readOnly := &mcp.ToolAnnotations{ReadOnlyHint: true}
	mcp.AddTool(server, &mcp.Tool{
		Name:        "search_links",
		Description: "Search and list links saved in the user's Lynx library. With no arguments, returns the most recently saved links.",
		Annotations: readOnly,
	}, l.searchLinks)
	mcp.AddTool(server, &mcp.Tool{
		Name:        "get_link",
		Description: "Get one saved link with its AI summary or its full article text. Long text is paged: call again with offset = next_offset.",
		Annotations: readOnly,
	}, l.getLink)
	mcp.AddTool(server, &mcp.Tool{
		Name:        "list_tags",
		Description: "List the user's tags with how many links and highlights use each.",
		Annotations: readOnly,
	}, l.listTags)
	mcp.AddTool(server, &mcp.Tool{
		Name:        "get_highlights",
		Description: "List passages the user highlighted, newest first, with the link each came from.",
		Annotations: readOnly,
	}, l.getHighlights)
	notDestructive := false
	mcp.AddTool(server, &mcp.Tool{
		Name:        "save_link",
		Description: "Fetch a web page and save it to the user's Lynx library. Summary, tags and archive are generated in the background afterwards.",
		Annotations: &mcp.ToolAnnotations{DestructiveHint: &notDestructive},
	}, l.saveLink)
}

// ---- Helpers ----

func (l *library) expandTags(recs []*core.Record) error {
	if errs := l.app.ExpandRecords(recs, []string{"tags"}, nil); len(errs) > 0 {
		return fmt.Errorf("loading tags failed: %w", errors.Join(mapValues(errs)...))
	}
	return nil
}

func toLink(r *core.Record) Link {
	return Link{
		ID:              r.Id,
		Title:           r.GetString("title"),
		URL:             linkURL(r),
		Hostname:        r.GetString("hostname"),
		Author:          r.GetString("author"),
		Excerpt:         r.GetString("excerpt"),
		Tags:            tagNames(r),
		AddedAt:         formatDate(r, "added_to_library"),
		ArticleDate:     formatDate(r, "article_date"),
		Read:            !r.GetDateTime("last_viewed_at").IsZero(),
		Starred:         !r.GetDateTime("starred_at").IsZero(),
		ReadingProgress: r.GetFloat("reading_progress"),
		ReadTime:        r.GetString("read_time_display"),
	}
}

func linkURL(r *core.Record) string {
	if u := r.GetString("cleaned_url"); u != "" {
		return u
	}
	return r.GetString("original_url")
}

func tagNames(r *core.Record) []string {
	names := []string{}
	for _, t := range r.ExpandedAll("tags") {
		names = append(names, t.GetString("name"))
	}
	return names
}

func formatDate(r *core.Record, field string) string {
	d := r.GetDateTime(field)
	if d.IsZero() {
		return ""
	}
	return d.Time().UTC().Format(time.RFC3339)
}

func clampLimit(n int) int {
	if n <= 0 {
		return defaultLimit
	}
	return min(n, maxLimit)
}

// jsonInt reads the integer counts the tags_metadata view stores as JSON.
func jsonInt(s string) int {
	n, _ := strconv.Atoi(strings.TrimSpace(s))
	return n
}

func mapValues(m map[string]error) []error {
	out := make([]error, 0, len(m))
	for _, e := range m {
		out = append(out, e)
	}
	return out
}
