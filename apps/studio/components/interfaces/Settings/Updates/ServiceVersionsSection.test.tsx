import { render, screen } from '@testing-library/react'
import type { ComponentProps, ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ServiceVersionsSection } from './ServiceVersionsSection'

const {
  mockUsePreview,
  mockUseFeatures,
  mockUseIsOrioleDb,
  mockUseProject,
  mockUseReadReplicas,
  mockUseServiceVersions,
  mockUseUpgradeEligibility,
  mockIsAwsK8sCloudProvider,
} = vi.hoisted(() => ({
  mockUsePreview: vi.fn(),
  mockUseFeatures: vi.fn(),
  mockUseIsOrioleDb: vi.fn(),
  mockUseProject: vi.fn(),
  mockUseReadReplicas: vi.fn(),
  mockUseServiceVersions: vi.fn(),
  mockUseUpgradeEligibility: vi.fn(),
  mockIsAwsK8sCloudProvider: vi.fn(),
}))

vi.mock('common', () => ({
  useParams: () => ({ ref: 'project-ref' }),
}))

vi.mock('ui', () => ({
  Button: ({ children, disabled }: ComponentProps<'button'>) =>
    disabled ? (
      <button disabled tabIndex={-1}>
        {children}
      </button>
    ) : (
      <>{children}</>
    ),
  Badge: ({ children }: { children: ReactNode }) => <span>{children}</span>,
  Card: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  CardContent: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Tooltip: ({ children }: { children: ReactNode }) => <>{children}</>,
  TooltipContent: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  TooltipTrigger: ({ children }: { children: ReactNode }) => <>{children}</>,
}))

vi.mock('ui-patterns/Admonition', () => ({
  Admonition: ({
    title,
    description,
    children,
    actions,
  }: {
    title?: ReactNode
    description?: ReactNode
    children?: ReactNode
    actions?: ReactNode
  }) => (
    <div>
      <div>{title}</div>
      <div>{description}</div>
      {children}
      {actions}
    </div>
  ),
}))

vi.mock('ui-patterns/PageSection', () => ({
  PageSection: ({ children, id }: { children: ReactNode; id?: string }) => (
    <section id={id}>{children}</section>
  ),
  PageSectionContent: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  PageSectionDescription: ({ children }: { children: ReactNode }) => <p>{children}</p>,
  PageSectionMeta: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  PageSectionSummary: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  PageSectionTitle: ({ children }: { children: ReactNode }) => <h2>{children}</h2>,
}))

vi.mock('ui-patterns/ShimmeringLoader', () => ({
  ShimmeringLoader: () => <div />,
}))

vi.mock('../Infrastructure/UpgradeWarnings', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../Infrastructure/UpgradeWarnings')>()),
  ReadReplicasWarning: ({ latestPgVersion }: { latestPgVersion?: string }) => (
    <div>Read replicas block upgrade to {latestPgVersion}</div>
  ),
  ValidationWarningsAdmonition: ({ warnings }: { warnings?: string[] }) => (
    <div>Validation warnings: {warnings?.join(', ')}</div>
  ),
}))

vi.mock('../General/Infrastructure/ProjectUpgradeAlert', () => ({
  ProjectUpgradeAlert: () => <div>Project upgrade available</div>,
}))

vi.mock('@/components/ui/AlertError', () => ({
  AlertError: ({ subject }: { subject: string }) => <div>{subject}</div>,
}))

vi.mock('@/components/ui/DynamicLink', () => ({
  DynamicLink: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}))

vi.mock('@/components/ui/InlineLink', () => ({
  InlineLink: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}))

vi.mock('@/data/config/project-upgrade-eligibility-query', () => ({
  useProjectUpgradeEligibilityQuery: mockUseUpgradeEligibility,
}))

vi.mock('@/data/projects/project-service-versions', () => ({
  useProjectServiceVersionsQuery: mockUseServiceVersions,
}))

vi.mock('@/data/read-replicas/replicas-query', () => ({
  useReadReplicasQuery: mockUseReadReplicas,
}))

vi.mock('@/state/project-updates-preview', () => ({
  useProjectUpdatesPreview: mockUsePreview,
}))

