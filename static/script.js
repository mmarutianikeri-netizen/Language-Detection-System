const textForm = document.querySelector("#text-form");
const imageForm = document.querySelector("#image-form");
const textInput = document.querySelector("#text-input");
const imageInput = document.querySelector("#image-input");
const imageSubmit = document.querySelector("#image-submit");
const dropZone = document.querySelector("#drop-zone");
const browseButton = document.querySelector("#browse-button");
const textResult = document.querySelector("#text-result");
const imageResult = document.querySelector("#image-result");
const acceptedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
let selectedImage = null;
let previewUrl = null;

document.querySelectorAll(".mode-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    const showText = tab.dataset.mode === "text";
    document.querySelectorAll(".mode-tab").forEach((item) => {
      const active = item === tab;
      item.classList.toggle("is-active", active);
      item.setAttribute("aria-selected", String(active));
    });
    document.querySelector("#text-panel").hidden = !showText;
    document.querySelector("#image-panel").hidden = showText;
  });
});

textInput.addEventListener("input", () => {
  document.querySelector("#character-count").textContent = `${textInput.value.length.toLocaleString()} / 10,000`;
});

textForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearMessage(textResult);
  setLoading("text", true);
  try {
    const response = await fetch("/detect-text", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: textInput.value }),
    });
    const result = await readResponse(response);
    renderResult(textResult, result, false);
  } catch (error) {
    renderError(textResult, error.message);
  } finally {
    setLoading("text", false);
  }
});

imageInput.addEventListener("change", () => {
  if (imageInput.files.length) setImage(imageInput.files[0]);
});
browseButton.addEventListener("click", () => imageInput.click());
dropZone.addEventListener("click", (event) => {
  if (!event.target.closest("button")) imageInput.click();
});
dropZone.addEventListener("keydown", (event) => {
  if (event.target === dropZone && (event.key === "Enter" || event.key === " ")) {
    event.preventDefault();
    imageInput.click();
  }
});
for (const eventName of ["dragenter", "dragover"]) {
  dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropZone.classList.add("is-dragging");
  });
}
for (const eventName of ["dragleave", "drop"]) {
  dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropZone.classList.remove("is-dragging");
  });
}
dropZone.addEventListener("drop", (event) => {
  if (event.dataTransfer.files.length) setImage(event.dataTransfer.files[0]);
});
document.querySelector(".remove-image").addEventListener("click", clearImage);

imageForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!selectedImage) return;
  clearMessage(imageResult);
  setLoading("image", true);
  try {
    const body = new FormData();
    body.append("image", selectedImage);
    const response = await fetch("/detect-image", { method: "POST", body });
    const result = await readResponse(response);
    renderResult(imageResult, result, true);
  } catch (error) {
    renderError(imageResult, error.message);
  } finally {
    setLoading("image", false);
  }
});

document.querySelectorAll("[data-clear]").forEach((button) => {
  button.addEventListener("click", () => {
    if (button.dataset.clear === "text") {
      textInput.value = "";
      document.querySelector("#character-count").textContent = "0 / 10,000";
      clearMessage(textResult);
      textInput.focus();
    } else {
      clearImage();
      clearMessage(imageResult);
    }
  });
});

function setImage(file) {
  clearMessage(imageResult);
  if (!acceptedTypes.has(file.type) || !/\.(jpe?g|png|webp)$/i.test(file.name)) {
    renderError(imageResult, "Please upload JPG, JPEG, PNG or WEBP.");
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    renderError(imageResult, "Image size must be 5 MB or less.");
    return;
  }
  selectedImage = file;
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = URL.createObjectURL(file);
  document.querySelector("#image-preview").src = previewUrl;
  document.querySelector("#file-name").textContent = file.name;
  document.querySelector("#file-size").textContent = `${(file.size / 1024).toFixed(0)} KB`;
  document.querySelector("#drop-content").hidden = true;
  document.querySelector("#preview-wrap").hidden = false;
  imageSubmit.disabled = false;
}

function clearImage() {
  selectedImage = null;
  imageInput.value = "";
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = null;
  document.querySelector("#image-preview").removeAttribute("src");
  document.querySelector("#drop-content").hidden = false;
  document.querySelector("#preview-wrap").hidden = true;
  imageSubmit.disabled = true;
}

async function readResponse(response) {
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || "Unable to detect the language. Please try again.");
  return payload;
}

function setLoading(mode, isLoading) {
  const form = mode === "text" ? textForm : imageForm;
  form.querySelectorAll("button").forEach((button) => {
    if (button.type === "submit" || button.dataset.clear) button.disabled = isLoading || (mode === "image" && !selectedImage && button.type === "submit");
  });
  document.querySelector(`#${mode}-loading`).hidden = !isLoading;
}

function renderResult(container, result, includeExtractedText) {
  const card = document.createElement("article");
  card.className = "result-card";
  const top = document.createElement("div");
  top.className = "result-topline";
  top.innerHTML = '<span class="result-check" aria-hidden="true">✓</span><span>DETECTION COMPLETE</span>';
  const label = document.createElement("p");
  label.className = "result-label";
  label.textContent = "Detected language";
  const language = document.createElement("h3");
  language.className = "result-language";
  language.textContent = result.language;
  const details = document.createElement("div");
  details.className = "result-details";
  details.innerHTML = `<span>Code <strong></strong></span><span>Confidence <strong></strong></span>`;
  details.querySelectorAll("strong")[0].textContent = result.language_code;
  details.querySelectorAll("strong")[1].textContent = `${result.confidence_percent}%`;
  const note = document.createElement("p");
  note.className = "confidence-note";
  note.textContent = `${result.confidence_label || "Model estimate"} · Confidence is an estimate, not a guarantee.`;
  card.append(top, label, language, details, note);
  if (result.romanized_note) {
    const romanized = document.createElement("p");
    romanized.className = "result-note";
    romanized.textContent = "This looks like Romanized Kannada. Romanized Indian languages can overlap, so this is a tentative match.";
    card.append(romanized);
  }
  if (includeExtractedText) {
    const extracted = document.createElement("div");
    extracted.className = "extracted-text";
    const extractedTitle = document.createElement("strong");
    extractedTitle.textContent = "Extracted text";
    const extractedBody = document.createElement("p");
    extractedBody.textContent = result.extracted_text;
    extracted.append(extractedTitle, extractedBody);
    card.append(extracted);
  }
  container.replaceChildren(card);
}

function renderError(container, message) {
  const alert = document.createElement("p");
  alert.className = "inline-error";
  alert.setAttribute("role", "alert");
  alert.textContent = message;
  container.replaceChildren(alert);
}

function clearMessage(container) {
  container.replaceChildren();
}