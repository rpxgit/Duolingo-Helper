(() => {
  const CHANNEL = "duolingo-helper";
  const GEN = (window.__duolingoHelperGen = (window.__duolingoHelperGen || 0) + 1);
  const ns = window.__duolingoHelperInternal;
  const autoAdvance = ns.autoAdvance.createAutoAdvanceController();
  const autoSolve = ns.autoSolve.createAutoSolveController();

  function readCurrentState() {
    try {
      const props = ns.challenges.readChallengeProps();
      if (props) return ns.challenges.buildStandardSolution(props);

      const story = ns.stories.readStorySolution();
      if (story) return story;
    } catch (err) {
      return {
        status: "idle",
        type: "",
        label: "Waiting",
        prompt: null,
        answerKind: "unknown",
        primaryText: null,
        alternatives: [],
        tokens: [],
        choices: [],
        pairs: [],
        article: null,
        blanks: [],
        note: `Reader error: ${err?.message || err}`,
        signature: `err:${err?.message || err}`
      };
    }

    const hasChallengeDom = Boolean(
      document.querySelector('[data-test*="challenge"], [data-test="player-next"]')
    );
    const onLessonUrl = /\/(lesson|practice|skill|alphabets|characters|stories)/.test(location.pathname);

    if (hasChallengeDom) {
      const detectedTests = Array.from(
        new Set(
          Array.from(document.querySelectorAll('[data-test*="challenge"]'))
            .slice(0, 6)
            .map((e) => e.getAttribute("data-test"))
            .filter(Boolean)
        )
      ).join(", ");
      return {
        status: "challenge",
        type: "",
        label: "Scanning challenge",
        prompt: null,
        answerKind: "unknown",
        primaryText: null,
        alternatives: [],
        tokens: [],
        choices: [],
        pairs: [],
        article: null,
        blanks: [],
        note: detectedTests
          ? `Found challenge DOM (${detectedTests}) but no readable React challenge prop yet.`
          : "Challenge screen detected; waiting for React props...",
        signature: `scan:${location.pathname}:${detectedTests}`
      };
    }

    return {
      status: "idle",
      type: "",
      label: onLessonUrl ? "Loading question" : "Ready",
      prompt: null,
      answerKind: "unknown",
      primaryText: null,
      alternatives: [],
      tokens: [],
      choices: [],
      pairs: [],
      article: null,
      blanks: [],
      note: onLessonUrl
        ? "Waiting for the next challenge to load..."
        : "Start any lesson, practice, or story on Duolingo to see answers here.",
      signature: `idle:${onLessonUrl}:${location.pathname}`
    };
  }

  let lastSignature = "";

  function publish(force = false) {
    const state = readCurrentState();
    if (!force && state.signature === lastSignature) return;
    lastSignature = state.signature;
    window.postMessage({ channel: CHANNEL, dir: "to-panel", payload: state }, window.location.origin);
  }

  let scheduled = false;
  function schedulePublish() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      publish(false);
    });
  }

  const observer = new MutationObserver(() => {
    if (window.__duolingoHelperGen !== GEN) {
      cleanup();
      return;
    }
    schedulePublish();
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });

  const intervalId = setInterval(() => {
    if (window.__duolingoHelperGen !== GEN) {
      cleanup();
      return;
    }
    publish(false);
    autoAdvance.tick();
    autoSolve.tick();
  }, 200);

  function onMessage(event) {
    if (window.__duolingoHelperGen !== GEN) {
      cleanup();
      return;
    }
    if (event.source !== window) return;
    const data = event.data;
    if (!data || data.channel !== CHANNEL || data.dir !== "to-reader") return;
    if (data.type === "request-state") {
      publish(true);
    } else if (data.type === "set-config" && data.config) {
      autoAdvance.updateConfig(data.config);
      autoSolve.updateConfig(data.config);
      autoAdvance.tick();
      autoSolve.tick();
    }
  }

  function cleanup() {
    observer.disconnect();
    clearInterval(intervalId);
    window.removeEventListener("message", onMessage);
    autoAdvance.resetPending();
    autoSolve.reset();
  }

  window.addEventListener("message", onMessage);
  window.postMessage({ channel: CHANNEL, dir: "to-panel", type: "request-config" }, window.location.origin);
  publish(true);
})();
