export class AgentContinuityError extends Error {
  readonly code: 'not_found' | 'conflict' | 'bad_request'

  constructor(code: AgentContinuityError['code'], message: string) {
    super(message)
    this.name = 'AgentContinuityError'
    this.code = code
  }
}
