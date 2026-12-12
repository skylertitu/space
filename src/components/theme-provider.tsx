"use client"

import * as React from "react"

export interface ThemeProviderProps {
  children: React.ReactNode
  attribute?: string
  defaultTheme?: string
  enableSystem?: boolean
  disableTransitionOnChange?: boolean
  forcedTheme?: string
}

/**
 * React 19 / Next.js 16 compatible ThemeProvider.
 * Avoids injecting an inline <script> inside React components (which triggers
 * React 19's "Encountered a script tag while rendering React component" error).
 */
export function ThemeProvider({
  children,
  defaultTheme = "dark",
  forcedTheme,
}: ThemeProviderProps) {
  React.useEffect(() => {
    const root = document.documentElement
    const theme = forcedTheme || defaultTheme || "dark"
    root.classList.remove("light", "dark")
    root.classList.add(theme === "light" ? "light" : "dark")
    root.style.colorScheme = theme === "light" ? "light" : "dark"
  }, [defaultTheme, forcedTheme])

  return <>{children}</>
}