vi.mock('@/hooks/misc/useIsFeatureEnabled', () => ({
  useIsFeatureEnabled: mockUseFeatures,
}))

vi.mock('@/hooks/misc/useSelectedProject', () => ({
  useIsOrioleDb: mockUseIsOrioleDb,
  useSelectedProjectQuery: mockUseProject,
  useIsAwsK8sCloudProvider: mockIsAwsK8sCloudProvider,
}))

const LATEST_VERSION_HINT = 'This project is already on the latest version of Postgres'

const latestVersionEligibility = {
  data: {
    current_app_version: 'supabase-postgres-17.4.1.060',
    latest_app_version: 'supabase-postgres-17.4.1.060',
    eligible: false,
    validation_errors: [],
    warnings: [],
  },
  error: undefined,
  isPending: false,
  isError: false,
  isSuccess: true,
}

describe('ServiceVersionsSection', () => {
  beforeEach(() => {
    mockUsePreview.mockReturnValue('live')
    mockUseFeatures.mockReturnValue({
      projectAuthAll: true,
      projectSettingsDatabaseUpgrades: true,
    })
    mockUseIsOrioleDb.mockReturnValue(false)
    mockUseProject.mockReturnValue({ data: { status: 'ACTIVE_HEALTHY' } })
    mockIsAwsK8sCloudProvider.mockReturnValue(false)
    mockUseReadReplicas.mockReturnValue({ data: [{ identifier: 'project-ref' }] })
    mockUseUpgradeEligibility.mockReturnValue({
      data: {
        current_app_version: 'supabase-postgres-15.8.1.060',
        current_app_version_release_channel: 'ga',
        latest_app_version: 'supabase-postgres-17.4.1.060',
        eligible: true,
        validation_errors: [],
        warnings: [],
      },
      error: undefined,
      isPending: false,
      isError: false,
      isSuccess: true,
    })
    mockUseServiceVersions.mockReturnValue({
      data: {
        gotrue: '2.180.0',
        postgrest: '12.2.8',
        'supabase-postgres': '15.8.1.060',
      },
      error: undefined,
      isPending: false,
      isError: false,
      isSuccess: true,
    })
  })

  it('preserves the paused-project state without showing stale version values', () => {
    mockUseProject.mockReturnValue({ data: { status: 'INACTIVE' } })

    render(<ServiceVersionsSection projectRef="project-ref" />)

    expect(
      screen.getByText('Service versions cannot be retrieved while project is paused')
    ).toBeInTheDocument()
    expect(screen.queryByText('12.2.8')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Installed' })).toBeInTheDocument()
  })

  it('renders Auth, PostgREST, and Postgres versions with release metadata', () => {
    mockUseIsOrioleDb.mockReturnValue(true)
    mockUseUpgradeEligibility.mockReturnValue({
      data: {
        current_app_version: 'supabase-postgres-17.4.1.060-orioledb',
        current_app_version_release_channel: 'beta',
        latest_app_version: 'supabase-postgres-17.4.1.060-orioledb',
        eligible: false,
        validation_errors: [],
        warnings: [],
      },
      error: undefined,
      isPending: false,
      isError: false,
      isSuccess: true,
    })

    render(<ServiceVersionsSection projectRef="project-ref" />)

    expect(screen.getByText('2.180.0')).toBeInTheDocument()
    expect(screen.getByText('12.2.8')).toBeInTheDocument()
    expect(screen.getByText('17.4.1.060')).toBeInTheDocument()
    expect(screen.getAllByText('beta').length).toBeGreaterThan(0)
    expect(screen.getAllByText('OrioleDB').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Latest').length).toBeGreaterThan(0)
  })

  it('offers an upgrade when the available project image changes', () => {
    render(<ServiceVersionsSection projectRef="project-ref" />)

    expect(screen.getByText('Project upgrade available')).toBeInTheDocument()
    expect(screen.getByText('12.2.8')).toBeInTheDocument()
  })

  it('does not imply a project is current when the upgrade response lacks versions', () => {
    mockUseUpgradeEligibility.mockReturnValue({
      ...latestVersionEligibility,
      data: { ...latestVersionEligibility.data, current_app_version: '', latest_app_version: '' },
    })

    render(<ServiceVersionsSection projectRef="project-ref" />)

    expect(screen.getByText('Unable to check for project upgrades')).toBeInTheDocument()
    expect(screen.queryByText('Latest')).not.toBeInTheDocument()
  })

  it('shows the read-replica upgrade block instead of the upgrade action', () => {
    mockUseReadReplicas.mockReturnValue({
      data: [{ identifier: 'project-ref' }, { identifier: 'replica-1' }],
    })

    render(<ServiceVersionsSection projectRef="project-ref" />)

    expect(screen.getByText('Read replicas block upgrade to 17.4.1.060')).toBeInTheDocument()
    expect(screen.queryByText('Project upgrade available')).not.toBeInTheDocument()
    expect(screen.queryByText(LATEST_VERSION_HINT, { exact: false })).not.toBeInTheDocument()
  })

  it('renders upgrade validation errors and warnings for an ineligible project', () => {
    mockUseUpgradeEligibility.mockReturnValue({
      data: {
        current_app_version: 'supabase-postgres-15.8.1.060',
        latest_app_version: 'supabase-postgres-17.4.1.060',
        eligible: false,
        validation_errors: [{ type: 'unsupported_extension', extension_name: 'pgjwt' }],
        warnings: ['Review extension compatibility'],
      },
      error: undefined,
      isPending: false,
      isError: false,
      isSuccess: true,
    })

    render(<ServiceVersionsSection projectRef="project-ref" />)

    expect(screen.getByText('Postgres upgrade available')).toBeInTheDocument()
    expect(
      screen.getByText('You can upgrade to Postgres 17.4.1.060 once every issue below is resolved.')
    ).toBeInTheDocument()
    expect(screen.getByText('pgjwt')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Manage' })).toHaveAttribute(
      'href',
      '/project/project-ref/database/extensions?filter=pgjwt'
    )
    expect(
      screen.getByText('Validation warnings: Review extension compatibility')
    ).toBeInTheDocument()
    expect(screen.queryByText('Project upgrade available')).not.toBeInTheDocument()
    expect(screen.queryByText(LATEST_VERSION_HINT, { exact: false })).not.toBeInTheDocument()
  })

  it('shows the blocker without announcing an upgrade when the target is unknown', () => {
    mockUseUpgradeEligibility.mockReturnValue({
      ...latestVersionEligibility,
      data: {
        ...latestVersionEligibility.data,
        latest_app_version: '',
        validation_errors: [{ type: 'project_hibernating' }],
      },
    })

    render(<ServiceVersionsSection projectRef="project-ref" />)

    expect(screen.getByText('Project upgrade blocked')).toBeInTheDocument()
    expect(screen.getByText('Project is hibernating')).toBeInTheDocument()
    expect(screen.queryByText('Postgres upgrade available')).not.toBeInTheDocument()
  })

  it('preserves eligibility and service-version loading and error states', () => {
    mockUseUpgradeEligibility
      .mockReturnValueOnce({
        data: undefined,
        error: undefined,
        isPending: true,
        isError: false,
        isSuccess: false,
      })
      .mockReturnValueOnce({
        data: undefined,
        error: new Error('eligibility failed'),
        isPending: false,
        isError: true,
        isSuccess: false,
      })

    const { rerender } = render(<ServiceVersionsSection projectRef="project-ref" />)
    expect(screen.queryByText('Project upgrade available')).not.toBeInTheDocument()
    expect(screen.getByText('12.2.8')).toBeInTheDocument()

    rerender(<ServiceVersionsSection projectRef="project-ref" />)
    expect(screen.getByText('Failed to check for project upgrades')).toBeInTheDocument()
    expect(screen.getByText('12.2.8')).toBeInTheDocument()
    expect(screen.queryByText('Latest')).not.toBeInTheDocument()

    mockUseUpgradeEligibility.mockReturnValue({
      data: {
        current_app_version: 'supabase-postgres-15.8.1.060',
        latest_app_version: 'supabase-postgres-17.4.1.060',
        eligible: true,
      },
      error: undefined,
      isPending: false,
      isError: false,
      isSuccess: true,
    })
    mockUseServiceVersions.mockReturnValue({
      data: undefined,
      isPending: true,
      isError: false,
      isSuccess: false,
    })

    rerender(<ServiceVersionsSection projectRef="project-ref" />)
    expect(screen.getByText('Auth')).toBeInTheDocument()
    expect(screen.getByText('PostgREST')).toBeInTheDocument()
    expect(screen.getByText('Postgres')).toBeInTheDocument()
    expect(screen.queryByText('Unavailable')).not.toBeInTheDocument()
    expect(screen.queryByText('15.8.1.060')).not.toBeInTheDocument()

    mockUseServiceVersions.mockReturnValue({
      data: undefined,
      error: new Error('versions failed'),
      isPending: false,
      isError: true,
      isSuccess: false,
    })

    rerender(<ServiceVersionsSection projectRef="project-ref" />)
    expect(screen.getByText('Failed to retrieve versions')).toBeInTheDocument()
  })

  it('shows the latest-version description with a docs link when on the latest version', () => {
    mockUseUpgradeEligibility.mockReturnValue(latestVersionEligibility)

    render(<ServiceVersionsSection projectRef="project-ref" />)

    expect(screen.getByText(LATEST_VERSION_HINT, { exact: false })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Learn more' })).toHaveAttribute(
      'href',
      expect.stringContaining('/guides/platform/upgrading')
    )
  })

  it('hides the latest-version description when database upgrades are disabled', () => {
    mockUseFeatures.mockReturnValue({
      projectAuthAll: true,
      projectSettingsDatabaseUpgrades: false,
    })
    mockUseUpgradeEligibility.mockReturnValue(latestVersionEligibility)

    render(<ServiceVersionsSection projectRef="project-ref" />)

    expect(screen.queryByText(LATEST_VERSION_HINT, { exact: false })).not.toBeInTheDocument()
  })

  it.each([
    ['an eligible upgrade', { eligible: true }],
    [
      'a validation error',
      { validation_errors: [{ type: 'unsupported_extension', extension_name: 'pgjwt' }] },
    ],
    ['a warning', { warnings: ['Review extension compatibility'] }],
  ])('hides the latest-version description when eligibility reports %s', (_, overrides) => {
    mockUseUpgradeEligibility.mockReturnValue({
      ...latestVersionEligibility,
      data: { ...latestVersionEligibility.data, ...overrides },
    })

    render(<ServiceVersionsSection projectRef="project-ref" />)

    expect(screen.queryByText(LATEST_VERSION_HINT, { exact: false })).not.toBeInTheDocument()
  })

  it('replaces live upgrade status with a read-only preview and restores it on reset', () => {
    mockUsePreview.mockReturnValue('available')
    const { rerender } = render(<ServiceVersionsSection projectRef="project-ref" />)

    expect(screen.getByRole('button', { name: 'Upgrade project' })).toBeDisabled()
    expect(screen.queryByText('Project upgrade available')).not.toBeInTheDocument()
    expect(mockUseUpgradeEligibility).toHaveBeenLastCalledWith(
      { projectRef: 'project-ref' },
      { enabled: false }
    )

    mockUsePreview.mockReturnValue('blocked')
    rerender(<ServiceVersionsSection projectRef="project-ref" />)
    expect(
      screen.getByText(
        'You can upgrade to Postgres 17.12.0.010 once every issue below is resolved.'
      )
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Upgrade project' })).not.toBeInTheDocument()

    mockUsePreview.mockReturnValue('live')
    rerender(<ServiceVersionsSection projectRef="project-ref" />)
    expect(screen.queryByRole('button', { name: 'Upgrade project' })).not.toBeInTheDocument()
    expect(screen.getByText('Project upgrade available')).toBeInTheDocument()
  })

  it('does not offer upgrade for v3 projects', () => {
    mockIsAwsK8sCloudProvider.mockReturnValue(true)
    mockUseUpgradeEligibility.mockReturnValue(latestVersionEligibility)

    render(<ServiceVersionsSection projectRef="project-ref" />)

    expect(screen.queryByText('Project upgrade available')).not.toBeInTheDocument()
    expect(screen.queryByText(LATEST_VERSION_HINT, { exact: false })).not.toBeInTheDocument()
  })
})
