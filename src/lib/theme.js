import { useSyncExternalStore } from 'react'

// Light / dark theme: <html class="dark">, remembered by the browser (localStorage "theme").
// First visit (nothing chosen): follows the phone / laptop setting. A small script in index.html sets the class
// before the page shows, so there is no white flash.
const KEY = 'theme'
const listeners = new Set()

export const getTheme = () => (document.documentElement.classList.contains('dark') ? 'dark' : 'light')

export function setTheme(theme) {
  const dark = theme === 'dark'
  document.documentElement.classList.toggle('dark', dark)
  try {
    localStorage.setItem(KEY, dark ? 'dark' : 'light')
  } catch {
    // private mode: only for this tab
  }
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0b1220' : '#db2725')
  listeners.forEach((fn) => fn())
}

export const toggleTheme = () => setTheme(getTheme() === 'dark' ? 'light' : 'dark')

function subscribe(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

/** 'light' | 'dark'; the component re-renders when it changes */
export const useTheme = () => useSyncExternalStore(subscribe, getTheme, () => 'light')
