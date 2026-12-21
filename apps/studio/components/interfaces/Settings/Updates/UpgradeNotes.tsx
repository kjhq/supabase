import { COLLATION_DOCS_URL } from '@/components/interfaces/Database/Collation/Collation.constants'
import { useIsCollationUpgradeUxEnabled } from '@/components/interfaces/Database/Collation/useIsCollationUpgradeUxEnabled'
import { InlineLink } from '@/components/ui/InlineLink'
import type { ProjectUpgradeEligibilityWarning } from '@/data/config/project-upgrade-eligibility-query'
import { DOCS_URL } from '@/lib/constants'

const COLLATION_WARNING_TITLE = 'Text sorting rules will change'
const COLLATION_WARNING_DESCRIPTION =
  'This upgrade changes how Postgres sorts and compares text (collation). Supabase will try to rebuild affected indexes automatically. If some indexes still need attention, review them in General settings after the upgrade.'

function getWarningNotice(
  warning: ProjectUpgradeEligibilityWarning,
  isCollationUxEnabled: boolean
) {
  const upgradeGuide = `${DOCS_URL}/guides/platform/upgrading`

  switch (warning.type) {
    case 'pg_graphql_introspection_change':
      return {
        title: 'GraphQL introspection will be disabled by default after upgrade',
        description: (
          <>
            After upgrading, queries to <code>__schema</code> and <code>__type</code> will return an
            error unless introspection is explicitly re-enabled on the schema. Regular data queries
            are not affected.
          </>
        ),
        href: `${upgradeGuide}#upgrading-to-pg_graphql-160`,
      }
    case 'ltree_reindex_required':
      return {
        title: 'ltree indexes must be reindexed after this upgrade',
        description: (
          <>
            After upgrading, ltree indexes on this database can return incomplete results until they
            are rebuilt. Run <code>REINDEX INDEX CONCURRENTLY</code> on the affected indexes to
            rebuild them without downtime.
          </>
        ),
        href: `${upgradeGuide}#ltree-indexes-require-reindexing-after-upgrade`,
      }
    case 'operator_estimator_gate':
      return {
        title: 'Custom operators may need attention after this upgrade',
        description:
          'After upgrading, recreating an operator that references a non-built-in selectivity estimator (for example during a restore or branch) requires superuser and may fail. Most projects are not affected.',
        href: `${upgradeGuide}#custom-operator-selectivity-estimators`,
      }
    case 'btree_gist_nan_reindex':
      return {
        title: 'btree_gist indexes on float columns must be reindexed after this upgrade',
        description: (
          <>
            After upgrading, btree_gist indexes on float columns can return wrong results for rows
            containing NaN until they are rebuilt. If those columns may contain NaN values, run{' '}
            <code>REINDEX INDEX CONCURRENTLY</code> on the affected indexes to rebuild them without
            downtime.
          </>
        ),
        href: `${upgradeGuide}#btree_gist-indexes-on-float-columns-require-reindexing-after-upgrade`,
      }
    case 'collation_reindex_required':
      if (isCollationUxEnabled) {
        return {
          title: COLLATION_WARNING_TITLE,
          description: COLLATION_WARNING_DESCRIPTION,
          href: COLLATION_DOCS_URL,
        }
      }
      return undefined
  }

  // The API can return warning types this bundle does not recognise yet.
  return {
    title: 'Review the upgrade notes before upgrading',
    description: 'This upgrade may affect your project. Review the notes before continuing.',
    href: `${upgradeGuide}#specific-upgrade-notes`,
  }
}

export const UpgradeNotes = ({
  warnings,
}: {
  warnings: readonly ProjectUpgradeEligibilityWarning[]
}) => {
  const isCollationUxEnabled = useIsCollationUpgradeUxEnabled()
  const notices = new Map<string, NonNullable<ReturnType<typeof getWarningNotice>>>()

  for (const warning of warnings) {
    const notice = getWarningNotice(warning, isCollationUxEnabled)
    if (notice) notices.set(notice.href, notice)
  }

  if (notices.size === 0) return null

  return (
    <section aria-label="Upgrade notes" className="flex flex-col gap-4">
      {Array.from(notices.values(), ({ title, description, href }) => (
        <div key={href} className="flex flex-col gap-1">
          <h3 className="text-sm font-medium">{title}</h3>
          <p className="text-sm text-foreground-light">
            {description} <InlineLink href={href}>Learn more</InlineLink>
          </p>
        </div>
      ))}
    </section>
  )
}
