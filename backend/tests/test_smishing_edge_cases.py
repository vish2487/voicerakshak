import pytest

from app.fraud_detection import assess_message


@pytest.mark.parametrize(("message", "code"), [
    ("Your parcel couldn't be delivered due to an incomplete address. Update details here: [link]", "smishing_s01"),
    ("Alert: Unusual login detected on your bank account. Verify immediately to avoid suspension: [link]", "smishing_s02"),
    ("Congrats! You've been selected for a free gift card. Claim your reward before it expires: [link]", "smishing_s03"),
    ("Hey, are you free? I need a quick favor and can't talk right now—can you grab a couple gift cards?", "smishing_s04"),
    ("Hey, my phone broke and I'm using a temp number. Can you text me back urgently?", "smishing_s05"),
    ("Hi Sarah, are we still on for coffee tomorrow? Oops, sorry, wrong number!", "smishing_s06"),
    ("Your resume caught our eye for a remote data-entry role paying ₹3,000/day. Reply to start!", "smishing_s07"),
    ("Pending traffic/toll notice under your vehicle number. Settle today to avoid late fees: [link]", "smishing_s08"),
    ("You have a pending tax refund waiting. Submit your details to process payment: [link]", "smishing_s09"),
    ("Your account was accessed from a new device in another country. Secure it now: [link]", "smishing_s10"),
    ("We noticed a login attempt. Share the one-time code just sent to your phone to cancel it.", "credential_harvesting"),
    ("Your annual antivirus plan is auto-renewing for $299 today. Call [number] to cancel.", "smishing_s12"),
    ("Insider alert: This token is about to 10x tonight. Join our private group before it's too late: [link]", "smishing_s13"),
    ("Pre-approved instant personal loan up to ₹10 lakh with zero paperwork. Tap to apply: [link]", "smishing_s14"),
    ("Your recent online order was refunded in error. Confirm your card details to reverse: [link]", "smishing_s15"),
    ("You won the weekly draw! Reply with your full name and address to claim your cash prize.", "smishing_s16"),
    ("Your phone security is outdated and exposed to malware. Download the patch here: [link]", "smishing_s17"),
    ("Hey handsome, saw your profile! Check out my pics here: [link]", "smishing_s18"),
    ("Final notice: Your electricity connection will be disconnected tonight. Pay now: [link]", "smishing_s19"),
    ("Complete a customer survey and get a mystery box shipped free. Start here: [link]", "smishing_s20"),
])
def test_smishing_examples_return_explainable_indicators(message, code):
    result = assess_message(message)
    indicators = {item.code: item for item in result.matched_indicators}
    assert code in indicators
    assert indicators[code].explanation
    assert result.recommended_actions
    assert result.risk_classification in {"high", "caution", "insufficient_information"}


@pytest.mark.parametrize("message", [
    "Your bank OTP 123456 is 2FA login code. Never share it.",
    "Never share your OTP with anyone. This is a warning about scams.",
    "Educational article: scammers ask people to share a one-time code.",
    "Your parcel is out for delivery today.",
    "Your bank transaction was completed successfully.",
    "Legitimate job advertisement: apply with your CV; no fees required.",
    "Your electricity bill is due next week. View it in the official app.",
    "Your subscription renewal is confirmed in the official app.",
    "Hi, sorry, wrong number. Have a nice day.",
    "Learn about diversified investing and the risks of guaranteed returns.",
    "The government portal has received your application.",
    "A friendly romantic hello from a new contact.",
])
def test_benign_or_ambiguous_messages_are_not_high(message):
    assert assess_message(message).risk_classification != "high"


def test_unicode_compatibility_and_whitespace_normalization():
    result = assess_message("ALERT:\n\tUnusual   login detected on your bank account. Verify immediately to avoid suspension [link]")
    assert "smishing_s02" in {item.code for item in result.matched_indicators}


def test_utility_officer_contact_pressure_exact_sms_is_caution():
    message = (
        "Your Electricity Power will be disconnected tonight at 9:30 pm because your previous month bill was not updated. "
        "Please immediately contact with our electricity officer 9898XXXXXX."
    )
    result = assess_message(message)

    indicators = {item.code: item for item in result.matched_indicators}
    assert result.risk_classification == "caution"
    assert "utility_contact_pressure" in indicators
    assert "independently sourced official website or customer-care number" in indicators["utility_contact_pressure"].explanation
    assert any("independently sourced official website or customer-care number" in action for action in result.recommended_actions)


def test_urgent_utility_payment_demand_keeps_existing_s19_high_risk():
    result = assess_message("Final notice: Your electricity connection will be disconnected tonight. Pay now to avoid cutoff.")

    assert result.risk_classification == "high"
    assert "smishing_s19" in {item.code for item in result.matched_indicators}


def test_routine_utility_reminder_is_not_flagged():
    result = assess_message("Your electricity bill is due next week. View it in the official app.")

    assert result.risk_classification == "insufficient_information"
    assert result.matched_indicators == []


def test_advice_not_to_contact_unknown_utility_number_is_not_flagged():
    result = assess_message(
        "Your electricity will be disconnected tonight. Do not contact the unknown number; check with the provider instead."
    )

    assert "utility_contact_pressure" not in {item.code for item in result.matched_indicators}


def test_educational_utility_scam_warning_is_excluded():
    result = assess_message(
        "Warning about scams: messages may threaten electricity disconnection tonight and tell you to contact an officer."
    )

    assert "utility_contact_pressure" not in {item.code for item in result.matched_indicators}


def test_utility_reference_without_deadline_or_contact_request_is_not_flagged():
    result = assess_message("The electricity connection and water service details are listed on my account.")

    assert result.risk_classification == "insufficient_information"
    assert result.matched_indicators == []


@pytest.mark.parametrize(
    ("language", "message"),
    [
        ("hi-IN", "आज रात बिजली बंद होगी। तुरंत बिजली अधिकारी से इस नंबर पर संपर्क करें 9876543210।"),
        ("mr-IN", "आज वीज बंद होईल. लगेच वीज अधिकाऱ्याशी या क्रमांकावर संपर्क करा 9876543210."),
        ("ta-IN", "இன்று மின்சாரம் துண்டிக்கப்படும். உடனே மின் அதிகாரியை தொடர்பு கொள்ளவும் 9876543210."),
    ],
)
def test_utility_contact_pressure_has_localized_indicator_and_verification_action(language, message):
    result = assess_message(message, language)
    indicators = {item.code: item for item in result.matched_indicators}

    assert result.risk_classification == "caution"
    assert "utility_contact_pressure" in indicators
    assert indicators["utility_contact_pressure"].label
    assert indicators["utility_contact_pressure"].explanation
    expected_verification_text = {
        "hi-IN": "स्वतंत्र रूप से खोजी गई आधिकारिक वेबसाइट",
        "mr-IN": "स्वतंत्रपणे शोधलेल्या अधिकृत वेबसाइटवर",
        "ta-IN": "நீங்களே தேடிக் கண்டறிந்து சரிபார்க்கவும்",
    }
    assert expected_verification_text[language] in result.recommended_actions[-1]
