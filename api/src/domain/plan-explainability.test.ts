import { describe, expect, it } from 'vitest'
import {
  buildExplainablePlanRecommendation,
  fingerprintPlanProposalInputs,
  manualPlanFallbackRecommendation,
  proposalIsStale,
} from './plan-explainability.ts'

describe('buildExplainablePlanRecommendation', () => {
  it('explains the recommendation, evidence, effect, confidence, reversal, and all Ticket 18 influences', () => {
    const result = buildExplainablePlanRecommendation({
      capacity: 'normal',
      mainOutcomeName: 'Ship the Today planner',
      currentTaskText: 'Write the stale proposal guard',
      fixedConstraintMinutes: 90,
      fixedConstraintCount: 2,
      nextActionCount: 3,
      durationMinutes: 75,
      energyDemand: 'high',
      bufferMinutes: 60,
      projectHealth: 'active with 4 planned tasks across 2 workstreams',
      scheduleRiskCount: 1,
      overrideSummary: {
        protectedWorkTitles: ['Write the stale proposal guard'],
        reducedScope: 'Only API guard and UI disabled state',
        excludedWorkTitles: ['Optional polish pass'],
        replacementOutcomeName: 'Ship the Today planner',
        orderedWorkTitles: ['Write the stale proposal guard', 'Buffer'],
      },
      basedOn: {
        acceptedPlanId: 'accepted-1',
        acceptedPlanRevision: 4,
        inputFingerprint: 'fingerprint-before',
      },
    })

    expect(result.recommendation).toContain('Ship the Today planner')
    expect(result.reason).toContain('normal capacity')
    expect(result.evidence.map((item) => item.label)).toEqual([
      'Capacity',
      'Main outcome',
      'Fixed constraints',
      'Next actions',
      'Duration and energy',
      'Buffer',
      'Project health',
      'Overrides',
    ])
    expect(result.effect).toContain('75 minutes')
    expect(result.confidence).toBe('medium')
    expect(result.reversalPath).toContain('Undo')
    expect(result.manualFallback.available).toBe(true)
    expect(result.overrideSummary.excludedWorkTitles).toEqual(['Optional polish pass'])
    expect(result.basedOn).toEqual({
      acceptedPlanId: 'accepted-1',
      acceptedPlanRevision: 4,
      inputFingerprint: 'fingerprint-before',
    })
    expect(result.engine).toBe('deterministic_explainable_engine')
  })

  it('lowers confidence when the proposal has unresolved schedule risks', () => {
    const result = buildExplainablePlanRecommendation({
      capacity: 'reduced',
      mainOutcomeName: 'Stabilize calendar planning',
      currentTaskText: 'Resolve the fixed-event conflict',
      fixedConstraintMinutes: 180,
      fixedConstraintCount: 3,
      nextActionCount: 1,
      durationMinutes: 120,
      energyDemand: 'high',
      bufferMinutes: 30,
      projectHealth: 'blocked with 1 planned task',
      scheduleRiskCount: 2,
      overrideSummary: {
        protectedWorkTitles: [],
        reducedScope: null,
        excludedWorkTitles: [],
        replacementOutcomeName: null,
        orderedWorkTitles: [],
      },
      basedOn: null,
    })

    expect(result.confidence).toBe('low')
    expect(result.evidence.find((item) => item.label === 'Buffer')?.value).toBe(
      '30 minutes',
    )
  })
})

describe('manualPlanFallbackRecommendation', () => {
  it('keeps an accept-capable manual planning path when explainable proposal generation fails', () => {
    const result = manualPlanFallbackRecommendation({
      capacity: 'normal',
      mainOutcomeName: 'Ship manual fallback',
      currentTaskText: 'Draft the fallback acceptance path',
      fixedConstraintMinutes: 60,
      fixedConstraintCount: 1,
      nextActionCount: 2,
      durationMinutes: 45,
      energyDemand: 'medium',
      bufferMinutes: 30,
      projectHealth: 'active with 1 planned task across 1 active workstream',
      scheduleRiskCount: 0,
      overrideSummary: {
        protectedWorkTitles: [],
        reducedScope: null,
        excludedWorkTitles: [],
        replacementOutcomeName: null,
        orderedWorkTitles: [],
      },
      basedOn: null,
    })

    expect(result.engine).toBe('manual_fallback_engine')
    expect(result.manualFallback.available).toBe(true)
    expect(result.recommendation).toContain('Manual plan')
    expect(result.effect).toContain('accepting it still requires explicit acceptance')
    expect(result.basedOn).toBe(null)
  })
})

