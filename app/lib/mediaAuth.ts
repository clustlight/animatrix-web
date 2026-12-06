import { useEffect, useState, useSyncExternalStore } from 'react'
import { getApiBaseUrl } from './config'

const storageKey = 'animatrix.mediaAuth'
const sessionDuration = 8 * 60 * 60 * 1000
const rejectedMessage =
  'メディア削除トークンを確認できませんでした。現在のトークンで再認証してください。'
const expiredMessage = 'メディア管理の認証期限が切れました。再認証してください。'

type Session = { token: string; api: string; expiresAt: number }
export type MediaCredential = string | Session
type AuthState = { session: Session | null; notice: string }

const initialState: AuthState = { session: null, notice: '' }
let state = initialState
let initialized = false
let expiry: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()

export class MediaAuthenticationError extends Error {}

function publish(session: Session | null, notice = '') {
  state = { session, notice }
  clearTimeout(expiry)
  try {
    if (session) sessionStorage.setItem(storageKey, JSON.stringify(session))
    else sessionStorage.removeItem(storageKey)
  } catch {
    // Keep the current page usable when storage is unavailable.
  }
  if (session) {
    expiry = setTimeout(
      () => publish(null, expiredMessage),
      Math.max(0, session.expiresAt - Date.now())
    )
  }
  listeners.forEach(listener => listener())
}

function restore() {
  if (initialized) return
  initialized = true
  try {
    const saved = sessionStorage.getItem(storageKey)
    if (!saved) return
    const session = JSON.parse(saved) as Partial<Session> | null
    if (
      typeof session?.token === 'string' &&
      session.token &&
      typeof session.api === 'string' &&
      session.api &&
      typeof session.expiresAt === 'number' &&
      Number.isFinite(session.expiresAt) &&
      session.expiresAt > Date.now() &&
      session.expiresAt <= Date.now() + sessionDuration
    ) {
      publish({ token: session.token, api: session.api, expiresAt: session.expiresAt })
    } else {
      publish(null, expiredMessage)
    }
  } catch {
    publish(null)
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  restore()
  return () => {
    listeners.delete(listener)
  }
}

const getSnapshot = () => state
const getServerSnapshot = () => initialState

export function useMediaAuth() {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
  const [input, setInput] = useState('')
  useEffect(() => {
    setInput('')
  }, [snapshot])
  const credential = snapshot.session ?? input.trim()
  return { input, setInput, session: snapshot.session, credential, notice: snapshot.notice }
}

export function clearMediaAuth() {
  publish(null)
}

export async function fetchMedia(path: string, credential: MediaCredential, options?: RequestInit) {
  restore()
  const before = state
  const saved = typeof credential === 'string' ? null : credential
  const token = typeof credential === 'string' ? credential : credential.token
  const baseUrl = await getApiBaseUrl()
  const api = new URL(baseUrl || '/', window.location.origin).href
  if (saved && (state.session !== saved || saved.expiresAt <= Date.now() || saved.api !== api)) {
    const notice = saved.expiresAt <= Date.now() ? expiredMessage : rejectedMessage
    if (state.session === saved) publish(null, notice)
    throw new MediaAuthenticationError(notice)
  }

  const headers = new Headers(options?.headers)
  headers.set('Authorization', 'Bearer ' + token)
  const response = await fetch(baseUrl + path, { ...options, headers })
  if (response.status === 401) {
    if (state === before && !options?.signal?.aborted) {
      publish(null, rejectedMessage)
    }
    throw new MediaAuthenticationError(rejectedMessage)
  }
  if (response.ok && !saved && state === before && !options?.signal?.aborted) {
    publish({ token, api, expiresAt: Date.now() + sessionDuration })
  }
  return response
}
