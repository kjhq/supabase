import { Link } from '@tanstack/react-router'
import { useParams } from 'common'
import { Button } from 'ui'
import { Admonition } from 'ui-patterns/Admonition'

import { DynamicLink } from '@/components/ui/DynamicLink'
import { InlineLink } from '@/components/ui/InlineLink'
import type { ProjectUpgradeEligibilityValidationError } from '@/data/config/project-upgrade-eligibility-query'
import { DOCS_URL } from '@/lib/constants'
import { pluralize } from '@/lib/helpers'

export const ReadReplicasWarning = ({ latestPgVersion }: { latestPgVersion: string }) => {
  const { ref } = useParams()

  return (
    <Admonition
      type="note"
      layout="responsive"
      title="Postgres upgrade available"
      description={`Remove all read replicas before upgrading to Postgres ${latestPgVersion}.`}
      actions={
        <Button asChild variant="primary">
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
      return 'Remove objects that depend on pg_cron.'
    case 'indexes_referencing_ll_to_earth':
      return `Drop or recreate the index on table ${error.schema_name}.${error.table_name} that references ll_to_earth().`
    case 'function_using_obsolete_lang':
      return `Update the function to use a supported language instead of ${error.lang_name}.`
    case 'unsupported_extension':
      return 'Remove the unsupported extension.'
    case 'unsupported_fdw_handler':
      return `Update or remove the FDW using the obsolete handler ${error.fdw_handler_name}.`
    case 'unlogged_table_with_persistent_sequence':
      return `Convert the sequence ${error.sequence_name} to unlogged or convert the table to logged.`
    case 'user_defined_objects_in_internal_schemas':
      return `Move the ${error.obj_type} to your own schema.`
    case 'active_replication_slot':
      return 'Drop the active replication slot.'
    case 'table_using_reg_type':
    case 'table_using_aclitem_type':
      return `Change the type of column ${error.column_name}, which uses the unsupported type ${error.type_name}.`
    case 'project_hibernating':
      return 'The project is currently hibernating and will wake on next supported request.'
    case 'x86_architecture':
      return 'The project is running on x86 architecture and cannot be upgraded.'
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
    <div role="listitem" className="flex items-center justify-between gap-3">
      <div className="flex flex-col gap-y-0.5 flex-1 min-w-0">
        <span className="truncate text-sm text-foreground">{title}</span>
        <span className="text-foreground-light text-sm">{description}</span>
      </div>
      {manageLink && (
        <Button size="tiny" asChild>
          <DynamicLink href={manageLink}>Manage</DynamicLink>
        </Button>
      )}
    </div>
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
      ? `Stop ${pipelineCount} active ${pluralize(pipelineCount, 'pipeline')} before upgrading.`
      : 'Stop all active pipelines before upgrading.'

  return (
    <div role="listitem" className="flex items-center justify-between gap-3">
      <span className="text-sm text-foreground-light">{description}</span>
      <Button size="tiny" className="shrink-0" asChild>
        <Link to="/project/$ref/database/pipelines" params={{ ref: projectRef ?? '_' }}>
          View pipelines
        </Link>
      </Button>
    </div>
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
            ? `Resolve these issues before upgrading to Postgres ${targetPgVersion}.`
            : 'Resolve these issues before upgrading.'}{' '}
          <InlineLink href={`${DOCS_URL}/guides/platform/upgrading`}>Learn more</InlineLink>
        </>
      }
    >
      <div role="list" className="mt-3 flex flex-col gap-3 border-t border-border-muted pt-3">
        {otherErrors.map((error, idx) => (
          <ValidationErrorItem key={`${error.type}-${idx}`} error={error} />
        ))}
        {hasEtlSlots && <PipelinesValidationErrorItem pipelineCount={pipelineCount} />}
      </div>
    </Admonition>
  )
}
