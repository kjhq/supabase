import { screen } from '@testing-library/react'
import type { components, platformComponents } from 'api-types'
import { mockAnimationsApi } from 'jsdom-testing-mocks'
import { HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'

import { ServiceVersionsSection } from './ServiceVersionsSection'
import { ProjectUpgradeAdmonition } from '@/components/interfaces/Database/Extensions/ProjectUpgradeAdmonition'
import { createMockAuthContext } from '@/tests/lib/auth-helpers'
import { customRender } from '@/tests/lib/custom-render'
import { MockFeatureFlags } from '@/tests/lib/feature-flags'
import { addAPIMock, type APIErrorBody } from '@/tests/lib/msw'
import { createMockProfileContext } from '@/tests/lib/profile-helpers'
import { mockProjectGrantContext } from '@/tests/lib/project-grant-mocks'

type EligibilityResponse = components['schemas']['ProjectUpgradeEligibilityResponse_Output']
type ServiceVersionsResponse = platformComponents['schemas']['ServiceVersions_Output']

mockAnimationsApi()

const mockEligibility = (overrides: Partial<EligibilityResponse>) => {
  addAPIMock({
    method: 'get',
    path: '/v1/projects/:ref/upgrade/eligibility',
    response: () =>
      HttpResponse.json<EligibilityResponse>({
        current_app_version: 'supabase-postgres-15.8.1.060',
        current_app_version_release_channel: 'ga',
        latest_app_version: 'supabase-postgres-17.4.1.060',
        duration_estimate_hours: 1,
        eligible: true,
        legacy_auth_custom_roles: [],
        objects_to_be_dropped: [],
        target_upgrade_versions: [],
        unsupported_extensions: [],
        user_defined_objects_in_internal_schemas: [],
        validation_errors: [],
        warnings: [],
        ...overrides,
      }),
  })
}

const renderUpdates = (isCollationUxEnabled = false) =>
  customRender(
    <MockFeatureFlags
      flags={{
        collationUpgradeUxOrgs: isCollationUxEnabled ? '*' : '',
        disableProjectUpgrade: false,
      }}
    >
      <ServiceVersionsSection projectRef="default" />
    </MockFeatureFlags>,
    { profileContext: createMockProfileContext(), authContext: createMockAuthContext() }
  )

describe('project upgrade discovery', () => {
  beforeEach(() => {
    mockProjectGrantContext({ ref: 'default' })
    addAPIMock({
      method: 'get',
      path: '/platform/projects/:ref/service-versions',
      response: () =>
        HttpResponse.json<ServiceVersionsResponse>({
          gotrue: '2.0.0',
          postgrest: '12.2.8',
          'supabase-postgres': '15.8.1.060',
        }),
    })
  })

  it('keeps the upgrade discoverable from Extensions when an unsupported extension blocks it', async () => {
    mockEligibility({
      eligible: false,
      validation_errors: [{ type: 'unsupported_extension', extension_name: 'pgjwt' }],
    })

    const { unmount } = customRender(<ProjectUpgradeAdmonition projectRef="default" />, {
      profileContext: createMockProfileContext(),
      authContext: createMockAuthContext(),
    })
    expect(await screen.findByRole('link', { name: 'View upgrade' })).toHaveAttribute(
      'href',
      '/project/default/settings/updates'
    )
    unmount()

    renderUpdates()

    expect(await screen.findByText('Postgres upgrade available')).toBeInTheDocument()
    expect(screen.getByText('pgjwt')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Manage' })).toHaveAttribute(
      'href',
      '/project/default/database/extensions?filter=pgjwt'
    )
    expect(screen.queryByRole('button', { name: 'Upgrade project' })).not.toBeInTheDocument()
  })

  it('shows a recoverable error and withholds the upgrade action when the replica check fails', async () => {
    mockEligibility({})
    addAPIMock({
      method: 'get',
      path: '/platform/projects/:ref/databases',
      response: () =>
        HttpResponse.json<APIErrorBody>({ message: 'Replica check failed' }, { status: 500 }),
    })

    renderUpdates()

    expect(await screen.findByText('Failed to check read replicas')).toBeInTheDocument()
    expect(screen.getByText(/Try refreshing your browser/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Upgrade project' })).not.toBeInTheDocument()
  })

  it('shows one actionable notice when manual upgrading is unavailable', async () => {
    mockEligibility({
      eligible: false,
      warnings: [{ type: 'collation_reindex_required' }],
    })

    renderUpdates(true)

    await screen.findByText('Postgres upgrade unavailable')
    expect(screen.getAllByRole('alert')).toHaveLength(1)
    expect(screen.getByRole('link', { name: 'Contact support' })).toBeInTheDocument()
    expect(screen.queryByText(/collation/)).not.toBeInTheDocument()
  })
})
