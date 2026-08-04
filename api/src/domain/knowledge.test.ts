import { describe, expect, it } from 'vitest'
import {
  applyDismissalFeedback,
  buildTopicBundle,
  contextualNoteSuggestions,
  searchKnowledge,
} from './knowledge.ts'

const note = {
  id: 'note-focus',
  type: 'note' as const,
  title: 'Focus retrieval constraints',
  body: 'Focus interaction preparation should show directly relevant context and omit weak adjacent material.',
  integrityLabels: ['direct_quotation', 'user_claim'],
  status: 'active',
  sourceReferences: ['Trekie Design Bible M13'],
}

const weakNote = {
  id: 'note-pricing',
  type: 'note' as const,
  title: 'Pricing archive',
  body: 'Renewal price experiments for the subscription page.',
  integrityLabels: ['user_interpretation'],
  status: 'active',
  sourceReferences: [],
}

describe('Ticket 16 knowledge search', () => {
  it('labels exact matches separately from semantic matches', () => {
    const result = searchKnowledge('Focus retrieval constraints', [
      note,
      {
        id: 'question-context',
        type: 'question',
        title: 'Which session context matters?',
        body: 'Decide what retrieval context belongs in Focus preparation.',
      },
    ])

    expect(result.exactMatches.map((match) => match.itemId)).toEqual(['note-focus'])
    expect(result.semanticMatches.map((match) => match.itemId)).toEqual([
      'question-context',
    ])
    expect(result.semanticMatches[0]?.label).toBe('Semantic match')
    expect(result.semanticMatches[0]?.explanation).toContain('Matched related terms')
  })

  it('searches Topic labels as first-class knowledge items', () => {
    const result = searchKnowledge('Focus interaction context', [
      {
        id: 'topic-focus',
        type: 'topic',
        title: 'Focus interaction context',
        body: 'Relevant preparation retrieval.',
        status: 'active',
      },
    ])

    expect(result.exactMatches.map((match) => match.itemType)).toEqual(['topic'])
    expect(result.exactMatches[0]?.label).toBe('Exact match')
  })

  it('omits weak semantic matches', () => {
    const result = searchKnowledge('Focus interaction context', [weakNote])

    expect(result.exactMatches).toEqual([])
    expect(result.semanticMatches).toEqual([])
  })
})

describe('Ticket 16 contextual resurfacing', () => {
  it('surfaces strongly relevant Notes with relevance and integrity visible', () => {
    const suggestions = contextualNoteSuggestions(
      {
        projectName: 'Focus interaction',
        projectPurpose: 'Decide the Focus preparation model.',
        nextAction: 'Define context shown before a session begins.',
      },
      [note, weakNote],
      [],
    )

    expect(suggestions.map((suggestion) => suggestion.itemId)).toEqual(['note-focus'])
    expect(suggestions[0]?.integrityLabels).toEqual([
      'direct_quotation',
      'user_claim',
    ])
    expect(suggestions[0]?.explanation).toContain('directly overlaps this Project')
  })

  it('dismissal feedback reduces similar future resurfacing without deleting content', () => {
    const dismissed = contextualNoteSuggestions(
      {
        projectName: 'Focus interaction',
        projectPurpose: 'Decide the Focus preparation model.',
        nextAction: 'Define context shown before a session begins.',
      },
      [note],
      [],
    )

    const reduced = applyDismissalFeedback(dismissed, [
      { itemId: 'other-note', terms: dismissed[0]?.matchedTerms ?? [] },
    ])

    expect(reduced).toEqual([])
  })
})

describe('Ticket 16 Topic bundle', () => {
  it('gathers current Questions, important Notes, sources, claims, related Projects, and drafts', () => {
    const bundle = buildTopicBundle(
      { id: 'topic-focus', name: 'Focus interaction', summary: null },
      {
        questions: [
          {
            id: 'question-focus',
            type: 'question',
            title: 'Which context matters before Focus?',
            body: 'Resolve the Focus interaction context boundary.',
            status: 'open',
          },
        ],
        notes: [
          note,
          {
            id: 'draft-focus',
            type: 'note',
            title: 'Draft Focus outline',
            body: 'A draft for Focus interaction context.',
            integrityLabels: ['user_claim'],
            status: 'draft',
            sourceReferences: [],
          },
        ],
        projects: [
          {
            id: 'project-focus',
            type: 'project',
            title: 'Focus interaction architecture',
            body: 'Define context and preparation.',
          },
        ],
      },
    )

    expect(bundle.currentQuestions.map((item) => item.itemId)).toEqual([
      'question-focus',
    ])
    expect(bundle.importantNotes.map((item) => item.itemId)).toContain('note-focus')
    expect(bundle.sources).toEqual(['Trekie Design Bible M13'])
    expect(bundle.claims).toEqual([
      {
        noteId: 'note-focus',
        noteTitle: 'Focus retrieval constraints',
        text: 'Focus interaction preparation should show directly relevant context and omit weak adjacent material.',
      },
      {
        noteId: 'draft-focus',
        noteTitle: 'Draft Focus outline',
        text: 'A draft for Focus interaction context.',
      },
    ])
    expect(bundle.relatedProjects.map((item) => item.itemId)).toEqual([
      'project-focus',
    ])
    expect(bundle.drafts.map((item) => item.itemId)).toEqual(['draft-focus'])
  })

  it('does not include resolved Questions as current Topic questions', () => {
    const bundle = buildTopicBundle(
      { id: 'topic-focus', name: 'Focus interaction', summary: null },
      {
        questions: [
          {
            id: 'question-resolved',
            type: 'question',
            title: 'Which Focus interaction is resolved?',
            body: 'Resolved Focus interaction context.',
            status: 'answered',
          },
        ],
        notes: [],
        projects: [],
      },
    )

    expect(bundle.currentQuestions).toEqual([])
  })
})
