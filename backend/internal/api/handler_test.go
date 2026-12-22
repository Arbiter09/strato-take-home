package api

import (
	"bytes"
	"encoding/json"
	"flag"
	"net/http"
	"net/http/httptest"
	"os"
	"reflect"
	"testing"
	"time"

	"github.com/Arbiter09/strato-take-home/backend/internal/users"
)

var update = flag.Bool("update", false, "rewrite the files in testdata")

// The React tests render this same file, so neither side can change the
// response without the other noticing.
const sampleResponse = "testdata/users-2025-05-18.json"

func TestUsersResponse(t *testing.T) {
	rec := get(t, "/api/users?asOf=2025-05-18", time.Now)

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200", rec.Code)
	}
	for header, want := range map[string]string{
		"Content-Type":           "application/json",
		"Cache-Control":          "no-store",
		"X-Content-Type-Options": "nosniff",
	} {
		if got := rec.Header().Get(header); got != want {
			t.Errorf("%s = %q, want %q", header, got, want)
		}
	}

	if *update {
		if err := os.WriteFile(sampleResponse, rec.Body.Bytes(), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	want, err := os.ReadFile(sampleResponse)
	if err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(decode(t, rec.Body.Bytes()), decode(t, want)) {
		t.Errorf("response differs from %s.\nIf the change is intended, run: go test ./internal/api -update\ngot:\n%s",
			sampleResponse, rec.Body)
	}
}

// One handler, asked just before and just after midnight. This fails if the
// date is ever read once and kept.
func TestCountsRollOverAtMidnightUTC(t *testing.T) {
	var clock time.Time
	handler := NewHandler(users.Sample(), func() time.Time { return clock })

	for _, tt := range []struct {
		now       string
		asOf      string
		sinceEdit float64
	}{
		{"2026-12-22T23:59:59Z", "2026-12-22", 1908},
		{"2026-12-23T00:00:00Z", "2026-12-23", 1909},
	} {
		var err error
		if clock, err = time.Parse(time.RFC3339, tt.now); err != nil {
			t.Fatal(err)
		}
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/api/users", nil))

		body := decode(t, rec.Body.Bytes()).(map[string]any)
		first := body["users"].([]any)[0].(map[string]any)
		if body["asOf"] != tt.asOf || first["daysSincePasswordChange"] != tt.sinceEdit {
			t.Errorf("at %s: asOf = %v, first count = %v; want %s and %v",
				tt.now, body["asOf"], first["daysSincePasswordChange"], tt.asOf, tt.sinceEdit)
		}
	}
}

func TestUnusableAsOfIsRejected(t *testing.T) {
	for _, query := range []string{
		"asOf=",
		"asOf=today",
		"asOf=2025-02-30",
		"asOf=2025-5-18",
		"asOf=%zz",
		"asOf=2025-05-18&asOf=2026-01-01",
	} {
		t.Run(query, func(t *testing.T) {
			rec := get(t, "/api/users?"+query, time.Now)
			if rec.Code != http.StatusBadRequest {
				t.Fatalf("status = %d, want 400", rec.Code)
			}
			body, _ := decode(t, rec.Body.Bytes()).(map[string]any)
			if message, _ := body["error"].(string); message == "" {
				t.Errorf("body = %s, want an error message", rec.Body)
			}
		})
	}
}

func TestOnlyReadsAreAllowed(t *testing.T) {
	handler := NewHandler(users.Sample(), time.Now)
	for _, method := range []string{http.MethodPost, http.MethodPut, http.MethodDelete} {
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, httptest.NewRequest(method, "/api/users", nil))
		if rec.Code != http.StatusMethodNotAllowed || rec.Header().Get("Allow") != "GET, HEAD" {
			t.Errorf("%s: status = %d, Allow = %q; want 405 and %q",
				method, rec.Code, rec.Header().Get("Allow"), "GET, HEAD")
		}
	}
}

func get(t *testing.T, target string, now func() time.Time) *httptest.ResponseRecorder {
	t.Helper()
	rec := httptest.NewRecorder()
	NewHandler(users.Sample(), now).ServeHTTP(rec, httptest.NewRequest(http.MethodGet, target, nil))
	return rec
}

func decode(t *testing.T, data []byte) any {
	t.Helper()
	var value any
	if err := json.NewDecoder(bytes.NewReader(data)).Decode(&value); err != nil {
		t.Fatalf("not JSON: %v\n%s", err, data)
	}
	return value
}
