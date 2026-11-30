(() => {
  const ns = (globalThis.__duolingoHelperPanel = globalThis.__duolingoHelperPanel || {});

  ns.STYLES = `
    :host {
      all: initial;
      position: fixed;
      z-index: 2147483647;
      top: 0;
      left: 0;
      width: 0;
      height: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }

    .dh-panel {
      --dh-bg: #ffffff;
      --dh-surface: #f7f9fa;
      --dh-border: #e5e8eb;
      --dh-text: #1f2937;
      --dh-muted: #6b7280;
      --dh-accent: #58cc02;
      --dh-accent-strong: #46a302;
      --dh-accent-soft: #eefbe3;
      --dh-speed: #1cb0f6;
      --dh-speed-soft: rgba(28, 176, 246, 0.14);
      --dh-chip-bg: #ffffff;
      --dh-shadow: 0 12px 32px rgba(0, 0, 0, 0.16);

      position: fixed;
      width: 306px;
      max-width: calc(100vw - 24px);
      max-height: calc(100vh - 32px);
      display: flex;
      flex-direction: column;
      background: var(--dh-bg);
      color: var(--dh-text);
      border: 1px solid var(--dh-border);
      border-radius: 14px;
      box-shadow: var(--dh-shadow);
      overflow: hidden;
      font-size: 13px;
      line-height: 1.4;
      user-select: text;
    }

    .dh-panel[data-theme="dark"] {
      --dh-bg: #16232a;
      --dh-surface: #1d2e38;
      --dh-border: #2c4350;
      --dh-text: #f3f4f6;
      --dh-muted: #9ca3af;
      --dh-accent: #58cc02;
      --dh-accent-strong: #7ce02a;
      --dh-accent-soft: rgba(88, 204, 2, 0.14);
      --dh-speed: #38bdf8;
      --dh-speed-soft: rgba(56, 189, 248, 0.16);
      --dh-chip-bg: #142027;
      --dh-shadow: 0 14px 36px rgba(0, 0, 0, 0.45);
    }

    .dh-panel.is-collapsed {
      width: auto;
      min-width: 170px;
    }

    .dh-panel.is-dragging {
      opacity: 0.94;
      cursor: grabbing;
    }

    .dh-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 9px 10px;
      background: var(--dh-surface);
      border-bottom: 1px solid var(--dh-border);
      cursor: grab;
      user-select: none;
    }

    .dh-panel.is-collapsed .dh-header {
      border-bottom: none;
    }

    .dh-title-wrap {
      display: flex;
      align-items: center;
      gap: 7px;
      min-width: 0;
    }

    .dh-dot {
      width: 9px;
      height: 9px;
      border-radius: 999px;
      background: var(--dh-accent);
      flex-shrink: 0;
    }

    .dh-dot.is-speed {
      background: var(--dh-speed);
    }

    .dh-dot.is-idle {
      background: var(--dh-muted);
    }

    .dh-title {
      font-weight: 700;
      font-size: 12px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .dh-controls {
      display: flex;
      align-items: center;
      gap: 4px;
      flex-shrink: 0;
    }

    .dh-icon-btn {
      border: 1px solid transparent;
      background: transparent;
      color: var(--dh-muted);
      border-radius: 7px;
      padding: 3px 6px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      line-height: 1.2;
    }

    .dh-icon-btn:hover {
      background: var(--dh-bg);
      color: var(--dh-text);
      border-color: var(--dh-border);
    }

    .dh-mode-bar {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 5px;
      padding: 7px 10px 0;
    }

    .dh-mode-btn {
      border: 1px solid var(--dh-border);
      background: var(--dh-surface);
      color: var(--dh-muted);
      border-radius: 9px;
      padding: 5px 8px;
      font-size: 11px;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      transition: background 120ms ease, color 120ms ease, border-color 120ms ease;
    }

    .dh-mode-btn:hover {
      color: var(--dh-text);
    }

    .dh-mode-btn[aria-pressed="true"][data-mode="speed"] {
      background: var(--dh-speed-soft);
      border-color: var(--dh-speed);
      color: var(--dh-speed);
    }

    .dh-mode-btn[aria-pressed="true"][data-mode="study"] {
      background: var(--dh-accent-soft);
      border-color: var(--dh-accent);
      color: var(--dh-accent-strong);
    }

    .dh-body {
      padding: 10px 12px 11px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 9px;
    }

    .dh-meta-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .dh-meta-left {
      display: flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
      flex-wrap: wrap;
    }

    .dh-badge {
      display: inline-flex;
      align-items: center;
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
      background: var(--dh-accent-soft);
      color: var(--dh-accent-strong);
    }

    .dh-badge.is-idle {
      background: var(--dh-surface);
      color: var(--dh-muted);
      border: 1px solid var(--dh-border);
    }

    .dh-subpill {
      font-size: 10px;
      font-weight: 700;
      padding: 2px 6px;
      border-radius: 999px;
      background: var(--dh-speed-soft);
      color: var(--dh-speed);
    }

    .dh-auto-btn {
      font-size: 10px;
      font-weight: 700;
      padding: 2px 7px;
      border-radius: 999px;
      border: 1px solid var(--dh-border);
      background: var(--dh-surface);
      color: var(--dh-muted);
      cursor: pointer;
    }

    .dh-auto-btn[aria-pressed="true"] {
      background: var(--dh-accent-soft);
      border-color: var(--dh-accent);
      color: var(--dh-accent-strong);
    }

    .dh-copy-btn {
      border: 1px solid var(--dh-border);
      background: var(--dh-surface);
      color: var(--dh-text);
      border-radius: 7px;
      padding: 3px 8px;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      flex-shrink: 0;
    }

    .dh-copy-btn:hover {
      border-color: var(--dh-accent);
      color: var(--dh-accent-strong);
    }

    .dh-clue-box {
      background: var(--dh-surface);
      border: 1px dashed var(--dh-border);
      border-radius: 9px;
      padding: 7px 9px;
      font-size: 12px;
      color: var(--dh-text);
    }

    .dh-clue-label {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--dh-accent-strong);
      margin-bottom: 2px;
    }

    .dh-answer-area {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: 8px;
      transition: filter 140ms ease;
    }

    .dh-answer-area.is-blurred {
      filter: blur(7px);
      cursor: pointer;
      user-select: none;
    }

    .dh-answer-area.is-blurred:hover {
      filter: blur(0px);
    }

    .dh-blur-hint {
      font-size: 11px;
      color: var(--dh-muted);
      text-align: center;
      margin-top: -2px;
    }

    .dh-main-box {
      background: var(--dh-surface);
      border: 1px solid var(--dh-border);
      border-left: 4px solid var(--dh-accent);
      border-radius: 10px;
      padding: 9px 10px;
      font-size: 14px;
      font-weight: 600;
      word-break: break-word;
    }

    .dh-choice-list,
    .dh-pair-list {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .dh-choice-item {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      padding: 7px 9px;
      background: var(--dh-surface);
      border: 1px solid var(--dh-border);
      border-left: 4px solid var(--dh-accent);
      border-radius: 9px;
    }

    .dh-choice-num {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 22px;
      height: 22px;
      padding: 0 6px;
      border-radius: 6px;
      background: var(--dh-accent);
      color: #ffffff;
      font-size: 12px;
      font-weight: 700;
      flex-shrink: 0;
    }

    .dh-choice-text {
      font-weight: 600;
      font-size: 13px;
      word-break: break-word;
    }

    .dh-tokens {
      display: flex;
      flex-wrap: wrap;
      gap: 5px;
    }

    .dh-token {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 4px 8px;
      border-radius: 8px;
      background: var(--dh-chip-bg);
      border: 1px solid var(--dh-border);
      font-size: 12px;
      font-weight: 600;
    }

    .dh-token-idx {
      color: var(--dh-muted);
      font-size: 10px;
      font-weight: 700;
    }

    .dh-pair-row {
      display: grid;
      grid-template-columns: 1fr auto 1fr;
      align-items: center;
      gap: 6px;
      padding: 6px 8px;
      background: var(--dh-surface);
      border: 1px solid var(--dh-border);
      border-radius: 8px;
      font-size: 12px;
      font-weight: 600;
    }

    .dh-pair-side {
      display: flex;
      align-items: center;
      gap: 5px;
      min-width: 0;
      word-break: break-word;
    }

    .dh-pair-num {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 18px;
      height: 18px;
      padding: 0 4px;
      border-radius: 5px;
      background: var(--dh-accent);
      color: #ffffff;
      font-size: 10px;
      font-weight: 700;
      flex-shrink: 0;
    }

    .dh-pair-arrow {
      color: var(--dh-accent-strong);
      font-weight: 700;
    }

    .dh-section-label {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--dh-muted);
    }

    .dh-alts {
      display: flex;
      flex-direction: column;
      gap: 4px;
      font-size: 12px;
      color: var(--dh-muted);
      padding-left: 2px;
    }

    .dh-note {
      font-size: 11px;
      color: var(--dh-muted);
      word-break: break-word;
    }

    .dh-article-row {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    .dh-article-pill {
      padding: 3px 8px;
      border-radius: 8px;
      background: var(--dh-accent);
      color: #ffffff;
      font-weight: 700;
      font-size: 12px;
    }
  `;
})();
