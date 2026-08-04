export type KnowledgeItemType = 'note' | 'question' | 'project' | 'topic'

export type KnowledgeItem = {
  readonly id: string
  readonly type: KnowledgeItemType
  readonly title: string
  readonly body: string
  readonly integrityLabels?: readonly string[]
  readonly status?: string
  readonly sourceReferences?: readonly string[]
}

export type KnowledgeMatch = {
  readonly itemId: string
  readonly itemType: KnowledgeItemType
  readonly title: string
  readonly label: 'Exact match' | 'Semantic match'
  readonly explanation: string
  readonly matchedTerms: readonly string[]
  readonly score: number
  readonly integrityLabels: readonly string[]
  readonly sourceReferences: readonly string[]
}

export type KnowledgeSearchResult = {
  readonly query: string
  readonly exactMatches: readonly KnowledgeMatch[]
  readonly semanticMatches: readonly KnowledgeMatch[]
}

export type ContextualWork = {
  readonly projectName: string
  readonly projectPurpose: string
  readonly nextAction: string | null
  readonly intendedOutput?: string | null
}

export type DismissalFeedback = {
  readonly itemId: string
  readonly terms: readonly string[]
}

export type TopicSeed = {
  readonly id: string
  readonly name: string
  readonly summary: string | null
}

export type TopicBundle = {
  readonly topicId: string
  readonly name: string
  readonly summary: string | null
  readonly currentQuestions: readonly KnowledgeMatch[]
  readonly importantNotes: readonly KnowledgeMatch[]
  readonly sources: readonly string[]
  readonly claims: readonly { noteId: string; noteTitle: string; text: string }[]
  readonly relatedProjects: readonly KnowledgeMatch[]
  readonly drafts: readonly KnowledgeMatch[]
}

const STOP_WORDS = new Set([
  'a',
  'an',
  'and',
  'are',
  'as',
  'before',
  'for',
  'from',
  'in',
  'into',
  'is',
  'it',
  'of',
  'on',
  'or',
  'should',
  'the',
  'this',
  'to',
  'with',
])

