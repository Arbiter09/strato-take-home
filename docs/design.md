# Design notes

How the app is built, why it is built that way, and what each choice costs. The
[README](../README.md) covers setup, the API and how the numbers compare with
the assignment.

## Architecture

```mermaid
flowchart LR
  subgraph browser["Browser"]
    page["React page<br>filters, sorts, highlights"]
  end
  subgraph server["Go server"]
    api["internal/api<br>GET /api/users"]
    rules["internal/users<br>counts days, applies limits"]
    data["sample.go<br>24 accounts"]
  end
  page -->|"when opened, then every minute"| api
  api -->|"reads the accounts"| data
  api -->|"checks each one"| rules
```

The two halves share one thing, the response of `GET /api/users`:

- **The Go API** holds the records, counts the days and decides who is past a
  limit.
- **The React page** shows the answer. It filters, sorts and highlights, but it
  never counts a day or decides who is flagged.

One request goes like this:

1. The page asks for `/api/users` when it opens, every minute while its tab is
   visible, and when someone comes back to the tab. Picking another day in the
   calendar asks for that day.
2. The handler reads the clock, or the `asOf` date in the address, and turns it
   into one calendar day in UTC.
3. It leaves out accounts created after that day. For each of the others,
   `Assess` counts the days since the last password change and the last access,
   and compares them with the limits.
4. The response carries the day, the two limits, and every user with their
   counts and flags.
5. The page highlights what the API flagged. Filters and sorting work on the
   rows it already has, so they need no further request.

`internal/users` knows nothing about HTTP, and `users.ts` knows nothing about
React, so the rules on both sides can be tested without a server or a page.

## Highlighting

|                 | Fine               | Highlighted          | In the brief  |
| --------------- | ------------------ | -------------------- | ------------- |
| Password change | Up to 365 days ago | 366 days ago or more | "over a year" |
| Last access     | Up to 89 days ago  | 90 days ago or more  | "90+ days"    |

- The count that went past its limit is marked in amber, and the user's row gets
  an amber edge.
- A bar beside each count shows how far past the limit it is, so the worst cases
  still stand out when many are highlighted.
- The mark does not rely on colour. The number is also bold, and hidden text
  tells screen readers which limit was passed.
- An event later than the day counted to has no count and is never highlighted.
  Zero would be wrong there, because it means "that same day".
- A date from before the account was created cannot be right. It is highlighted
  in purple, with a warning sign and the words "Before create date". Amber would
  read as one more passed limit, so purple is used for this and nothing else.

## The sample data

The app holds 24 accounts: the assignment's eight, and sixteen named Baz Qux
that were added. The assignment's records stop in May 2025, so by now all eight
are past both limits. With only those, every row was highlighted and nobody
stood out. Counted to December 23, 2026, the two groups look like this:

|                       | Assignment | Added |
| --------------------- | ---------: | ----: |
| Within both limits    |          0 |    10 |
| Old password only     |          0 |     3 |
| No recent access only |          0 |     2 |
| Both                  |          8 |     1 |

**The assignment's own table is still one click away.** Every added account was
created after May 18, 2025. Counting to that day leaves them out and gives the
original eight rows in their original order.

**The dates are fixed.** Dates that move along with today would keep the mix as
it is, but then no count would ever go up. The cost is that the added accounts
age too. The mix holds until the middle of February 2027, and from March 22,
2027 every account is past the access limit. Newer dates in
[sample.go](../backend/internal/users/sample.go) bring it back.

## Decisions and tradeoffs

### Days are counted in Go, not in the browser

The count decides whether an account is flagged, so the rule lives in one place
and every client gets the same answer. The cost is that a new day needs a new
request.

### The page asks again every minute

A count changes once a day, at midnight UTC. Keeping a connection open to push
that would take more code on both sides for one message a day. The page could
also move on by itself, but then it would have to trust the browser's clock.
Asking again is simple, and a failed refresh is made good by the next one. The
cost is that nearly every answer is the same as the one before. With a fixed
date the counts cannot change, so the page asks only once.

