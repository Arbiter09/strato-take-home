package users

import (
	"testing"
	"time"
)

func TestDaysBetweenDates(t *testing.T) {
	tests := []struct {
		name     string
		from, to string
		want     int
	}{
		{"same day", "2025-05-18", "2025-05-18", 0},
		{"next day", "2025-05-17", "2025-05-18", 1},
		{"across a leap day", "2024-02-28", "2024-03-01", 2},
		{"February without a leap day", "2025-02-28", "2025-03-01", 1},
		{"a year that contains a leap day", "2023-06-01", "2024-06-01", 366},
		{"across the US clock change", "2025-03-08", "2025-03-10", 2},
		{"before 1970", "1969-12-31", "1970-01-01", 1},
		{"later than the end date", "2025-05-23", "2025-05-18", -5},
		{"longer than a time.Duration can hold", "0001-01-01", "9999-12-31", 3652058},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := int(mustDate(tt.to) - mustDate(tt.from)); got != tt.want {
				t.Errorf("%s to %s = %d days, want %d", tt.from, tt.to, got, tt.want)
			}
		})
	}
}

func TestDateOfUsesTheUTCDay(t *testing.T) {
	tests := []struct {
		name, instant, want string
	}{
		{"evening west of UTC is already tomorrow", "2026-12-22T17:00:00-08:00", "2026-12-23"},
		{"early morning east of UTC is still yesterday", "2026-12-23T00:30:00+09:00", "2026-12-22"},
		{"last second of the day", "2026-12-22T23:59:59Z", "2026-12-22"},
		{"midnight starts the new day", "2026-12-23T00:00:00Z", "2026-12-23"},
		{"before 1970", "1969-12-31T12:00:00Z", "1969-12-31"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			instant, err := time.Parse(time.RFC3339, tt.instant)
			if err != nil {
				t.Fatal(err)
			}
			if got := DateOf(instant).String(); got != tt.want {
				t.Errorf("DateOf(%s) = %s, want %s", tt.instant, got, tt.want)
			}
		})
	}
}

func TestParseDateRejectsAnythingButARealDate(t *testing.T) {
	for _, input := range []string{
		"",
		"today",
		"2025-02-30",
		"2025-5-18",
		"05/18/2025",
		"2025-05-18T00:00:00Z",
		" 2025-05-18",
	} {
		if got, err := ParseDate(input); err == nil {
			t.Errorf("ParseDate(%q) = %s, want an error", input, got)
		}
	}
}

// mustDate keeps test tables short. It panics on a typo in the test itself.
func mustDate(s string) Date {
	d, err := ParseDate(s)
	if err != nil {
		panic(err)
	}
	return d
}