function normalize(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

function stem(term: string): string {
  if (term.length > 6 && term.endsWith('ing')) return term.slice(0, -3)
  if (term.length > 5 && term.endsWith('ed')) return term.slice(0, -2)
  if (term.length > 4 && term.endsWith('s')) return term.slice(0, -1)
  return term
}

export function meaningfulTerms(value: string): readonly string[] {
  return [...new Set(normalize(value).split(/\s+/).map(stem))]
    .filter((term) => term.length >= 3 && !STOP_WORDS.has(term))
}

function haystack(item: KnowledgeItem): string {
  return normalize(
    [
      item.title,
      item.body,
      ...(item.sourceReferences ?? []),
      ...(item.integrityLabels ?? []),
    ].join(' '),
  )
}

function toMatch(
  item: KnowledgeItem,
  label: KnowledgeMatch['label'],
  matchedTerms: readonly string[],
  score: number,
): KnowledgeMatch {
  const explanation =
    label === 'Exact match'
      ? 'The query appears exactly in this item.'
      : `Matched related terms: ${matchedTerms.join(', ')}. This is deterministic lexical similarity, not an AI embedding.`
  return {
    itemId: item.id,
    itemType: item.type,
    title: item.title,
    label,
    explanation,
    matchedTerms,
    score,
    integrityLabels: item.integrityLabels ?? [],
    sourceReferences: item.sourceReferences ?? [],
  }
}

function semanticMatch(
  queryTerms: readonly string[],
  item: KnowledgeItem,
  threshold: number,
): KnowledgeMatch | null {
  const itemTerms = new Set(meaningfulTerms(haystack(item)))
  const matchedTerms = queryTerms.filter((term) => itemTerms.has(term))
  if (matchedTerms.length < threshold) return null
  return toMatch(item, 'Semantic match', matchedTerms, matchedTerms.length)
}

function sortMatches(matches: readonly KnowledgeMatch[]): readonly KnowledgeMatch[] {
  return [...matches].sort((left, right) => {
    if (right.score !== left.score) return right.score - left.score
    return left.title.localeCompare(right.title)
  })
}

export function searchKnowledge(
  rawQuery: string,
  items: readonly KnowledgeItem[],
): KnowledgeSearchResult {
  const query = rawQuery.trim()
  const normalizedQuery = normalize(query)
  const queryTerms = meaningfulTerms(query)
  if (query.length === 0 || queryTerms.length === 0) {
    return { query, exactMatches: [], semanticMatches: [] }
  }

  const exactMatches = items
    .filter((item) => haystack(item).includes(normalizedQuery))
    .map((item) => toMatch(item, 'Exact match', queryTerms, queryTerms.length + 10))
  const exactIds = new Set(exactMatches.map((match) => match.itemId))
  const semanticMatches = items
    .filter((item) => !exactIds.has(item.id))
    .map((item) => semanticMatch(queryTerms, item, 2))
    .filter((match): match is KnowledgeMatch => match !== null)

  return {
    query,
    exactMatches: sortMatches(exactMatches),
    semanticMatches: sortMatches(semanticMatches),
  }
}

export function applyDismissalFeedback(
  matches: readonly KnowledgeMatch[],
  dismissals: readonly DismissalFeedback[],
): readonly KnowledgeMatch[] {
  return matches
    .map((match) => {
      const exactDismissal = dismissals.some((dismissal) => dismissal.itemId === match.itemId)
      const similarDismissal = dismissals.some((dismissal) => {
        const dismissedTerms = new Set(dismissal.terms)
        return match.matchedTerms.filter((term) => dismissedTerms.has(term)).length >= 2
      })
      const reduction = exactDismissal ? match.score + 1 : similarDismissal ? 3 : 0
      return { match, score: match.score - reduction }
    })
    .filter(({ score }) => score >= 2)
    .map(({ match, score }) => ({ ...match, score }))
}

export function contextualNoteSuggestions(
  context: ContextualWork,
  notes: readonly KnowledgeItem[],
  dismissals: readonly DismissalFeedback[],
): readonly KnowledgeMatch[] {
  const query = [
    context.projectName,
    context.projectPurpose,
    context.nextAction ?? '',
    context.intendedOutput ?? '',
  ].join(' ')
  const queryTerms = meaningfulTerms(query)
  const matches = notes
    .filter((item) => item.type === 'note')
    .map((item) => semanticMatch(queryTerms, item, 2))
    .filter((match): match is KnowledgeMatch => match !== null)
    .map((match) => ({
      ...match,
      explanation: `This Note directly overlaps this Project through: ${match.matchedTerms.join(', ')}.`,
    }))
  return sortMatches(applyDismissalFeedback(matches, dismissals)).slice(0, 3)
}

function topicQuery(topic: TopicSeed): string {
  return [topic.name, topic.summary ?? ''].join(' ')
}

export function buildTopicBundle(
  topic: TopicSeed,
  items: {
    readonly questions: readonly KnowledgeItem[]
    readonly notes: readonly KnowledgeItem[]
    readonly projects: readonly KnowledgeItem[]
  },
): TopicBundle {
  const result = searchKnowledge(topicQuery(topic), [
    ...items.questions,
    ...items.notes,
    ...items.projects,
  ])
  const matches = [...result.exactMatches, ...result.semanticMatches]
  const matchingNotes = matches.filter((match) => match.itemType === 'note')
  return {
    topicId: topic.id,
    name: topic.name,
    summary: topic.summary,
    currentQuestions: matches.filter(
      (match) =>
        match.itemType === 'question' &&
        items.questions.some(
          (item) =>
            item.id === match.itemId &&
            (item.status === 'open' || item.status === 'researching'),
        ),
    ),
    importantNotes: matchingNotes,
    sources: [...new Set(matchingNotes.flatMap((match) => match.sourceReferences))],
    claims: items.notes
      .filter((item) => matchingNotes.some((match) => match.itemId === item.id))
      .filter((item) => item.integrityLabels?.includes('user_claim'))
      .map((item) => ({ noteId: item.id, noteTitle: item.title, text: item.body })),
    relatedProjects: matches.filter((match) => match.itemType === 'project'),
    drafts: matchingNotes.filter((match) =>
      items.notes.some((item) => item.id === match.itemId && item.status === 'draft'),
    ),
  }
}
