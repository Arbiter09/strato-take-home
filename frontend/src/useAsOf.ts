import { useSyncExternalStore } from 'react'

/**
 * The day in the page's own address, as in ?asOf=2025-05-18, or null for today,
 * and a function that moves the page to another day.
 *
 * The day is kept nowhere else, so every view can be shared and the Back button
 * works.
 */
export function useAsOf() {
  return [useSyncExternalStore(subscribe, read), goTo] as const
}

function read(): string | null {
  return new URLSearchParams(window.location.search).get('asOf')
}

function subscribe(onChange: () => void) {
  window.addEventListener('popstate', onChange)
  return () => window.removeEventListener('popstate', onChange)
}

function goTo(asOf: string | null) {
  if (asOf === read()) return
  window.history.pushState(null, '', asOf === null ? '/' : `/?${new URLSearchParams({ asOf })}`)
  // Browsers send this event for Back and Forward, but not for pushState.
  window.dispatchEvent(new PopStateEvent('popstate'))
}
