import type { ReactNode } from 'react'
import { Admonition } from 'ui-patterns/Admonition'

import { InlineLink } from '@/components/ui/InlineLink'
import { DOCS_URL } from '@/lib/constants'

export const ProjectUpgradeNotice = ({
  latestPgVersion,
  actions,
}: {
  latestPgVersion?: string
  actions: ReactNode
}) => (
  <Admonition
    type="note"
    layout="responsive"
    title="Your project can be upgraded to the latest version of Postgres"
    description={
      <>
        The latest version of Postgres ({latestPgVersion}) is available for your project.{' '}
        <InlineLink href={`${DOCS_URL}/guides/platform/upgrading#specific-upgrade-notes`}>
          Learn more
        </InlineLink>
      </>
    }
    actions={actions}
  />
)
