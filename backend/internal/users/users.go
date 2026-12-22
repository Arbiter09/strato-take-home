// Package users holds the account records and the rules that decide which
// accounts need attention.
package users

// The two limits. One is "over" and the other is "or more", so they are
// compared differently in Assess.
const (
	// PasswordMaxAgeDays is the oldest a password may be. Day 365 is fine and
	// day 366 is over a year.
	PasswordMaxAgeDays = 365

	// AccessStaleFromDays is the first day an account counts as unused. Day 89
	// is fine and day 90 is not.
	AccessStaleFromDays = 90
)

// User is one account as recorded. Nothing in it depends on today's date.
type User struct {
	ID              int    `json:"id"`
	Name            string `json:"name"`
	Created         Date   `json:"createDate"`
	PasswordChanged Date   `json:"passwordChangedDate"`
	LastAccess      Date   `json:"lastAccessDate"`
	MFAEnabled      bool   `json:"mfaEnabled"`
}

// Assessment is a User plus everything that depends on the day it is counted
// to. A day count is nil when the event is later than that day.
type Assessment struct {
	User
	DaysSincePasswordChange *int        `json:"daysSincePasswordChange"`
	PasswordStale           bool        `json:"passwordStale"`
	DaysSinceLastAccess     *int        `json:"daysSinceLastAccess"`
	AccessStale             bool        `json:"accessStale"`
	DateIssues              []DateIssue `json:"dateIssues"`
}

// DateIssue names a pair of recorded dates that cannot both be right.
type DateIssue string

const (
	PasswordChangedBeforeCreated DateIssue = "password_changed_before_created"
	LastAccessBeforeCreated      DateIssue = "last_access_before_created"
)

// Assess counts the days from u's recorded dates to asOf and applies the
// limits. A date issue never changes a count or hides a limit that was passed:
// there is no way to tell here which of the two dates is wrong.
func Assess(u User, asOf Date) Assessment {
	sinceChange := daysSince(u.PasswordChanged, asOf)
	sinceAccess := daysSince(u.LastAccess, asOf)
	return Assessment{
		User:                    u,
		DaysSincePasswordChange: sinceChange,
		PasswordStale:           sinceChange != nil && *sinceChange > PasswordMaxAgeDays,
		DaysSinceLastAccess:     sinceAccess,
		AccessStale:             sinceAccess != nil && *sinceAccess >= AccessStaleFromDays,
		DateIssues:              dateIssues(u),
	}
}

// daysSince returns nil for an event later than asOf. Zero would be wrong
// there, because it means "that same day".
func daysSince(event, asOf Date) *int {
	if event > asOf {
		return nil
	}
	days := int(asOf - event)
	return &days
}

func dateIssues(u User) []DateIssue {
	issues := []DateIssue{} // Not nil, so that JSON shows [] and never null.
	if u.PasswordChanged < u.Created {
		issues = append(issues, PasswordChangedBeforeCreated)
	}
	if u.LastAccess < u.Created {
		issues = append(issues, LastAccessBeforeCreated)
	}
	return issues
}
