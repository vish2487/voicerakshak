import { useEffect, useRef, useState } from 'react'
import { InterventionScreen } from './intervention/InterventionScreen'
import { smishingSamples } from './smishingSamples'

type HealthState = 'checking' | 'online' | 'offline'
type SourceType = 'call' | 'SMS' | 'WhatsApp' | 'other'
type Language = 'en-IN' | 'hi-IN' | 'mr-IN' | 'ta-IN'
type Risk = 'high' | 'caution' | 'insufficient_information'
type ActionTaken = 'none' | 'clicked' | 'credentials' | 'money' | 'remote'
type Indicator = { code: string; label: string; explanation: string }
type Assessment = {
  risk_classification: Risk
  matched_indicators: Indicator[]
  explanations: string[]
  recommended_actions: string[]
  clarifying_question: string | null
  safety_disclaimer: string
}

type SpeechResult = { isFinal: boolean; 0: { transcript: string } }
type SpeechRecognitionEvent = { resultIndex: number; results: ArrayLike<SpeechResult> }
type SpeechRecognitionErrorEvent = { error: string }
type Recognition = {
  lang: string
  continuous: boolean
  interimResults: boolean
  onstart: (() => void) | null
  onresult: ((event: SpeechRecognitionEvent) => void) | null
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}
type RecognitionConstructor = new () => Recognition
type SpeechWindow = Window & {
  SpeechRecognition?: RecognitionConstructor
  webkitSpeechRecognition?: RecognitionConstructor
}

