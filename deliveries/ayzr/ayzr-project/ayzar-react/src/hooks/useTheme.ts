/* المظهر — يقرأ/يكتب theme داخل ayzar_state_v1 (نفس مفتاح النسخة الثابتة) */
import { useCallback, useState } from 'react'

const ROOT_KEY = 'ayzar_state_v1'

function readTheme(): 'dark' | 'light' {
  const attr = document.documentElement.getAttribute('data-theme')
  if (attr === 'light' || attr === 'dark') return attr
  try {
    const root = JSON.parse(localStorage.getItem(ROOT_KEY) || '{}')
    return (root.theme as 'dark' | 'light') || 'dark'
  } catch {
    return 'dark'
  }
}

function persistTheme(t: 'dark' | 'light'): void {
  try {
    let root: Record<string, unknown> = {}
    root = JSON.parse(localStorage.getItem(ROOT_KEY) || '{}')
    root.theme = t
    localStorage.setItem(ROOT_KEY, JSON.stringify(root))
  } catch {
    /* ignore */
  }
}

export function useTheme() {
  const [theme, setThemeState] = useState<'dark' | 'light'>(readTheme)

  const setTheme = useCallback((t: 'dark' | 'light') => {
    document.documentElement.setAttribute('data-theme', t)
    persistTheme(t)
    setThemeState(t)
  }, [])

  const toggle = useCallback(() => {
    setTheme(readTheme() === 'light' ? 'dark' : 'light')
  }, [setTheme])

  return { theme, setTheme, toggle }
}
