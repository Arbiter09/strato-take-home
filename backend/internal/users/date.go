package users

import (
	"fmt"
	"time"
)

const secondsPerDay = 24 * 60 * 60

// Date is a calendar day, stored as the number of days since January 1, 1970.
//
// It has no time of day and no time zone, so the difference between two dates
// is always a whole number of days. Subtracting time.Time values instead would
// bring in clock changes, and a time.Duration cannot span more than 292 years.
type Date int

// DateOf returns the UTC calendar day that contains t.
func DateOf(t time.Time) Date {
	year, month, day := t.UTC().Date()
	midnight := time.Date(year, month, day, 0, 0, 0, 0, time.UTC)
	return Date(midnight.Unix() / secondsPerDay)
}

// ParseDate reads a date written as YYYY-MM-DD. It rejects days that do not
// exist, such as 2025-02-30.
func ParseDate(s string) (Date, error) {
	t, err := time.Parse(time.DateOnly, s)
	if err != nil {
		return 0, fmt.Errorf("parse date: %w", err)
	}
	return DateOf(t), nil
}

// String returns the date as YYYY-MM-DD.
func (d Date) String() string {
	return time.Unix(int64(d)*secondsPerDay, 0).UTC().Format(time.DateOnly)
}

// MarshalText makes a Date appear in JSON as a YYYY-MM-DD string.
func (d Date) MarshalText() ([]byte, error) {
	return []byte(d.String()), nil
}