const MAX_MESSAGE_LENGTH = 8000
const LANGUAGES: Array<{ value: Language; label: string }> = [
  { value: 'en-IN', label: 'English (India)' },
  { value: 'hi-IN', label: 'हिन्दी' },
  { value: 'mr-IN', label: 'मराठी' },
  { value: 'ta-IN', label: 'தமிழ்' },
]
const UI_COPY: Record<Language, Record<string, string>> = {
  'en-IN': {
    tagline: 'Pause. Verify. Stay in control.', duringEntry: 'On a suspicious call?', eyebrow: 'A calmer way to answer the call', title: 'Trust your voice.', titleEm: 'Verify the caller.', intro: 'Scam calls can sound like someone you know. Pause, capture what was said, and check for warning signs.', safety: 'Never share an OTP, PIN, password, or banking credential here or with an unexpected caller.', cardTitle: 'Check a message', cardIntro: 'Speak or type what the caller or sender said.', speak: 'Speak Now', stop: 'Stop listening', language: 'Assessment language', speechDisclosure: 'Browser speech recognition may process audio externally. VoiceRakshak does not receive or save your audio.', transcript: 'Message or editable transcript', placeholder: 'Tap Speak Now or type the message here…', editHint: 'You can edit the transcript before analysis.', source: 'Where did you receive it?', analyse: 'Analyse message', analysing: 'Analysing…', privacy: 'Your message is sent to the assessment service for this check only. It is not saved by VoiceRakshak.', empty: 'Add a message or transcript before analysing it.', tooLong: 'Messages must be 8,000 characters or fewer.', apiValidation: 'The message could not be assessed. Check that it is not blank and is within the 8,000 character limit.', apiFailure: 'The assessment service could not complete this request. Please try again.', invalidResponse: 'The assessment service returned an unexpected response. Please try again.', network: 'Could not reach the assessment service. Check your connection and try again.', speechUnavailable: 'Speech recognition is not available in this browser. You can type or paste the message below.', micDenied: 'Microphone permission was not granted. You can type or paste the message instead.', speechError: 'Speech recognition stopped. You can edit the transcript or type the message instead.', localeUnsupported: 'The browser could not start speech recognition for this language. You can type or paste the message instead.', speechStart: 'Speech recognition could not start. You can type or paste the message instead.', hearing: 'Hearing:', assessment: 'ASSESSMENT', high: 'High risk signals found', caution: 'Use caution', insufficient: 'Insufficient information', warningSigns: 'Warning signs', meaning: 'What this means', recommended: 'Recommended actions', clarify: 'To understand more:', listen: 'Listen to guidance', noSignals: 'No listed warning pattern was found in the text provided. That does not confirm the message or caller is genuine.', safetyBasics: 'Safety basics', takeTime: 'Take your time', urgency: 'Urgency is a reason to slow down, not speed up.', check: 'Check independently', callback: 'Call back using a number you already trust.', control: 'Keep control', codeSafety: 'Never share a code or send money under pressure.', footer: 'Simple awareness for a safer conversation.', online: 'Service connected', offline: 'Service unavailable', checking: 'Checking service',
  },
  'hi-IN': {
    tagline: 'रुकें। जाँचें। नियंत्रण अपने हाथ में रखें।', duringEntry: 'संदिग्ध कॉल पर?', eyebrow: 'कॉल का जवाब देने का शांत तरीका', title: 'अपनी समझ पर भरोसा रखें।', titleEm: 'कॉलर की पुष्टि करें।', intro: 'धोखाधड़ी वाली कॉल किसी परिचित की तरह लग सकती है। रुकें, कही गई बात लिखें और चेतावनी संकेत देखें।', safety: 'यहाँ या अनजान कॉलर के साथ OTP, PIN, पासवर्ड या बैंक जानकारी साझा न करें।', cardTitle: 'संदेश जाँचें', cardIntro: 'कॉलर या भेजने वाले की बात बोलें या लिखें।', speak: 'बोलना शुरू करें', stop: 'सुनना बंद करें', language: 'जाँच की भाषा', speechDisclosure: 'ब्राउज़र का वाक् पहचान फीचर ऑडियो को बाहरी रूप से संसाधित कर सकता है। VoiceRakshak आपका ऑडियो प्राप्त या सहेजता नहीं है।', transcript: 'संदेश या संपादन योग्य प्रतिलेख', placeholder: 'बोलना शुरू करें या संदेश यहाँ लिखें…', editHint: 'जाँच से पहले प्रतिलेख संपादित कर सकते हैं।', source: 'संदेश कहाँ मिला?', analyse: 'संदेश जाँचें', analysing: 'जाँच हो रही है…', privacy: 'संदेश केवल इस जाँच के लिए मूल्यांकन सेवा को भेजा जाता है। VoiceRakshak इसे सहेजता नहीं है।', empty: 'जाँच से पहले संदेश या प्रतिलेख लिखें।', tooLong: 'संदेश 8,000 अक्षरों से अधिक नहीं होना चाहिए।', apiValidation: 'संदेश की जाँच नहीं हो सकी। खाली संदेश और 8,000 अक्षरों की सीमा जाँचें।', apiFailure: 'मूल्यांकन सेवा यह अनुरोध पूरा नहीं कर सकी। फिर कोशिश करें।', invalidResponse: 'मूल्यांकन सेवा से अनपेक्षित जवाब मिला। फिर कोशिश करें।', network: 'मूल्यांकन सेवा तक पहुँचा नहीं जा सका। कनेक्शन जाँचकर फिर कोशिश करें।', speechUnavailable: 'इस ब्राउज़र में वाक् पहचान उपलब्ध नहीं है। नीचे संदेश लिख या चिपका सकते हैं।', micDenied: 'माइक्रोफ़ोन की अनुमति नहीं मिली। संदेश लिख या चिपका सकते हैं।', speechError: 'वाक् पहचान रुक गई। प्रतिलेख संपादित करें या संदेश लिखें।', localeUnsupported: 'ब्राउज़र इस भाषा में वाक् पहचान शुरू नहीं कर सका। संदेश लिख या चिपका सकते हैं।', speechStart: 'वाक् पहचान शुरू नहीं हो सकी। संदेश लिख या चिपका सकते हैं।', hearing: 'सुन रहा है:', assessment: 'मूल्यांकन', high: 'उच्च जोखिम के संकेत मिले', caution: 'सावधानी रखें', insufficient: 'जानकारी अपर्याप्त है', warningSigns: 'चेतावनी संकेत', meaning: 'इसका अर्थ', recommended: 'सुझाए गए कदम', clarify: 'और जानने के लिए:', listen: 'मार्गदर्शन सुनें', noSignals: 'दिए गए पाठ में पहचाना गया चेतावनी संकेत नहीं मिला। इससे संदेश या कॉलर की असलियत साबित नहीं होती।', safetyBasics: 'सुरक्षा के तरीके', takeTime: 'समय लें', urgency: 'जल्दबाज़ी का दबाव हो तो रुकें।', check: 'स्वतंत्र रूप से जाँचें', callback: 'पहले से ज्ञात नंबर पर वापस कॉल करें।', control: 'नियंत्रण अपने हाथ में रखें', codeSafety: 'दबाव में कोड साझा न करें या पैसे न भेजें।', footer: 'सुरक्षित बातचीत के लिए सरल जानकारी।', online: 'सेवा जुड़ी है', offline: 'सेवा उपलब्ध नहीं', checking: 'सेवा जाँची जा रही है',
  },
  'mr-IN': {
    tagline: 'थांबा. खात्री करा. नियंत्रण ठेवा.', duringEntry: 'संशयास्पद कॉलवर?', eyebrow: 'कॉलला उत्तर देण्याचा शांत मार्ग', title: 'स्वतःच्या निर्णयावर विश्वास ठेवा.', titleEm: 'कॉलरची खात्री करा.', intro: 'फसवणुकीचा कॉल ओळखीच्या व्यक्तीसारखा वाटू शकतो. थांबा, काय सांगितले ते नोंदवा आणि इशारे तपासा.', safety: 'येथे किंवा अनोळखी कॉलरसोबत OTP, PIN, पासवर्ड किंवा बँक तपशील शेअर करू नका.', cardTitle: 'संदेश तपासा', cardIntro: 'कॉलर किंवा पाठवणाऱ्याने काय सांगितले ते बोला किंवा लिहा.', speak: 'बोलणे सुरू करा', stop: 'ऐकणे थांबवा', language: 'तपासणीची भाषा', speechDisclosure: 'ब्राउझरचे वाक्-ओळख वैशिष्ट्य ऑडिओ बाहेर प्रक्रिया करू शकते. VoiceRakshak तुमचा ऑडिओ घेत किंवा साठवत नाही.', transcript: 'संदेश किंवा संपादनयोग्य मजकूर', placeholder: 'बोलणे सुरू करा किंवा संदेश येथे टाइप करा…', editHint: 'तपासण्यापूर्वी मजकूर संपादित करू शकता.', source: 'संदेश कुठे मिळाला?', analyse: 'संदेश तपासा', analysing: 'तपासत आहे…', privacy: 'संदेश फक्त या तपासणीसाठी मूल्यांकन सेवेकडे पाठवला जातो. VoiceRakshak तो साठवत नाही.', empty: 'तपासण्यापूर्वी संदेश किंवा मजकूर जोडा.', tooLong: 'संदेश 8,000 अक्षरांपेक्षा मोठा नसावा.', apiValidation: 'संदेश तपासता आला नाही. रिकामा मजकूर आणि 8,000 अक्षरांची मर्यादा तपासा.', apiFailure: 'मूल्यांकन सेवा ही विनंती पूर्ण करू शकली नाही. पुन्हा प्रयत्न करा.', invalidResponse: 'मूल्यांकन सेवेकडून अनपेक्षित उत्तर मिळाले. पुन्हा प्रयत्न करा.', network: 'मूल्यांकन सेवेशी संपर्क झाला नाही. कनेक्शन तपासून पुन्हा प्रयत्न करा.', speechUnavailable: 'या ब्राउझरमध्ये वाक्-ओळख उपलब्ध नाही. खाली संदेश टाइप किंवा पेस्ट करा.', micDenied: 'मायक्रोफोनची परवानगी मिळाली नाही. संदेश टाइप किंवा पेस्ट करा.', speechError: 'वाक्-ओळख थांबली. मजकूर संपादित करा किंवा टाइप करा.', localeUnsupported: 'ब्राउझरला या भाषेत वाक्-ओळख सुरू करता आली नाही. संदेश टाइप किंवा पेस्ट करा.', speechStart: 'वाक्-ओळख सुरू झाली नाही. संदेश टाइप किंवा पेस्ट करा.', hearing: 'ऐकत आहे:', assessment: 'तपासणी', high: 'उच्च जोखमीचे संकेत आढळले', caution: 'सावध राहा', insufficient: 'माहिती अपुरी आहे', warningSigns: 'इशारे', meaning: 'याचा अर्थ', recommended: 'सुचवलेली पावले', clarify: 'अधिक समजण्यासाठी:', listen: 'मार्गदर्शन ऐका', noSignals: 'दिलेल्या मजकुरात सूचीबद्ध इशारा आढळला नाही. यामुळे संदेश किंवा कॉलर खरा असल्याचे सिद्ध होत नाही.', safetyBasics: 'सुरक्षिततेचे उपाय', takeTime: 'वेळ घ्या', urgency: 'घाईचा दबाव असेल तर थांबा.', check: 'स्वतंत्रपणे तपासा', callback: 'आधीपासून माहीत असलेल्या क्रमांकावर परत कॉल करा.', control: 'नियंत्रण ठेवा', codeSafety: 'दबावाखाली कोड शेअर करू नका किंवा पैसे पाठवू नका.', footer: 'सुरक्षित संभाषणासाठी सोपी माहिती.', online: 'सेवा जोडली आहे', offline: 'सेवा उपलब्ध नाही', checking: 'सेवा तपासत आहे',
  },
  'ta-IN': {
    tagline: 'நிறுத்துங்கள். சரிபாருங்கள். கட்டுப்பாட்டில் இருங்கள்.', duringEntry: 'சந்தேக அழைப்பா?', eyebrow: 'அழைப்பை அமைதியாக எதிர்கொள்ளுங்கள்', title: 'உங்கள் உள்ளுணர்வை நம்புங்கள்.', titleEm: 'அழைப்பவரைச் சரிபாருங்கள்.', intro: 'மோசடி அழைப்புகள் தெரிந்தவரைப் போல இருக்கலாம். நிறுத்தி, கூறியதைப் பதிவு செய்து எச்சரிக்கை அறிகுறிகளைப் பாருங்கள்.', safety: 'இங்கேயோ எதிர்பாராத அழைப்பவரிடமோ OTP, PIN, கடவுச்சொல் அல்லது வங்கி விவரங்களைப் பகிர வேண்டாம்.', cardTitle: 'செய்தியைச் சரிபார்க்கவும்', cardIntro: 'அழைப்பவர் அல்லது அனுப்பியவர் கூறியதைப் பேசுங்கள் அல்லது தட்டச்சு செய்யுங்கள்.', speak: 'பேசத் தொடங்கு', stop: 'கேட்பதை நிறுத்து', language: 'மதிப்பீட்டு மொழி', speechDisclosure: 'உலாவியின் பேச்சு அறிதல் ஒலியை வெளிப்புறமாகச் செயலாக்கலாம். VoiceRakshak உங்கள் ஒலியைப் பெறவோ சேமிக்கவோ செய்யாது.', transcript: 'செய்தி அல்லது திருத்தக்கூடிய உரை', placeholder: 'பேசத் தொடங்குங்கள் அல்லது செய்தியை இங்கே தட்டச்சு செய்யுங்கள்…', editHint: 'மதிப்பீட்டிற்கு முன் உரையைத் திருத்தலாம்.', source: 'செய்தி எங்கு வந்தது?', analyse: 'செய்தியை மதிப்பிடு', analysing: 'மதிப்பிடுகிறது…', privacy: 'இந்தச் சரிபார்ப்புக்காக மட்டும் செய்தி மதிப்பீட்டு சேவைக்கு அனுப்பப்படுகிறது. VoiceRakshak அதைச் சேமிக்காது.', empty: 'மதிப்பிடுவதற்கு முன் செய்தி அல்லது உரையைச் சேர்க்கவும்.', tooLong: 'செய்தி 8,000 எழுத்துகளுக்குள் இருக்க வேண்டும்.', apiValidation: 'செய்தியை மதிப்பிட முடியவில்லை. காலியாக இல்லையா, 8,000 எழுத்துகளுக்குள் உள்ளதா எனப் பார்க்கவும்.', apiFailure: 'மதிப்பீட்டு சேவை கோரிக்கையை நிறைவேற்றவில்லை. மீண்டும் முயற்சிக்கவும்.', invalidResponse: 'மதிப்பீட்டு சேவையிலிருந்து எதிர்பாராத பதில் வந்தது. மீண்டும் முயற்சிக்கவும்.', network: 'மதிப்பீட்டு சேவையை அணுக முடியவில்லை. இணைப்பைச் சரிபார்த்து மீண்டும் முயற்சிக்கவும்.', speechUnavailable: 'இந்த உலாவியில் பேச்சு அறிதல் இல்லை. கீழே தட்டச்சு செய்யலாம் அல்லது ஒட்டலாம்.', micDenied: 'மைக்ரோஃபோன் அனுமதி இல்லை. செய்தியைத் தட்டச்சு செய்யலாம் அல்லது ஒட்டலாம்.', speechError: 'பேச்சு அறிதல் நின்றுவிட்டது. உரையைத் திருத்தவும் அல்லது தட்டச்சு செய்யவும்.', localeUnsupported: 'இந்த மொழியில் பேச்சு அறிதலை உலாவி தொடங்க முடியவில்லை. செய்தியைத் தட்டச்சு செய்யலாம் அல்லது ஒட்டலாம்.', speechStart: 'பேச்சு அறிதலைத் தொடங்க முடியவில்லை. செய்தியைத் தட்டச்சு செய்யலாம் அல்லது ஒட்டலாம்.', hearing: 'கேட்கிறது:', assessment: 'மதிப்பீடு', high: 'அதிக ஆபத்து அறிகுறிகள் உள்ளன', caution: 'எச்சரிக்கையுடன் இருங்கள்', insufficient: 'தகவல் போதவில்லை', warningSigns: 'எச்சரிக்கை அறிகுறிகள்', meaning: 'இதன் பொருள்', recommended: 'பரிந்துரைக்கப்படும் செயல்கள்', clarify: 'மேலும் புரிந்துகொள்ள:', listen: 'வழிகாட்டுதலைக் கேளுங்கள்', noSignals: 'கொடுக்கப்பட்ட உரையில் பட்டியலிடப்பட்ட எச்சரிக்கை முறை இல்லை. இதனால் செய்தி அல்லது அழைப்பவர் உண்மையானவர் என உறுதி செய்ய முடியாது.', safetyBasics: 'பாதுகாப்பு வழிகள்', takeTime: 'நேரம் எடுத்துக்கொள்ளுங்கள்', urgency: 'அவசரப்படுத்தினால் நிறுத்தி யோசியுங்கள்.', check: 'தனியாகச் சரிபாருங்கள்', callback: 'ஏற்கனவே அறிந்த எண்ணில் திரும்ப அழையுங்கள்.', control: 'கட்டுப்பாட்டில் இருங்கள்', codeSafety: 'அழுத்தத்தில் குறியீட்டைப் பகிரவோ பணம் அனுப்பவோ வேண்டாம்.', footer: 'பாதுகாப்பான உரையாடலுக்கான எளிய விழிப்புணர்வு.', online: 'சேவை இணைக்கப்பட்டுள்ளது', offline: 'சேவை கிடைக்கவில்லை', checking: 'சேவையைச் சரிபார்க்கிறது',
  },
}
const SOURCE_OPTIONS: Array<{ value: SourceType; labels: Record<Language, string> }> = [
  { value: 'call', labels: { 'en-IN': 'Phone call', 'hi-IN': 'फ़ोन कॉल', 'mr-IN': 'फोन कॉल', 'ta-IN': 'தொலைபேசி அழைப்பு' } },
  { value: 'SMS', labels: { 'en-IN': 'SMS', 'hi-IN': 'SMS', 'mr-IN': 'SMS', 'ta-IN': 'SMS' } },
  { value: 'WhatsApp', labels: { 'en-IN': 'WhatsApp', 'hi-IN': 'WhatsApp', 'mr-IN': 'WhatsApp', 'ta-IN': 'WhatsApp' } },
  { value: 'other', labels: { 'en-IN': 'Other', 'hi-IN': 'अन्य', 'mr-IN': 'इतर', 'ta-IN': 'மற்றவை' } },
]
const FLOW_COPY: Record<Language, Record<string, string>> = {
  'en-IN': {
    answer: 'Your answer (voice or typing)', answerPlaceholder: 'Add what happened or what they asked you to do…', speakAnswer: 'Speak answer', stopAnswer: 'Stop listening', reassess: 'Reassess with answer', already: 'Already acted?', chooseAction: 'Choose the closest option for recovery guidance.', none: 'No action taken', clicked: 'Suspicious link clicked', credentials: 'Credentials shared', money: 'Money transferred', remote: 'Remote-access application installed', next: 'Next steps', prevention: 'Prevention', recovery: 'Recovery', newIndicator: 'Newly identified', clear: 'Clear this session', stepNone: 'Pause, do not respond further, and verify independently using an official app or known number.', stepClicked1: 'Close the page; do not enter details or download anything.', stepClicked2: 'If you entered credentials, contact your bank through its official channel and change them there.', stepCred1: 'Contact the relevant bank or service promptly using its official app or number; ask them to secure the account.', stepCred2: 'Change affected passwords through the official service. Never share an OTP, PIN, or password here.', stepMoney1: 'Contact your bank/payment provider immediately using its official number or app and ask about reporting or attempting to stop the transfer.', stepMoney2: 'In India, report suspected cyber financial fraud promptly via 1930 or cybercrime.gov.in.', stepRemote1: 'Disconnect the device from the internet if someone may still have remote access; uninstall the app and revoke accessibility/device permissions.', stepRemote2: 'Contact your bank through its official channel from a different trusted device if banking was accessed.',
  },
  'hi-IN': {
    answer: 'अपना जवाब बोलें या लिखें', answerPlaceholder: 'क्या हुआ या आपसे क्या करने को कहा गया, यह लिखें…', speakAnswer: 'जवाब बोलें', stopAnswer: 'सुनना बंद करें', reassess: 'जवाब के साथ फिर जाँचें', already: 'क्या आपने कोई कदम उठाया?', chooseAction: 'आगे की मदद के लिए सबसे उपयुक्त विकल्प चुनें।', none: 'कोई कदम नहीं उठाया', clicked: 'संदिग्ध लिंक खोला', credentials: 'गोपनीय जानकारी साझा की', money: 'पैसे भेजे', remote: 'रिमोट-एक्सेस ऐप इंस्टॉल किया', next: 'अगले कदम', prevention: 'बचाव', recovery: 'स्थिति सुधार', newIndicator: 'नया चेतावनी संकेत', clear: 'यह सत्र साफ़ करें', stepNone: 'रुकें, जवाब न दें और आधिकारिक ऐप या पहले से ज्ञात नंबर से स्वतंत्र रूप से जाँचें।', stepClicked1: 'पेज बंद करें; कोई जानकारी न भरें और कुछ डाउनलोड न करें।', stepClicked2: 'अगर जानकारी भरी है, तो बैंक से आधिकारिक माध्यम पर संपर्क करें और वहीं से पासवर्ड बदलें।', stepCred1: 'संबंधित बैंक या सेवा से उनके आधिकारिक ऐप या नंबर पर तुरंत संपर्क करें और खाता सुरक्षित करने को कहें।', stepCred2: 'प्रभावित पासवर्ड आधिकारिक सेवा पर बदलें। यहाँ OTP, PIN या पासवर्ड साझा न करें।', stepMoney1: 'बैंक/भुगतान सेवा को उनके आधिकारिक नंबर या ऐप से तुरंत संपर्क कर भुगतान की रिपोर्ट करें और रोकने की संभावना पूछें।', stepMoney2: 'भारत में संदिग्ध साइबर वित्तीय धोखाधड़ी की सूचना जल्द 1930 या cybercrime.gov.in पर दें।', stepRemote1: 'यदि किसी को अभी भी डिवाइस का रिमोट एक्सेस हो सकता है, तो इंटरनेट बंद करें; ऐप हटाएँ और एक्सेसिबिलिटी/डिवाइस अनुमतियाँ रद्द करें।', stepRemote2: 'यदि बैंकिंग खुली थी, तो किसी दूसरे भरोसेमंद डिवाइस से बैंक के आधिकारिक माध्यम पर संपर्क करें।',
  },
  'mr-IN': {
    answer: 'तुमचे उत्तर बोला किंवा टाइप करा', answerPlaceholder: 'काय घडले किंवा तुम्हाला काय करायला सांगितले ते लिहा…', speakAnswer: 'उत्तर बोला', stopAnswer: 'ऐकणे थांबवा', reassess: 'उत्तरासह पुन्हा तपासा', already: 'तुम्ही काही कृती केली का?', chooseAction: 'पुढील मदतीसाठी योग्य पर्याय निवडा.', none: 'काहीही केले नाही', clicked: 'संशयास्पद लिंक उघडली', credentials: 'गोपनीय माहिती शेअर केली', money: 'पैसे पाठवले', remote: 'रिमोट-अॅक्सेस अॅप इन्स्टॉल केले', next: 'पुढील पावले', prevention: 'प्रतिबंध', recovery: 'पुनर्प्राप्ती', newIndicator: 'नवीन इशारा आढळला', clear: 'हे सत्र साफ करा', stepNone: 'थांबा, पुढे उत्तर देऊ नका आणि अधिकृत अॅप किंवा आधीपासून माहीत असलेल्या क्रमांकावरून स्वतंत्रपणे खात्री करा.', stepClicked1: 'पेज बंद करा; तपशील भरू नका किंवा काही डाउनलोड करू नका.', stepClicked2: 'तपशील भरले असल्यास, बँकेशी अधिकृत मार्गाने संपर्क करा आणि तिथून पासवर्ड बदला.', stepCred1: 'संबंधित बँक किंवा सेवेशी त्यांच्या अधिकृत अॅप किंवा क्रमांकावर त्वरित संपर्क करून खाते सुरक्षित करण्यास सांगा.', stepCred2: 'प्रभावित पासवर्ड अधिकृत सेवेत बदला. येथे OTP, PIN किंवा पासवर्ड शेअर करू नका.', stepMoney1: 'बँक/पेमेंट प्रदात्याशी अधिकृत क्रमांक किंवा अॅपवरून त्वरित संपर्क करा; व्यवहार कळवा आणि तो थांबवता येईल का विचारा.', stepMoney2: 'भारतात संशयित सायबर आर्थिक फसवणूक त्वरित 1930 किंवा cybercrime.gov.in वर कळवा.', stepRemote1: 'डिव्हाइसवर अजूनही रिमोट प्रवेश असू शकतो तर इंटरनेट बंद करा; अॅप काढा आणि अॅक्सेसिबिलिटी/डिव्हाइस परवानग्या रद्द करा.', stepRemote2: 'बँकिंगचा वापर झाला असल्यास, दुसऱ्या विश्वासार्ह डिव्हाइसवरून बँकेच्या अधिकृत माध्यमाशी संपर्क करा.',
  },
  'ta-IN': {
    answer: 'உங்கள் பதிலைப் பேசுங்கள் அல்லது தட்டச்சு செய்யுங்கள்', answerPlaceholder: 'என்ன நடந்தது அல்லது என்ன செய்யச் சொன்னார்கள் என்பதை எழுதுங்கள்…', speakAnswer: 'பதிலைப் பேசுங்கள்', stopAnswer: 'கேட்பதை நிறுத்து', reassess: 'பதிலுடன் மீண்டும் மதிப்பிடு', already: 'ஏற்கனவே ஏதாவது செய்தீர்களா?', chooseAction: 'அடுத்த உதவிக்குச் சரியான விருப்பத்தைத் தேர்ந்தெடுக்கவும்.', none: 'எதுவும் செய்யவில்லை', clicked: 'சந்தேக இணைப்பைத் திறந்தேன்', credentials: 'ரகசிய விவரங்களைப் பகிர்ந்தேன்', money: 'பணம் அனுப்பினேன்', remote: 'தொலைநிலை அணுகல் செயலியை நிறுவினேன்', next: 'அடுத்த படிகள்', prevention: 'தடுப்பு', recovery: 'மீட்பு', newIndicator: 'புதிய எச்சரிக்கை கண்டறியப்பட்டது', clear: 'இந்த அமர்வை அழிக்கவும்', stepNone: 'நிறுத்தி, பதிலளிக்க வேண்டாம்; அதிகாரப்பூர்வ செயலி அல்லது ஏற்கனவே தெரிந்த எண்ணைப் பயன்படுத்தித் தனியாகச் சரிபார்க்கவும்.', stepClicked1: 'பக்கத்தை மூடுங்கள்; விவரங்களை உள்ளிடவோ எதையும் பதிவிறக்கவோ வேண்டாம்.', stepClicked2: 'விவரங்களை உள்ளிட்டிருந்தால், அதிகாரப்பூர்வ வழியில் வங்கியைத் தொடர்புகொண்டு அங்கேயே கடவுச்சொல்லை மாற்றுங்கள்.', stepCred1: 'சம்பந்தப்பட்ட வங்கி அல்லது சேவையை அதன் அதிகாரப்பூர்வ செயலி அல்லது எண்ணில் உடனே தொடர்புகொண்டு கணக்கைப் பாதுகாக்கச் சொல்லுங்கள்.', stepCred2: 'பாதிக்கப்பட்ட கடவுச்சொற்களை அதிகாரப்பூர்வ சேவையில் மாற்றுங்கள். இங்கே OTP, PIN அல்லது கடவுச்சொல்லைப் பகிர வேண்டாம்.', stepMoney1: 'வங்கியை/கட்டண வழங்குநரை அதிகாரப்பூர்வ எண் அல்லது செயலியில் உடனே தொடர்புகொண்டு பரிவர்த்தனையைத் தெரிவித்து நிறுத்த முடியுமா எனக் கேளுங்கள்.', stepMoney2: 'இந்தியாவில் சந்தேகத்திற்குரிய இணைய நிதி மோசடியை 1930 அல்லது cybercrime.gov.in வழியாக உடனே புகாரளிக்கவும்.', stepRemote1: 'தொலைநிலை அணுகல் தொடரக்கூடும் எனில் இணையத்தைத் துண்டிக்கவும்; செயலியை நீக்கி அணுகல்தன்மை/சாதன அனுமதிகளை ரத்து செய்யவும்.', stepRemote2: 'வங்கி சேவை பயன்படுத்தப்பட்டிருந்தால், வேறு நம்பகமான சாதனத்திலிருந்து வங்கியின் அதிகாரப்பூர்வ வழியைத் தொடர்புகொள்ளவும்.',
  },
}

