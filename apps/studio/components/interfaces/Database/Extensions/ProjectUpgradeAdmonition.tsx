import { Link } from '@tanstack/react-router'
import { Button } from 'ui'
import { Admonition } from 'ui-patterns/Admonition'

import { hasNewerProjectImage } from '@/components/interfaces/Settings/Updates/ServiceVersions.utils'
import { useProjectUpgradeEligibilityQuery } from '@/data/config/project-upgrade-eligibility-query'
import { useIsFeatureEnabled } from '@/hooks/misc/useIsFeatureEnabled'
import { useProjectUpdatesPreview } from '@/state/project-updates-preview'

export const ProjectUpgradeAdmonition = ({ projectRef }: { projectRef: string }) => {
  const scenario = useProjectUpdatesPreview(projectRef)
  const { projectSettingsDatabaseUpgrades } = useIsFeatureEnabled([
    'project_settings:database_upgrades',
  ])
  const { data, isSuccess } = useProjectUpgradeEligibilityQuery(
    { projectRef },
    { enabled: projectSettingsDatabaseUpgrades && scenario === 'live' }
  )
  const hasUpgrade =
    scenario === 'live'
      ? projectSettingsDatabaseUpgrades && isSuccess && hasNewerProjectImage(data)
      : scenario === 'available' || scenario === 'blocked'

  if (!hasUpgrade) return null

  return (
    <Admonition
      type="note"
      layout="responsive"
      title="Project upgrade available"
      description="Check the new version and any steps you need to take before upgrading."
      actions={
        <Button asChild variant="primary">
          <Link to="/project/$ref/settings/updates" params={{ ref: projectRef }}>
            View upgrade
          </Link>
        </Button>
      }
    />
  )
}
