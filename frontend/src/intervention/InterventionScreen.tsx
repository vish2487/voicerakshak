import { useEffect, useMemo, useState } from 'react'
import { DURING_COPY } from './interventionContent'
import { getInterventionGuidance } from './interventionRules'
import type { InterventionSignal, Language, RecoveryState } from './interventionTypes'

type Props = {
  language: Language
  onClose: () => void
}

const SIGNALS: InterventionSignal[] = [
  'credential_request',
  'payment_request',
  'remote_access',
  'threat_or_urgency',
  'unknown',
]

const RECOVERY_STATES: RecoveryState[] = [
  'no_action',
  'clicked_link',
  'shared_credentials',
  'transferred_money',
  'installed_remote_app',
  'unsure',
]

const SIGNAL_ICONS: Record<InterventionSignal, string> = {
  credential_request: '🔐',
  payment_request: '₹',
  remote_access: '📱',
  threat_or_urgency: '⚠',
  unknown: '?',
}

export function InterventionScreen({ language, onClose }: Props) {
  const copy = DURING_COPY[language]
  const [signal, setSignal] = useState<InterventionSignal | null>(null)
  const [recovery, setRecovery] = useState<RecoveryState | null>(null)
  const [speaking, setSpeaking] = useState(false)

  const guidance = useMemo(
    () => signal ? getInterventionGuidance(language, signal, recovery) : null,
    [language, signal, recovery],
  )

  const voiceText = useMemo(() => {
    if (!guidance) return copy.noSignal
    return [guidance.signal.guidance, guidance.recovery?.guidance].filter(Boolean).join(' ')
  }, [copy.noSignal, guidance])

  useEffect(() => () => {
    if (typeof window !== 'undefined') window.speechSynthesis?.cancel()
  }, [])

  function stopAudio() {
    window.speechSynthesis?.cancel()
    setSpeaking(false)
  }

  function readGuidance() {
    if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') return
    stopAudio()
    const utterance = new SpeechSynthesisUtterance(voiceText)
    utterance.lang = language
    utterance.onend = () => setSpeaking(false)
    utterance.onerror = () => setSpeaking(false)
    setSpeaking(true)
    window.speechSynthesis.speak(utterance)
  }

  function clearSession() {
    stopAudio()
    setSignal(null)
    setRecovery(null)
  }

  return (
    <section className="during-screen" aria-labelledby="during-title">
      <div className="during-topbar">
        <button className="during-back" type="button" onClick={onClose}>← {copy.back}</button>
        <span className="during-mode-label">{copy.mode}</span>
      </div>

      <section className="during-alert" role="alert">
        <div className="during-alert-kicker">VOICE RAKSHAK · LIVE SAFETY</div>
        <h1 id="during-title">{copy.alertTitle}</h1>
        <p>{copy.alertMessage}</p>
      </section>

      {!signal && <section className="during-section" aria-labelledby="during-choose-title">
        <h2 id="during-choose-title">{copy.chooseTitle}</h2>
        <div className="during-choice-grid">
          {SIGNALS.map((item) => {
            const option = copy.signals[item]
            return (
              <button
                className="during-choice"
                type="button"
                key={item}
                onClick={() => { setSignal(item); setRecovery(null); stopAudio() }}
              >
                <span className="during-choice-icon" aria-hidden="true">{SIGNAL_ICONS[item]}</span>
                <span className="during-choice-text"><strong>{option.label}</strong><small>{option.detail}</small></span>
                <span className="during-choice-check" aria-hidden="true">›</span>
              </button>
            )
          })}
        </div>
      </section>}

      {guidance && (
        <section className="during-guidance" aria-live="polite" aria-labelledby="during-guidance-title">
          <div className="during-guidance-kicker">{copy.selectedTitle}</div>
          <h2 id="during-guidance-title">{guidance.signal.label}</h2>
          <p>{guidance.signal.guidance}</p>
        </section>
      )}

      {signal && <button className="during-change-button" type="button" onClick={() => { setSignal(null); setRecovery(null); stopAudio() }}>{copy.changeSituation}</button>}

      {signal && (
        <section className="during-section during-recovery" aria-labelledby="during-recovery-title">
          <h2 id="during-recovery-title">{copy.recoveryTitle}</h2>
          <p className="during-section-hint">{copy.recoveryHint}</p>
          <div className="during-recovery-options">
            {RECOVERY_STATES.map((item) => (
              <button
                className={`during-recovery-option${recovery === item ? ' selected' : ''}`}
                type="button"
                key={item}
                aria-pressed={recovery === item}
                onClick={() => { setRecovery(item); stopAudio() }}
              >
                {copy.recovery[item].label}
              </button>
            ))}
          </div>
          {guidance?.recovery && (
            <div className="during-recovery-guidance" aria-live="polite">
              <strong>{guidance.recovery.label}</strong>
              <p>{guidance.recovery.guidance}</p>
            </div>
          )}
        </section>
      )}

      <div className="during-actions">
        {speaking ? (
          <button className="during-audio-button secondary" type="button" onClick={stopAudio}>■ {copy.stopAudio}</button>
        ) : (
          <button className="during-audio-button" type="button" onClick={readGuidance} disabled={!('speechSynthesis' in window)}>▶ {copy.readGuidance}</button>
        )}
        <button className="during-clear-button" type="button" onClick={clearSession}>{copy.clearSession}</button>
      </div>

      <p className="during-privacy"><strong>{copy.privacy}</strong></p>
      <p className="during-limitation">{copy.limitation}</p>
    </section>
  )
}
