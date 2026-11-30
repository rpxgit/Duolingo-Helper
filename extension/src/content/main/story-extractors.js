(() => {
  const ns = (window.__duolingoHelperInternal = window.__duolingoHelperInternal || {});
  const { getReactFiber, getCommittedFiber, choiceTextFromValue } = ns.fiber;

  const STORY_TYPES = new Set([
    "MULTIPLE_CHOICE",
    "SELECT_PHRASE",
    "POINT_TO_PHRASE",
    "ARRANGE",
    "MATCH"
  ]);

  function isElementVisible(el) {
    return Boolean(el && el.isConnected && el.getClientRects().length > 0);
  }

  function extractStoryAnswer(data) {
    if (!data || typeof data !== "object") return null;

    if (Array.isArray(data.answers) && typeof data.correctAnswerIndex === "number") {
      const ans = choiceTextFromValue(data.answers[data.correctAnswerIndex]);
      if (ans) return { kind: "text", primaryText: ans };
    }

    if (Array.isArray(data.choices) && typeof data.correctIndex === "number") {
      const ans = choiceTextFromValue(data.choices[data.correctIndex]);
      if (ans) return { kind: "text", primaryText: ans };
    }

    if (Array.isArray(data.transcriptParts) && typeof data.correctAnswerIndex === "number") {
      const parts = data.transcriptParts.filter((p) => p && typeof p === "object");
      const selectableParts = parts.filter((p) => p.selectable === true);
      const pool = selectableParts.length > 0 ? selectableParts : parts;
      const text = choiceTextFromValue(pool[data.correctAnswerIndex]);
      if (text) return { kind: "text", primaryText: text };
    }

    const phrases = data.shuffledPhrases || data.selectablePhrases;
    if (Array.isArray(phrases) && Array.isArray(data.phraseOrder)) {
      const texts = phrases.map(choiceTextFromValue);
      if (texts.every(Boolean) && data.phraseOrder.length === texts.length) {
        const ordered = data.phraseOrder.map((idx) => texts[idx]).filter(Boolean);
        const start = Number.isInteger(data.arrangedPhrases) ? data.arrangedPhrases : 0;
        return {
          kind: "tokens",
          tokens: ordered.slice(start),
          primaryText: ordered.join(" ")
        };
      }
    }

    const rawPairs = data.fallbackHints || data.pairs || data.matches;
    if (Array.isArray(rawPairs)) {
      const pairs = rawPairs
        .map((h) => ({
          left: choiceTextFromValue(h?.phrase ?? h?.left ?? h?.learningWord ?? h?.from),
          right: choiceTextFromValue(h?.translation ?? h?.right ?? h?.fromToken ?? h?.to)
        }))
        .filter((p) => p.left && p.right);
      if (pairs.length > 0) return { kind: "pairs", pairs };
    }

    for (const [k, v] of Object.entries(data)) {
      if (!/^correct/i.test(k)) continue;
      const single = choiceTextFromValue(v);
      if (single) return { kind: "text", primaryText: single };
      if (Array.isArray(v)) {
        const list = v.map(choiceTextFromValue).filter(Boolean);
        if (list.length > 0) return { kind: "tokens", tokens: list, primaryText: list.join(" ") };
      }
    }

    return null;
  }

  function isStoryContext() {
    if (/\/(stories|podcast|radio)/.test(location.pathname)) return true;
    return Boolean(
      document.querySelector(
        '[data-test*="stories-element"], [data-test="stories-choice"], [data-test="stories-player-continue"], [data-test="stories-player-done"]'
      )
    );
  }

  function readStorySolution() {
    if (!isStoryContext()) return null;

    const visibleStoryEls = Array.from(
      document.querySelectorAll('[data-test*="stories-element"]')
    ).filter(isElementVisible);

    const anchors = [
      document.querySelector('[data-test="word-bank"]'),
      document.querySelector('[data-test="stories-choice"]'),
      document.querySelector('[data-test="stories-player-continue"]'),
      document.querySelector('[data-test="stories-player-done"]'),
      ...visibleStoryEls.slice(-3).reverse()
    ].filter(isElementVisible);

    if (anchors.length === 0) return null;

    let sessionKnown = false;
    let session = null;
    let elements = null;

    for (const el of anchors) {
      for (const rootFiber of [getCommittedFiber(el), getReactFiber(el)]) {
        let fiber = rootFiber;
        for (let i = 0; fiber && i < 90; i++, fiber = fiber.return) {
          for (const p of [fiber.memoizedProps, fiber.pendingProps]) {
            if (!p || typeof p !== "object") continue;
            for (const key of [
              "challengeSession",
              "currentChallengeSession",
              "currentChallenge",
              "podcastSession"
            ]) {
              if (key in p) sessionKnown = true;
              const cand = p[key];
              if (cand && typeof cand === "object" && typeof cand.elementIndex === "number") {
                session = session || cand;
              }
            }
            if (!elements && Array.isArray(p.storyElements)) {
              elements = p.storyElements;
            }
          }
          if (session && elements) break;
        }
        if (session && elements) break;
      }
      if (session && elements) break;
    }

    let extracted = null;
    let questionKey = null;

    if (session) {
      if (session.completed === true) return null;
      questionKey = `story:${session.elementIndex}`;
      extracted =
        extractStoryAnswer(session) ||
        extractStoryAnswer(elements?.[session.elementIndex]);
    } else if (sessionKnown) {
      // Session state exists on the player, meaning no active challenge is open right now.
      return null;
    }

    if (!extracted) {
      // Only check the latest visible story elements shallowly (never walk up into the story root)
      // so answered questions higher in the transcript do not trigger false positives.
      const fallbackAnchors = [
        document.querySelector('[data-test="word-bank"]'),
        ...visibleStoryEls.slice(-2).reverse()
      ].filter(isElementVisible);

      for (const el of fallbackAnchors) {
        for (const rootFiber of [getCommittedFiber(el), getReactFiber(el)]) {
          let fiber = rootFiber;
          for (let i = 0; fiber && i < 10; i++, fiber = fiber.return) {
            for (const p of [fiber.memoizedProps, fiber.pendingProps]) {
              if (!p || typeof p !== "object") continue;
              const values = [p, ...Object.values(p)];
              for (const val of values) {
                if (
                  val &&
                  typeof val === "object" &&
                  !val.completed &&
                  (STORY_TYPES.has(val.type) || Object.keys(val).some((k) => /^correct/i.test(k)))
                ) {
                  extracted = extractStoryAnswer(val);
                  if (extracted) {
                    questionKey = `story:${val.type || "q"}:${extracted.primaryText || ""}`;
                    break;
                  }
                }
              }
              if (extracted) break;
            }
            if (extracted) break;
          }
          if (extracted) break;
        }
        if (extracted) break;
      }
    }

    if (!extracted) return null;

    const payload = {
      status: "story",
      type: "story",
      label: /podcast|radio/.test(location.pathname) ? "Podcast Question" : "Story Question",
      questionKey: questionKey || `story:${extracted.primaryText || ""}`,
      prompt: null,
      answerKind: extracted.kind,
      primaryText: extracted.primaryText || null,
      alternatives: [],
      tokens: extracted.tokens || [],
      choices: [],
      pairs: extracted.pairs || [],
      article: null,
      blanks: [],
      note: null
    };

    payload.signature = JSON.stringify(payload);
    return payload;
  }

  ns.stories = {
    readStorySolution
  };
})();
