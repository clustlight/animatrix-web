import { useEffect, useState } from 'react'

type Theme = 'light' | 'dark'

const storageKey = 'theme'
const systemPreference = '(prefers-color-scheme: dark)'

// This runs in the document head while the browser is still parsing the page.
export const initialThemeScript = `(() => {
  let theme;
  try {
    const stored = localStorage.getItem(${JSON.stringify(storageKey)});
    if (stored === 'light' || stored === 'dark') theme = stored;
  } catch {}
  if (!theme) {
    try {
      theme = matchMedia(${JSON.stringify(systemPreference)}).matches ? 'dark' : 'light';
    } catch {
      theme = 'dark';
    }
  }
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');
  root.style.colorScheme = theme;
})();`

function readStoredTheme(): Theme | null {
  try {
    const stored = window.localStorage.getItem(storageKey)
    return stored === 'light' || stored === 'dark' ? stored : null
  } catch {
    return null
  }
}

function readSystemTheme(): Theme {
  try {
    return window.matchMedia(systemPreference).matches ? 'dark' : 'light'
  } catch {
    return 'dark'
  }
}

export function useThemePreference() {
  const [theme, setTheme] = useState<Theme>(() =>
    typeof window === 'undefined' ? 'dark' : (readStoredTheme() ?? readSystemTheme())
  )
  const [hasUserTheme, setHasUserTheme] = useState(
    () => typeof window !== 'undefined' && readStoredTheme() !== null
  )

  useEffect(() => {
    const mediaQuery = window.matchMedia?.(systemPreference)
    if (!mediaQuery) return
    const applySystemTheme = () => {
      if (!hasUserTheme) setTheme(mediaQuery.matches ? 'dark' : 'light')
    }
    applySystemTheme()
    mediaQuery.addEventListener('change', applySystemTheme)
    return () => mediaQuery.removeEventListener('change', applySystemTheme)
  }, [hasUserTheme])

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', theme === 'dark')
    root.style.colorScheme = theme
    try {
      if (hasUserTheme) window.localStorage.setItem(storageKey, theme)
      else window.localStorage.removeItem(storageKey)
    } catch {
      // Storage can be unavailable in private browsing contexts.
    }
  }, [theme, hasUserTheme])

  const toggleTheme = () => {
    setHasUserTheme(true)
    setTheme(current => (current === 'dark' ? 'light' : 'dark'))
  }

  return { theme, toggleTheme }
}
