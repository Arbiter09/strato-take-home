# Identity hygiene

A React table backed by a Go API. It shows how long it has been since each user's
last password change and last access, counted live, and marks the accounts that
need attention.

**Live app:** https://strato-take-home.vercel.app
**API:** https://strato-take-home.vercel.app/api/users

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshot-dark.png">
  <img alt="The page counted to December 24 2026: three summary cards above a table of users. Day counts past a limit are marked in amber, a date that cannot be right is highlighted in purple, and users within both limits are left plain" src="docs/screenshot-light.png">
</picture>

## What it does

- **Live day counts.** The API works them out from today's date on every
  request. An open page asks again every minute, so it moves on after midnight
  without a reload.
- **Highlighting.** Marks passwords over 365 days old and accounts with no
  access for 90 days or more. A bar beside each count shows how far past the
  limit it is. Dates that cannot be right are marked too, in purple.
- **Filters and sorting.** Three cards count the users with an old password, no
  recent access or no MFA. Pressing a card filters the table by it. Cards
  combine, and any heading sorts.
- **Counts for any day.** Pick a day in the calendar, or add `?asOf=2025-05-18`
  to the page or the API. An earlier day leaves out accounts that did not exist
  yet. A later one shows who will be past a limit by then if nothing changes.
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
date that gives all eight of its "Days since change" values.
[Counted to that day](https://strato-take-home.vercel.app/?asOf=2025-05-18), the
app shows just the assignment's eight users in the same order, so the two can be
compared row by row.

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
app cannot tell which date is wrong, so it keeps the count and highlights the
date in purple, with the note "Before create date".

The assignment's table also has five password dates in bold, and they do not
match its own rule of highlighting changes more than a year old. Human1 and
Human3 are bold at 350 days, while Foo Bar1, Foo2 Bar2 and Foo Bar4 are not, at
1,200 days or more. The app follows the rule and does not copy the bold.

## The sample data

Counted to today, all eight of the assignment's users are past both limits,
because their records stop in May 2025. With only those, every row would be
highlighted. Sixteen more, named Baz Qux, were added so that highlighted and
plain rows sit side by side.

Their dates are fixed, so that the counts go up every day as real ones would.
From March 22, 2027 every account is past the access limit, until
[sample.go](backend/internal/users/sample.go) gets newer dates.

## API

`GET /api/users` returns the users, counted to today in UTC. Add
`?asOf=YYYY-MM-DD` to count to another day. Accounts created after that day are
left out.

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

[docs/design.md](docs/design.md) covers the architecture, the reasons behind
each choice, and what the app would need before it handles real data. In short:

| Choice | Why | What it costs |
| --- | --- | --- |
| Days are counted in Go, not in the browser | The rule that flags an account lives in one place, so every client gets the same answer | A new day needs a new request, so the page asks again every minute |
| A day is a calendar day in UTC | Everyone sees the same count for the same account | Late in the day in the Americas, the page already shows tomorrow's date |
| `asOf` moves the clock, not the records | The records hold only the latest password change and access | An earlier date is not a view of the past |
| The calendar is the browser's own date field | It works with keyboard and touch, in the reader's language, without a library | It looks a little different in each browser |
| No database | The data is a short list that nobody edits, so there is nothing to set up | Changing the data means changing the code |
| Few dependencies | The API needs only Go's standard library, and the page has no table or component library | Sorting, filtering and styling are written by hand |
| One saved response serves both test suites | Neither side can change the format unnoticed | A planned change means updating that file too |
| One deployment on one domain | There is no CORS to configure, and the page keeps a strict Content-Security-Policy | It relies on Vercel's Go support, which is still in beta |

## Where things are

```
backend/
  cmd/server/       starts the HTTP server
  internal/api/     GET /api/users
  internal/users/   dates, limits and the sample records
frontend/src/
  App.tsx           the page and its loading and error states
  PageHeader.tsx    the top band
  DatePicker.tsx    the calendar and its two shortcuts
  FilterCards.tsx   the three cards, which are also filters
  UsersTable.tsx    the table and sorting
  Toolbar.tsx       the user count and "Clear filters", above the table
  DayCount.tsx      a day count and its bar
  users.ts          filtering, sorting and the summary
  useUsers.ts       loading and refreshing
  useAsOf.ts        the day in the page's address
docs/
  design.md         architecture, decisions and tradeoffs
```
