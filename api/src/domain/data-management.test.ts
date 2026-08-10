import { describe, expect, it } from 'vitest'
import {
  ACCOUNT_DELETION_CONFIRMATION,
  EXPORT_FORMAT,
  PERMANENT_DELETION_CONFIRMATION,
  RECOVERABLE_DELETION_DAYS,
  buildExportPlan,
  classifyAccountDeletionRows,
  evaluateContentDeletion,
  isWithinRecoveryWindow,
} from './data-management.ts'

const NOW = new Date('2026-08-10T12:00:00.000Z')

describe('data management rules', () => {
  it('describes a complete attributable export before it starts', () => {
    const plan = buildExportPlan({
      ownerId: 'owner-1',
      sharedProjectIds: ['project-shared'],
      objectCounts: {
        captures: 2,
        projects: 1,
        projectMemberships: 2,
        notes: 1,
      },
      generatedAt: NOW,
    })

    expect(plan.format).toBe(EXPORT_FORMAT)
    expect(plan.includedObjectTypes).toContain('project memberships')
    expect(plan.includedObjectTypes).toContain('notes and source integrity blocks')
    expect(plan.scope).toEqual({
      ownerId: 'owner-1',
      sharedProjectIds: ['project-shared'],
    })
    expect(plan.objectCounts).toMatchObject({
      captures: 2,
      projects: 1,
      projectMemberships: 2,
    })
  })

  it('keeps private rows recoverable but refuses ordinary deletion of shared history', () => {
    expect(
      evaluateContentDeletion({
        mode: 'recoverable',
        actorId: 'owner-1',
        ownerId: 'owner-1',
        visibility: 'private',
        deletedAt: null,
        hasProvenanceDependents: false,
        confirmation: undefined,
        now: NOW,
      }),
    ).toMatchObject({ ok: true, recoverableDays: RECOVERABLE_DELETION_DAYS })

    const shared = evaluateContentDeletion({
      mode: 'recoverable',
      actorId: 'member-1',
      ownerId: 'owner-1',
      visibility: 'shared',
      deletedAt: null,
      hasProvenanceDependents: false,
      confirmation: undefined,
      now: NOW,
    })
    expect(shared.ok).toBe(false)
    if (shared.ok) return
    expect(shared.reason).toBe('shared_history')
  })

  it('requires exact irreversible confirmation and protects provenance links', () => {
    const missingConfirmation = evaluateContentDeletion({
      mode: 'permanent',
      actorId: 'owner-1',
      ownerId: 'owner-1',
      visibility: 'private',
      deletedAt: new Date('2026-08-09T12:00:00.000Z'),
      hasProvenanceDependents: false,
      confirmation: 'delete forever',
      now: NOW,
    })
    expect(missingConfirmation).toMatchObject({
      ok: false,
      reason: 'confirmation_required',
    })

    const linked = evaluateContentDeletion({
      mode: 'permanent',
      actorId: 'owner-1',
      ownerId: 'owner-1',
      visibility: 'private',
      deletedAt: new Date('2026-08-09T12:00:00.000Z'),
      hasProvenanceDependents: true,
      confirmation: PERMANENT_DELETION_CONFIRMATION,
      now: NOW,
    })
    expect(linked).toMatchObject({ ok: false, reason: 'provenance_required' })

    const allowed = evaluateContentDeletion({
      mode: 'permanent',
      actorId: 'owner-1',
      ownerId: 'owner-1',
      visibility: 'private',
      deletedAt: new Date('2026-08-09T12:00:00.000Z'),
      hasProvenanceDependents: false,
      confirmation: PERMANENT_DELETION_CONFIRMATION,
      now: NOW,
    })
    expect(allowed).toMatchObject({ ok: true, irreversible: true })
  })

  it('restores a recoverable deletion only inside the thirty-day window', () => {
    const deletedAt = new Date(NOW.getTime() - 29 * 24 * 60 * 60 * 1000)
    expect(isWithinRecoveryWindow(deletedAt, NOW)).toBe(true)
    expect(
      isWithinRecoveryWindow(
        new Date(NOW.getTime() - 31 * 24 * 60 * 60 * 1000),
        NOW,
      ),
    ).toBe(false)
    expect(
      isWithinRecoveryWindow(
        new Date(NOW.getTime() - RECOVERABLE_DELETION_DAYS * 24 * 60 * 60 * 1000),
        NOW,
      ),
    ).toBe(false)
  })

  it('retains shared project history and shared provenance during account deletion', () => {
    const result = classifyAccountDeletionRows([
      { id: 'private-1', visibility: 'private', preservesSharedHistory: false },
      { id: 'shared-1', visibility: 'shared', preservesSharedHistory: true },
      { id: 'source-1', visibility: 'private', preservesSharedHistory: true },
    ])

    expect(result.softDeleteIds).toEqual(['private-1'])
    expect(result.retainedIds).toEqual(['shared-1', 'source-1'])
    expect(ACCOUNT_DELETION_CONFIRMATION).toBe('DELETE MY ACCOUNT')
  })
})
