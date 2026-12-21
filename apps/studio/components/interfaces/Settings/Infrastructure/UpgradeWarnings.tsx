import { Link } from '@tanstack/react-router'
import { useParams } from 'common'
import { Button } from 'ui'
import { Admonition } from 'ui-patterns/Admonition'

import { COLLATION_DOCS_URL } from '@/components/interfaces/Database/Collation/Collation.constants'
import { useIsCollationUpgradeUxEnabled } from '@/components/interfaces/Database/Collation/useIsCollationUpgradeUxEnabled'
import { DynamicLink } from '@/components/ui/DynamicLink'
import { InlineLink } from '@/components/ui/InlineLink'
import {
  ProjectUpgradeEligibilityValidationError,
  ProjectUpgradeEligibilityWarning,
} from '@/data/config/project-upgrade-eligibility-query'
import { DOCS_URL } from '@/lib/constants'
import { pluralize } from '@/lib/helpers'

export const ReadReplicasWarning = ({ latestPgVersion }: { latestPgVersion: string }) => {
  const { ref } = useParams()

  return (
    <Admonition
      type="note"
      showIcon={false}
      title="A newer version of Postgres is available"
      description={`You will need to remove all read replicas prior to upgrading your Postgres version to the latest available (${latestPgVersion}).`}
      actions={
        <Button asChild>
          <Link to="/project/$ref/settings/infrastructure" params={{ ref: ref ?? '_' }}>
            Manage read replicas
          </Link>
        </Button>
      }
    />
  )
}

const getValidationErrorTitle = (error: ProjectUpgradeEligibilityValidationError): string => {
  switch (error.type) {
    case 'objects_depending_on_pg_cron':
      return (error.dependents ?? []).join(', ') || 'Objects depending on pg_cron'
    case 'indexes_referencing_ll_to_earth':
      return `${error.schema_name}.${error.index_name}`
    case 'function_using_obsolete_lang':
      return `${error.schema_name}.${error.function_name}`
    case 'unsupported_extension':
      return error.extension_name
    case 'unsupported_fdw_handler':
      return error.fdw_name
    case 'unlogged_table_with_persistent_sequence':
      return `${error.schema_name}.${error.table_name}`
    case 'user_defined_objects_in_internal_schemas':
      return `${error.schema_name}.${error.obj_name}`
    case 'active_replication_slot':
      return error.slot_name
    case 'table_using_reg_type':
    case 'table_using_aclitem_type':
      return `${error.schema_name}.${error.table_name}`
    case 'project_hibernating':
      return 'Project is hibernating'
    case 'x86_architecture':
      return 'Project is running on x86 architecture'
  }
}

const getValidationErrorDescription = (error: ProjectUpgradeEligibilityValidationError): string => {
  switch (error.type) {
    case 'objects_depending_on_pg_cron':
      return 'Remove objects that depend on pg_cron'
    case 'indexes_referencing_ll_to_earth':
      return `Drop or recreate the index on table ${error.schema_name}.${error.table_name} that references ll_to_earth()`
    case 'function_using_obsolete_lang':
      return `Update the function to use a supported language instead of ${error.lang_name}`
    case 'unsupported_extension':
      return 'Remove the unsupported extension'
    case 'unsupported_fdw_handler':
      return `Update or remove the FDW using the obsolete handler ${error.fdw_handler_name}`
    case 'unlogged_table_with_persistent_sequence':
      return `Convert the sequence ${error.sequence_name} to unlogged or convert the table to logged`
    case 'user_defined_objects_in_internal_schemas':
      return `Move the ${error.obj_type} to your own schema`
    case 'active_replication_slot':
      return 'Drop the active replication slot'
    case 'table_using_reg_type':
    case 'table_using_aclitem_type':
      return `Change the type of column ${error.column_name}, which uses the unsupported type ${error.type_name}`
    case 'project_hibernating':
      return 'The project is currently hibernating and will wake on next supported request'
    case 'x86_architecture':
      return 'The project is running on x86 architecture and cannot be upgraded'
  }
}