### A day is a calendar day in UTC

Everyone sees the same count for the same account, and clock changes cannot
shift it. The cost is that late in the day in the Americas, the page already
shows tomorrow's date. It is labelled UTC for that reason.

### `asOf` moves the clock, not the records

Counting to an earlier day leaves out accounts that did not exist yet. The
others keep their latest password change and access, because that is all the
records hold. An earlier date is therefore not a view of the past, and the page
says so whenever a date is set. Where the latest change or access came after the
chosen day, there is nothing to count, so the table shows a dash and says why.

A later day works too. It shows who will be past a limit by then if nobody
changes a password or signs in.

### The calendar is the browser's own

The page uses the browser's date field, not a calendar library. It works with a
keyboard and on a phone, follows the reader's language, and adds nothing to
download. The cost is that it looks a little different in each browser.

A day picked in the calendar counts at once. A typed one counts when it is
finished, with Enter or by leaving the field, because on the way to November the
month reads January. The calendar starts on the day the first account was
created, since there is nobody to count before it.

### Picking a day does not reload the page

The chosen day is kept in the page's address and nowhere else, so every view can
be shared and the Back button works. Only the counts are fetched. The rows on
screen stay until the new ones arrive, filters and sorting carry over, and a day
picked a moment ago is not fetched again. The cost is a small hook,
[useAsOf.ts](../frontend/src/useAsOf.ts), that keeps the page and its address in
step.

### The cards are the only filters

Each card counts a problem and filters the table by it. With a second set of
filters above the table, the same filter would have two controls. The cost is
that nothing filters for users who do have MFA. Sorting by that column groups
them instead.

### There is no database

The brief asks for one endpoint and one page, and the data is a short list that
nobody edits. A list in Go serves that with nothing to set up beyond Go and
Node, and the live app has no database to host. The cost is that changing the
data means changing the code.

A database such as Postgres earns its place once accounts are edited, or synced
from another system. The change would stay small:

- It would store the dates and never the counts, since those change every day.
- `NewHandler` would take something that loads the accounts instead of a ready
  list, and answer with an error when loading fails.
- The day counts, the limits and the page would stay as they are.

### Few dependencies

The API uses only Go's standard library. The page adds TanStack Query, for
refreshing, retrying and keeping the last good rows, Tailwind for styling, and
Lucide icons and the Geist font for looks. Sorting and filtering a short list
are plain functions in [users.ts](../frontend/src/users.ts), not a table
library.

A component library such as Material UI pays off with many forms and dialogs.
This page has one table and three cards, and the browser's own buttons and date
field bring keyboard support with them. The cost is more styling by hand.

### One deployment on one domain

Vercel serves the page and runs the same Go server that runs locally, so there
is no CORS to configure and the page can keep a strict Content-Security-Policy.
The cost is relying on Vercel's Go support, which is still in beta. The server
is a plain `net/http` program, so it can move elsewhere unchanged.

## Tests

- **Go:** the assignment's counts for May 18, 2025, the last fine day and the
  first flagged day of each limit, the change of day at midnight UTC, dates that
  cannot be used, and the mix of accounts in the sample.
- **React:** what the table shows and marks, the calendar, the filters and
  sorting, the refresh, and what the page says when a request fails.
- **Between the two:** the Go tests check the API against
  [one saved response](../backend/internal/api/testdata/users-2025-05-18.json),
  and the React tests render that same file. Neither side can change the format
  unnoticed.

No test runs both halves together in a real browser yet.

## Before using it with real data

- **Sign-in comes first.** A real list of accounts without MFA is a list of
  targets, so the API must not be open as it is here.
- **Real records** need a database or a link to the identity provider, as
  described [above](#there-is-no-database).
- **Users who never signed in** need a place in the data. The sample has none.
- **Longer lists** need paging, with filtering and sorting moved to the API.
