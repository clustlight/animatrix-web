import { useEffect, useId, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { useNavigate } from 'react-router'
import { getApiBaseUrl } from '../../lib/config'
import {
  getBroadcastPath,
  getBroadcastSearchPeriod,
  getBroadcastTitle
} from '../../lib/broadcastPeriod'

type Suggestion = {
  title: string
  to: string
  thumbnailUrl?: string
  matchedTitle?: string
}

type SeriesSuggestion = {
  series_id: string
  title: string
  thumbnail_url: string
  matched_title?: string
}

export function Search() {
  const navigate = useNavigate()
  const listId = useId()
  const [value, setValue] = useState('')
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [composing, setComposing] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const [results, setResults] = useState<{ query: string; items: Suggestion[] }>()
  const query = value.trim()
  const period = getBroadcastSearchPeriod(query)
  const canSuggest = !composing && Array.from(query).length >= 2
  const shouldFetch = showSuggestions && canSuggest && !period

  useEffect(() => {
    if (!shouldFetch) return
    const request = new AbortController()
    const { signal } = request
    const timer = window.setTimeout(async () => {
      try {
        const api = await getApiBaseUrl()
        const params = new URLSearchParams({ q: query })
        const response = await fetch(`${api}/v1/search/suggestions?${params}`, { signal })
        const matches: SeriesSuggestion[] = response.ok ? await response.json() : []
        if (!signal.aborted) {
          setResults({
            query,
            items: matches.map(match => ({
              title: match.title,
              to: `/series/${encodeURIComponent(match.series_id)}`,
              thumbnailUrl: match.thumbnail_url,
              matchedTitle: match.matched_title
            }))
          })
          setActiveIndex(-1)
        }
      } catch {
        if (!signal.aborted) {
          setResults({ query, items: [] })
          setActiveIndex(-1)
        }
      }
    }, 250)
    return () => {
      window.clearTimeout(timer)
      request.abort()
    }
  }, [query, shouldFetch])

  const suggestions: Suggestion[] = canSuggest
    ? period
      ? [
          {
            title: getBroadcastTitle(period.year, period.quarter),
            to: getBroadcastPath(period.year, period.quarter)
          }
        ]
      : results?.query === query
        ? results.items
        : []
    : []
  const expanded = showSuggestions && suggestions.length > 0

  useEffect(() => {
    if (activeIndex >= 0) {
      document.getElementById(`${listId}-${activeIndex}`)?.scrollIntoView({ block: 'nearest' })
    }
  }, [activeIndex, listId])

  function closeSuggestions() {
    setShowSuggestions(false)
    setActiveIndex(-1)
  }

  function selectSuggestion(suggestion: Suggestion) {
    closeSuggestions()
    navigate(suggestion.to)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (composing || event.nativeEvent.isComposing || event.keyCode === 229) return

    if (event.key === 'Escape' && showSuggestions) {
      if (expanded) event.preventDefault()
      closeSuggestions()
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      setShowSuggestions(true)
      if (suggestions.length === 0) return
      event.preventDefault()
      setActiveIndex(index =>
        event.key === 'ArrowDown'
          ? Math.min(index + 1, suggestions.length - 1)
          : index < 0
            ? suggestions.length - 1
            : Math.max(index - 1, -1)
      )
    } else if (event.key === 'Enter' && query) {
      event.preventDefault()
      const selected = expanded ? suggestions[activeIndex] : undefined
      if (selected) selectSuggestion(selected)
      else {
        closeSuggestions()
        navigate(`/search?${new URLSearchParams({ q: query })}`)
      }
    }
  }

  return (
    <div className='relative min-w-0 flex-1'>
      <input
        type='text'
        role='combobox'
        aria-label='Search'
        placeholder='Search'
        aria-autocomplete='list'
        aria-expanded={expanded}
        aria-controls={expanded ? listId : undefined}
        aria-activedescendant={
          expanded && suggestions[activeIndex] ? `${listId}-${activeIndex}` : undefined
        }
        autoComplete='off'
        enterKeyHint='search'
        value={value}
        onFocus={() => setShowSuggestions(true)}
        onBlur={closeSuggestions}
        onCompositionStart={() => {
          setComposing(true)
          setActiveIndex(-1)
        }}
        onCompositionEnd={() => setComposing(false)}
        onChange={event => {
          setValue(event.target.value)
          setShowSuggestions(true)
          setActiveIndex(-1)
        }}
        onKeyDown={handleKeyDown}
        className='w-full rounded border border-border bg-background px-2 py-1 text-sm focus:border-orange-400 focus:outline-none sm:px-3 sm:py-2 sm:text-base'
      />
      {expanded && (
        <ul
          id={listId}
          role='listbox'
          aria-label='検索候補'
          className='absolute top-full right-0 z-10 mt-2 max-h-[min(24rem,calc(100dvh-5rem))] w-full min-w-56 overflow-y-auto rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-lg'
        >
          {suggestions.map((suggestion, index) => (
            <li
              key={suggestion.to}
              id={`${listId}-${index}`}
              role='option'
              aria-selected={index === activeIndex}
              onMouseDown={event => event.preventDefault()}
              onClick={() => selectSuggestion(suggestion)}
              className='flex cursor-pointer items-center gap-2 rounded px-2 py-2 text-sm hover:bg-accent aria-selected:bg-accent'
            >
              {suggestion.thumbnailUrl && (
                <img
                  src={suggestion.thumbnailUrl}
                  alt=''
                  className='aspect-video w-10 shrink-0 rounded object-cover'
                />
              )}
              <div className='min-w-0'>
                <span className='block wrap-break-word'>{suggestion.title}</span>
                {suggestion.matchedTitle && suggestion.matchedTitle !== suggestion.title && (
                  <span className='block wrap-break-word text-xs text-muted-foreground'>
                    {suggestion.matchedTitle}
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
