import { describe, expect, it } from 'vitest'
import {
  canReadSharedProject,
  projectVisibilityAfterInvitation,
  transitionMembership,
} from './shared-project.ts'

describe('shared Project membership rules', () => {
  it('requires explicit acceptance before a member can read a shared Project', () => {
    expect(
      canReadSharedProject({
        actorId: 'member-1',
        ownerId: 'owner-1',
        projectVisibility: 'shared',
        membershipStatus: 'invited',
      }),
    ).toBe(false)

    expect(
      canReadSharedProject({
        actorId: 'member-1',
        ownerId: 'owner-1',
        projectVisibility: 'shared',
        membershipStatus: 'active',
      }),
    ).toBe(true)
  })

  it('allows only invited to accept and active to be removed', () => {
    expect(transitionMembership('invited', 'accept')).toEqual({
      ok: true,
      status: 'active',
    })
    expect(transitionMembership('active', 'remove')).toEqual({
      ok: true,
      status: 'removed',
    })
    expect(transitionMembership('removed', 'accept')).toEqual({
      ok: false,
      message: 'This invitation is no longer available.',
    })
  })

  it('promotes a Project into a shared scope as one explicit invitation action', () => {
    expect(projectVisibilityAfterInvitation('project-1')).toEqual({
      visibility: 'shared',
      sharedProjectId: 'project-1',
    })
  })
})
