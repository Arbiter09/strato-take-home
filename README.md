# Identity hygiene

A React table backed by a Go API. It shows how long it has been since each user's
last password change and last access, counted live, and marks the accounts that
need attention.

**Live app:** https://strato-take-home.vercel.app
**API:** https://strato-take-home.vercel.app/api/users

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshot-dark.png">
  <img alt="The page counted to May 18 2025: three summary cards above a table of eight users, with day counts past a limit marked in amber" src="docs/screenshot-light.png">
</picture>

## What it does

- **Live day counts.** The API works them out from today's date on every
  request. An open page asks again every minute, so it moves on after midnight
  without a reload.
- **Highlighting.** Marks passwords over 365 days old and accounts with no
  access for 90 days or more. A bar beside each count shows how far past the
  limit it is.
- **Filters and sorting.** The cards at the top count what needs attention and
  filter the table when pressed. They combine with the MFA filter, and any
  heading sorts.
- **Counts for another day.** Add `?asOf=2025-05-18` to the page or the API to
  count the same records to that day.
- **Any screen.** Follows the system's light or dark theme, fits a phone, and
  can be used with a keyboard alone.

## Run it locally

You need [Go](https://go.dev/dl/) 1.21 or newer and
[Node.js](https://nodejs.org/) 22.13+, 24 or 26. If your Go is older than the
version this project uses, the `go` command downloads that version by itself the
first time.

Start the API:

```bash
cd backend
go run ./cmd/server
```

In a second terminal, start the page:

```bash
cd frontend
npm ci
npm run dev
```

Open http://localhost:5173.

If port 8080 is taken, pick another one for both sides. In `backend`:

```bash
PORT=8081 go run ./cmd/server
```

And in `frontend`:

```bash
API_URL=http://127.0.0.1:8081 npm run dev
```

## Run the tests

```bash
cd backend && go test ./...
```

```bash
cd frontend && npm run check
```

`npm run check` lints, type-checks and runs the component tests. Both sets also
run on every push.

## How the numbers compare with the assignment

The assignment's day counts were worked out for May 18, 2025. That is the one
date that gives all eight of its "Days since change" values, so
[the app counted to that day](https://strato-take-home.vercel.app/?asOf=2025-05-18)
can be compared with it row by row.

Five of its "Days since access" values do not follow from the dates beside them.
The app goes by the dates, so it differs there:

| User      | Last access | Assignment | From the dates               |
| --------- | ----------- | ---------- | ---------------------------- |
| Foo3 Bar3 | Jan 3 2022  | 1232       | 1231                         |
| Foo Bar4  | Oct 4 2022  | 956        | 957                          |
| Human1    | Jan 3 2025  | 100        | 135                          |
| Human2    | May 3 2025  | 70         | 15                           |
| Human3    | May 23 2025 | 70         | None: it is five days later  |

Two users also have dates that cannot both be right. Human3's password was
changed before the account was created, and so was Foo3 Bar3's last access. The
app cannot tell which date is wrong, so it keeps the count and puts a note under
the date.

Counted to today, all eight users are past both limits, because the sample
records stop in May 2025. The page says so at the top, and the bars show who is
furthest past.

## API

`GET /api/users` returns every user, counted to today in UTC. Add
`?asOf=YYYY-MM-DD` to count to another day.

```json
{
  "asOf": "2025-05-18",
  "policy": { "passwordMaxAgeDays": 365, "accessStaleFromDays": 90 },
  "users": [
    {
      "id": 8,
      "name": "Human3",
      "createDate": "2025-04-08",
      "passwordChangedDate": "2024-06-02",
      "lastAccessDate": "2025-05-23",
      "mfaEnabled": true,
      "daysSincePasswordChange": 350,
      "passwordStale": false,
      "daysSinceLastAccess": null,
      "accessStale": false,
      "dateIssues": ["password_changed_before_created"]
    }
  ]
}
```

- A count is `null` when the event is later than `asOf`.
- An `asOf` that is not a real date gets a 400 with a message. It never falls
  back to today.
- [The full response](backend/internal/api/testdata/users-2025-05-18.json) for
  this date is checked in.

## Design notes and tradeoffs

**Day counts are worked out in Go, not in the browser.** The count decides
whether an account is flagged, so the rule lives in one place and every client
gets the same answer. The cost is that a new day needs a new request, which is
why the page asks again every minute. That also means it never has to trust the
browser's clock, and a failed refresh is made good by the next one.

**A day is a calendar day in UTC.** Everyone sees the same count for the same
account, and clock changes cannot shift it. The cost is that late in the day in
the Americas, the page already shows tomorrow's date. It is labelled UTC for
that reason.

**`asOf` moves the clock, not the data.** The records hold only the latest
password change and access, so an earlier date is not a view of the past. The
page says this whenever a date is set.

**One example response serves both test suites.** The Go tests check the API
against it and the React tests render it, so neither side can change the format
unnoticed.

**Few dependencies.** The API uses only Go's standard library. The page adds
TanStack Query, for refreshing, retrying and keeping the last good rows,
Tailwind for styling, and Lucide icons and the Geist font for looks. Sorting and
filtering eight rows are plain functions in
[users.ts](frontend/src/users.ts), not a table library.

**One deployment on one domain.** Vercel serves the page and runs the same Go
server that runs locally, so there is no CORS to configure and the page can keep
a strict Content-Security-Policy. Vercel's Go support is still in beta. The
server is a plain `net/http` program, so it can move elsewhere unchanged.

## Where things are

```
backend/
  cmd/server/       starts the HTTP server
  internal/api/     GET /api/users
  internal/users/   dates, limits and the sample records
frontend/src/
  App.tsx           the page and its loading and error states
  PageHeader.tsx    the top band and the date switch
  FilterCards.tsx   the three cards, which are also filters
  UsersTable.tsx    the table and sorting
  Toolbar.tsx       the MFA filter above the table
  DayCount.tsx      a day count and its bar
  users.ts          filtering, sorting and the summary
  useUsers.ts       loading and refreshing
```

## Before using it with real data

- **Sign-in comes first.** A real list of accounts without MFA is a list of
  targets, so the API must not be open as it is here.
- **Users who never signed in** need a place in the data. The sample has none.
- **Longer lists** need paging, with filtering and sorting moved to the API.
