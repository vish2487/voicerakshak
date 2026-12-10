from typing import Literal

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from pydantic import BaseModel, Field
from fastapi.responses import JSONResponse

from app.fraud_detection import MAX_MESSAGE_LENGTH, assess_message

app = FastAPI(
    title="VoiceRakshak AI API",
    description="A minimal API for the VoiceRakshak AI application.",
    version="0.1.0",
)


@app.exception_handler(RequestValidationError)
async def sanitized_validation_error(_request: Request, exc: RequestValidationError) -> JSONResponse:
    """Avoid reflecting submitted message content in validation responses."""
    details = [
        {"loc": error.get("loc", ()), "msg": error.get("msg", "Invalid request"), "type": error.get("type", "value_error")}
        for error in exc.errors()
    ]
    return JSONResponse(status_code=422, content={"detail": details})


@app.get("/health", tags=["health"])
def health() -> dict[str, str]:
    """Report that the API process is ready."""
    return {"status": "ok"}


class AssessmentRequest(BaseModel):
    message: str = Field(min_length=1, max_length=MAX_MESSAGE_LENGTH)
    source_type: Literal["call", "SMS", "WhatsApp", "other"] = "other"
    language: Literal["en-IN", "hi-IN", "mr-IN", "ta-IN"] = "en-IN"


class IndicatorResponse(BaseModel):
    code: str
    label: str
    explanation: str


class AssessmentResponse(BaseModel):
    risk_classification: Literal["high", "caution", "insufficient_information"]
    matched_indicators: list[IndicatorResponse]
    explanations: list[str]
    recommended_actions: list[str]
    clarifying_question: str | None
    safety_disclaimer: str


@app.post("/assess", response_model=AssessmentResponse, tags=["assessment"])
def assess(payload: AssessmentRequest) -> AssessmentResponse:
    """Assess text for a limited set of safety warning patterns.

    The request body is processed in memory and is never logged or persisted.
    """
    if not payload.message.strip():
        raise HTTPException(status_code=422, detail="message must not be blank")

    result = assess_message(payload.message, payload.language)
    source_actions = {
        "en-IN": {
            "call": "End or pause the call; call back using a number from the institution’s official app or card.",
            "SMS": "Do not reply to the SMS or use its links or phone numbers; check through the official app.",
            "WhatsApp": "Do not forward the message or use its links; verify through a separately known contact or official app.",
            "other": "Verify through a known official channel that you find independently.",
        },
        "hi-IN": {
            "call": "कॉल रोकें या समाप्त करें; संस्था के आधिकारिक ऐप या कार्ड पर दिए नंबर से वापस कॉल करें।",
            "SMS": "SMS का जवाब न दें और उसके लिंक या नंबर का उपयोग न करें; आधिकारिक ऐप से जाँचें।",
            "WhatsApp": "संदेश को आगे न भेजें और उसके लिंक का उपयोग न करें; अलग से ज्ञात संपर्क या आधिकारिक ऐप से जाँचें।",
            "other": "स्वतंत्र रूप से ढूँढे गए आधिकारिक माध्यम से जाँचें।",
        },
        "mr-IN": {
            "call": "कॉल थांबवा किंवा संपवा; संस्थेच्या अधिकृत अॅप किंवा कार्डवरील क्रमांकावर परत कॉल करा.",
            "SMS": "SMS ला उत्तर देऊ नका किंवा त्यातील लिंक/क्रमांक वापरू नका; अधिकृत अॅपवर तपासा.",
            "WhatsApp": "संदेश पुढे पाठवू नका किंवा त्यातील लिंक वापरू नका; स्वतंत्रपणे माहीत असलेल्या संपर्कातून किंवा अधिकृत अॅपवरून तपासा.",
            "other": "स्वतः शोधलेल्या अधिकृत माध्यमातून खात्री करा.",
        },
        "ta-IN": {
            "call": "அழைப்பை நிறுத்துங்கள் அல்லது துண்டியுங்கள்; நிறுவனத்தின் அதிகாரப்பூர்வ செயலி அல்லது அட்டையில் உள்ள எண்ணை அழையுங்கள்.",
            "SMS": "SMS-க்கு பதிலளிக்கவோ அதிலுள்ள இணைப்பு அல்லது எண்ணைப் பயன்படுத்தவோ வேண்டாம்; அதிகாரப்பூர்வ செயலியில் சரிபார்க்கவும்.",
            "WhatsApp": "செய்தியைப் பகிரவோ அதிலுள்ள இணைப்பைப் பயன்படுத்தவோ வேண்டாம்; தனியாகத் தெரிந்த தொடர்பு அல்லது அதிகாரப்பூர்வ செயலி வழியாகச் சரிபார்க்கவும்.",
            "other": "நீங்களே தனியாகக் கண்டறிந்த அதிகாரப்பூர்வ வழியில் சரிபார்க்கவும்.",
        },
    }
    return AssessmentResponse(
        risk_classification=result.risk_classification,
        matched_indicators=[indicator.__dict__ for indicator in result.matched_indicators],
        explanations=result.explanations,
        recommended_actions=[source_actions[payload.language][payload.source_type], *result.recommended_actions],
        clarifying_question=result.clarifying_question,
        safety_disclaimer=result.safety_disclaimer,
    )
