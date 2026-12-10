import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { InterventionScreen } from './InterventionScreen'

describe('DURING intervention screen', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('shows immediate guidance without requesting microphone access or calling the backend', () => {
    const onClose = vi.fn()
    const fetchSpy = vi.fn()
    const speechRecognition = vi.fn()
    const localStorageWrite = vi.fn()
    const sessionStorageWrite = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)
    vi.stubGlobal('SpeechRecognition', speechRecognition)
    vi.stubGlobal('localStorage', { setItem: localStorageWrite })
    vi.stubGlobal('sessionStorage', { setItem: sessionStorageWrite })
    render(<InterventionScreen language="en-IN" onClose={onClose} />)

    expect(screen.getByRole('heading', { name: /stop\. you are in control/i })).toBeInTheDocument()
    expect(screen.getByText(/do not share your otp/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /share an otp, pin or password/i })).toBeEnabled()
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(speechRecognition).not.toHaveBeenCalled()
    expect(localStorageWrite).not.toHaveBeenCalled()
    expect(sessionStorageWrite).not.toHaveBeenCalled()
  })

  it('shows selected intervention and then recovery guidance', () => {
    render(<InterventionScreen language="en-IN" onClose={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: /share an otp, pin or password/i }))

    expect(screen.getByRole('heading', { name: /share an otp, pin or password/i })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /what is the caller asking you to do/i })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /have you already taken any action/i })).toBeInTheDocument()
    expect(screen.getByText(/do not share the code, pin or password/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /i shared an otp or credentials/i }))
    expect(screen.getByText(/contact your bank or the relevant service provider immediately/i)).toBeInTheDocument()
  })

  it('can clear the in-memory selections and return to the home screen', () => {
    const onClose = vi.fn()
    render(<InterventionScreen language="en-IN" onClose={onClose} />)
    fireEvent.click(screen.getByRole('button', { name: /transfer money or scan a qr code/i }))
    fireEvent.click(screen.getByRole('button', { name: /i transferred money/i }))
    fireEvent.click(screen.getByRole('button', { name: /clear this screen/i }))

    expect(screen.queryByText(/contact your bank or payment provider immediately/i)).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /back to home/i }))
    expect(onClose).toHaveBeenCalledOnce()
  })


  it('plays guidance only after an explicit tap and allows the user to stop it', () => {
    const speechSynthesis = { cancel: vi.fn(), speak: vi.fn() }
    class MockUtterance {
      lang = ''
      onend: (() => void) | null = null
      onerror: (() => void) | null = null
      constructor(public text: string) {}
    }
    vi.stubGlobal('speechSynthesis', speechSynthesis)
    vi.stubGlobal('SpeechSynthesisUtterance', MockUtterance)
    render(<InterventionScreen language="en-IN" onClose={vi.fn()} />)

    expect(speechSynthesis.speak).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: /read guidance aloud/i }))
    expect(speechSynthesis.speak).toHaveBeenCalledOnce()
    fireEvent.click(screen.getByRole('button', { name: /stop audio/i }))
    expect(speechSynthesis.cancel).toHaveBeenCalled()
  })

  it('shows localised guidance in Hindi, Marathi and Tamil', () => {
    const { rerender } = render(<InterventionScreen language="hi-IN" onClose={vi.fn()} />)
    expect(screen.getByRole('heading', { name: /रुकें। नियंत्रण आपके हाथ में है।/i })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /OTP, PIN या पासवर्ड माँगना/i }))
    expect(screen.getByRole('region', { name: /OTP, PIN या पासवर्ड माँगना/i })).toHaveTextContent(/OTP, PIN या पासवर्ड साझा न करें/i)

    rerender(<InterventionScreen language="mr-IN" onClose={vi.fn()} />)
    expect(screen.getByRole('heading', { name: /थांबा\. नियंत्रण तुमच्या हातात आहे\./i })).toBeInTheDocument()
    rerender(<InterventionScreen language="ta-IN" onClose={vi.fn()} />)
    expect(screen.getByRole('heading', { name: /நிறுத்துங்கள்\. கட்டுப்பாடு உங்கள் கையில்\./i })).toBeInTheDocument()
  })
})
