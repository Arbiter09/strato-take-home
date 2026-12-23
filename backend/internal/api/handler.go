// Package api serves the user records over HTTP.
package api

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"net/url"
	"time"

	"github.com/Arbiter09/strato-take-home/backend/internal/users"
)

type usersResponse struct {
	// AsOf is the day every count below was worked out for.
	AsOf   users.Date         `json:"asOf"`
	Policy policy             `json:"policy"`
	Users  []users.Assessment `json:"users"`
}

// policy sends the limits along with the results, so a client can label them
// without keeping its own copy.
type policy struct {
	PasswordMaxAgeDays  int `json:"passwordMaxAgeDays"`
	AccessStaleFromDays int `json:"accessStaleFromDays"`
}

type errorResponse struct {
	Error string `json:"error"`
}

// NewHandler serves GET /api/users for the given records.
//
// It calls now on every request rather than once at startup. A server process
// can outlive midnight, and the counts have to follow.
func NewHandler(records []users.User, now func() time.Time) http.Handler {
	mux := http.NewServeMux()
	// ServeMux answers other methods with 405 and an Allow header by itself, as
	// long as no catch-all route is registered.
	mux.HandleFunc("GET /api/users", func(w http.ResponseWriter, r *http.Request) {
		asOf, err := asOfDate(r, now)
		if err != nil {
			writeJSON(w, http.StatusBadRequest, errorResponse{err.Error()})
			return
		}
		assessments := make([]users.Assessment, 0, len(records))
		for _, user := range records {
			// An account created after asOf did not exist on that day.
			if user.Created <= asOf {
				assessments = append(assessments, users.Assess(user, asOf))
			}
		}
		writeJSON(w, http.StatusOK, usersResponse{
			AsOf:   asOf,
			Policy: policy{users.PasswordMaxAgeDays, users.AccessStaleFromDays},
			Users:  assessments,
		})
	})
	return mux
}

var (
	errMalformedQuery = errors.New("the query string is malformed")
	errInvalidAsOf    = errors.New("asOf must be one real date written as YYYY-MM-DD, for example 2025-05-18")
)

// asOfDate returns the day to count to: the asOf parameter if there is one,
// otherwise today in UTC. Anything unusable is an error, because quietly
// answering for a different day would be worse.
func asOfDate(r *http.Request, now func() time.Time) (users.Date, error) {
	// r.URL.Query would silently drop malformed pairs such as asOf=%zz.
	query, err := url.ParseQuery(r.URL.RawQuery)
	if err != nil {
		return 0, errMalformedQuery
	}
	values, given := query["asOf"]
	if !given {
		return users.DateOf(now()), nil
	}
	if len(values) != 1 {
		return 0, errInvalidAsOf
	}
	date, err := users.ParseDate(values[0])
	if err != nil {
		return 0, errInvalidAsOf
	}
	return date, nil
}

func writeJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store") // Yesterday's counts are wrong today.
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.WriteHeader(status)
	encoder := json.NewEncoder(w)
	encoder.SetIndent("", "  ")
	if err := encoder.Encode(body); err != nil {
		slog.Error("could not write the response", "error", err)
	}
}
