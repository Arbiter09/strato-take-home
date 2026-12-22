// The dates carry no time zone. Without timeZone here, 2020-10-01 would be
// shown as Sep 30 2020 to anyone west of Greenwich.
const formatter = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' })

/** Turns "2020-10-01" into "Oct 1 2020", the style used in the assignment. */
export function formatDate(isoDate: string): string {
  return formatter.format(new Date(isoDate)).replace(',', '')
}
