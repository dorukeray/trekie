export const MEMBERSHIP_STATUSES = ['invited', 'active', 'removed'] as const
export type MembershipStatus = (typeof MEMBERSHIP_STATUSES)[number]

export const MEMBERSHIP_ACTIONS = ['accept', 'remove'] as const
export type MembershipAction = (typeof MEMBERSHIP_ACTIONS)[number]

export type ProjectVisibility = 'private' | 'shared'

export type MembershipTransition =
  | Readonly<{ ok: true; status: MembershipStatus }>
  | Readonly<{ ok: false; message: string }>

export function canReadSharedProject(input: {
  readonly actorId: string
  readonly ownerId: string
  readonly projectVisibility: ProjectVisibility
  readonly membershipStatus: MembershipStatus | null
}): boolean {
  if (input.actorId === input.ownerId) return true
  return input.projectVisibility === 'shared' && input.membershipStatus === 'active'
}

export function transitionMembership(
  status: MembershipStatus,
  action: MembershipAction,
): MembershipTransition {
  if (action === 'accept') {
    return status === 'invited'
      ? { ok: true, status: 'active' }
      : { ok: false, message: 'This invitation is no longer available.' }
  }

  return status === 'active'
    ? { ok: true, status: 'removed' }
    : { ok: false, message: 'This membership is no longer active.' }
}

export function projectVisibilityAfterInvitation(
  projectId: string,
): Readonly<{ visibility: 'shared'; sharedProjectId: string }> {
  return { visibility: 'shared', sharedProjectId: projectId }
}
