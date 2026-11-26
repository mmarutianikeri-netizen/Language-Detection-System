# Language Detection System

A responsive Flask web application that identifies the language of typed text or text found in an uploaded image. Text detection uses the open-source `langdetect` library. Image text is extracted locally with Tesseract OCR through `pytesseract`; no paid API is used and uploaded images are not stored.

## Features

- Detects language from pasted text without reloading the page.
- Extracts text from JPG, JPEG, PNG and WEBP images using OCR.
- Displays a readable language name, language code and confidence estimate.
- Supports many languages available in `langdetect`, including English, Kannada, Hindi, Tamil, Telugu, Malayalam, Bengali, Marathi, Gujarati, Punjabi, Urdu, French, German, Spanish, Italian, Portuguese, Russian and Arabic.
- Drag-and-drop upload, image preview, loading states, clear controls and responsive layout.
- Validates uploads and limits images to 5 MB. Image bytes are processed in memory.
- Includes a cautious hint for common Romanized Kannada phrases. Since Romanized Indian languages overlap, these matches are explicitly marked as tentative.

## Technologies

- Frontend: HTML5, CSS3 and vanilla JavaScript
- Backend: Python 3 and Flask
- Language detection: `langdetect`
- OCR: Tesseract OCR, `pytesseract` and Pillow

## Project structure

```text
Language-Detection-System/
├── .gitignore
├── app.py
├── requirements.txt
├── README.md
├── templates/
│   └── index.html
├── static/
│   ├── style.css
│   └── script.js
├── uploads/       # Reserved; uploads are processed in memory
└── screenshots/   # Add project screenshots here
```

## Installation

### 1. Install Python

Install Python 3.10 or newer from [python.org](https://www.python.org/downloads/). On Windows, enable **Add Python to PATH** in the installer.

### 2. Create and activate a virtual environment

Open the project folder in VS Code, then open its integrated terminal:

```powershell
python -m venv venv
venv\Scripts\activate
```

If PowerShell blocks activation, either use Command Prompt with `venv\Scripts\activate.bat`, or allow activation for the current PowerShell session with `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass` and activate again.

### 3. Install Python packages

```powershell
python -m pip install --upgrade pip
pip install -r requirements.txt
```

The Python packages are Flask, langdetect, Pillow and pytesseract. Installing `pytesseract` does **not** install the Tesseract OCR program itself; install it separately for image detection.

## Tesseract OCR on Windows

1. Install the Windows Tesseract OCR distribution (for example, the UB Mannheim installer linked from the [Tesseract documentation](https://github.com/UB-Mannheim/tesseract/wiki)).
2. During setup, select the script/language data you plan to read. At minimum, add English (`eng`) and Kannada (`kan`) to test this project's examples. Add Hindi (`hin`), Tamil (`tam`), Telugu (`tel`), Malayalam (`mal`), Bengali (`ben`), Gujarati (`guj`), Punjabi (`pan`), Urdu (`urd`) or Marathi (`mar`) as needed.
3. Ensure the install's `tesseract.exe` directory is on your Windows `PATH`, then open a new VS Code terminal and check:

   ```powershell
   tesseract --version
   tesseract --list-langs
   ```

If Tesseract is installed but not on `PATH`, set its executable path before running the app:

```powershell
$env:TESSERACT_CMD = "C:\Program Files\Tesseract-OCR\tesseract.exe"
```

`pytesseract` also honors `TESSERACT_CMD` as an environment variable. If your Tesseract data directory is custom, configure `TESSDATA_PREFIX` to its parent directory. The app uses installed packs from this default list: `eng+kan+hin+tam+tel+mal+ben+guj+pan+urd+mar`. You can override it, for example:

```powershell
$env:TESSERACT_LANGUAGES = "eng+kan"
```

Only installed packs from the configured list are used. If none of them are installed, image detection returns a clear setup error. OCR quality depends on the selected Tesseract language data, image quality, orientation and text size.

## Run in VS Code

From the project directory with the virtual environment active:

```powershell
python app.py
```

Open **http://127.0.0.1:5000** in your browser. Stop the local server with `Ctrl+C` in the terminal.

## API endpoints

### `POST /detect-text`

Send JSON with a `text` string:

```json
{"text": "ನಮಸ್ಕಾರ, ಹೇಗಿದ್ದೀರಾ?"}
```

Successful response fields include `language`, `language_code`, `confidence`, `confidence_percent`, and `original_text`. Invalid or empty text returns a JSON `error` with an appropriate HTTP status.

### `POST /detect-image`

Send `multipart/form-data` using the field name `image`. Successful responses contain `extracted_text` plus the same detection fields. Image errors return a JSON `error`; for example, an image with no OCR output returns `No readable text was found in this image.`

## Example inputs and expected outputs

Text examples:

- `ನಮಸ್ಕಾರ, ಹೇಗಿದ್ದೀರಾ?` → Kannada (`kn`)
- `ಯೆನ್ ಮಾಡ್ತಾ ಇದ್ದೀಯ?` → Kannada (`kn`)
- `Hello, how are you today?` → English (`en`)
- `नमस्ते, आप कैसे हैं?` → Hindi (`hi`)
- `Bonjour, comment allez-vous?` → French (`fr`)
- `yen madtha ediya` → tentative Kannada (`kn`); the UI shows a limitation note and a lower confidence estimate.

Image example: upload a clear photo containing `ನಮಸ್ಕಾರ`; with Kannada (`kan`) Tesseract language data installed, the OCR result should show the extracted text and Kannada as the detected language. Exact OCR output varies with image quality and fonts.

For ordinary text the confidence value is the top `langdetect` model probability, not a calibrated guarantee. Short text may be ambiguous. Romanized Kannada cannot be reliably distinguished from other languages in general; the app only recognizes a small set of common transliterations and marks these as tentative rather than claiming high certainty.

## Limitations

- `langdetect` works best with a sentence or more of text. Very short text, names, mixed-language passages and transliteration can produce uncertain results.
- Kannada written in Kannada script is directly detectable. Romanized Kannada is inherently ambiguous; the small phrase heuristic does not cover arbitrary transliteration.
- Image OCR requires the Tesseract executable and corresponding language data to be installed locally. The Python package alone is not enough.
- OCR results depend on legibility, lighting, image orientation, font and installed language packs. The browser accepts WEBP, but local Tesseract support still depends on the Pillow build.
- Confidence is an estimate from the detector, not a measured probability of correctness.

## Future enhancements

- Add language selection for OCR and confidence calibration with a labeled evaluation set.
- Add rotation correction and image preprocessing for low-quality photographs.
- Support multilingual text highlighting and export of extracted OCR text.
- Add automated tests and optional deployment configuration for a production host.