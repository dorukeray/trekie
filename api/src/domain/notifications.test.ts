import { describe, expect, it } from 'vitest'
import {
  buildNotificationCandidates,
  notificationTiming,
  shouldSuppressEquivalentReminder,
} from './notifications.ts'
import type { ManualPlanSnapshot } from './calendar-plan.ts'

const date = '2026-08-11'

function snapshot(overrides: Partial<ManualPlanSnapshot> = {}): ManualPlanSnapshot {
  return {
    summary: {
      dayWindowMinutes: 480,
      fixedMinutes: 60,
      availableAfterFixedMinutes: 420,
      maxSchedulableWorkMinutes: 273,
      scheduledWorkMinutes: 210,
      bufferMinutes: 60,
      overcommittedMinutes: 0,
      overcommitApproved: false,
    },
    items: [],
    conflicts: [],
    risks: [],
    ...overrides,
  }
}

describe('buildNotificationCandidates', () => {
  it('creates fixed-event and required-departure reminders with a direct Today action', () => {
    const candidates = buildNotificationCandidates({
      date,
      planId: 'plan-1',
      planRevision: 3,
      schedule: snapshot({
        items: [
          {
            id: 'fixed-investor-call-660',
            kind: 'fixed_event',
            title: 'Investor call',
            startMinute: 660,
            durationMinutes: 60,
            departureMinute: 630,
            status: 'scheduled',
            movable: false,
            source: {
              source: 'Manual calendar',
              syncState: 'manual',
              lastSyncedAt: '2026-08-10T09:00:00.000Z',
            },
          },
        ],
      }),
    })

    expect(candidates).toHaveLength(2)
    expect(candidates.map((candidate) => candidate.type)).toEqual([
      'fixed_event',
      'required_departure',
    ])
    expect(candidates[0]).toMatchObject({
      title: 'Fixed event: Investor call',
      priority: 'consequential',
      action: { type: 'open_today', href: '/today' },
      source: { type: 'calendar', label: 'Manual calendar' },
    })
    expect(candidates[1]).toMatchObject({
      title: 'Leave for Investor call',
      action: { label: 'Open Today' },
    })
    expect(candidates[1]?.scheduledFor).toEqual(
      new Date(`${date}T10:30:00`),
    )
  })

  it('creates consequential conflict and impossible-plan reminders without hiding the cause', () => {
    const candidates = buildNotificationCandidates({
      date,
      planId: 'plan-2',
      planRevision: 4,
      schedule: snapshot({
        summary: {
          ...snapshot().summary,
          scheduledWorkMinutes: 320,
          overcommittedMinutes: 47,
          overcommitApproved: true,
        },
        conflicts: [
          {
            itemId: 'fixed-call-660',
            source: 'Imported calendar',
            lastSyncedAt: '2026-08-10T09:00:00.000Z',
            syncState: 'conflict',
            resolutionChoices: [
              'Keep fixed event',
              'Move flexible work',
              'Reduce planned work',
            ],
          },
        ],
      }),
    })

    expect(candidates.map((candidate) => candidate.type)).toEqual([
      'plan_conflict',
      'impossible_plan',
    ])
    expect(candidates[0]?.reason).toContain('Imported calendar')
    expect(candidates[1]).toMatchObject({
      title: 'Your plan needs a second look',
      action: { type: 'rebuild_today', label: 'Rebuild my day', href: '/today?rebuild=1' },
    })
  })

  it('batches dropped work as low priority', () => {
    const candidates = buildNotificationCandidates({
      date,
      planId: 'plan-3',
      planRevision: 1,
      schedule: snapshot({
        items: [
          {
            id: 'optional-backlog-labels',
            kind: 'optional_work',
            title: 'Tidy backlog labels',
            startMinute: 0,
            durationMinutes: 0,
            status: 'dropped',
            movable: false,
            source: {
              source: 'Manual Trekie planning',
              syncState: 'manual',
              lastSyncedAt: '',
            },
          },
        ],
      }),
    })

    expect(candidates[0]).toMatchObject({
      type: 'low_priority',
      priority: 'low',
      batchKey: `${date}:low_priority`,
      action: { label: 'Review Today' },
    })
  })
})

describe('notificationTiming', () => {
  it('keeps low-priority delivery scheduled during Active Focus', () => {
    const candidate = {
      scheduledFor: new Date('2026-08-11T10:00:00'),
      expiresAt: new Date('2026-08-11T23:59:59'),
      priority: 'low' as const,
    }

    expect(
      notificationTiming({
        candidate,
        now: new Date('2026-08-11T10:30:00'),
        focusActive: true,
      }),
    ).toEqual({
      status: 'scheduled',
      deliveryMode: 'batched',
      deliveryNote: 'Batched until Active Focus ends; it will not interrupt this session.',
    })
    expect(
      notificationTiming({
        candidate,
        now: new Date('2026-08-11T10:30:00'),
        focusActive: false,
      }).status,
    ).toBe('delivered')
  })

  it('expires reminders after their relevant window', () => {
    expect(
      notificationTiming({
        candidate: {
          scheduledFor: new Date('2026-08-11T10:00:00'),
          expiresAt: new Date('2026-08-11T11:00:00'),
          priority: 'consequential',
        },
        now: new Date('2026-08-11T11:01:00'),
        focusActive: false,
      }).status,
    ).toBe('expired')
  })
})

describe('shouldSuppressEquivalentReminder', () => {
  it('learns from repeated low-priority dismissal but never suppresses consequential conflict', () => {
    expect(shouldSuppressEquivalentReminder({ priority: 'low', dismissalCount: 1 })).toBe(false)
    expect(shouldSuppressEquivalentReminder({ priority: 'low', dismissalCount: 2 })).toBe(true)
    expect(shouldSuppressEquivalentReminder({ priority: 'consequential', dismissalCount: 99 })).toBe(false)
  })
})
