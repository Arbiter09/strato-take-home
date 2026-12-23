package api

import (
	"encoding/json"
	"flag"
	"net/http"
	"net/http/httptest"
	"os"
	"reflect"
	"slices"
	"sync"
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
	// Result holds the headers as they were sent. rec.Header would also show
	// ones set too late to reach the client.
	sent := rec.Result().Header
	for header, want := range map[string]string{
		"Content-Type":           "application/json",
		"Cache-Control":          "no-store",
		"X-Content-Type-Options": "nosniff",
	} {
		if got := sent.Get(header); got != want {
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

// One handler, asked just before and just after midnight UTC. This fails if the
// date is ever read once and kept, or taken from the clock's own time zone.
func TestCountsRollOverAtMidnightUTC(t *testing.T) {
	var clock time.Time
	handler := NewHandler(users.Sample(), func() time.Time { return clock })

	for _, tt := range []struct {
		now       string
		asOf      string
		sinceEdit float64
	}{
		{"2026-12-22T18:59:59-05:00", "2026-12-22", 1908},
		{"2026-12-22T19:00:00-05:00", "2026-12-23", 1909},
	} {
		var err error
		if clock, err = time.Parse(time.RFC3339, tt.now); err != nil {
			t.Fatal(err)
		}
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/api/users", nil))

		body := decode(t, rec.Body.Bytes()).(map[string]any)
		if body["asOf"] != tt.asOf {
			t.Fatalf("at %s: asOf = %v, want %s", tt.now, body["asOf"], tt.asOf)
		}
		first := body["users"].([]any)[0].(map[string]any)
		if first["daysSincePasswordChange"] != tt.sinceEdit {
			t.Errorf("at %s: first count = %v, want %v", tt.now, first["daysSincePasswordChange"], tt.sinceEdit)
		}
	}
}

// The day before the first accounts were created, and that day itself.
func TestAccountsAreListedFromTheDayTheyWereCreated(t *testing.T) {
	for day, want := range map[string][]string{
		"2018-04-07": nil,
		"2018-04-08": {"Foo Bar4", "Human1", "Human2"},
	} {
		var got []string
		for _, user := range listOn(t, day) {
			got = append(got, user["name"].(string))
		}
		if !slices.Equal(got, want) {
			t.Errorf("on %s: users = %v, want %v", day, got, want)
		}
	}
}

func TestDaysBeforeAnyEventHaveNoCounts(t *testing.T) {
	// Four accounts existed by then. All their recorded events came later.
	list := listOn(t, "2019-09-20")
	if len(list) != 4 {
		t.Fatalf("got %d users, want 4", len(list))
	}
	for _, user := range list {
		for _, field := range []string{"daysSincePasswordChange", "daysSinceLastAccess"} {
			if value, present := user[field]; !present || value != nil {
				t.Errorf("%s: %s = %v (present: %t), want null", user["name"], field, value, present)
			}
		}
		for _, field := range []string{"passwordStale", "accessStale"} {
			if user[field] != false {
				t.Errorf("%s: %s = %v, want false", user["name"], field, user[field])
			}
		}
	}
}

// Requests for two different days at once. With -race, as in CI, this also
// fails if requests ever share memory.
func TestRequestsDoNotShareState(t *testing.T) {
	handler := NewHandler(users.Sample(), time.Now)
	days := []string{"2025-05-18", "2026-05-18", "2025-05-18", "2026-05-18"}

	recorders := make([]*httptest.ResponseRecorder, len(days))
	var wg sync.WaitGroup
	for i, day := range days {
		recorders[i] = httptest.NewRecorder()
		wg.Go(func() {
			handler.ServeHTTP(recorders[i], httptest.NewRequest(http.MethodGet, "/api/users?asOf="+day, nil))
		})
	}
	wg.Wait()

	for i, day := range days {
		body := decode(t, recorders[i].Body.Bytes()).(map[string]any)
		first := body["users"].([]any)[0].(map[string]any)["daysSincePasswordChange"]
		want := map[string]float64{"2025-05-18": 1325, "2026-05-18": 1690}[day]
		if body["asOf"] != day || first != want {
			t.Errorf("asked for %s: asOf = %v, first count = %v, want %v", day, body["asOf"], first, want)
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

// listOn returns the users the API lists for a day. It fails if they are not a
// list, because null in place of [] would break a client that loops over them.
func listOn(t *testing.T, day string) []map[string]any {
	t.Helper()
	body := decode(t, get(t, "/api/users?asOf="+day, time.Now).Body.Bytes()).(map[string]any)
	items, ok := body["users"].([]any)
	if !ok {
		t.Fatalf("on %s: users = %v, want a list", day, body["users"])
	}
	list := make([]map[string]any, len(items))
	for i, item := range items {
		list[i] = item.(map[string]any)
	}
	return list
}

func decode(t *testing.T, data []byte) any {
	t.Helper()
	var value any
	// Unlike a Decoder, Unmarshal also rejects anything after the first value.
	if err := json.Unmarshal(data, &value); err != nil {
		t.Fatalf("not one JSON value: %v\n%s", err, data)
	}
	return value
}
