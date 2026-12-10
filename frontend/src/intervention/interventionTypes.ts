export type Language = 'en-IN' | 'hi-IN' | 'mr-IN' | 'ta-IN'

export type InterventionSignal =
  | 'credential_request'
  | 'payment_request'
  | 'remote_access'
  | 'threat_or_urgency'
  | 'unknown'

export type RecoveryState =
  | 'no_action'
  | 'clicked_link'
  | 'shared_credentials'
  | 'transferred_money'
  | 'installed_remote_app'
  | 'unsure'

export type SignalCopy = {
  label: string
  detail: string
  guidance: string
}

export type RecoveryCopy = {
  label: string
  guidance: string
}

export type DuringCopy = {
  mode: string
  back: string
  title: string
  subtitle: string
  alertTitle: string
  alertMessage: string
  chooseTitle: string
  changeSituation: string
  selectedTitle: string
  recoveryTitle: string
  recoveryHint: string
  readGuidance: string
  stopAudio: string
  clearSession: string
  privacy: string
  limitation: string
  noSignal: string
  signals: Record<InterventionSignal, SignalCopy>
  recovery: Record<RecoveryState, RecoveryCopy>
}