function isAssessment(value: unknown): value is Assessment {
  if (!value || typeof value !== 'object') return false
  const body = value as Partial<Assessment>
  return ['high', 'caution', 'insufficient_information'].includes(body.risk_classification ?? '')
    && Array.isArray(body.matched_indicators)
    && body.matched_indicators.every((item) => item && typeof item.code === 'string' && typeof item.label === 'string' && typeof item.explanation === 'string')
    && Array.isArray(body.explanations) && body.explanations.every((item) => typeof item === 'string')
    && Array.isArray(body.recommended_actions) && body.recommended_actions.every((item) => typeof item === 'string')
    && (typeof body.clarifying_question === 'string' || body.clarifying_question === null)
    && typeof body.safety_disclaimer === 'string'
}

function ShieldMark() {
  return <span className="brand-mark" aria-hidden="true"><svg viewBox="0 0 32 36" fill="none"><path d="M16 2.5 28 7v9.1c0 8.2-4.9 13.8-12 17.4C8.9 29.9 4 24.3 4 16.1V7l12-4.5Z" stroke="currentColor" strokeWidth="2.4"/><path d="M10 16.2h3.3l2.1-4.5 3.2 9 2.1-4.5H23" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"/></svg></span>
}

function App() {
  const [health, setHealth] = useState<HealthState>('checking')
  const [message, setMessage] = useState('')
  const [followUp, setFollowUp] = useState('')
  const [actionTaken, setActionTaken] = useState<ActionTaken>('none')
  const [previousIndicators, setPreviousIndicators] = useState<string[] | null>(null)
  const [listeningTo, setListeningTo] = useState<'message' | 'followup'>('message')
  const [sourceType, setSourceType] = useState<SourceType>('call')
  const [language, setLanguage] = useState<Language>('en-IN')
  const copy = UI_COPY[language]
  const flow = FLOW_COPY[language]
  const [assessment, setAssessment] = useState<Assessment | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [listening, setListening] = useState(false)
  const [speechMessage, setSpeechMessage] = useState('')
  const [interim, setInterim] = useState('')
  const [showDuringMode, setShowDuringMode] = useState(false)
  const recognitionRef = useRef<Recognition | null>(null)
  const recognitionResultsRef = useRef<Map<number, { isFinal: boolean; transcript: string }>>(new Map())
  const finalResultIndexesRef = useRef<Set<number>>(new Set())

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/health', { signal: controller.signal })
      .then((response) => response.ok ? response.json() : Promise.reject())
      .then((data: { status?: string }) => setHealth(data.status === 'ok' ? 'online' : 'offline'))
      .catch(() => { if (!controller.signal.aborted) setHealth('offline') })
    return () => {
      controller.abort()
      recognitionRef.current?.stop()
      window.speechSynthesis?.cancel()
    }
  }, [])

  function startListening(target: 'message' | 'followup' = 'message') {
    if (recognitionRef.current) return
    setSpeechMessage('')
    const speechWindow = window as SpeechWindow
    const RecognitionApi = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition
    if (!RecognitionApi) {
      setSpeechMessage(copy.speechUnavailable)
      return
    }
    const recognition = new RecognitionApi()
    recognitionResultsRef.current = new Map()
    finalResultIndexesRef.current = new Set()
    recognition.lang = language
    recognition.continuous = true
    recognition.interimResults = true
    recognition.onstart = () => {
      setListening(true)
      setListeningTo(target)
    }
    recognition.onresult = (event) => {
      const finalSegments: string[] = []
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index]
        const transcript = result[0].transcript
        recognitionResultsRef.current.set(index, { isFinal: result.isFinal, transcript })
        if (result.isFinal && !finalResultIndexesRef.current.has(index)) {
          finalSegments.push(transcript)
          finalResultIndexesRef.current.add(index)
        }
      }
      if (finalSegments.length) {
        const setter = target === 'followup' ? setFollowUp : setMessage
        const cleaned = finalSegments.join(' ').trim()
        if (cleaned) setter((current) => `${current}${current && !current.endsWith(' ') ? ' ' : ''}${cleaned}`.slice(0, MAX_MESSAGE_LENGTH))
      }
      const interimText = [...recognitionResultsRef.current.entries()]
        .filter(([, result]) => !result.isFinal)
        .sort(([left], [right]) => left - right)
        .map(([, result]) => result.transcript)
        .join('')
      setInterim(interimText)
    }
    recognition.onerror = (event) => {
      setSpeechMessage(event.error === 'not-allowed' ? copy.micDenied
        : event.error === 'language-not-supported' ? copy.localeUnsupported : copy.speechError)
      try { recognition.stop() } catch { /* The browser may already have stopped it. */ }
    }
    recognition.onend = () => {
      if (recognitionRef.current === recognition) recognitionRef.current = null
      setListening(false)
      setInterim('')
    }
    recognitionRef.current = recognition
    try {
      recognition.start()
    } catch {
      recognitionRef.current = null
      setListening(false)
      setSpeechMessage(copy.speechStart)
    }
  }

  function stopListening() {
    try { recognitionRef.current?.stop() } catch { /* The browser may already have stopped it. */ }
    setListening(false)
    setInterim('')
  }

  function openDuringMode() {
    stopListening()
    window.speechSynthesis?.cancel()
    setShowDuringMode(true)
  }

  async function analyseMessage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setAssessment(null)
    setFollowUp('')
    setActionTaken('none')
    if (!message.trim()) {
      setError(copy.empty)
      return
    }
    if (message.length > MAX_MESSAGE_LENGTH) {
      setError(copy.tooLong)
      return
    }
    setLoading(true)
    try {
      let response: Response
      try {
        response = await fetch('/api/assess', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message, source_type: sourceType, language }),
        })
      } catch {
        throw new Error(copy.network)
      }
      if (!response.ok) {
        if (response.status === 422) throw new Error(copy.apiValidation)
        throw new Error(copy.apiFailure)
      }
      const body: unknown = await response.json()
      if (!isAssessment(body)) throw new Error(copy.invalidResponse)
      setAssessment(body)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : copy.network)
    } finally {
      setLoading(false)
    }
  }

  async function submitFollowUp(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!assessment || !followUp.trim()) return
    const prior = assessment.matched_indicators.map((indicator) => indicator.code)
    setPreviousIndicators(prior)
    setLoading(true)
    setError('')
    try {
      const combined = `${message}\nAdditional detail: ${followUp.trim()}`
      const response = await fetch('/api/assess', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: combined, source_type: sourceType, language }) })
      if (!response.ok) throw new Error(copy.apiFailure)
      const body: unknown = await response.json()
      if (!isAssessment(body)) throw new Error(copy.invalidResponse)
      setMessage(combined)
      setFollowUp('')
      setAssessment(body)
    } catch (cause) { setError(cause instanceof Error ? cause.message : copy.network) }
    finally { setLoading(false) }
  }

  function clearSession() {
    stopListening()
    window.speechSynthesis?.cancel()
    setMessage(''); setFollowUp(''); setAssessment(null); setPreviousIndicators(null); setActionTaken('none'); setError('')
  }

  function listenToGuidance() {
    if (!assessment || !('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const guidance = [...assessment.explanations, ...assessment.recommended_actions, assessment.safety_disclaimer].join('. ')
    const utterance = new SpeechSynthesisUtterance(guidance)
    utterance.lang = language
    window.speechSynthesis.speak(utterance)
  }

  return (
    <main>
      <header className="site-header">
        <a className="brand" href="#home" aria-label="VoiceRakshak home"><ShieldMark /><span className="brand-name">voice<span>rakshak</span><small>AI</small></span></a>
        <span className="header-tagline">{copy.tagline}</span>
        <button className="during-entry-button" type="button" onClick={openDuringMode}>{copy.duringEntry}</button>
      </header>

      {showDuringMode ? (
        <InterventionScreen language={language} onClose={() => setShowDuringMode(false)} />
      ) : (
        <>
      <section className="hero" id="home">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-dot" /> {copy.eyebrow}</div>
          <h1>{copy.title}<br /><em>{copy.titleEm}</em></h1>
          <p className="hero-intro">{copy.intro}</p>
          <p className="hero-safety">{copy.safety}</p>
        </div>
        <form className="assessment-card" onSubmit={analyseMessage}>
          <div className="card-heading"><span className="card-icon"><ShieldMark /></span><div><h2>{copy.cardTitle}</h2><p>{copy.cardIntro}</p></div></div>
          <button className={`speak-button${listening && listeningTo === 'message' ? ' listening' : ''}`} type="button" onClick={listening && listeningTo === 'message' ? stopListening : () => startListening('message')} aria-pressed={listening && listeningTo === 'message'}>
            <span className="mic-icon" aria-hidden="true">{listening ? '■' : '●'}</span>{listening ? copy.stop : copy.speak}
          </button>
          <label className="language-field" htmlFor="language">{copy.language}<select id="language" value={language} disabled={loading} onChange={(event) => { stopListening(); setLanguage(event.target.value as Language); setAssessment(null); setError('') }}>{LANGUAGES.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}</select></label>
          <div className="speech-note" aria-live="polite">{speechMessage || copy.speechDisclosure}</div>
          <details className="sample-library">
            <summary>Try a sample SMS <small>Synthetic demonstrations · 20 examples</small></summary>
            <label className="field-label" htmlFor="sample-sms">Choose a scenario</label>
            <select id="sample-sms" value="" onChange={(event) => { const sample = smishingSamples.find(([id]) => id === event.target.value); if (sample) { setMessage(sample[3]); setSourceType('SMS'); setAssessment(null); setError('') } }}>
              <option value="">Select a sample…</option>
              {smishingSamples.map(([id, name, category]) => <option value={id} key={id}>{id} · {name} · {category}</option>)}
            </select>
          </details>
          <label className="field-label" htmlFor="transcript">{copy.transcript}</label>
          <textarea id="transcript" value={message} onChange={(event) => setMessage(event.target.value)} placeholder={copy.placeholder} maxLength={MAX_MESSAGE_LENGTH + 1} rows={5} />
          <div className="transcript-meta"><span>{interim && listening ? `${copy.hearing} ${interim}` : copy.editHint}</span><span>{message.length.toLocaleString()} / {MAX_MESSAGE_LENGTH.toLocaleString()}</span></div>
          <label className="field-label" htmlFor="source-type">{copy.source}</label>
          <select id="source-type" value={sourceType} onChange={(event) => setSourceType(event.target.value as SourceType)}>
            {SOURCE_OPTIONS.map((option) => <option value={option.value} key={option.value}>{option.labels[language]}</option>)}
          </select>
          <button className="analyse-button" type="submit" disabled={loading}>{loading ? <><span className="spinner" aria-hidden="true" /> {copy.analysing}</> : <>{copy.analyse} <span aria-hidden="true">→</span></>}</button>
          <p className="privacy-notice"><span aria-hidden="true">⌑</span> {copy.privacy}</p>
          {error && <p className="form-error" role="alert">{error}</p>}
        </form>
      </section>

      {assessment && <section className={`results ${assessment.risk_classification}`} aria-labelledby="results-title" aria-live="polite">
        <div className="results-header"><div><span className="section-kicker">{copy.assessment}</span><h2 id="results-title">{assessment.risk_classification === 'high' ? copy.high : assessment.risk_classification === 'caution' ? copy.caution : copy.insufficient}</h2></div>
          {'speechSynthesis' in window && <button className="listen-button" type="button" onClick={listenToGuidance}>▶ {copy.listen} <span>· {LANGUAGES.find((item) => item.value === language)?.label}</span></button>}
        </div>
        {assessment.matched_indicators.length > 0 ? <div className="warning-list"><h3>{copy.warningSigns}</h3>{assessment.matched_indicators.map((indicator) => <article className={`warning-item${previousIndicators !== null && !previousIndicators.includes(indicator.code) ? ' newly-identified' : ''}`} key={indicator.code}><span className="warning-mark" aria-hidden="true">!</span><div><h4>{indicator.label}{previousIndicators !== null && !previousIndicators.includes(indicator.code) ? ` · ${flow.newIndicator}` : ''}</h4><p>{indicator.explanation}</p></div></article>)}</div> : <p className="no-signals">{copy.noSignals}</p>}
        {assessment.explanations.length > 0 && <div className="explanations"><h3>{copy.meaning}</h3><ul>{assessment.explanations.map((explanation, index) => <li key={`${index}-${explanation}`}>{explanation}</li>)}</ul></div>}
        <div className="recommended"><h3>{copy.recommended}</h3><ul>{assessment.recommended_actions.map((action, index) => <li key={`${index}-${action}`}>{action}</li>)}</ul></div>
        {assessment.clarifying_question && <p className="clarifying-question"><strong>{copy.clarify}</strong> {assessment.clarifying_question}</p>}
        {assessment.clarifying_question && <form className="follow-up" onSubmit={submitFollowUp}><label className="field-label" htmlFor="follow-up-answer">{flow.answer}</label><textarea id="follow-up-answer" value={followUp} onChange={(event) => setFollowUp(event.target.value)} maxLength={MAX_MESSAGE_LENGTH} rows={3} placeholder={flow.answerPlaceholder} /><button type="button" className="listen-button" onClick={listening && listeningTo === 'followup' ? stopListening : () => startListening('followup')}>{listening && listeningTo === 'followup' ? flow.stopAnswer : flow.speakAnswer}</button><button className="analyse-button" disabled={loading || !followUp.trim()} type="submit">{flow.reassess} →</button></form>}
        <div className="acted-workflow"><h3>{flow.already}</h3><p>{flow.chooseAction}</p><select aria-label={flow.already} value={actionTaken} onChange={(event) => setActionTaken(event.target.value as ActionTaken)}><option value="none">{flow.none}</option><option value="clicked">{flow.clicked}</option><option value="credentials">{flow.credentials}</option><option value="money">{flow.money}</option><option value="remote">{flow.remote}</option></select><h3>{flow.next} · {actionTaken === 'none' ? flow.prevention : flow.recovery}</h3><ul>{actionTaken === 'none' ? <li>{flow.stepNone}</li> : actionTaken === 'clicked' ? <><li>{flow.stepClicked1}</li><li>{flow.stepClicked2}</li></> : actionTaken === 'credentials' ? <><li>{flow.stepCred1}</li><li>{flow.stepCred2}</li></> : actionTaken === 'money' ? <><li>{flow.stepMoney1}</li><li>{flow.stepMoney2}</li></> : <><li>{flow.stepRemote1}</li><li>{flow.stepRemote2}</li></>}</ul></div>
        <button type="button" className="listen-button clear-session" onClick={clearSession}>{flow.clear}</button>
        <p className="disclaimer">{assessment.safety_disclaimer}</p>
      </section>}

      <section className="principles" aria-label={copy.safetyBasics}>
        <div className="principle"><span className="principle-icon">◷</span><div><h2>{copy.takeTime}</h2><p>{copy.urgency}</p></div></div>
        <div className="principle"><span className="principle-icon">◎</span><div><h2>{copy.check}</h2><p>{copy.callback}</p></div></div>
        <div className="principle"><span className="principle-icon">◇</span><div><h2>{copy.control}</h2><p>{copy.codeSafety}</p></div></div>
      </section>
        </>
      )}
      <footer className="site-footer"><a className="brand footer-brand" href="#home"><ShieldMark /><span className="brand-name">voice<span>rakshak</span><small>AI</small></span></a><span className="footer-note">{copy.footer}</span><span className={`health-status ${health}`} role="status"><i />{health === 'checking' ? copy.checking : health === 'online' ? copy.online : copy.offline}</span></footer>
    </main>
  )
}

export default App
