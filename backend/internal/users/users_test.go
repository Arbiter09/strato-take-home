package users

import (
	"maps"
	"slices"
	"strconv"
	"testing"
)

// The assignment's day counts were worked out for this date: it is the one day
// that fits all eight of its "days since change" values.
const sampleTableDate = "2025-05-18"

func TestAssessMatchesTheSampleTable(t *testing.T) {
	// Password ages are copied from the assignment. Five of its access ages do
	// not follow from its own dates, so those rows show the value it gave.
	want := []struct {
		name                     string
		sinceChange, sinceAccess string
		passwordStale            bool
		accessStale              bool
	}{
		{"Foo Bar1", "1325", "134", true, true},
		{"Foo1 Bar1", "2064", "99", true, true},
		{"Foo2 Bar2", "1200", "95", true, true},
		{"Foo3 Bar3", "801", "1231", true, true}, // Assignment: 1232.
		{"Foo Bar4", "1862", "957", true, true},  // Assignment: 956.
		{"Human1", "350", "135", false, true},    // Assignment: 100.
		{"Human2", "1000", "15", true, false},    // Assignment: 70.
		{"Human3", "350", "none", false, false},  // Assignment: 70, but the access came 5 days later.
	}

	// The accounts added to the sample were all created after that day.
	day := mustDate(sampleTableDate)
	sample := slices.DeleteFunc(Sample(), func(u User) bool { return u.Created > day })
	if len(sample) != len(want) {
		t.Fatalf("got %d users, want %d", len(sample), len(want))
	}
	for i, w := range want {
		t.Run(w.name, func(t *testing.T) {
			got := Assess(sample[i], day)
			if got.Name != w.name {
				t.Errorf("name = %q, want %q", got.Name, w.name)
			}
			if days := format(got.DaysSincePasswordChange); days != w.sinceChange {
				t.Errorf("days since password change = %s, want %s", days, w.sinceChange)
			}
			if days := format(got.DaysSinceLastAccess); days != w.sinceAccess {
				t.Errorf("days since last access = %s, want %s", days, w.sinceAccess)
			}
			if got.PasswordStale != w.passwordStale {
				t.Errorf("password stale = %t, want %t", got.PasswordStale, w.passwordStale)
			}
			if got.AccessStale != w.accessStale {
				t.Errorf("access stale = %t, want %t", got.AccessStale, w.accessStale)
			}
		})
	}
}

// The sample has to show the highlighting, so it needs accounts that are past
// each limit and accounts that are fine. This counts to the day after its last
// record, because from there every account drifts past the limits.
func TestSampleHasAccountsOnBothSidesOfEachLimit(t *testing.T) {
	type past struct{ password, access bool }
	got := map[past]int{}
	for _, user := range Sample() {
		assessed := Assess(user, mustDate("2026-12-23"))
		got[past{assessed.PasswordStale, assessed.AccessStale}]++
	}
	want := map[past]int{
		{password: false, access: false}: 10,
		{password: true, access: false}:  3,
		{password: false, access: true}:  2,
		{password: true, access: true}:   9,
	}
	if !maps.Equal(got, want) {
		t.Errorf("accounts past each limit = %+v, want %+v", got, want)
	}
}

// The page tells its rows apart by ID.
func TestSampleIDsAreUnique(t *testing.T) {
	names := map[int]string{}
	for _, user := range Sample() {
		if other, taken := names[user.ID]; taken {
			t.Errorf("%s and %s share ID %d", other, user.Name, user.ID)
		}
		names[user.ID] = user.Name
	}
}

func TestLimits(t *testing.T) {
	user := User{
		Created:         mustDate("2024-01-01"),
		PasswordChanged: mustDate("2024-06-02"),
		LastAccess:      mustDate("2025-05-23"),
	}
	tests := []struct {
		name, asOf                 string
		passwordStale, accessStale bool
	}{
		{"password on day 365", "2025-06-02", false, false},
		{"password on day 366", "2025-06-03", true, false},
		{"access on day 89", "2025-08-20", true, false},
		{"access on day 90", "2025-08-21", true, true},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := Assess(user, mustDate(tt.asOf))
			if got.PasswordStale != tt.passwordStale || got.AccessStale != tt.accessStale {
				t.Errorf("on %s: password stale = %t, access stale = %t; want %t and %t",
					tt.asOf, got.PasswordStale, got.AccessStale, tt.passwordStale, tt.accessStale)
			}
		})
	}
}

func TestSameDayCountsAsZeroAndLaterEventsHaveNoCount(t *testing.T) {
	user := User{PasswordChanged: mustDate("2025-05-18"), LastAccess: mustDate("2025-05-19")}
	got := Assess(user, mustDate("2025-05-18"))
	if days := format(got.DaysSincePasswordChange); days != "0" {
		t.Errorf("changed that same day: got %s, want 0", days)
	}
	if days := format(got.DaysSinceLastAccess); days != "none" {
		t.Errorf("accessed the next day: got %s, want none", days)
	}
	if got.AccessStale {
		t.Error("an access that has not happened yet must not be stale")
	}
}

func TestDateIssues(t *testing.T) {
	want := map[string][]DateIssue{
		"Foo3 Bar3": {LastAccessBeforeCreated},
		"Human3":    {PasswordChangedBeforeCreated},
		// Foo2 Bar2's password was set on the day the account was created,
		// which is normal, so it is expected to have none.
	}
	for _, user := range Sample() {
		got := Assess(user, mustDate(sampleTableDate)).DateIssues
		if got == nil {
			t.Errorf("%s: issues are nil, which JSON would show as null", user.Name)
		}
		if !slices.Equal(got, want[user.Name]) {
			t.Errorf("%s: issues = %v, want %v", user.Name, got, want[user.Name])
		}
	}
}

func TestDateIssueRules(t *testing.T) {
	created := mustDate("2025-01-10")

	sameDay := User{Created: created, PasswordChanged: created, LastAccess: created}
	if got := Assess(sameDay, created).DateIssues; len(got) != 0 {
		t.Errorf("everything on the creation day: issues = %v, want none", got)
	}

	tooEarly := User{Created: created, PasswordChanged: created - 1, LastAccess: created - 1}
	got := Assess(tooEarly, created+400)
	if want := []DateIssue{PasswordChangedBeforeCreated, LastAccessBeforeCreated}; !slices.Equal(got.DateIssues, want) {
		t.Errorf("both dates too early: issues = %v, want %v", got.DateIssues, want)
	}
	if !got.PasswordStale || !got.AccessStale {
		t.Error("a date issue must not hide a limit that was passed")
	}
}

func format(days *int) string {
	if days == nil {
		return "none"
	}
	return strconv.Itoa(*days)
}