describe('fingerprintPlanProposalInputs', () => {
  const baseInput = {
    acceptedPlanId: 'accepted-1',
    acceptedPlanRevision: 2,
    capacity: 'normal',
    mainProjectId: 'project-1',
    currentTaskText: 'Write the proposal guard',
    projectHealth: 'active with 2 planned tasks across 1 active workstream',
    eligibleOutcomeIds: ['project-1', 'project-2'],
    readyActionKeys: [
      'project-1:Write the proposal guard',
      'project-2:Review project health',
    ],
    manualSchedule: {
      dayStartMinute: 540,
      dayEndMinute: 1020,
      bufferMinutes: 60,
      currentTaskDurationMinutes: 90,
      protectCurrentTask: false,
      protectedWork: { title: 'Launch note', durationMinutes: 30 },
      optionalWork: { title: 'Polish pass', durationMinutes: 30 },
      fixedEvents: [
        {
          title: 'Investor call',
          startMinute: 720,
          endMinute: 780,
          source: 'Manual calendar',
          syncState: 'synced',
          lastSyncedAt: '2026-08-04T10:00:00.000Z',
        },
      ],
      routines: [
        {
          title: 'Morning planning',
          recurrence: 'weekdays',
          desiredMinutes: 45,
          minimumMinutes: 15,
          minimumVersion: 'Review today',
        },
      ],
      overcommitApproved: false,
    },
    scheduleSummary: {
      fixedMinutes: 60,
      bufferMinutes: 60,
      scheduledWorkMinutes: 150,
      riskCount: 0,
    },
    overrideSummary: {
      protectedWorkTitles: ['Launch note'],
      reducedScope: null,
      excludedWorkTitles: ['Polish pass'],
      replacementOutcomeName: null,
      orderedWorkTitles: ['Launch note', 'Write the proposal guard'],
    },
  } as const

  it('changes when any relevant proposal input changes', () => {
    const original = fingerprintPlanProposalInputs(baseInput)

    expect(fingerprintPlanProposalInputs({ ...baseInput, capacity: 'reduced' })).not.toBe(original)
    expect(
      fingerprintPlanProposalInputs({
        ...baseInput,
        projectHealth: 'blocked with 2 planned tasks across 1 active workstream',
      }),
    ).not.toBe(original)
    expect(
      fingerprintPlanProposalInputs({
        ...baseInput,
        manualSchedule: { ...baseInput.manualSchedule, bufferMinutes: 30 },
        scheduleSummary: { ...baseInput.scheduleSummary, bufferMinutes: 30 },
      }),
    ).not.toBe(original)
    expect(
      fingerprintPlanProposalInputs({
        ...baseInput,
        overrideSummary: {
          ...baseInput.overrideSummary,
          orderedWorkTitles: ['Write the proposal guard', 'Launch note'],
        },
      }),
    ).not.toBe(original)
  })
})

describe('proposalIsStale', () => {
  it('detects when an accepted plan changed after the proposal was calculated', () => {
    expect(
      proposalIsStale({
        proposalBasedOn: {
          acceptedPlanId: 'accepted-1',
          acceptedPlanRevision: 2,
          inputFingerprint: 'before',
        },
        acceptedPlan: {
          id: 'accepted-1',
          revision: 3,
          inputFingerprint: 'before',
        },
      }),
    ).toBe(true)
  })

  it('keeps proposals current when id and revision still match', () => {
    expect(
      proposalIsStale({
        proposalBasedOn: {
          acceptedPlanId: 'accepted-1',
          acceptedPlanRevision: 2,
          inputFingerprint: 'same',
        },
        acceptedPlan: {
          id: 'accepted-1',
          revision: 2,
          inputFingerprint: 'same',
        },
      }),
    ).toBe(false)
  })

  it('detects stale proposals when the complete proposal input fingerprint changes', () => {
    expect(
      proposalIsStale({
        proposalBasedOn: {
          acceptedPlanId: 'accepted-1',
          acceptedPlanRevision: 2,
          inputFingerprint: 'fingerprint-before',
        },
        acceptedPlan: {
          id: 'accepted-1',
          revision: 2,
          inputFingerprint: 'fingerprint-after',
        },
      }),
    ).toBe(true)
  })
})
