import { isAbsolute } from 'node:path'
import type { WorkReportValidationFailure } from './agent-work-report.ts'

function validateReference(value: string): WorkReportValidationFailure | null {
  if (value.includes('\u0000')) {
    return { ok: false, category: 'path', field: 'reference', message: 'contains a prohibited path.' }
  }
  if (isAbsolute(value) || /^\\\\/.test(value) || /^[A-Za-z]:[\\/]/.test(value)) {
    return { ok: false, category: 'path', field: 'reference', message: 'must be relative to the paired repository root.' }
  }
  if (value.split(/[\\/]/).includes('..')) {
    return { ok: false, category: 'path', field: 'reference', message: 'must stay within the paired repository root.' }
  }
  if (/(?:^|[\\/])(?:\.env(?:[.\\/]|$)|\.git(?:[\\/]|$)|\.ssh(?:[\\/]|$)|id_(?:rsa|dsa|ecdsa|ed25519)(?:[.\\/]|$)|secrets?(?:[.\\/]|$)|credentials?(?:[.\\/]|$))/i.test(value)) {
    return { ok: false, category: 'path', field: 'reference', message: 'references a prohibited path.' }
  }
  if (/^[A-Za-z][A-Za-z\d+.-]*:\/\//.test(value)) {
    try {
      const url = new URL(value)
      if (!['http:', 'https:'].includes(url.protocol)) {
        return { ok: false, category: 'path', field: 'reference', message: 'uses an unsupported URL scheme.' }
      }
      if (url.username || url.password) {
        return { ok: false, category: 'credential', field: 'reference', message: 'contains URL credentials.' }
      }
    } catch {
      return { ok: false, category: 'path', field: 'reference', message: 'contains an invalid URL.' }
    }
  }
  return null
}

function scanText(value: string, field: string): WorkReportValidationFailure | null {
  if (
    /(?:api[_-]?key|access[_-]?token|auth(?:entication)?[_-]?token|client[_-]?secret|password|private[_-]?key|aws[_-]?(?:access[_-]?key|secret)|github[_-]?token|gh[_-]?token|secret|token|credential)\s*[:=]\s*["']?[^\s"']{6,}/i.test(
      value,
    ) ||
    /-----BEGIN [A-Z ]*PRIVATE KEY-----/i.test(value) ||
    /\bBearer\s+[A-Za-z0-9._~+/=-]{12,}/i.test(value) ||
    /\b(?:sk|pk|ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{16,}\b/.test(value) ||
    /\b(?:github_pat|xox[baprs]|npm)_[A-Za-z0-9_-]{16,}\b/i.test(value)
  ) {
    return { ok: false, category: 'credential', field, message: 'contains a credential-like value.' }
  }
  const transcriptMarkers = value.match(/(?:^|\n)\s*(?:system|assistant|user)\s*:/gi)
  if (
    (transcriptMarkers && transcriptMarkers.length >= 2) ||
    /<\|(?:system|assistant|user)\|>/i.test(value) ||
    /<(?:system|assistant|user)>/i.test(value)
  ) {
    return { ok: false, category: 'prompt', field, message: 'contains a raw prompt transcript.' }
  }
  if (/\b(?:hidden reasoning|chain of thought|private chain of thought|reasoning trace|scratchpad)\b/i.test(value)) {
    return { ok: false, category: 'prompt', field, message: 'contains hidden reasoning.' }
  }
  if (value.includes('```') || (value.split('\n').length > 30 && /\b(?:import|export|function|const)\b/.test(value))) {
    return { ok: false, category: 'source', field, message: 'contains a source blob rather than a report summary.' }
  }
  return null
}

export function scanReportValue(value: unknown, field = 'report'): WorkReportValidationFailure | null {
  if (typeof value === 'string') return scanText(value, field)
  if (Array.isArray(value)) {
    for (const [index, item] of value.entries()) {
      const result = scanReportValue(item, `${field}[${index}]`)
      if (result) return result
    }
    return null
  }
  if (!value || typeof value !== 'object') return null
  for (const [key, child] of Object.entries(value)) {
    const childField = field === 'report' ? key : `${field}.${key}`
    if (key === 'affected_refs' || key === 'evidence_refs' || key === 'dependencies') {
      if (Array.isArray(child)) {
        for (const reference of child) {
          if (typeof reference !== 'string') continue
          const result = validateReference(reference)
          if (result) return { ...result, field: childField }
        }
      }
    }
    if (key === 'reference' && typeof child === 'string') {
      const result = validateReference(child)
      if (result) return { ...result, field: childField }
    }
    const result = scanReportValue(child, childField)
    if (result) return result
  }
  return null
}
