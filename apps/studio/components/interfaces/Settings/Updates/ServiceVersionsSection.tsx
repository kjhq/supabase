import type { ReactNode } from 'react'
import { Badge, Button, Card, CardContent, Tooltip, TooltipContent, TooltipTrigger } from 'ui'
import { Admonition } from 'ui-patterns/Admonition'
import {
  PageSection,
  PageSectionContent,
  PageSectionDescription,
  PageSectionMeta,
  PageSectionSummary,
  PageSectionTitle,
} from 'ui-patterns/PageSection'
import { ShimmeringLoader } from 'ui-patterns/ShimmeringLoader'

import { ProjectUpgradeAlert } from '../General/Infrastructure/ProjectUpgradeAlert'
import {
  ReadReplicasWarning,
  ValidationErrorsWarning,
  ValidationWarningsAdmonition,
} from '../Infrastructure/UpgradeWarnings'
import { ProjectUpgradeNotice } from './ProjectUpgradeNotice'
import { hasNewerProjectImage } from './ServiceVersions.utils'
import { AlertError } from '@/components/ui/AlertError'
import { InlineLink } from '@/components/ui/InlineLink'
import { useProjectUpgradeEligibilityQuery } from '@/data/config/project-upgrade-eligibility-query'
import { useProjectServiceVersionsQuery } from '@/data/projects/project-service-versions'
import { useReadReplicasQuery } from '@/data/read-replicas/replicas-query'
import { useIsFeatureEnabled } from '@/hooks/misc/useIsFeatureEnabled'
import {
  useIsAwsK8sCloudProvider,
  useIsOrioleDb,
  useSelectedProjectQuery,
} from '@/hooks/misc/useSelectedProject'
import { DOCS_URL, PROJECT_STATUS } from '@/lib/constants'
import { useProjectUpdatesPreview } from '@/state/project-updates-preview'

const PREVIEW_TARGET_VERSION = '17.12.0.010'
const PREVIEW_INSTALLED_VERSIONS = {
  gotrue: '2.180.0',
  postgrest: '12.2.8',
  postgres: '17.10.1.030',
}

