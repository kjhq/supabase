import type { ProjectUpgradeEligibilityData } from '@/data/config/project-upgrade-eligibility-query'

export const getServiceVersionsPath = (projectRef?: string) =>
  `/project/${projectRef ?? '_'}/settings/updates`

export function hasNewerProjectImage(eligibility: ProjectUpgradeEligibilityData) {
  const { current_app_version, latest_app_version } = eligibility ?? {}
  return Boolean(
    current_app_version && latest_app_version && current_app_version !== latest_app_version
  )
}
