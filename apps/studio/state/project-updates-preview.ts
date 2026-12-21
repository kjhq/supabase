import { useSyncExternalStore } from 'react'

import { IS_PLATFORM } from '@/lib/constants'

export const PROJECT_UPDATES_PREVIEW_OPTIONS = [
  { value: 'live', label: 'Live project' },
  { value: 'current', label: 'No upgrade available' },
  { value: 'available', label: 'Upgrade available' },
  { value: 'blocked', label: 'Upgrade blocked' },
  { value: 'one-extension', label: '1 extension update' },
  { value: 'two-extensions', label: '2 extension updates' },
  { value: 'four-extensions', label: '4 extension updates' },
] as const

type Scenario = (typeof PROJECT_UPDATES_PREVIEW_OPTIONS)[number]['value']

const env = process.env.NEXT_PUBLIC_ENVIRONMENT
const isEnabled = IS_PLATFORM && (env === 'local' || env === 'staging')
const overrides = new Map<string, Scenario>()
const listeners = new Set<() => void>()
const getServerScenario = () => 'live' as const

function subscribe(listener: () => void) {
  if (!isEnabled) return () => {}
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useProjectUpdatesPreview(projectRef?: string) {
  return useSyncExternalStore<Scenario>(
    subscribe,
    () => (isEnabled && projectRef ? (overrides.get(projectRef) ?? 'live') : 'live'),
    getServerScenario
  )
}

export function setProjectUpdatesPreview(projectRef: string, scenario: Scenario) {
  if (!isEnabled) return
  if (scenario === 'live') overrides.delete(projectRef)
  else overrides.set(projectRef, scenario)
  listeners.forEach((listener) => listener())
}