export const ServiceVersionsSection = ({ projectRef }: { projectRef: string }) => {
  const scenario = useProjectUpdatesPreview(projectRef)
  const isPreview = scenario !== 'live'
  const { data: project } = useSelectedProjectQuery()
  const isAwsK8s = useIsAwsK8sCloudProvider()
  const isOrioleDb = useIsOrioleDb()
  const isActive = project?.status === PROJECT_STATUS.ACTIVE_HEALTHY
  const isPaused = !isPreview && project?.status === PROJECT_STATUS.INACTIVE

  const { projectAuthAll: authEnabled, projectSettingsDatabaseUpgrades: showDatabaseUpgrades } =
    useIsFeatureEnabled(['project_auth:all', 'project_settings:database_upgrades'])

  const upgrade = useProjectUpgradeEligibilityQuery({ projectRef }, { enabled: !isPreview })
  const versions = useProjectServiceVersionsQuery(
    { projectRef },
    { enabled: !isPreview && !!project && !isPaused }
  )
  const {
    data: databases,
    isPending: isLoadingReplicas,
    isError: isReplicaCheckError,
  } = useReadReplicasQuery(
    { projectRef },
    {
      enabled:
        !isPreview && showDatabaseUpgrades && isActive && !!upgrade.data?.eligible && !isAwsK8s,
    }
  )

  const isLoadingVersions = !isPreview && versions.isPending
  const isShowingVersions = isPreview || versions.isSuccess
  const installed = isPreview ? PREVIEW_INSTALLED_VERSIONS : versions.data
  const previewPgVersion =
    scenario === 'current' ? PREVIEW_TARGET_VERSION : PREVIEW_INSTALLED_VERSIONS.postgres
  const eligibility = isPreview ? undefined : upgrade.data
  const { current_app_version, current_app_version_release_channel, latest_app_version } =
    eligibility ?? {}
  const currentPgVersion = current_app_version
    ?.split('supabase-postgres-')[1]
    ?.replace('-orioledb', '')
  const latestPgVersion =
    latest_app_version?.split('supabase-postgres-')[1] ?? latest_app_version ?? ''
  const hasNewerImage = hasNewerProjectImage(eligibility)
  const releaseChannel =
    current_app_version_release_channel &&
    !['ga', 'withdrawn'].includes(current_app_version_release_channel)
      ? current_app_version_release_channel
      : undefined

  const validationErrors = eligibility?.validation_errors ?? []
  const warnings = eligibility?.warnings ?? []
  const canReviewUpgrade = eligibility?.eligible && !isAwsK8s
  const hasReadReplicas = (databases?.length ?? 0) > 1
  const isOnLatestVersion =
    !isPreview &&
    isActive &&
    upgrade.isSuccess &&
    !!current_app_version &&
    current_app_version === latest_app_version &&
    !eligibility?.eligible &&
    validationErrors.length === 0 &&
    warnings.length === 0

  return (
    <>
      {isPreview && scenario !== 'current' && (
        <div className="flex flex-col gap-3 pt-6">
          {scenario === 'blocked' && (
            <ValidationErrorsWarning
              targetPgVersion={PREVIEW_TARGET_VERSION}
              validationErrors={[
                { type: 'unsupported_extension', extension_name: 'example_legacy' },
              ]}
            />
          )}
          {scenario !== 'blocked' && (
            <ProjectUpgradeNotice
              latestPgVersion={PREVIEW_TARGET_VERSION}
              actions={
                <Button variant="primary" disabled>
                  Upgrade project
                </Button>
              }
            />
          )}
        </div>
      )}
      {!isPreview && showDatabaseUpgrades && isActive && (
        <div className="flex flex-col gap-3 pt-6 empty:hidden">
          {upgrade.isError && (
            <AlertError
              error={upgrade.error}
              projectRef={projectRef}
              subject="Failed to check for project upgrades"
            />
          )}
          {upgrade.isSuccess && (
            <>
              {canReviewUpgrade && isReplicaCheckError && (
                <Admonition type="note" title="Unable to verify read replicas" />
              )}
              {canReviewUpgrade &&
                !isLoadingReplicas &&
                !isReplicaCheckError &&
                (hasReadReplicas ? (
                  <ReadReplicasWarning latestPgVersion={latestPgVersion} />
                ) : (
                  <ProjectUpgradeAlert />
                ))}
              {!eligibility?.eligible && validationErrors.length > 0 && (
                <ValidationErrorsWarning
                  targetPgVersion={hasNewerImage ? latestPgVersion : undefined}
                  validationErrors={validationErrors}
                />
              )}
              {!canReviewUpgrade && validationErrors.length === 0 && hasNewerImage && (
                <Admonition
                  type="note"
                  title="A newer project image is available"
                  description="A manual upgrade is currently unavailable for this project."
                />
              )}
              {!eligibility?.eligible &&
                validationErrors.length === 0 &&
                (!current_app_version || !latest_app_version) && (
                  <Admonition type="note" title="Unable to check for project upgrades" />
                )}
              {warnings.length > 0 && <ValidationWarningsAdmonition warnings={warnings} />}
            </>
          )}
        </div>
      )}
      <PageSection>
        <PageSectionMeta>
          <PageSectionSummary>
            <PageSectionTitle>Installed</PageSectionTitle>
            <PageSectionDescription>Current service versions.</PageSectionDescription>
          </PageSectionSummary>
        </PageSectionMeta>
        <PageSectionContent>
          {isPaused ? (
            <Admonition
              type="note"
              title="Service versions cannot be retrieved while project is paused"
              description="Restoring the project will update Postgres to the newest version"
            />
          ) : (
            <>
              {!isPreview && versions.isError && (
                <AlertError
                  error={versions.error}
                  projectRef={projectRef}
                  subject="Failed to retrieve versions"
                />
              )}
              {(isLoadingVersions || isShowingVersions) && (
                <Card>
                  <CardContent>
                    <dl
                      aria-busy={isLoadingVersions}
                      className="flex flex-col divide-y divide-border"
                    >
                      {authEnabled && (
                        <VersionRow
                          label="Auth"
                          version={installed?.gotrue}
                          isLoading={isLoadingVersions}
                        />
                      )}
                      <VersionRow
                        label="PostgREST"
                        version={installed?.postgrest}
                        isLoading={isLoadingVersions}
                      />
                      <VersionRow
                        label="Postgres"
                        version={
                          isPreview
                            ? previewPgVersion
                            : currentPgVersion || versions.data?.['supabase-postgres']
                        }
                        isLoading={isLoadingVersions}
                      >
                        {releaseChannel && (
                          <Tooltip>
                            <TooltipTrigger>
                              <Badge variant="warning">{releaseChannel}</Badge>
                            </TooltipTrigger>
                            <TooltipContent>
                              This project uses a {releaseChannel} database version release
                            </TooltipContent>
                          </Tooltip>
                        )}
                        {!isPreview && isOrioleDb && <Badge variant="default">OrioleDB</Badge>}
                        {showDatabaseUpgrades && !isAwsK8s && isOnLatestVersion && (
                          <Tooltip>
                            <TooltipTrigger>
                              <Badge variant="success">Latest</Badge>
                            </TooltipTrigger>
                            <TooltipContent>
                              This project is already on the latest version of Postgres that
                              Supabase supports
                            </TooltipContent>
                          </Tooltip>
                        )}
                      </VersionRow>
                    </dl>
                    {versions.isSuccess &&
                      showDatabaseUpgrades &&
                      !isAwsK8s &&
                      isOnLatestVersion && (
                        <p className="mt-3 text-sm text-foreground-light">
                          Updates will appear here when available.{' '}
                          <InlineLink href={`${DOCS_URL}/guides/platform/upgrading`}>
                            Learn more
                          </InlineLink>
                        </p>
                      )}
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </PageSectionContent>
      </PageSection>
    </>
  )
}

function VersionRow({
  label,
  version,
  isLoading,
  children,
}: {
  label: string
  version?: string | null
  isLoading: boolean
  children?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
      <dt className="text-sm">{label}</dt>
      <dd className="flex flex-wrap items-center gap-2 text-sm text-foreground-light">
        {isLoading ? (
          <ShimmeringLoader className="h-4 w-16 py-0" />
        ) : (
          <>
            <span>{version || 'Unavailable'}</span>
            {children}
          </>
        )}
      </dd>
    </div>
  )
}
