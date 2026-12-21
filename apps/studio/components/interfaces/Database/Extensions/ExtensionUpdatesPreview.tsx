import { Link } from '@tanstack/react-router'
import { Button } from 'ui'
import { Admonition } from 'ui-patterns/Admonition'

const EXAMPLE_EXTENSIONS = [
  { name: 'example_audit', installed: '1.1.0', recommended: '1.2.0' },
  { name: 'example_search', installed: '2.3.1', recommended: '2.4.0' },
  { name: 'example_metrics', installed: '0.8.0', recommended: '0.9.0' },
  { name: 'example_geo', installed: '3.1.0', recommended: '3.1.1' },
]

export function ExtensionUpdatesPreview({
  projectRef,
  count,
}: {
  projectRef: string
  count: number
}) {
  return (
    <Admonition
      type="warning"
      title={
        count === 1 ? '1 extension update recommended' : `${count} extension updates recommended`
      }
      description="Upgrade your project to get these newer extension versions."
      actions={
        <Button asChild>
          <Link to="/project/$ref/settings/updates" params={{ ref: projectRef }}>
            View upgrade
          </Link>
        </Button>
      }
    >
      <ul>
        {EXAMPLE_EXTENSIONS.slice(0, count).map(({ name, installed, recommended }) => (
          <li key={name}>
            <code>{name}</code>{' '}
            <span>
              · Installed {installed}, recommended {recommended}
            </span>
          </li>
        ))}
      </ul>
    </Admonition>
  )
}
