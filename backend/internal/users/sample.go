package users

// Sample returns the eight users from the assignment, in the same order.
func Sample() []User {
	return []User{
		// ID, name, created, password changed, last access, MFA
		{1, "Foo Bar1", mustDate("2020-10-01"), mustDate("2021-10-01"), mustDate("2025-01-04"), true},
		{2, "Foo1 Bar1", mustDate("2019-09-20"), mustDate("2019-09-23"), mustDate("2025-02-08"), false},
		{3, "Foo2 Bar2", mustDate("2022-02-03"), mustDate("2022-02-03"), mustDate("2025-02-12"), false},
		{4, "Foo3 Bar3", mustDate("2023-03-07"), mustDate("2023-03-09"), mustDate("2022-01-03"), true},
		{5, "Foo Bar4", mustDate("2018-04-08"), mustDate("2020-04-12"), mustDate("2022-10-04"), false},
		{6, "Human1", mustDate("2018-04-08"), mustDate("2024-06-02"), mustDate("2025-01-03"), true},
		{7, "Human2", mustDate("2018-04-08"), mustDate("2022-08-22"), mustDate("2025-05-03"), false},
		{8, "Human3", mustDate("2025-04-08"), mustDate("2024-06-02"), mustDate("2025-05-23"), true},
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
