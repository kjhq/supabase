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
import { ReadReplicasWarning, ValidationErrorsWarning } from '../Infrastructure/UpgradeWarnings'
import { hasNewerProjectImage } from './ServiceVersions.utils'
import { SupportLink } from '@/components/interfaces/Support/SupportLink'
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

export const ServiceVersionsSection = ({ projectRef }: { projectRef: string }) => {
  const { data: project } = useSelectedProjectQuery()
  const isAwsK8s = useIsAwsK8sCloudProvider()
  const isOrioleDb = useIsOrioleDb()
  const isActive = project?.status === PROJECT_STATUS.ACTIVE_HEALTHY
  const isPaused = project?.status === PROJECT_STATUS.INACTIVE

  const { projectAuthAll: authEnabled, projectSettingsDatabaseUpgrades: showDatabaseUpgrades } =
    useIsFeatureEnabled(['project_auth:all', 'project_settings:database_upgrades'])

  const upgrade = useProjectUpgradeEligibilityQuery({ projectRef })
  const versions = useProjectServiceVersionsQuery(
    { projectRef },
    { enabled: !!project && !isPaused }
  )
  const {
    data: databases,
    isPending: isLoadingReplicas,
    isError: isReplicaCheckError,
    error: replicaCheckError,
  } = useReadReplicasQuery(
    { projectRef },
    {
      enabled: showDatabaseUpgrades && isActive && !!upgrade.data?.eligible && !isAwsK8s,
    }
  )

  const eligibility = upgrade.data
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
    isActive &&
    upgrade.isSuccess &&
    !!current_app_version &&
    current_app_version === latest_app_version &&
    !eligibility?.eligible &&
    validationErrors.length === 0 &&
    warnings.length === 0

  return (
    <>
      {showDatabaseUpgrades && isActive && (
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
                <AlertError
                  error={replicaCheckError}
                  projectRef={projectRef}
                  subject="Failed to check read replicas"
                />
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
                  layout="responsive"
                  title="Postgres upgrade unavailable"
                  description={`Postgres ${latestPgVersion} is available. This project cannot be upgraded from the dashboard.`}
                  actions={
                    <Button asChild variant="primary">
                      <SupportLink queryParams={{ projectRef, subject: 'Help upgrading Postgres' }}>
                        Contact support
                      </SupportLink>
                    </Button>
                  }
                />
              )}
              {!eligibility?.eligible &&
                validationErrors.length === 0 &&
                (!current_app_version || !latest_app_version) && (
                  <Admonition type="note" title="Unable to check for project upgrades" />
                )}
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
              {versions.isError && (
                <AlertError
                  error={versions.error}
                  projectRef={projectRef}
                  subject="Failed to retrieve versions"
                />
              )}
              {(versions.isPending || versions.isSuccess) && (
                <Card>
                  <CardContent>
                    <dl
                      aria-busy={versions.isPending}
                      className="flex flex-col divide-y divide-border"
                    >
                      {authEnabled && (
                        <VersionRow
                          label="Auth"
                          version={versions.data?.gotrue}
                          isLoading={versions.isPending}
                        />
                      )}
                      <VersionRow
                        label="PostgREST"
                        version={versions.data?.postgrest}
                        isLoading={versions.isPending}
                      />
                      <VersionRow
                        label="Postgres"
                        version={currentPgVersion || versions.data?.['supabase-postgres']}
                        isLoading={versions.isPending}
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
                        {isOrioleDb && <Badge variant="default">OrioleDB</Badge>}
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