const ValidationErrorItem = ({ error }: { error: ProjectUpgradeEligibilityValidationError }) => {
  const { ref: projectRef } = useParams()
  const title = getValidationErrorTitle(error)
  const description = getValidationErrorDescription(error)

  const getManageLink = (): string | null => {
    const encode = encodeURIComponent
    switch (error.type) {
      case 'function_using_obsolete_lang':
        return `/project/${projectRef}/database/functions?schema=${encode(error.schema_name)}&search=${encode(error.function_name)}`
      case 'unsupported_extension':
        return `/project/${projectRef}/database/extensions?filter=${encode(error.extension_name)}`
      case 'indexes_referencing_ll_to_earth':
        return `/project/${projectRef}/database/indexes?schema=${encode(error.schema_name)}&search=${encode(error.index_name)}`
      case 'table_using_reg_type':
      case 'table_using_aclitem_type':
      case 'unlogged_table_with_persistent_sequence':
        return `/project/${projectRef}/database/tables?schema=${encode(error.schema_name)}&search=${encode(error.table_name)}`
      case 'user_defined_objects_in_internal_schemas':
        if (error.obj_type === 'function') {
          return `/project/${projectRef}/database/functions?schema=${encode(error.schema_name)}&search=${encode(error.obj_name)}`
        }
        if (error.obj_type === 'table') {
          return `/project/${projectRef}/database/tables?schema=${encode(error.schema_name)}&search=${encode(error.obj_name)}`
        }
        return null
      case 'active_replication_slot':
        return null
      case 'unsupported_fdw_handler':
        return `/project/${projectRef}/integrations`
      case 'objects_depending_on_pg_cron':
        return null
      default:
        return null
    }
  }

  const manageLink = getManageLink()

  return (
    <li className="py-3 last:pb-0 flex flex-row gap-x-3 justify-between items-center">
      <div className="flex flex-col gap-y-0.5 flex-1 min-w-0">
        <p className="overflow-hidden text-ellipsis whitespace-nowrap min-w-0 text-sm font-normal text-foreground">
          {title}
        </p>
        <p className="text-foreground-lighter text-xs">{description}</p>
      </div>
      {manageLink && (
        <Button size="tiny" asChild>
          <DynamicLink href={manageLink}>Manage</DynamicLink>
        </Button>
      )}
    </li>
  )
}

const isEtlReplicationSlot = (error: ProjectUpgradeEligibilityValidationError) =>
  error.type === 'active_replication_slot' && error.slot_name.startsWith('supabase_etl_')

const isEtlApplySlot = (error: ProjectUpgradeEligibilityValidationError) =>
  error.type === 'active_replication_slot' && error.slot_name.startsWith('supabase_etl_apply')

const PipelinesValidationErrorItem = ({ pipelineCount }: { pipelineCount: number }) => {
  const { ref: projectRef } = useParams()
  const description =
    pipelineCount > 0
      ? `Stop all pipelines before upgrading (${pipelineCount} active ${pluralize(pipelineCount, 'pipeline')})`
      : 'Stop all pipelines before upgrading'

  return (
    <li className="py-3 last:pb-0 flex flex-row gap-x-3 justify-between items-center">
      <div className="flex flex-col gap-y-0.5 flex-1 min-w-0">
        <p className="text-sm font-normal text-foreground">Active pipelines must be stopped</p>
        <p className="text-foreground-light text-sm">{description}</p>
      </div>
      <Button size="tiny" asChild>
        <Link to="/project/$ref/database/pipelines" params={{ ref: projectRef ?? '_' }}>
          Manage
        </Link>
      </Button>
    </li>
  )
}

