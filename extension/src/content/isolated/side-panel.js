(() => {
  if (window !== window.top || window.__duolingoHelperPanelLoaded) return;
  window.__duolingoHelperPanelLoaded = true;

  const { CHANNEL, STORAGE_KEY, HOST_ID, DEFAULT_SETTINGS } = globalThis.__duolingoHelperConfig;
  const { STYLES, renderer } = globalThis.__duolingoHelperPanel;
  const { el, getCopyableText, buildStudyClue, renderAnswerContent } = renderer;

  let settings = { ...DEFAULT_SETTINGS };
  let currentState = {
    status: "idle",
    type: "",
    label: "Ready",
    prompt: null,
    answerKind: "unknown",
    primaryText: null,
    alternatives: [],
    tokens: [],
    choices: [],
    pairs: [],
    article: null,
    blanks: [],
    note: "Start any lesson, practice, or story on Duolingo to see answers here.",
    signature: "init"
  };

  let lastSignature = "";
  let clickRevealed = false;
  let host = null;
  let shadow = null;
  let panelEl = null;
  let dragState = null;

  function resolveTheme(mode) {
    if (mode === "light" || mode === "dark") return mode;
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  function pushReaderConfig() {
    window.postMessage(
      {
        channel: CHANNEL,
        dir: "to-reader",
        type: "set-config",
        config: {
          enabled: settings.enabled,
          mode: settings.mode,
          speedAutoAnswer: settings.speedAutoAnswer !== false,
          autoNextDelayMs: settings.autoNextDelayMs
        }
      },
      window.location.origin
    );
  }

  async function loadSettings() {
    try {
      const res = await chrome.storage.local.get(STORAGE_KEY);
      settings = { ...DEFAULT_SETTINGS, ...(res[STORAGE_KEY] || {}) };
    } catch {
      settings = { ...DEFAULT_SETTINGS };
    }
  }

  async function savePatch(patch) {
    settings = { ...settings, ...patch };
    pushReaderConfig();
    try {
      await chrome.storage.local.set({ [STORAGE_KEY]: settings });
    } catch {
      // Ignore storage errors if extension context was invalidated.
    }
  }

  function ensureMounted() {
    if (host && host.isConnected && panelEl) return;
    const existing = document.getElementById(HOST_ID);
    if (existing) existing.remove();

    host = document.createElement("div");
    host.id = HOST_ID;
    shadow = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = STYLES;
    panelEl = el("aside", "dh-panel");
    shadow.append(style, panelEl);
    (document.documentElement || document.body).appendChild(host);
  }

  function applyPosition() {
    if (!panelEl) return;
    if (settings.position && typeof settings.position.x === "number" && typeof settings.position.y === "number") {
      const rect = panelEl.getBoundingClientRect();
      const maxX = Math.max(8, window.innerWidth - (rect.width || 306) - 8);
      const maxY = Math.max(8, window.innerHeight - (rect.height || 160) - 8);
      const x = Math.min(Math.max(8, settings.position.x), maxX);
      const y = Math.min(Math.max(8, settings.position.y), maxY);
      panelEl.style.left = `${x}px`;
      panelEl.style.top = `${y}px`;
      panelEl.style.right = "auto";
      panelEl.style.bottom = "auto";
      return;
    }

    panelEl.style.top = "78px";
    panelEl.style.bottom = "auto";
    if (settings.dockSide === "left") {
      panelEl.style.left = "16px";
      panelEl.style.right = "auto";
    } else {
      panelEl.style.right = "16px";
      panelEl.style.left = "auto";
    }
  }

  async function copyTextToClipboard(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    }
  }

  function startDrag(event) {
    if (event.target.closest("button") || !panelEl) return;
    const rect = panelEl.getBoundingClientRect();
    dragState = {
      pointerId: event.pointerId,
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    panelEl.classList.add("is-dragging");
    event.preventDefault();
  }

  function moveDrag(event) {
    if (!dragState || dragState.pointerId !== event.pointerId || !panelEl) return;
    settings.position = {
      x: event.clientX - dragState.offsetX,
      y: event.clientY - dragState.offsetY
    };
    applyPosition();
  }

  function endDrag(event) {
    if (!dragState || dragState.pointerId !== event.pointerId || !panelEl) return;
    dragState = null;
    panelEl.classList.remove("is-dragging");
    const rect = panelEl.getBoundingClientRect();
    savePatch({ position: { x: rect.left, y: rect.top } });
  }

  function setMode(nextMode) {
    clickRevealed = false;
    savePatch({ mode: nextMode === "study" ? "study" : "speed" });
    render();
  }

  function render() {
    ensureMounted();
    if (!panelEl) return;

    const shouldHide =
      !settings.enabled ||
      (currentState.status === "idle" && !settings.showWhenIdle);

    if (shouldHide) {
      panelEl.style.display = "none";
      return;
    }

    const isSpeedMode = settings.mode !== "study";

    panelEl.style.display = "flex";
    panelEl.dataset.theme = resolveTheme(settings.theme);
    panelEl.classList.toggle("is-collapsed", Boolean(settings.collapsed));
    panelEl.replaceChildren();

    const header = el("div", "dh-header");
    header.addEventListener("pointerdown", startDrag);
    header.addEventListener("pointermove", moveDrag);
    header.addEventListener("pointerup", endDrag);
    header.addEventListener("pointercancel", endDrag);

    const titleWrap = el("div", "dh-title-wrap");
    const dotClass =
      currentState.status === "idle"
        ? "dh-dot is-idle"
        : isSpeedMode
          ? "dh-dot is-speed"
          : "dh-dot";
    const dot = el("span", dotClass);
    const titleText = settings.collapsed
      ? `${isSpeedMode ? "⚡" : "📖"} ${currentState.label}`
      : "Duolingo Helper";
    titleWrap.append(dot, el("span", "dh-title", titleText));

    const controls = el("div", "dh-controls");

    const refreshBtn = el("button", "dh-icon-btn", "↻");
    refreshBtn.type = "button";
    refreshBtn.title = "Refresh solution";
    refreshBtn.addEventListener("click", () => {
      window.postMessage({ channel: CHANNEL, dir: "to-reader", type: "request-state" }, window.location.origin);
    });

    const collapseBtn = el("button", "dh-icon-btn", settings.collapsed ? "+" : "−");
    collapseBtn.type = "button";
    collapseBtn.title = settings.collapsed ? "Expand panel (Alt+Shift+H)" : "Collapse panel (Alt+Shift+H)";
    collapseBtn.addEventListener("click", () => {
      savePatch({ collapsed: !settings.collapsed });
      render();
    });

    controls.append(refreshBtn, collapseBtn);
    header.append(titleWrap, controls);
    panelEl.appendChild(header);

    if (!settings.collapsed) {
      const modeBar = el("div", "dh-mode-bar");
      modeBar.setAttribute("role", "group");
      modeBar.setAttribute("aria-label", "Helper mode");

      const speedBtn = el("button", "dh-mode-btn", "⚡ Speed");
      speedBtn.type = "button";
      speedBtn.dataset.mode = "speed";
      speedBtn.title = "Show answer immediately and auto-click Continue/Next";
      speedBtn.setAttribute("aria-pressed", String(isSpeedMode));
      speedBtn.addEventListener("click", () => setMode("speed"));

      const studyBtn = el("button", "dh-mode-btn", "📖 Study");
      studyBtn.type = "button";
      studyBtn.dataset.mode = "study";
      studyBtn.title = "Show clues with blurred answers until hover/click; manual Continue";
      studyBtn.setAttribute("aria-pressed", String(!isSpeedMode));
      studyBtn.addEventListener("click", () => setMode("study"));

      modeBar.append(speedBtn, studyBtn);
      panelEl.appendChild(modeBar);

      const body = el("div", "dh-body");

      const metaRow = el("div", "dh-meta-row");
      const metaLeft = el("div", "dh-meta-left");
      const badge = el("span", `dh-badge${currentState.status === "idle" ? " is-idle" : ""}`, currentState.label);
      metaLeft.appendChild(badge);
      if (isSpeedMode) {
        metaLeft.appendChild(el("span", "dh-subpill", "Auto-next"));
        const autoOn = settings.speedAutoAnswer !== false;
        const autoBtn = el("button", "dh-auto-btn", autoOn ? "Auto-answer ON" : "Auto-answer OFF");
        autoBtn.type = "button";
        autoBtn.setAttribute("aria-pressed", String(autoOn));
        autoBtn.title = "Toggle automatic challenge answering in Speed mode";
        autoBtn.addEventListener("click", () => {
          savePatch({ speedAutoAnswer: !autoOn });
          render();
        });
        metaLeft.appendChild(autoBtn);
      }
      metaRow.appendChild(metaLeft);

      const copyText = getCopyableText(currentState);
      if (copyText && currentState.status !== "idle") {
        const copyBtn = el("button", "dh-copy-btn", "Copy");
        copyBtn.type = "button";
        copyBtn.addEventListener("click", async () => {
          const ok = await copyTextToClipboard(copyText);
          copyBtn.textContent = ok ? "Copied!" : "Failed";
          setTimeout(() => {
            if (copyBtn.isConnected) copyBtn.textContent = "Copy";
          }, 1200);
        });
        metaRow.appendChild(copyBtn);
      }
      body.appendChild(metaRow);

      const shouldBlur =
        !isSpeedMode &&
        settings.studyBlurAnswers !== false &&
        !clickRevealed &&
        currentState.status !== "idle";

      if (!isSpeedMode && settings.studyShowClues !== false && currentState.status !== "idle") {
        const clueText = buildStudyClue(currentState);
        if (clueText) {
          const clueBox = el("div", "dh-clue-box");
          clueBox.appendChild(el("div", "dh-clue-label", "Study Clue"));
          clueBox.appendChild(el("div", "", clueText));
          body.appendChild(clueBox);
        }
      }

      const answerArea = el("div", "dh-answer-area");
      if (shouldBlur) {
        answerArea.classList.add("is-blurred");
        answerArea.title = "Click or hover to reveal answer";
        answerArea.addEventListener("click", () => {
          clickRevealed = true;
          render();
        });
      }

      renderAnswerContent(answerArea, currentState);
      body.appendChild(answerArea);

      if (shouldBlur) {
        body.appendChild(el("div", "dh-blur-hint", "Hover or click answer to reveal"));
      }

      panelEl.appendChild(body);
    }

    applyPosition();
  }

  window.addEventListener("message", (event) => {
    if (event.source !== window) return;
    const data = event.data;
    if (!data || data.channel !== CHANNEL || data.dir !== "to-panel") return;

    if (data.type === "request-config") {
      pushReaderConfig();
      return;
    }
    if (!data.payload) return;

    currentState = data.payload;
    if (currentState.signature !== lastSignature) {
      lastSignature = currentState.signature;
      clickRevealed = false;
    }
    render();
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !changes[STORAGE_KEY]) return;
    settings = { ...DEFAULT_SETTINGS, ...(changes[STORAGE_KEY].newValue || {}) };
    pushReaderConfig();
    render();
  });

  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    if (settings.theme === "system") render();
  });

  window.addEventListener("resize", () => applyPosition());

  document.addEventListener("keydown", (event) => {
    if (event.altKey && event.shiftKey && event.code === "KeyH") {
      event.preventDefault();
      if (!settings.enabled) {
        savePatch({ enabled: true, collapsed: false });
      } else {
        savePatch({ collapsed: !settings.collapsed });
      }
      render();
    } else if (event.altKey && event.shiftKey && event.code === "KeyM") {
      event.preventDefault();
      setMode(settings.mode === "study" ? "speed" : "study");
    }
  });

  loadSettings().then(() => {
    pushReaderConfig();
    render();
    window.postMessage({ channel: CHANNEL, dir: "to-reader", type: "request-state" }, window.location.origin);
  });
})();
