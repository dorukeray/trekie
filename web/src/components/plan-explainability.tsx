export type PlanProposalMetadata = {
  readonly engine: 'deterministic_explainable_engine' | 'manual_fallback_engine'
  readonly inputFingerprint: string
  readonly recommendation: string
  readonly reason: string
  readonly evidence: readonly {
    readonly label: string
    readonly value: string
    readonly detail: string
  }[]
  readonly effect: string
  readonly confidence: 'high' | 'medium' | 'low'
  readonly reversalPath: string
  readonly manualFallback: {
    readonly available: true
    readonly reason: string
  }
  readonly overrideSummary: {
    readonly protectedWorkTitles: readonly string[]
    readonly reducedScope: string | null
    readonly excludedWorkTitles: readonly string[]
    readonly replacementOutcomeName: string | null
    readonly orderedWorkTitles: readonly string[]
  }
  readonly basedOn: {
    readonly acceptedPlanId: string
    readonly acceptedPlanRevision: number
    readonly inputFingerprint: string
  } | null
}

export function ExplainablePlanCard({
  proposal,
}: {
  proposal: PlanProposalMetadata | null
}) {
  if (!proposal) return null

  return (
    <div className="mt-4 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
      <p className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
        {proposal.engine === 'manual_fallback_engine'
          ? 'Manual fallback proposal'
          : 'Explainable proposal'}
      </p>
      <dl className="mt-3 grid gap-3">
        <div>
          <dt className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
            Recommendation
          </dt>
          <dd className="mt-1 text-[length:var(--text-sm)]">
            {proposal.recommendation}
          </dd>
        </div>
        <div>
          <dt className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
            Reason
          </dt>
          <dd className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
            {proposal.reason}
          </dd>
        </div>
        <div>
          <dt className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
            Evidence
          </dt>
          <dd className="mt-2">
            <ul className="grid gap-2">
              {proposal.evidence.map((item) => (
                <li key={item.label} className="text-[length:var(--text-sm)]">
                  <span className="font-medium">{item.label}:</span> {item.value}
                  <span className="block text-[var(--color-text-secondary)]">
                    {item.detail}
                  </span>
                </li>
              ))}
            </ul>
          </dd>
        </div>
        <div>
          <dt className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
            Effect
          </dt>
          <dd className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
            {proposal.effect}
          </dd>
        </div>
        <div>
          <dt className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
            Confidence
          </dt>
          <dd className="mt-1 text-[length:var(--text-sm)] capitalize">
            {proposal.confidence}
          </dd>
        </div>
        <div>
          <dt className="text-[length:var(--text-xs)] font-medium text-[var(--color-text-muted)]">
            Reversal path
          </dt>
          <dd className="mt-1 text-[length:var(--text-sm)] text-[var(--color-text-secondary)]">
            {proposal.reversalPath}
          </dd>
        </div>
      </dl>
      <p className="mt-4 text-[length:var(--text-xs)] leading-[var(--leading-reading)] text-[var(--color-text-muted)]">
        {proposal.manualFallback.reason}
      </p>
    </div>
  )
}
