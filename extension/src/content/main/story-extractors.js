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

  function extractStoryAnswer(data) {
    if (!data || typeof data !== "object") return null;

    if (Array.isArray(data.answers) && typeof data.correctAnswerIndex === "number") {
      const ans = choiceTextFromValue(data.answers[data.correctAnswerIndex]);
      if (ans) return { kind: "text", primaryText: ans };
    }

    if (Array.isArray(data.transcriptParts) && typeof data.correctAnswerIndex === "number") {
      const parts = data.transcriptParts.filter((p) => p && typeof p === "object");
      const pick = parts[data.correctAnswerIndex];
      const text = choiceTextFromValue(
        pick && pick.selectable !== false
          ? pick
          : parts.filter((p) => p.selectable)[data.correctAnswerIndex]
      );
      if (text) return { kind: "text", primaryText: text };
    }

    const phrases = data.shuffledPhrases || data.selectablePhrases;
    if (Array.isArray(phrases) && Array.isArray(data.phraseOrder)) {
      const texts = phrases.map(choiceTextFromValue);
      if (texts.every(Boolean) && data.phraseOrder.length === texts.length) {
        const ordered = data.phraseOrder.map((idx) => texts[idx]).filter(Boolean);
        const start = Number.isInteger(data.arrangedPhrases) ? data.arrangedPhrases : 0;
        return { kind: "tokens", tokens: ordered.slice(start), primaryText: ordered.join(" ") };
      }
    }

    if (Array.isArray(data.fallbackHints)) {
      const pairs = data.fallbackHints
        .map((h) => ({
          left: choiceTextFromValue(h?.phrase),
          right: choiceTextFromValue(h?.translation)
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

  function readStorySolution() {
    const anchors = [
      document.querySelector('[data-test="word-bank"]'),
      document.querySelector('[data-test="stories-player-continue"]'),
      document.querySelector('[data-test="stories-player-done"]'),
      document.querySelector('[data-test="stories-choice"]'),
      ...Array.from(document.querySelectorAll('[data-test*="stories-element"]')).slice(-3).reverse()
    ].filter(Boolean);

    if (anchors.length === 0) return null;

    let session = null;
    let elements = null;

    for (const el of anchors) {
      let fiber = getCommittedFiber(el) || getReactFiber(el);
      for (let i = 0; fiber && i < 24; i++, fiber = fiber.return) {
        const p = fiber.memoizedProps;
        if (!p || typeof p !== "object") continue;
        for (const key of ["challengeSession", "currentChallengeSession", "currentChallenge"]) {
          const cand = p[key];
          if (cand && typeof cand === "object" && typeof cand.elementIndex === "number") {
            session = session || cand;
          }
        }
        if (!elements && Array.isArray(p.storyElements)) {
          elements = p.storyElements;
        }
        if (session && elements) break;
      }
      if (session && elements) break;
    }

    let extracted = null;
    if (session && !session.completed) {
      extracted =
        extractStoryAnswer(session) ||
        extractStoryAnswer(elements?.[session.elementIndex]);
    }

    if (!extracted) {
      for (const el of anchors) {
        let fiber = getCommittedFiber(el) || getReactFiber(el);
        for (let i = 0; fiber && i < 12; i++, fiber = fiber.return) {
          const p = fiber.memoizedProps;
          if (!p || typeof p !== "object") continue;
          const values = [p, ...Object.values(p)];
          for (const val of values) {
            if (
              val &&
              typeof val === "object" &&
              (STORY_TYPES.has(val.type) || Object.keys(val).some((k) => /^correct/i.test(k)))
            ) {
              extracted = extractStoryAnswer(val);
              if (extracted) break;
            }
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
      label: "Story Question",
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
