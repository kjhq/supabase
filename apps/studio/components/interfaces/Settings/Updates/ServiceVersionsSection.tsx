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
import { GenericSkeletonLoader, ShimmeringLoader } from 'ui-patterns/ShimmeringLoader'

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
  const isActive = project?.status === PROJECT_STATUS.ACTIVE_HEALTHY
  const isInactive = project?.status === PROJECT_STATUS.INACTIVE

  const { projectAuthAll: authEnabled, projectSettingsDatabaseUpgrades: showDatabaseUpgrades } =
    useIsFeatureEnabled([
      'project_auth:all',
      'project_settings:database_upgrades',
      'database:replication',
    ])

  const {
    data,
    error,
    isPending: isLoadingUpgradeEligibility,
    isError: isErrorUpgradeEligibility,
    isSuccess: isSuccessUpgradeEligibility,
  } = useProjectUpgradeEligibilityQuery({
    projectRef,
  })

  const {
    data: serviceVersions,
    error: serviceVersionsError,
    isPending: isLoadingServiceVersions,
    isError: isErrorServiceVersions,
    isSuccess: isSuccessServiceVersions,
  } = useProjectServiceVersionsQuery({ projectRef }, { enabled: !!project && !isInactive })

  const {
    data: databases,
    isSuccess: isSuccessReplicas,
    isFetching: isFetchingReplicas,
    isError: isReplicaCheckError,
    error: replicaCheckError,
  } = useReadReplicasQuery(
    { projectRef },
    { enabled: showDatabaseUpgrades && isActive && !!data?.eligible && !isAwsK8s }
  )
  const { current_app_version, current_app_version_release_channel, latest_app_version } =
    data || {}

  const isOnLatestVersion =
    isActive &&
    isSuccessUpgradeEligibility &&
    !!current_app_version &&
    current_app_version === latest_app_version &&
    !data?.eligible &&
    (data?.validation_errors ?? []).length === 0 &&
    (data?.warnings ?? []).length === 0
  const hasNewerImage = hasNewerProjectImage(data)
  const currentPgVersion = (current_app_version ?? '')
    .split('supabase-postgres-')[1]
    ?.replace('-orioledb', '')
  const isVisibleReleaseChannel =
    current_app_version_release_channel &&
    !['ga', 'withdrawn'].includes(current_app_version_release_channel)
      ? current_app_version_release_channel
      : undefined
  const isOrioleDb = useIsOrioleDb()
  const latestPgVersion =
    latest_app_version?.split('supabase-postgres-')[1] ?? latest_app_version ?? ''

  const hasReadReplicas = (databases ?? []).length > 1

  const hasUpgradeAlertOrWarning =
    !!data?.eligible ||
    (data?.validation_errors ?? []).length > 0 ||
    (data?.warnings ?? []).length > 0
  const canShowLatestVersionHint =
    isOnLatestVersion && showDatabaseUpgrades && !isAwsK8s && !hasUpgradeAlertOrWarning

  return (
    <PageSection id="service-versions">
      <PageSectionMeta>
        <PageSectionSummary>
          <PageSectionTitle>Installed</PageSectionTitle>
          <PageSectionDescription>Current service versions.</PageSectionDescription>
        </PageSectionSummary>
      </PageSectionMeta>
      <PageSectionContent>
        <Card>
          <CardContent className="flex flex-col gap-6">
            {isInactive ? (
              <Admonition
                type="note"
                showIcon={false}
                title="Service versions cannot be retrieved while project is paused"
                description="Restoring the project will update Postgres to the newest version"
              />
            ) : (
              <>
                {isLoadingUpgradeEligibility && <GenericSkeletonLoader />}
                {isErrorUpgradeEligibility && (
                  <AlertError error={error} subject="Failed to retrieve Postgres version" />
                )}
                {isSuccessUpgradeEligibility && (
                  <>
                    {isErrorServiceVersions && (
                      <AlertError
                        error={serviceVersionsError}
                        subject="Failed to retrieve versions"
                      />
                    )}
                    {(isLoadingServiceVersions || isSuccessServiceVersions) && (
                      <>
                        <dl
                          aria-busy={isLoadingServiceVersions}
                          className="flex flex-col divide-y divide-border"
                        >
                          {authEnabled && (
                            <VersionRow
                              label="Auth"
                              version={serviceVersions?.gotrue}
                              isLoading={isLoadingServiceVersions}
                            />
                          )}
                          <VersionRow
                            label="PostgREST"
                            version={serviceVersions?.postgrest}
                            isLoading={isLoadingServiceVersions}
                          />
                          <VersionRow
                            label="Postgres"
                            version={currentPgVersion || serviceVersions?.['supabase-postgres']}
                            isLoading={isLoadingServiceVersions}
                          >
                            {isVisibleReleaseChannel && (
                              <Tooltip>
                                <TooltipTrigger>
                                  <Badge variant="warning">{isVisibleReleaseChannel}</Badge>
                                </TooltipTrigger>
                                <TooltipContent>
                                  This project uses a {isVisibleReleaseChannel} database version
                                  release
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
                        {isSuccessServiceVersions &&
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
                      </>
                    )}

                    {showDatabaseUpgrades &&
                    isActive &&
                    data?.eligible &&
                    !isAwsK8s &&
                    isSuccessReplicas &&
                    !isFetchingReplicas ? (
                      hasReadReplicas ? (
                        <ReadReplicasWarning latestPgVersion={latestPgVersion} />
                      ) : (
                        <ProjectUpgradeAlert />
                      )
                    ) : null}

                    {showDatabaseUpgrades &&
                      isActive &&
                      data?.eligible &&
                      !isAwsK8s &&
                      isReplicaCheckError && (
                        <AlertError
                          error={replicaCheckError}
                          projectRef={projectRef}
                          subject="Failed to check read replicas"
                          showInstructions={false}
                          showErrorPrefix={false}
                        />
                      )}
                    {showDatabaseUpgrades &&
                      isActive &&
                      data &&
                      (!data.eligible || isAwsK8s) &&
                      data.validation_errors.length === 0 &&
                      hasNewerImage && (
                        <Admonition
                          type="note"
                          layout="responsive"
                          title="A newer version of Postgres is available"
                          description={`This project cannot be upgraded from the dashboard. Contact support for help moving to Postgres ${latestPgVersion}.`}
                          actions={
                            <Button asChild>
                              <SupportLink
                                queryParams={{ projectRef, subject: 'Help upgrading Postgres' }}
                              >
                                Contact support
                              </SupportLink>
                            </Button>
                          }
                        />
                      )}
                    {showDatabaseUpgrades &&
                      isActive &&
                      data &&
                      !data.eligible &&
                      data.validation_errors.length === 0 &&
                      (!current_app_version || !latest_app_version) && (
                        <Admonition
                          type="note"
                          title="Unable to check for project upgrades"
                          description="Refresh the page to check again."
                        />
                      )}

                    {showDatabaseUpgrades && data && !data.eligible && (
                      <ValidationErrorsWarning
                        targetPgVersion={hasNewerImage ? latestPgVersion : undefined}
                        validationErrors={data.validation_errors}
                      />
                    )}
                  </>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </PageSectionContent>
    </PageSection>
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
