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

  const UPSELL_TEXT_RE =
    /free\s+(month|week|trial|days?)|for\s+free|start\s+my|try\s+(super|max|plus|it|\d)|get\s+(super|max|plus)|subscribe|upgrade|\bbuy\b|purchase|unlock|claim/i;
  const UPSELL_DATA_TEST_RE =
    /plus-continue|legendary-paywall|purchase|subscribe|checkout|free-trial|start-trial/i;

  function isSafeControl(el) {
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
            const s = f.memoizedProps?.player?.status;
            return typeof s === "string" ? s : undefined;
          },
          60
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
      const candidate = document.querySelector(sel);
      if (isSafeControl(candidate)) return candidate;
    }

    const buttons = Array.from(document.querySelectorAll('button, [role="button"]'));
    return (
      buttons.find(
        (btn) => isSafeControl(btn) && cleanText(btn.textContent).toLowerCase() === "continue"
      ) || null
    );
  }

  function findStoryContinueControl() {
    const btn =
      document.querySelector('[data-test="stories-player-continue"]') ||
      document.querySelector('[data-test="stories-player-done"]');
    return isSafeControl(btn) ? btn : null;
  }

  function isInActiveSession() {
    return !/^\/learn(?:\/|$)/.test(location.pathname);
  }

  function findEligibleNextTarget() {
    if (!isInActiveSession()) return null;

    const noThanks = document.querySelector('[data-test="plus-no-thanks"]');
    if (isSafeControl(noThanks)) return { el: noThanks, minDelay: 250 };

    const status = getPlayerStatus();
    if (status) {
      if (!AUTO_CLICK_STATUSES.has(status)) return null;
      const btn = findContinueControl();
      return btn ? { el: btn, minDelay: 0 } : null;
    }

    const storyBtn = findStoryContinueControl();
    if (storyBtn) return { el: storyBtn, minDelay: 450 };

    const hasFeedbackBanner = Boolean(
      document.querySelector(
        '[data-test*="blame"], [data-test="continue-final-level"], [data-test="legendary-session-end-continue"]'
      )
    );
    if (hasFeedbackBanner) {
      const btn = findContinueControl();
      return btn ? { el: btn, minDelay: 0 } : null;
    }

    return null;
  }

  function createAutoAdvanceController() {
    let config = {
      ready: false,
      enabled: true,
      mode: "speed",
      autoNextDelayMs: 350
    };
    let pendingTarget = null;
    let pendingSince = 0;
    let lastClickAt = 0;

    function resetPending() {
      pendingTarget = null;
      pendingSince = 0;
    }

    function updateConfig(next) {
      config = {
        ready: true,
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
      if (!config.ready || !config.enabled || config.mode !== "speed") return;

      const now = Date.now();
      if (now - lastClickAt < 650) return;

      const candidate = findEligibleNextTarget();
      if (!candidate) {
        resetPending();
        return;
      }

      if (candidate.el !== pendingTarget) {
        pendingTarget = candidate.el;
        pendingSince = now;
        return;
      }

      const requiredDelay = Math.max(config.autoNextDelayMs, candidate.minDelay);
      if (now - pendingSince < requiredDelay) return;

      if (isSafeControl(candidate.el)) {
        lastClickAt = now;
        resetPending();
        candidate.el.click();
      }
    }

    return {
      updateConfig,
      tick,
      resetPending
    };
  }

  ns.autoAdvance = {
    createAutoAdvanceController
  };
})();
