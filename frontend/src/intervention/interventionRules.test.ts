import { describe, expect, it } from 'vitest'
import { getInterventionGuidance } from './interventionRules'
import type { InterventionSignal, Language, RecoveryState } from './interventionTypes'

const languages: Language[] = ['en-IN', 'hi-IN', 'mr-IN', 'ta-IN']
const signals: InterventionSignal[] = ['credential_request', 'payment_request', 'remote_access', 'threat_or_urgency', 'unknown']
const recoveryStates: RecoveryState[] = ['no_action', 'clicked_link', 'shared_credentials', 'transferred_money', 'installed_remote_app', 'unsure']

describe('DURING guidance rules', () => {
  it('returns non-empty local guidance for every signal in all supported languages', () => {
    for (const language of languages) {
      for (const signal of signals) {
        const result = getInterventionGuidance(language, signal)
        expect(result.signal.label.length).toBeGreaterThan(0)
        expect(result.signal.guidance.length).toBeGreaterThan(20)
        expect(result.recovery).toBeNull()
      }
    }
  })

  it('returns recovery guidance for every recovery state in all supported languages', () => {
    for (const language of languages) {
      for (const recovery of recoveryStates) {
        const result = getInterventionGuidance(language, 'unknown', recovery)
        expect(result.recovery?.label.length).toBeGreaterThan(0)
        expect(result.recovery?.guidance.length).toBeGreaterThan(20)
      }
    }
  })

  it('provides immediate Indian cyber-fraud reporting steps after a reported transfer', () => {
    const result = getInterventionGuidance('en-IN', 'payment_request', 'transferred_money')
    expect(result.recovery?.guidance).toContain('1930')
    expect(result.recovery?.guidance).toContain('cybercrime.gov.in')
  })
})
