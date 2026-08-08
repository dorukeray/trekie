export const AREA_STATUSES: readonly ['active', 'archived'] = ['active', 'archived']
export type AreaStatus = (typeof AREA_STATUSES)[number]

export const GOAL_STATUSES: readonly ['active', 'achieved', 'paused', 'abandoned'] = [
  'active',
  'achieved',
  'paused',
  'abandoned',
]
export type GoalStatus = (typeof GOAL_STATUSES)[number]

export const PROJECT_EVIDENCE_STATUSES: readonly [
  'planned',
  'active',
  'waiting',
  'blocked',
  'paused',
  'completed',
  'abandoned',
] = [
  'planned',
  'active',
  'waiting',
  'blocked',
  'paused',
  'completed',
  'abandoned',
] as const
export type ProjectEvidenceStatus = (typeof PROJECT_EVIDENCE_STATUSES)[number]

export const AREA_NAME_MAX_LENGTH = 120
export const AREA_DESCRIPTION_MAX_LENGTH = 2_000
export const GOAL_TEXT_MAX_LENGTH = 2_000

export type AreaDraft = Readonly<{
  name: string
  description: string
}>

export type GoalDraft = Readonly<{
  desiredResult: string
  reason: string
  timeHorizon: string
  successCriteria: string
  status: GoalStatus
}>

export type AreaDraftValidation =
  | Readonly<{ ok: true; draft: AreaDraft }>
  | Readonly<{
      ok: false
      errors: Partial<Record<'name' | 'description', string>>
    }>

export type GoalDraftValidation =
  | Readonly<{ ok: true; draft: GoalDraft }>
  | Readonly<{
      ok: false
      errors: Partial<
        Record<'desiredResult' | 'reason' | 'timeHorizon' | 'successCriteria' | 'status', string>
      >
    }>

export type HierarchyProjectEvidence = Readonly<{
  id: string
  name: string
  status: ProjectEvidenceStatus
  hasValidNextAction: boolean
  hasArtifact: boolean
}>

export type HierarchyProgress = Readonly<{
  linkedProjectCount: number
  completedProjectCount: number
  activeProjectCount: number
  plannedProjectCount: number
  waitingProjectCount: number
  blockedProjectCount: number
  pausedProjectCount: number
  abandonedProjectCount: number
  artifactCount: number
  summary: string
}>

export const AREA_RELATIONS: readonly ['none', 'direct', 'inherited'] = [
  'none',
  'direct',
  'inherited',
]
export type AreaRelation = (typeof AREA_RELATIONS)[number]

const hasText = (value: string): boolean => value.trim().length > 0

const isOneOf = <T extends string>(value: string, values: readonly T[]): value is T =>
  values.some((candidate) => candidate === value)

export function validateAreaDraft(input: {
  readonly name: string
  readonly description: string
}): AreaDraftValidation {
  const errors: Partial<Record<'name' | 'description', string>> = {}
  const name = input.name.trim()
  const description = input.description.trim()

  if (!hasText(name)) {
    errors.name = 'Give this Area a name.'
  } else if (name.length > AREA_NAME_MAX_LENGTH) {
    errors.name = `Keep the Area name under ${AREA_NAME_MAX_LENGTH.toLocaleString()} characters.`
  }
  if (description.length > AREA_DESCRIPTION_MAX_LENGTH) {
    errors.description = `Keep the Area description under ${AREA_DESCRIPTION_MAX_LENGTH.toLocaleString()} characters.`
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors }
  return { ok: true, draft: { name, description } }
}

