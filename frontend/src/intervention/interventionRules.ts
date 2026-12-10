import { DURING_COPY } from './interventionContent'
import type { InterventionSignal, Language, RecoveryState } from './interventionTypes'

export function getInterventionGuidance(
  language: Language,
  signal: InterventionSignal,
  recovery: RecoveryState | null = null,
) {
  const copy = DURING_COPY[language]
  return {
    signal: copy.signals[signal],
    recovery: recovery ? copy.recovery[recovery] : null,
  }
}
