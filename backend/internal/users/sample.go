package users

// Sample returns the accounts the app shows.
//
// IDs 1 to 8 are the assignment's, in its order. Their records stop in May
// 2025, so by now all eight are past both limits. The others were added, and
// mixed in between, to show accounts on both sides of each limit.
//
// Every added account was created after May 18 2025, the day the assignment's
// table was counted to, so counting to that day still gives that table.
//
// The dates are fixed on purpose. Dates relative to today would keep the mix as
// it is, but then no count would ever go up. The cost is that the added records
// age too: from March 22 2027 every account is past the access limit.
func Sample() []User {
	return []User{
		// ID, name, created, password changed, last access, MFA
		{1, "Foo Bar1", mustDate("2020-10-01"), mustDate("2021-10-01"), mustDate("2025-01-04"), true},
		{9, "Baz Qux1", mustDate("2025-08-18"), mustDate("2026-09-14"), mustDate("2026-12-21"), true},
		{10, "Baz Qux2", mustDate("2025-07-07"), mustDate("2025-07-07"), mustDate("2026-12-18"), true},
		{2, "Foo1 Bar1", mustDate("2019-09-20"), mustDate("2019-09-23"), mustDate("2025-02-08"), false},
		{11, "Baz Qux3", mustDate("2026-03-02"), mustDate("2026-03-02"), mustDate("2026-12-22"), true},
		{12, "Baz Qux4", mustDate("2025-10-08"), mustDate("2026-11-03"), mustDate("2026-12-08"), false},
		{3, "Foo2 Bar2", mustDate("2022-02-03"), mustDate("2022-02-03"), mustDate("2025-02-12"), false},
		{13, "Baz Qux5", mustDate("2026-01-12"), mustDate("2026-05-19"), mustDate("2026-06-30"), true},
		{14, "Baz Qux6", mustDate("2025-06-16"), mustDate("2026-07-27"), mustDate("2026-12-14"), true},
		{4, "Foo3 Bar3", mustDate("2023-03-07"), mustDate("2023-03-09"), mustDate("2022-01-03"), true},
		{15, "Baz Qux7", mustDate("2026-05-11"), mustDate("2026-08-24"), mustDate("2026-11-17"), true},
		{16, "Baz Qux8", mustDate("2025-06-02"), mustDate("2025-10-20"), mustDate("2026-12-16"), false},
		{5, "Foo Bar4", mustDate("2018-04-08"), mustDate("2020-04-12"), mustDate("2022-10-04"), false},
		{17, "Baz Qux9", mustDate("2026-07-20"), mustDate("2026-07-20"), mustDate("2026-12-22"), true},
		{18, "Baz Qux10", mustDate("2025-05-27"), mustDate("2025-09-08"), mustDate("2026-04-14"), true},
		{6, "Human1", mustDate("2018-04-08"), mustDate("2024-06-02"), mustDate("2025-01-03"), true},
		{19, "Baz Qux11", mustDate("2025-11-12"), mustDate("2026-10-05"), mustDate("2026-12-11"), true},
		{20, "Baz Qux12", mustDate("2026-09-21"), mustDate("2026-09-21"), mustDate("2026-12-19"), false},
		{7, "Human2", mustDate("2018-04-08"), mustDate("2022-08-22"), mustDate("2025-05-03"), false},
		{21, "Baz Qux13", mustDate("2025-09-15"), mustDate("2025-11-24"), mustDate("2026-11-30"), true},
		{22, "Baz Qux14", mustDate("2025-12-04"), mustDate("2026-06-15"), mustDate("2026-12-03"), true},
		{8, "Human3", mustDate("2025-04-08"), mustDate("2024-06-02"), mustDate("2025-05-23"), true},
		{23, "Baz Qux15", mustDate("2025-08-06"), mustDate("2026-02-23"), mustDate("2026-08-26"), false},
		{24, "Baz Qux16", mustDate("2026-10-12"), mustDate("2026-11-16"), mustDate("2026-12-20"), true},
	}
}

// mustDate is for dates written in the source. It panics if one has a typo.
func mustDate(s string) Date {
	d, err := ParseDate(s)
	if err != nil {
		panic(err)
	}
	return d
}
