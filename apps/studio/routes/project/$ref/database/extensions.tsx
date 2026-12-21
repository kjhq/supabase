import { createFileRoute } from '@tanstack/react-router'
import { IS_PLATFORM } from 'common'
import { PageContainer } from 'ui-patterns/PageContainer'
import {
  PageHeader,
  PageHeaderAside,
  PageHeaderDescription,
  PageHeaderMeta,
  PageHeaderSummary,
  PageHeaderTitle,
} from 'ui-patterns/PageHeader'
import { PageSection, PageSectionContent } from 'ui-patterns/PageSection'

import { Extensions } from '@/components/interfaces/Database/Extensions/Extensions'
import { ExtensionUpdatesPreview } from '@/components/interfaces/Database/Extensions/ExtensionUpdatesPreview'
import { ProjectUpgradeAdmonition } from '@/components/interfaces/Database/Extensions/ProjectUpgradeAdmonition'
import { DocsButton } from '@/components/ui/DocsButton'
import { NoPermission } from '@/components/ui/NoPermission'
import { FGA_PERMISSIONS, useAsyncCheckPermissionsV2 } from '@/hooks/misc/useCheckPermissionsV2'
import { DOCS_URL } from '@/lib/constants'
import { useProjectUpdatesPreview } from '@/state/project-updates-preview'

export const Route = createFileRoute('/project/$ref/database/extensions')({
  component: DatabaseExtensions,
  staticData: {
    databaseLayoutTitle: 'Extensions',
  },
})

const EXTENSION_COUNTS = { 'one-extension': 1, 'two-extensions': 2, 'four-extensions': 4 }

function DatabaseExtensions() {
  const { ref } = Route.useParams()
  const scenario = useProjectUpdatesPreview(ref)
  const previewCount =
    scenario === 'one-extension' || scenario === 'two-extensions' || scenario === 'four-extensions'
      ? EXTENSION_COUNTS[scenario]
      : 0
  const { can: canReadExtensions, isSuccess: isPermissionsLoaded } = useAsyncCheckPermissionsV2(
    FGA_PERMISSIONS.PROJECT.DATABASE_READ
  )

  if (isPermissionsLoaded && !canReadExtensions) {
    return <NoPermission isFullPage resourceText="view database extensions" />
  }

  return (
    <>
      <PageHeader size="default">
        <PageHeaderMeta>
          <PageHeaderSummary>
            <PageHeaderTitle>Database Extensions</PageHeaderTitle>
            <PageHeaderDescription>
              Manage what extensions are installed in your database
            </PageHeaderDescription>
          </PageHeaderSummary>
          <PageHeaderAside>
            <DocsButton href={`${DOCS_URL}/guides/database/extensions`} />
          </PageHeaderAside>
        </PageHeaderMeta>
      </PageHeader>
      <PageContainer size="default">
        <PageSection>
          <PageSectionContent className="flex flex-col gap-4">
            {IS_PLATFORM &&
              canReadExtensions &&
              (previewCount > 0 ? (
                <ExtensionUpdatesPreview projectRef={ref} count={previewCount} />
              ) : (
                <ProjectUpgradeAdmonition projectRef={ref} />
              ))}
            <Extensions />
          </PageSectionContent>
        </PageSection>
      </PageContainer>
    </>
  )
}
