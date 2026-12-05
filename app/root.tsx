import {
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  isRouteErrorResponse,
  useNavigate
} from 'react-router'

import { ToastProvider } from './components/providers/ToastProvider'

import type { Route } from './+types/root'
import './app.css'
import React from 'react'
import { AppHeader } from './components/headers/AppHeader'
import { useThemePreference } from './hooks/useThemePreference'

export const links: Route.LinksFunction = () => [
  { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
  {
    rel: 'preconnect',
    href: 'https://fonts.gstatic.com',
    crossOrigin: 'anonymous'
  },
  {
    rel: 'stylesheet',
    href: 'https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,100..900;1,14..32,100..900&display=swap'
  }
]

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang='ja'>
      <head>
        <meta charSet='utf-8' />
        <meta name='viewport' content='width=device-width, initial-scale=1' />
        <meta name='description' content='ABM archive-player web' />
        <Meta />
        <Links />
      </head>
      <body className='bg-background text-foreground font-sans antialiased'>
        <ToastProvider>
          {children}
          <ScrollRestoration />
          <Scripts />
        </ToastProvider>
      </body>
    </html>
  )
}

export default function App() {
  const [searchParams, setSearchParams] = React.useState('')
  const navigate = useNavigate()
  const { toggleTheme } = useThemePreference()
  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (
      event.key === 'Enter' &&
      !event.nativeEvent.isComposing &&
      event.keyCode !== 229 &&
      searchParams.trim()
    ) {
      navigate(`/search?q=${encodeURIComponent(searchParams.trim())}`)
    }
  }

  return (
    <div className='relative min-h-screen bg-background text-foreground'>
      <AppHeader
        searchValue={searchParams}
        onSearchChange={setSearchParams}
        onSearchKeyDown={handleKeyDown}
        onToggleTheme={toggleTheme}
      />
      {/* Main content */}
      <div className='pt-20'>
        <Outlet />
      </div>
    </div>
  )
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let message = 'Oops!'
  let details = 'An unexpected error occurred.'
  let stack: string | undefined

  if (isRouteErrorResponse(error)) {
    message = error.status === 404 ? '404' : 'Error'
    details =
      error.status === 404 ? 'The requested page could not be found.' : error.statusText || details
  } else if (import.meta.env.DEV && error && error instanceof Error) {
    details = error.message
    stack = error.stack
  }

  return (
    <main className='pt-16 p-4 container mx-auto'>
      <h1>{message}</h1>
      <p>{details}</p>
      {stack && (
        <pre className='w-full p-4 overflow-x-auto'>
          <code>{stack}</code>
        </pre>
      )}
    </main>
  )
}
