const { STORAGE_KEY, DEFAULT_SETTINGS } = globalThis.__duolingoHelperConfig;

async function loadSettings() {
  const result = await chrome.storage.local.get(STORAGE_KEY);
  return { ...DEFAULT_SETTINGS, ...(result[STORAGE_KEY] || {}) };
}

async function savePatch(patch) {
  const current = await loadSettings();
  const next = { ...current, ...patch };
  await chrome.storage.local.set({ [STORAGE_KEY]: next });
  return next;
}

function renderModeState(settings) {
  const isSpeed = settings.mode !== "study";
  const speedBtn = document.getElementById("mode-speed");
  const studyBtn = document.getElementById("mode-study");
  const modeHint = document.getElementById("mode-hint");
  const speedOptions = document.getElementById("speed-options");
  const studyOptions = document.getElementById("study-options");

  speedBtn.setAttribute("aria-pressed", String(isSpeed));
  studyBtn.setAttribute("aria-pressed", String(!isSpeed));
  speedOptions.hidden = !isSpeed;
  studyOptions.hidden = isSpeed;
  modeHint.textContent = isSpeed
    ? settings.speedAutoAnswer !== false
      ? "Shows answer, auto-answers challenges, and auto-clicks Continue/Next."
      : "Shows full answer immediately and auto-clicks Continue/Next."
    : "Shows non-spoiling clues with blurred answers and manual Continue.";
}

document.addEventListener("DOMContentLoaded", async () => {
  let settings = await loadSettings();

  const optSpeedAutoAnswer = document.getElementById("opt-speed-auto-answer");
  const optDelay = document.getElementById("opt-delay");
  const optStudyBlur = document.getElementById("opt-study-blur");
  const optStudyClues = document.getElementById("opt-study-clues");
  const optEnabled = document.getElementById("opt-enabled");
  const optShowIdle = document.getElementById("opt-show-idle");
  const optDock = document.getElementById("opt-dock");
  const optTheme = document.getElementById("opt-theme");
  const resetPos = document.getElementById("reset-pos");

  optSpeedAutoAnswer.checked = settings.speedAutoAnswer !== false;
  optDelay.value = String(settings.autoNextDelayMs);
  optStudyBlur.checked = settings.studyBlurAnswers !== false;
  optStudyClues.checked = settings.studyShowClues !== false;
  optEnabled.checked = settings.enabled;
  optShowIdle.checked = settings.showWhenIdle;
  optDock.value = settings.dockSide;
  optTheme.value = settings.theme;
  renderModeState(settings);

  document.getElementById("mode-speed").addEventListener("click", async () => {
    settings = await savePatch({ mode: "speed" });
    renderModeState(settings);
  });
  document.getElementById("mode-study").addEventListener("click", async () => {
    settings = await savePatch({ mode: "study" });
    renderModeState(settings);
  });

  optSpeedAutoAnswer.addEventListener("change", async () => {
    settings = await savePatch({ speedAutoAnswer: optSpeedAutoAnswer.checked });
    renderModeState(settings);
  });
  optDelay.addEventListener("change", () => savePatch({ autoNextDelayMs: Number(optDelay.value) }));
  optStudyBlur.addEventListener("change", () => savePatch({ studyBlurAnswers: optStudyBlur.checked }));
  optStudyClues.addEventListener("change", () => savePatch({ studyShowClues: optStudyClues.checked }));
  optEnabled.addEventListener("change", () => savePatch({ enabled: optEnabled.checked }));
  optShowIdle.addEventListener("change", () => savePatch({ showWhenIdle: optShowIdle.checked }));
  optDock.addEventListener("change", () => savePatch({ dockSide: optDock.value, position: null }));
  optTheme.addEventListener("change", () => savePatch({ theme: optTheme.value }));
  resetPos.addEventListener("click", () => savePatch({ position: null, collapsed: false }));

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !changes[STORAGE_KEY]) return;
    settings = { ...DEFAULT_SETTINGS, ...(changes[STORAGE_KEY].newValue || {}) };
    optSpeedAutoAnswer.checked = settings.speedAutoAnswer !== false;
    optDelay.value = String(settings.autoNextDelayMs);
    optStudyBlur.checked = settings.studyBlurAnswers !== false;
    optStudyClues.checked = settings.studyShowClues !== false;
    optEnabled.checked = settings.enabled;
    optShowIdle.checked = settings.showWhenIdle;
    optDock.value = settings.dockSide;
    optTheme.value = settings.theme;
    renderModeState(settings);
  });
});
