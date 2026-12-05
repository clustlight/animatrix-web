import { Link } from 'react-router'
import { Search } from '../search/Search'

export function AppHeader({ onToggleTheme }: { onToggleTheme: () => void }) {
  return (
    <header className='fixed inset-x-0 top-0 z-40 flex h-[70px] items-center justify-between gap-2 border-b border-border bg-background/90 px-2 shadow-md backdrop-blur-md sm:px-5 md:px-8'>
      <nav
        aria-label='Main navigation'
        className='flex h-10.5 shrink-0 items-center gap-1 sm:gap-4'
      >
        <Link
          to='/'
          className='flex h-full cursor-pointer select-none items-center rounded-lg px-1.5 font-bold text-foreground transition-colors hover:text-primary sm:px-3 sm:text-lg md:text-xl'
          aria-label='Go to home'
        >
          animatrix
        </Link>
        <Link
          to='/series'
          className='flex h-full items-center rounded-lg px-1.5 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground sm:px-3 sm:text-base'
          aria-label='Go to series list'
        >
          Series
        </Link>
      </nav>
      <div className='flex h-[42px] min-w-0 max-w-sm flex-1 items-center gap-2 sm:w-1/3 sm:flex-none'>
        <Search />
        <button
          type='button'
          className='h-full rounded border border-border bg-card/70 px-3 py-1 text-sm text-foreground transition-colors hover:bg-card hover:text-primary'
          onClick={onToggleTheme}
          aria-label='Toggle light and dark theme'
        >
          <span className='dark:hidden'>Dark</span>
          <span className='hidden dark:inline'>Light</span>
        </button>
      </div>
    </header>
  )
}
