import { describe, expect, it } from 'vitest'
import {
  buildManualPlanSchedule,
  movePlanItem,
  type ManualPlanScheduleInput,
} from './calendar-plan.ts'

const baseInput: ManualPlanScheduleInput = {
  capacity: 'normal',
  dayStartMinute: 9 * 60,
  dayEndMinute: 17 * 60,
  bufferMinutes: 60,
  currentTask: {
    title: 'Define the Focus interaction',
    durationMinutes: 90,
    protected: false,
  },
  protectedWork: {
    title: 'Review launch contract',
    durationMinutes: 30,
  },
  optionalWork: {
    title: 'Tidy backlog labels',
    durationMinutes: 45,
  },
  fixedEvents: [
    {
      title: 'Cofounder sync',
      startMinute: 12 * 60,
      endMinute: 13 * 60,
      source: 'Manual calendar',
      syncState: 'synced',
      lastSyncedAt: '2026-08-04T08:30:00.000Z',
    },
  ],
  routines: [
    {
      title: 'Morning planning routine',
      recurrence: 'weekdays',
      desiredMinutes: 45,
      minimumMinutes: 15,
      minimumVersion: 'Review today and choose first action',
    },
  ],
  overcommitApproved: false,
}

describe('buildManualPlanSchedule', () => {
  it('fits fixed events, work, routines, and buffer inside honest capacity', () => {
    const result = buildManualPlanSchedule(baseInput)

    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.summary.availableAfterFixedMinutes).toBe(420)
    expect(result.summary.maxSchedulableWorkMinutes).toBe(273)
    expect(result.summary.scheduledWorkMinutes).toBe(210)
    expect(result.summary.bufferMinutes).toBe(60)
    expect(result.summary.overcommittedMinutes).toBe(0)
    expect(result.items.map((item) => item.kind)).toContain('fixed_event')
    expect(result.items.map((item) => item.kind)).toContain('flexible_work')
    expect(result.items.map((item) => item.kind)).toContain('protected_work')
    expect(result.items.map((item) => item.kind)).toContain('routine')
    expect(result.items.map((item) => item.kind)).toContain('buffer')
  })

  it('uses the routine minimum version instead of silently consuming impossible capacity', () => {
    const result = buildManualPlanSchedule({
      ...baseInput,
      optionalWork: null,
      currentTask: {
        title: 'Define the Focus interaction',
        durationMinutes: 210,
        protected: false,
      },
      routines: [
        {
          title: 'Morning planning routine',
          recurrence: 'weekdays',
          desiredMinutes: 60,
          minimumMinutes: 15,
          minimumVersion: 'Review today and choose first action',
        },
      ],
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return

    const routine = result.items.find((item) => item.kind === 'routine')
    expect(routine).toMatchObject({
      title: 'Morning planning routine',
      durationMinutes: 15,
      recurrence: 'weekdays',
      minimumVersion: 'Review today and choose first action',
      status: 'scheduled_minimum',
    })
    expect(result.summary.scheduledWorkMinutes).toBe(255)
  })

  it('drops optional work before overcommitting the plan', () => {
    const result = buildManualPlanSchedule({
      ...baseInput,
      currentTask: {
        title: 'Define the Focus interaction',
        durationMinutes: 210,
        protected: false,
      },
      optionalWork: {
        title: 'Tidy backlog labels',
        durationMinutes: 45,
      },
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return

    const optional = result.items.find((item) => item.kind === 'optional_work')
    expect(optional).toMatchObject({
      title: 'Tidy backlog labels',
      durationMinutes: 0,
      status: 'dropped',
    })
  })

  it('refuses required work that exceeds capacity without explicit overcommitment', () => {
    const result = buildManualPlanSchedule({
      ...baseInput,
      currentTask: {
        title: 'Define the Focus interaction',
        durationMinutes: 300,
        protected: true,
      },
      optionalWork: null,
      routines: [],
    })

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toContain('Approve overcommitment')
    expect(result.summary.overcommittedMinutes).toBe(57)
  })

  it('records explicit overcommitment when the user approves the risk', () => {
    const result = buildManualPlanSchedule({
      ...baseInput,
      currentTask: {
        title: 'Define the Focus interaction',
        durationMinutes: 300,
        protected: true,
      },
      optionalWork: null,
      routines: [],
      overcommitApproved: true,
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.summary.overcommittedMinutes).toBe(57)
    expect(result.summary.overcommitApproved).toBe(true)
    expect(result.risks).toContain('This plan exceeds honest capacity by 57 minutes.')
  })

  it('surfaces conflict source, last sync state, and direct resolution choices', () => {
    const result = buildManualPlanSchedule({
      ...baseInput,
      fixedEvents: [
        {
          title: 'Investor call',
          startMinute: 11 * 60,
          endMinute: 12 * 60,
          source: 'Manual Google Calendar import',
          syncState: 'conflict',
          lastSyncedAt: '2026-08-04T07:45:00.000Z',
        },
      ],
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.conflicts).toEqual([
      {
        itemId: 'fixed-investor-call-660',
        source: 'Manual Google Calendar import',
        lastSyncedAt: '2026-08-04T07:45:00.000Z',
        syncState: 'conflict',
        resolutionChoices: [
          'Keep fixed event',
          'Move flexible work',
          'Reduce planned work',
        ],
      },
    ])
  })
})

describe('movePlanItem', () => {
  it('moves flexible work and preserves the accepted plan item identity', () => {
    const result = buildManualPlanSchedule(baseInput)
    expect(result.ok).toBe(true)
    if (!result.ok) return

    const flexible = result.items.find((item) => item.kind === 'flexible_work')
    expect(flexible).toBeDefined()
    if (!flexible) return

    const moved = movePlanItem(result.items, {
      itemId: flexible.id,
      newStartMinute: flexible.startMinute + 30,
    })

    expect(moved.ok).toBe(true)
    if (!moved.ok) return
    expect(
      moved.items.find((item) => item.id === flexible.id),
    ).toMatchObject({
      id: flexible.id,
      startMinute: flexible.startMinute + 30,
      movedByUser: true,
    })
  })

  it('refuses to move fixed commitments', () => {
    const result = buildManualPlanSchedule(baseInput)
    expect(result.ok).toBe(true)
    if (!result.ok) return

    const fixed = result.items.find((item) => item.kind === 'fixed_event')
    expect(fixed).toBeDefined()
    if (!fixed) return

    expect(
      movePlanItem(result.items, {
        itemId: fixed.id,
        newStartMinute: fixed.startMinute + 30,
      }),
    ).toEqual({
      ok: false,
      message: 'Fixed commitments cannot be moved by Trekie.',
    })
  })
})