export function validateGoalDraft(input: {
  readonly desiredResult: string
  readonly reason: string
  readonly timeHorizon: string
  readonly successCriteria: string
  readonly status: string
}): GoalDraftValidation {
  const errors: Partial<
    Record<'desiredResult' | 'reason' | 'timeHorizon' | 'successCriteria' | 'status', string>
  > = {}
  const desiredResult = input.desiredResult.trim()
  const reason = input.reason.trim()
  const timeHorizon = input.timeHorizon.trim()
  const successCriteria = input.successCriteria.trim()

  if (!hasText(desiredResult)) {
    errors.desiredResult = 'Describe the result this Goal should produce.'
  } else if (desiredResult.length > GOAL_TEXT_MAX_LENGTH) {
    errors.desiredResult = `Keep the desired result under ${GOAL_TEXT_MAX_LENGTH.toLocaleString()} characters.`
  }
  if (!hasText(reason)) {
    errors.reason = 'Say why this Goal matters.'
  } else if (reason.length > GOAL_TEXT_MAX_LENGTH) {
    errors.reason = `Keep the reason under ${GOAL_TEXT_MAX_LENGTH.toLocaleString()} characters.`
  }
  if (!hasText(timeHorizon)) {
    errors.timeHorizon = 'Set a time horizon for this Goal.'
  } else if (timeHorizon.length > GOAL_TEXT_MAX_LENGTH) {
    errors.timeHorizon = `Keep the time horizon under ${GOAL_TEXT_MAX_LENGTH.toLocaleString()} characters.`
  }
  if (!hasText(successCriteria)) {
    errors.successCriteria = 'Describe how you will know this Goal is succeeding.'
  } else if (successCriteria.length > GOAL_TEXT_MAX_LENGTH) {
    errors.successCriteria = `Keep the success criteria under ${GOAL_TEXT_MAX_LENGTH.toLocaleString()} characters.`
  }
  if (!isOneOf(input.status, GOAL_STATUSES)) {
    errors.status = 'Choose a valid Goal status.'
  }

  if (Object.keys(errors).length > 0 || !isOneOf(input.status, GOAL_STATUSES)) {
    return { ok: false, errors }
  }
  return {
    ok: true,
    draft: {
      desiredResult,
      reason,
      timeHorizon,
      successCriteria,
      status: input.status,
    },
  }
}

function assertNever(value: never): never {
  throw new Error(`Unexpected Project evidence status: ${String(value)}`)
}

export function deriveHierarchyProgress(
  projects: readonly HierarchyProjectEvidence[],
): HierarchyProgress {
  let completedProjectCount = 0
  let activeProjectCount = 0
  let plannedProjectCount = 0
  let waitingProjectCount = 0
  let blockedProjectCount = 0
  let pausedProjectCount = 0
  let abandonedProjectCount = 0
  let artifactCount = 0

  for (const project of projects) {
    if (project.hasArtifact) artifactCount += 1
    switch (project.status) {
      case 'planned':
        plannedProjectCount += 1
        break
      case 'active':
        activeProjectCount += 1
        break
      case 'waiting':
        waitingProjectCount += 1
        break
      case 'blocked':
        blockedProjectCount += 1
        break
      case 'paused':
        pausedProjectCount += 1
        break
      case 'completed':
        completedProjectCount += 1
        break
      case 'abandoned':
        abandonedProjectCount += 1
        break
      default:
        assertNever(project.status)
    }
  }

  const linkedProjectCount = projects.length
  const projectSummary =
    linkedProjectCount === 0
      ? 'No linked Project evidence yet.'
      : `${completedProjectCount} of ${linkedProjectCount} linked Projects completed`
  const artifactSummary =
    artifactCount === 0
      ? ''
      : ` · ${artifactCount} Artifact${artifactCount === 1 ? '' : 's'} recorded`

  return {
    linkedProjectCount,
    completedProjectCount,
    activeProjectCount,
    plannedProjectCount,
    waitingProjectCount,
    blockedProjectCount,
    pausedProjectCount,
    abandonedProjectCount,
    artifactCount,
    summary: `${projectSummary}${artifactSummary}`,
  }
}

export function resolveAreaRelation(
  directAreaId: string | null,
  goalAreaId: string | null,
  areaId: string,
): AreaRelation {
  if (directAreaId === areaId) return 'direct'
  if (directAreaId === null && goalAreaId === areaId) return 'inherited'
  return 'none'
}
