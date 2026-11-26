simport os
import re
from io import BytesIO

import pytesseract
from flask import Flask, jsonify, render_template, request
from langdetect import DetectorFactory, LangDetectException, detect_langs
from PIL import Image, UnidentifiedImageError
from werkzeug.exceptions import RequestEntityTooLarge


app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 5 * 1024 * 1024
DetectorFactory.seed = 0
if os.environ.get("TESSERACT_CMD"):
    pytesseract.pytesseract.tesseract_cmd = os.environ["TESSERACT_CMD"]

ALLOWED_EXTENSIONS = {"jpg", "jpeg", "png", "webp"}
LANGUAGE_NAMES = {
    "af": "Afrikaans", "ar": "Arabic", "bg": "Bulgarian", "bn": "Bengali",
    "ca": "Catalan", "cs": "Czech", "cy": "Welsh", "da": "Danish",
    "de": "German", "el": "Greek", "en": "English", "es": "Spanish",
    "et": "Estonian", "fa": "Persian", "fi": "Finnish", "fr": "French",
    "gu": "Gujarati", "he": "Hebrew", "hi": "Hindi", "hr": "Croatian",
    "hu": "Hungarian", "id": "Indonesian", "it": "Italian", "ja": "Japanese",
    "kn": "Kannada", "ko": "Korean", "lt": "Lithuanian", "lv": "Latvian",
    "mk": "Macedonian", "ml": "Malayalam", "mr": "Marathi", "ne": "Nepali",
    "nl": "Dutch", "no": "Norwegian", "pa": "Punjabi", "pl": "Polish",
    "pt": "Portuguese", "ro": "Romanian", "ru": "Russian", "sk": "Slovak",
    "sl": "Slovenian", "sq": "Albanian", "sv": "Swedish", "sw": "Swahili",
    "ta": "Tamil", "te": "Telugu", "th": "Thai", "tl": "Filipino",
    "tr": "Turkish", "uk": "Ukrainian", "ur": "Urdu", "vi": "Vietnamese",
    "zh-cn": "Chinese (Simplified)", "zh-tw": "Chinese (Traditional)",
}
ROMANIZED_KANNADA_TERMS = {
    "yen", "enu", "madtha", "madtira", "madtiya", "ediya", "idiya",
    "iddira", "hegiddira", "namaskara", "chennagiddira",
}


def error_response(message, status_code):
    return jsonify({"error": message}), status_code


def detect_language(text):
    normalized = " ".join(text.casefold().split())
    tokens = set(re.findall(r"[a-z]+", normalized))
    if len(tokens & ROMANIZED_KANNADA_TERMS) >= 2:
        return {
            "language": "Kannada",
            "language_code": "kn",
            "confidence": 0.66,
            "confidence_label": "Estimated",
            "romanized_note": True,
        }

    predictions = detect_langs(text)
    if not predictions:
        raise LangDetectException(0, "No language prediction")

    best = predictions[0]
    language_code = best.lang
    return {
        "language": LANGUAGE_NAMES.get(language_code, language_code.upper()),
        "language_code": language_code,
        "confidence": round(best.prob, 4),
        "confidence_label": "Model estimate",
        "romanized_note": False,
    }


def make_result(text):
    try:
        result = detect_language(text)
    except LangDetectException:
        return None

    result["confidence_percent"] = round(result["confidence"] * 100)
    result["original_text"] = text
    return result


def extension_is_allowed(filename):
    return "." in filename and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXTENSIONS


def configured_ocr_languages():
    requested = os.environ.get("TESSERACT_LANGUAGES", "eng+kan+hin+tam+tel+mal+ben+guj+pan+urd+mar")
    try:
        installed = set(pytesseract.get_languages(config=""))
    except pytesseract.pytesseract.TesseractNotFoundError:
        raise
    available = [code for code in requested.split("+") if code in installed]
    if not available and "eng" in installed:
        available = ["eng"]
    if not available:
        raise RuntimeError("No configured Tesseract language data is installed.")
    return "+".join(available)


@app.get("/")
def index():
    return render_template("index.html")


@app.post("/detect-text")
def detect_text():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return error_response("Please send text as JSON.", 400)

    text = payload.get("text")
    if not isinstance(text, str) or not text.strip():
        return error_response("Please enter some text to detect the language.", 400)
    if len(text) > 10000:
        return error_response("Please keep your text under 10,000 characters.", 413)

    result = make_result(text.strip())
    if result is None:
        return error_response("Unable to detect the language. Please provide more text.", 422)
    return jsonify(result)


@app.post("/detect-image")
def detect_image():
    uploaded = request.files.get("image")
    if uploaded is None or not uploaded.filename:
        return error_response("Choose an image before detecting its language.", 400)
    if not extension_is_allowed(uploaded.filename):
        return error_response("Please upload JPG, JPEG, PNG or WEBP.", 415)

    try:
        image_bytes = uploaded.read(app.config["MAX_CONTENT_LENGTH"] + 1)
        if not image_bytes:
            return error_response("The uploaded image is empty.", 400)
        if len(image_bytes) > app.config["MAX_CONTENT_LENGTH"]:
            return error_response("Image size must be 5 MB or less.", 413)

        image = Image.open(BytesIO(image_bytes))
        image.verify()
        image = Image.open(BytesIO(image_bytes)).convert("RGB")
    except (UnidentifiedImageError, OSError, ValueError):
        return error_response("This file is not a valid image. Try another JPG, PNG or WEBP file.", 400)

    try:
        ocr_languages = configured_ocr_languages()
        extracted_text = pytesseract.image_to_string(image, lang=ocr_languages).strip()
    except pytesseract.pytesseract.TesseractNotFoundError:
        return error_response("Tesseract OCR is not installed or is not on PATH. See the README setup steps.", 503)
    except pytesseract.pytesseract.TesseractError:
        return error_response("OCR could not process this image. Check that the matching Tesseract language pack is installed.", 422)
    except RuntimeError as error:
        return error_response(str(error), 503)

    if not extracted_text:
        return error_response("No readable text was found in this image.", 422)

    result = make_result(extracted_text)
    if result is None:
        return error_response("Unable to detect the language. Please provide more readable text.", 422)
    result["extracted_text"] = extracted_text
    return jsonify(result)


@app.errorhandler(RequestEntityTooLarge)
def request_too_large(_error):
    return error_response("Image size must be 5 MB or less.", 413)


@app.errorhandler(500)
def internal_error(_error):
    return error_response("Something went wrong while processing your request. Please try again.", 500)


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=False)