export const ValidationErrorsWarning = ({
  validationErrors,
  targetPgVersion,
}: {
  targetPgVersion?: string
  validationErrors: readonly ProjectUpgradeEligibilityValidationError[]
}) => {
  if (validationErrors.length === 0) return null

  // Pipelines create several replication slots; surface them as a single issue, counting
  // pipelines via their apply slot (one per pipeline)
  const hasEtlSlots = validationErrors.some(isEtlReplicationSlot)
  const pipelineCount = validationErrors.filter(isEtlApplySlot).length
  const otherErrors = validationErrors.filter((error) => !isEtlReplicationSlot(error))

  return (
    <Admonition
      type="warning"
      title={targetPgVersion ? 'Postgres upgrade available' : 'Project upgrade blocked'}
      description={
        <>
          {targetPgVersion
            ? `You can upgrade to Postgres ${targetPgVersion} once every issue below is resolved.`
            : 'Resolve every issue listed before you can upgrade.'}{' '}
          <InlineLink href={`${DOCS_URL}/guides/platform/upgrading`}>Learn more</InlineLink>
        </>
      }
    >
      <ul className="mt-3! flex flex-col divide-y divide-border-muted border-t border-border-muted pl-0! [&>li:first-child]:mt-0! [&>li]:before:hidden">
        {otherErrors.map((error, idx) => (
          <ValidationErrorItem key={`${error.type}-${idx}`} error={error} />
        ))}
        {hasEtlSlots && <PipelinesValidationErrorItem pipelineCount={pipelineCount} />}
      </ul>
    </Admonition>
  )
}

export const COLLATION_WARNING_TITLE = "Your database's collation will change with this upgrade"
export const COLLATION_WARNING_DESCRIPTION =
  'After the upgrade, Supabase will try to fix affected indexes automatically. If the automatic fix fails, or your database is too large to fix automatically, you will need to come back and reindex them yourself.'

function getWarningNotice(
  warning: ProjectUpgradeEligibilityWarning,
  isCollationUxEnabled: boolean
) {
  const upgradeGuide = `${DOCS_URL}/guides/platform/upgrading`

  switch (warning.type) {
    case 'pg_graphql_introspection_change':
      return {
        title: 'GraphQL introspection will be disabled by default after upgrade',
        description:
          'After upgrading, queries to `__schema` and `__type` will return an error unless introspection is explicitly re-enabled on the schema. Regular data queries are not affected.',
        href: `${upgradeGuide}#upgrading-to-pg_graphql-160`,
      }
    case 'ltree_reindex_required':
      return {
        title: 'ltree indexes must be reindexed after this upgrade',
        description:
          'After upgrading, ltree indexes on this database can return incomplete results until they are rebuilt. Run `REINDEX INDEX CONCURRENTLY` on the affected indexes to rebuild them without downtime.',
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
        description:
          'After upgrading, btree_gist indexes on float columns can return wrong results for rows containing NaN until they are rebuilt. If those columns may contain NaN values, run `REINDEX INDEX CONCURRENTLY` on the affected indexes to rebuild them without downtime.',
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
  }

  // The API can return warning types this bundle does not recognise yet.
  return undefined
}

export const ValidationWarningsAdmonition = ({
  warnings,
}: {
  warnings: readonly ProjectUpgradeEligibilityWarning[]
}) => {
  const isCollationUxEnabled = useIsCollationUpgradeUxEnabled()

  const notices = new Map<string, NonNullable<ReturnType<typeof getWarningNotice>>>()

  for (const warning of warnings) {
    const notice = getWarningNotice(warning, isCollationUxEnabled)
    if (notice) notices.set(warning.type, notice)
  }

  return Array.from(notices, ([type, { title, description, href }]) => (
    <Admonition
      key={type}
      type="default"
      layout="responsive"
      title={title}
      description={description}
      actions={
        <Button asChild>
          <a href={href} target="_blank" rel="noreferrer noopener">
            Read upgrade notes
          </a>
        </Button>
      }
    />
  ))
}
