export const PROJECT_COMPLETION_OUTCOMES = ['completed', 'abandoned'] as const
export type ProjectCompletionOutcome = (typeof PROJECT_COMPLETION_OUTCOMES)[number]

export const TASK_DISPOSITIONS = ['moved', 'cancelled', 'follow_on'] as const
export type TaskDisposition = (typeof TASK_DISPOSITIONS)[number]

export type CompletionArtifactDraft = Readonly<{
  title: string
  type: string
  description?: string
  version?: string
  link?: string
  file?: string
  lessons?: string
}>

export type CompletionTask = Readonly<{
  id: string
  status: string
}>

export type TaskDispositionDraft = Readonly<{
  taskId: string
  disposition: string
  followOnWork?: string
}>

export type ProjectCompletionInput = Readonly<{
  projectStatus: string
  outcome: string
  definitionCheck: string
  result: string
  finalSummary: string
  lessons: string
  artifact: CompletionArtifactDraft | null
  incompleteTasks: readonly CompletionTask[]
  taskDispositions: readonly TaskDispositionDraft[]
}>

export type CompletionErrorField =
  | 'projectStatus'
  | 'outcome'
  | 'definitionCheck'
  | 'result'
  | 'finalSummary'
  | 'lessons'
  | 'artifact'
  | 'taskDispositions'

export type ProjectCompletionValidation =
  | Readonly<{
      ok: true
      draft: ProjectCompletionInput
    }>
  | Readonly<{
      ok: false
      errors: Partial<Record<CompletionErrorField, string>>
    }>

const isOneOf = <T extends string>(value: string, values: readonly T[]): value is T =>
  values.some((candidate) => candidate === value)

const hasText = (value: string): boolean => value.trim().length > 0

const hasArtifactReference = (artifact: CompletionArtifactDraft): boolean =>
  [artifact.description, artifact.link, artifact.file].some(
    (value) => value !== undefined && hasText(value),
  )

export const validateProjectCompletion = (
  input: ProjectCompletionInput,
): ProjectCompletionValidation => {
  const errors: Partial<Record<CompletionErrorField, string>> = {}

  if (input.projectStatus === 'completed' || input.projectStatus === 'abandoned') {
    errors.projectStatus = 'This Project is already terminal and cannot be completed again.'
  }

  if (!isOneOf(input.outcome, PROJECT_COMPLETION_OUTCOMES)) {
    errors.outcome = 'Choose whether the Project is completed or abandoned.'
  }

  if (input.definitionCheck === 'no') {
    errors.definitionCheck = 'The Project is not ready to be marked done.'
  } else if (input.definitionCheck !== 'yes' && input.definitionCheck !== 'partially') {
    errors.definitionCheck = 'Confirm whether the definition of done was met.'
  }

  if (!hasText(input.result)) {
    errors.result = 'Record the result before completing the Project.'
  }
  if (!hasText(input.finalSummary)) {
    errors.finalSummary = 'Record a final summary before completing the Project.'
  }
  if (!hasText(input.lessons)) {
    errors.lessons = 'Record at least one lesson before completing the Project.'
  }

  if (input.artifact !== null) {
    if (!hasText(input.artifact.title) || !hasText(input.artifact.type)) {
      errors.artifact = 'Give the Artifact a title and type.'
    } else if (!hasArtifactReference(input.artifact)) {
      errors.artifact = 'Describe the Artifact or attach a link or file.'
    }
  }

  const incompleteTaskIds = new Set(input.incompleteTasks.map((task) => task.id))
  const dispositionsByTaskId = new Map<string, TaskDispositionDraft>()
  let taskDispositionError: string | undefined

  for (const disposition of input.taskDispositions) {
    if (!incompleteTaskIds.has(disposition.taskId)) {
      taskDispositionError = `Task ${disposition.taskId} is not an unfinished Task in this Project.`
      break
    }
    if (dispositionsByTaskId.has(disposition.taskId)) {
      taskDispositionError = `Task ${disposition.taskId} has more than one disposition.`
      break
    }
    if (!isOneOf(disposition.disposition, TASK_DISPOSITIONS)) {
      taskDispositionError = `Choose a valid disposition for Task ${disposition.taskId}.`
      break
    }
    if (
      disposition.disposition !== 'cancelled' &&
      (disposition.followOnWork === undefined || !hasText(disposition.followOnWork))
    ) {
      taskDispositionError = `Describe the follow-on work for Task ${disposition.taskId}.`
      break
    }
    dispositionsByTaskId.set(disposition.taskId, disposition)
  }

  if (taskDispositionError === undefined) {
    for (const task of input.incompleteTasks) {
      if (!dispositionsByTaskId.has(task.id)) {
        taskDispositionError = `Choose what happens to unfinished Task ${task.id}.`
        break
      }
    }
  }

  if (taskDispositionError !== undefined) {
    errors.taskDispositions = taskDispositionError
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors }
  }

  return { ok: true, draft: input }
}
