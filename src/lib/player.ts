import { useSyncExternalStore } from 'react'

const KEY = 'raid-player-token'
const listeners = new Set<() => void>()

export function getToken(): string | null {
  return localStorage.getItem(KEY)
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(KEY, token)
  else localStorage.removeItem(KEY)
  listeners.forEach((l) => l())
}

export function usePlayerToken(): string | null {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    getToken,
  )
}
