(() => {
  const ns = (window.__duolingoHelperInternal = window.__duolingoHelperInternal || {});
  const { cleanText, getReactFiber, getCommittedFiber, findInReturnChain } = ns.fiber;

  const AUTO_CLICK_STATUSES = new Set([
    "SHOWING",
    "BLAMING",
    "END_CAROUSEL",
    "PLUS_AD",
    "SKILL_PRACTICE_SPLASH",
    "CHECKPOINT_TEST_SPLASH",
    "FINAL_LEVEL_DUO",
    "LEGENDARY_DUO",
    "UNIT_TEST_SPLASH",
    "CAPSTONE_REVIEW_SPLASH",
    "GLOBAL_PRACTICE_SPLASH",
    "PRE_LESSON_TIP_SPLASH",
    "GRAMMAR_SKILL_SPLASH",
    "COACH_DUO_SPLASH",
    "DOACH_DUO",
    "COACH_DUO",
    "HARD_MODE_DUO",
    "PARTIAL_XP_DUO"
  ]);

  const BLOCKING_STATUSES = new Set([
    "GUESSING",
    "LOADING",
    "GRADING",
    "SLIDING",
    "SUBMITTING",
    "PARTIAL_XP_DUO_SLIDING",
    "COACH_DUO_SLIDING",
    "HARD_MODE_DUO_SLIDING",
    "COACH_DUO_SUBMITTING"
  ]);

  const CONTINUE_TEXT_RE = /^(continue|next|got it|let'?s go)$/i;

  const UPSELL_TEXT_RE =
    /free\s+(month|week|trial|days?)|for\s+free|start\s+my|try\s+(super|max|plus|it|\d)|get\s+(super|max|plus)|subscribe|upgrade|\bbuy\b|purchase|unlock|claim/i;
  const UPSELL_DATA_TEST_RE =
    /plus-continue|legendary-paywall|purchase|subscribe|checkout|free-trial|start-trial/i;

  function toButtonControl(el) {
    if (!el) return null;
    return el.closest('button, [role="button"], a[href]') || el;
  }

  function isSafeControl(rawEl) {
    const el = toButtonControl(rawEl);
    if (!el || !el.isConnected) return false;
    if (el.getClientRects().length === 0) return false;
    if (el.disabled || el.getAttribute("aria-disabled") === "true") return false;
    if (el.closest("#duolingo-helper-root")) return false;

    const text = cleanText(el.textContent);
    const dataTest = el.getAttribute("data-test") || "";
    if (UPSELL_TEXT_RE.test(text) || UPSELL_DATA_TEST_RE.test(dataTest)) return false;
    return true;
  }

  function getPlayerStatus() {
    const anchors = [
      document.querySelector('[data-test="player-next"]'),
      document.querySelector('[data-test="challenge-header"]'),
      document.querySelector('[data-test*="PlayerFooter"]'),
      document.querySelector('[data-test="player-skip"]')
    ].filter(Boolean);

    for (const anchor of anchors) {
      for (const fiber of [getCommittedFiber(anchor), getReactFiber(anchor)]) {
        if (!fiber) continue;
        const status = findInReturnChain(
          fiber,
          (f) => {
            const s = f.memoizedProps?.player?.status ?? f.pendingProps?.player?.status;
            return typeof s === "string" ? s : undefined;
          },
          120
        );
        if (status) return status;
      }
    }
    return null;
  }

  function findContinueControl() {
    const selectors = [
      '[data-test="plus-no-thanks"]',
      '[data-test="player-next"]',
      '[data-test="cta-button"]',
      '[data-test="continue-final-level"]',
      '[data-test="legendary-session-end-continue"]'
    ];
    for (const sel of selectors) {
      const candidate = toButtonControl(document.querySelector(sel));
      if (isSafeControl(candidate)) return candidate;
    }

    const buttons = Array.from(document.querySelectorAll('button, [role="button"]'));
    return (
      buttons.find(
        (btn) => isSafeControl(btn) && /^(continue|no,?\s*thanks)$/i.test(cleanText(btn.textContent))
      ) || null
    );
  }

  function findMaybeLaterButton() {
    const buttons = Array.from(document.querySelectorAll('button, [role="button"]'));
    const hasLinkedInCta = buttons.some(
      (btn) => isSafeControl(btn) && /^add to linkedin$/i.test(cleanText(btn.textContent))
    );
    if (!hasLinkedInCta) return null;
    return (
      buttons.find(
        (btn) => isSafeControl(btn) && /^maybe later$/i.test(cleanText(btn.textContent))
      ) || null
    );
  }

  function findStoryContinueControl() {
    const btn = toButtonControl(
      document.querySelector('[data-test="stories-player-continue"]') ||
        document.querySelector('[data-test="stories-player-done"]')
    );
    return isSafeControl(btn) ? btn : null;
  }

  function isOnLearnTree() {
    if (/^\/learn(?:\/|$)/.test(location.pathname)) {
      return !document.querySelector('[data-test="player-next"], [data-test="stories-player-continue"]');
    }
    return false;
  }

  function hasActiveChallengeUi() {
    return Boolean(
      document.querySelector(
        '[data-test="challenge-header"], [data-test*="challenge-choice"], [data-test="challenge-translate-input"], [data-test="challenge-text-input"], [data-test="word-bank"]'
      )
    );
  }

  function hasFeedbackBanner() {
    return Boolean(
      document.querySelector(
        '[data-test*="blame"], [data-test="continue-final-level"], [data-test="legendary-session-end-continue"]'
      )
    );
  }

  function findEligibleNextTarget() {
    if (isOnLearnTree()) return null;

    const noThanks = toButtonControl(document.querySelector('[data-test="plus-no-thanks"]'));
    if (isSafeControl(noThanks)) return { el: noThanks, key: "plus-no-thanks", minDelay: 250 };

    const maybeLater = findMaybeLaterButton();
    if (maybeLater) return { el: maybeLater, key: "maybe-later", minDelay: 250 };

    const status = getPlayerStatus();
    if (status && AUTO_CLICK_STATUSES.has(status)) {
      const btn = findContinueControl();
      return btn ? { el: btn, key: `status:${status}:${btn.getAttribute("data-test") || "btn"}`, minDelay: 0 } : null;
    }

    const feedbackVisible = hasFeedbackBanner();
    const playerNext = toButtonControl(document.querySelector('[data-test="player-next"]'));
    const playerNextSaysContinue =
      isSafeControl(playerNext) && CONTINUE_TEXT_RE.test(cleanText(playerNext.textContent));

    if (status && BLOCKING_STATUSES.has(status) && !feedbackVisible && !playerNextSaysContinue) {
      return null;
    }

    const storyBtn = findStoryContinueControl();
    if (storyBtn) {
      if (ns.stories?.readStorySolution?.()) return null;
      return {
        el: storyBtn,
        key: storyBtn.getAttribute("data-test") || "story-continue",
        minDelay: 450
      };
    }

    if (feedbackVisible) {
      const btn = findContinueControl();
      return btn ? { el: btn, key: `blame:${btn.getAttribute("data-test") || "btn"}`, minDelay: 0 } : null;
    }

    if (playerNextSaysContinue) {
      return { el: playerNext, key: `player-next:${cleanText(playerNext.textContent)}`, minDelay: 0 };
    }

    if (document.querySelector('[data-test="session-splash-title"]') && isSafeControl(playerNext)) {
      return { el: playerNext, key: "session-splash-start", minDelay: 150 };
    }

    if (!hasActiveChallengeUi()) {
      const btn = findContinueControl();
      if (btn && CONTINUE_TEXT_RE.test(cleanText(btn.textContent))) {
        return { el: btn, key: `non-challenge:${btn.getAttribute("data-test") || "continue"}`, minDelay: 150 };
      }
    }

    return null;
  }

  function triggerButtonClick(btn) {
    if (!isSafeControl(btn)) return false;
    btn.focus?.({ preventScroll: true });
    btn.click();
    return true;
  }

  function createAutoAdvanceController() {
    let config = {
      enabled: true,
      mode: "speed",
      autoNextDelayMs: 350
    };
    let pendingKey = null;
    let pendingSince = 0;
    let lastClickAt = 0;

    function resetPending() {
      pendingKey = null;
      pendingSince = 0;
    }

    function updateConfig(next) {
      config = {
        enabled: next.enabled !== false,
        mode: next.mode === "study" ? "study" : "speed",
        autoNextDelayMs: Number.isFinite(Number(next.autoNextDelayMs))
          ? Math.min(3000, Math.max(100, Number(next.autoNextDelayMs)))
          : 350
      };
      if (!config.enabled || config.mode !== "speed") {
        resetPending();
      }
    }

    function tick() {
      if (!config.enabled || config.mode !== "speed") return;

      const now = Date.now();
      if (now - lastClickAt < 650) return;

      const candidate = findEligibleNextTarget();
      if (!candidate) {
        resetPending();
        return;
      }

      if (candidate.key !== pendingKey) {
        pendingKey = candidate.key;
        pendingSince = now;
        return;
      }

      const requiredDelay = Math.max(config.autoNextDelayMs, candidate.minDelay);
      if (now - pendingSince < requiredDelay) return;

      if (triggerButtonClick(candidate.el)) {
        lastClickAt = now;
        resetPending();
      }
    }

    return {
      updateConfig,
      tick,
      resetPending
    };
  }

  ns.autoAdvance = {
    createAutoAdvanceController,
    getPlayerStatus,
    toButtonControl,
    isSafeControl,
    isOnLearnTree,
    hasActiveChallengeUi,
    hasFeedbackBanner,
    CONTINUE_TEXT_RE
  };
})();
