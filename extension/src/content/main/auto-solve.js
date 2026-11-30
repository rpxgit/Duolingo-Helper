(() => {
  const ns = (window.__duolingoHelperInternal = window.__duolingoHelperInternal || {});
  const { cleanText, getReactFiber, getCommittedFiber, findInReturnChain } = ns.fiber;
  const {
    CHOICE_SELECTORS,
    CLOZE_INPUT_SELECTOR,
    PAIR_KEYS,
    readChallengeProps,
    normalizeType,
    collectMatchColumns,
    extractNameParts,
    extractTapTokens,
    parseBlobValue,
    extractDeepSolution
  } = ns.challenges;
  const { readStorySolution } = ns.stories;
  const {
    getPlayerStatus,
    toButtonControl,
    isSafeControl,
    isOnLearnTree,
    hasActiveChallengeUi,
    hasFeedbackBanner,
    CONTINUE_TEXT_RE
  } = ns.autoAdvance;

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function isSelected(el) {
    return ["aria-checked", "aria-pressed", "aria-selected"].some(
      (attr) => el.getAttribute(attr) === "true"
    );
  }

  function setNativeValue(el, value) {
    const proto =
      el.tagName === "TEXTAREA"
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
    if (setter) {
      setter.call(el, value);
    } else {
      el.value = value;
    }
  }

  function fillTextControl(el, value, mode = "direct") {
    if (!el || !el.isConnected) return false;
    el.focus?.({ preventScroll: true });

    if (mode === "editable") {
      const doc = el.ownerDocument;
      if (doc && typeof doc.createRange === "function") {
        const range = doc.createRange();
        range.selectNodeContents(el);
        range.deleteContents();
        const textNode = doc.createTextNode(value);
        range.insertNode(textNode);
        range.setStartAfter(textNode);
        range.collapse(true);
        const sel = doc.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
      } else {
        el.textContent = value;
      }

      const inputEvent = new InputEvent("input", {
        bubbles: true,
        inputType: "insertText",
        data: value
      });
      const fiber = getCommittedFiber(el) || getReactFiber(el);
      const onInput = fiber?.pendingProps?.onInput || fiber?.memoizedProps?.onInput;
      if (typeof onInput === "function") {
        onInput({ target: el, currentTarget: el, nativeEvent: inputEvent, type: "input" });
      } else {
        el.dispatchEvent(inputEvent);
      }
      return true;
    }

    setNativeValue(el, value);
    const inputEvent = new InputEvent("input", {
      bubbles: true,
      inputType: "insertText",
      data: value
    });
    const fiber = getCommittedFiber(el) || getReactFiber(el);
    const onChange =
      mode === "parent"
        ? fiber?.return?.stateNode?.props?.onChange
        : fiber?.pendingProps?.onChange || fiber?.memoizedProps?.onChange;

    if (typeof onChange === "function") {
      onChange({ target: el, currentTarget: el, nativeEvent: inputEvent, type: "input" });
    } else {
      el.dispatchEvent(inputEvent);
      el.dispatchEvent(new Event("change", { bubbles: true }));
    }
    return true;
  }

  function getAvailableTapTokens() {
    const scope = document.querySelector('[data-test="word-bank"]') || document;
    const raw = Array.from(
      scope.querySelectorAll('[data-test$="challenge-tap-token"], [data-test="challenge-tap-token-text"]')
    );
    const seen = new Set();
    const out = [];
    for (const el of raw) {
      const btn = toButtonControl(el);
      if (!btn || seen.has(btn) || !isSafeControl(btn)) continue;
      if (scope === document && btn.closest('[data-test="challenge-header"]')) continue;
      seen.add(btn);
      const textSpan = btn.querySelector('[data-test="challenge-tap-token-text"]');
      const text = cleanText(
        textSpan ? textSpan.innerText || textSpan.textContent : btn.innerText || btn.textContent
      ).replace(/^\d+\s+/, "");
      out.push({ btn, dt: btn.getAttribute("data-test") || "", text });
    }
    return out;
  }

  async function tapWordTokens(tokens, isCancelled) {
    if (!Array.isArray(tokens) || tokens.length === 0) return false;
    for (const tok of tokens) {
      if (isCancelled()) return false;
      const target = cleanText(tok);
      const available = getAvailableTapTokens();
      const match =
        available.find((i) => i.dt === `${target}-challenge-tap-token`) ||
        available.find((i) => i.text === target) ||
        available.find((i) => i.text.toLowerCase() === target.toLowerCase());
      if (!match) return false;
      match.btn.click();
      await sleep(75);
    }
    return true;
  }

  function resolveChoiceElements() {
    for (const sel of CHOICE_SELECTORS) {
      const els = Array.from(document.querySelectorAll(sel));
      if (els.length > 0) return els;
    }
    return [];
  }

  async function clickChoiceIndices(indices, isCancelled) {
    const els = resolveChoiceElements();
    if (els.length === 0) return false;

    let clicked = false;
    for (const idx of indices) {
      if (isCancelled()) return false;
      const target = toButtonControl(els[idx]);
      if (!target || !isSafeControl(target)) continue;
      if (!isSelected(target)) {
        target.click();
        clicked = true;
        await sleep(75);
      }
    }
    return clicked;
  }

  async function solveListenMatchPairs(challenge, isCancelled) {
    const tokens = Array.from(document.querySelectorAll('[data-test*="-challenge-tap-token"]'));
    const grouped = new Map();
    for (const el of tokens) {
      const btn = toButtonControl(el);
      if (!isSafeControl(btn)) continue;
      const dt = el.getAttribute("data-test") || btn.getAttribute("data-test") || "";
      if (!dt) continue;
      const list = grouped.get(dt) || [];
      if (!list.includes(btn)) list.push(btn);
      grouped.set(dt, list);
    }

    const pairs = Array.from(grouped.values());
    if (pairs.length === 0 || pairs.some((g) => g.length !== 2)) {
      return solveStandardMatchPairs(
        challenge.pairs,
        ["learningWord", "learningToken", "character", "translation"],
        ["translation", "fromToken", "transliteration", "learningWord"],
        isCancelled
      );
    }

    let solvedAny = false;
    for (const group of pairs) {
      if (isCancelled()) return false;
      if (isSafeControl(group[0]) && isSafeControl(group[1])) {
        group[0].click();
        await sleep(55);
        group[1].click();
        solvedAny = true;
        await sleep(110);
      }
    }
    return solvedAny;
  }

  async function solveStandardMatchPairs(pairsList, leftKeys, rightKeys, isCancelled) {
    if (!Array.isArray(pairsList) || pairsList.length === 0) return false;
    const pick = (obj, keys) => {
      for (const k of keys) {
        if (typeof obj?.[k] === "string" && obj[k].trim()) return cleanText(obj[k]);
      }
      return "";
    };

    const { leftCol, rightCol } = collectMatchColumns();
    const usedLeft = new Set();
    const usedRight = new Set();

    const findTile = (col, text, used) => {
      const norm = cleanText(text).toLowerCase();
      return (
        col.find((i) => !used.has(i.el) && i.text.toLowerCase() === norm && isSafeControl(i.el)) ||
        null
      );
    };

    let solvedAny = false;
    for (const raw of pairsList) {
      if (isCancelled()) return false;
      const leftText = pick(raw, leftKeys);
      const rightText = pick(raw, rightKeys);

      let lTile = findTile(leftCol, leftText, usedLeft);
      let rTile = findTile(rightCol, rightText, usedRight);
      if (!lTile || !rTile) {
        const altL = findTile(rightCol, leftText, usedRight);
        const altR = findTile(leftCol, rightText, usedLeft);
        if (altL && altR) {
          lTile = altR;
          rTile = altL;
        }
      }

      if (lTile && rTile && isSafeControl(lTile.el) && isSafeControl(rTile.el)) {
        usedLeft.add(lTile.el);
        usedRight.add(rTile.el);
        lTile.el.click();
        await sleep(55);
        rTile.el.click();
        solvedAny = true;
        await sleep(110);
      }
    }
    return solvedAny;
  }

  async function solveStrokes(challenge, isCancelled) {
    const strokes = Array.isArray(challenge.strokes)
      ? challenge.strokes.map((s) => (typeof s === "string" ? s : s?.path)).filter((s) => typeof s === "string")
      : [];
    if (strokes.length === 0) return false;

    for (const d of strokes) {
      if (isCancelled()) return false;
      const path = Array.from(document.querySelectorAll("svg g path")).find(
        (p) => p.getAttribute("d") === d
      );
      const svg = path?.ownerSVGElement;
      if (!path || !svg) return false;

      const downTarget =
        Array.from(svg.querySelectorAll("g")).find(
          (g) => typeof (getCommittedFiber(g) || getReactFiber(g))?.memoizedProps?.onMouseDown === "function"
        ) || svg;

      const len = path.getTotalLength();
      const steps = Math.max(1, Math.ceil(len / 2));
      try {
        for (let i = 0; i <= steps + 2; i++) {
          if (isCancelled() || !path.isConnected) return false;
          const ctm = path.getScreenCTM();
          if (!ctm) return false;
          const pt = path.getPointAtLength((len * Math.min(i, steps)) / steps).matrixTransform(ctm);
          (i === 0 ? downTarget : svg).dispatchEvent(
            new MouseEvent(i === 0 ? "mousedown" : "mousemove", {
              bubbles: true,
              cancelable: true,
              clientX: pt.x,
              clientY: pt.y,
              buttons: 1
            })
          );
          await sleep(12);
        }
      } finally {
        svg.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
      }
      await sleep(180);
    }
    return true;
  }

  async function clickCheckIfReady() {
    await sleep(120);
    const btn = toButtonControl(document.querySelector('[data-test="player-next"]'));
    if (!isSafeControl(btn)) return false;
    if (CONTINUE_TEXT_RE.test(cleanText(btn.textContent))) return false;
    btn.click();
    return true;
  }

  async function solveChallenge(props, isCancelled) {
    const challenge = props.challenge;
    const type = normalizeType(challenge.type);
    const toggleState = props.challengeToggleState || {};
    const solutions = Array.isArray(challenge.correctSolutions)
      ? challenge.correctSolutions.filter((s) => typeof s === "string").map(cleanText)
      : [];

    switch (type) {
      case "translate": {
        const input = document.querySelector('[data-test="challenge-translate-input"]');
        if (input && solutions[0]) {
          fillTextControl(input, solutions[0]);
          await clickCheckIfReady();
          return true;
        }
        if (Array.isArray(challenge.correctTokens) && !toggleState.isToggledToTyping) {
          const ok = await tapWordTokens(challenge.correctTokens, isCancelled);
          if (ok) await clickCheckIfReady();
          return ok;
        }
        return false;
      }

      case "listen":
      case "listenTap": {
        const input =
          document.querySelector('[data-test="challenge-translate-input"]') ||
          document.querySelector('[data-test="challenge-text-input"]');
        const answerText = typeof challenge.prompt === "string" ? challenge.prompt : solutions[0];
        if (input && answerText) {
          fillTextControl(input, answerText);
          await clickCheckIfReady();
          return true;
        }
        if (Array.isArray(challenge.correctTokens)) {
          const ok = await tapWordTokens(challenge.correctTokens, isCancelled);
          if (ok) await clickCheckIfReady();
          return ok;
        }
        return false;
      }

      case "name": {
        const parts = extractNameParts(challenge);
        if (parts.rawArticle) {
          const artBtn = Array.from(document.querySelectorAll('[data-test="challenge-judge-text"]')).find(
            (el) => el.innerHTML === parts.rawArticle || cleanText(el.textContent) === parts.article
          );
          toButtonControl(artBtn)?.click();
          await sleep(60);
        }
        const input = document.querySelector('[data-test="challenge-text-input"]');
        if (input && parts.noun) {
          fillTextControl(input, parts.noun, "parent");
          await clickCheckIfReady();
          return true;
        }
        return false;
      }

      case "completeReverseTranslation": {
        const best = challenge.challengeResponseTrackingProperties?.best_solution || solutions[0];
        const input = document.querySelector('[data-test="challenge-translate-input"]');
        if (input && typeof best === "string") {
          fillTextControl(input, best);
          await clickCheckIfReady();
          return true;
        }
        return false;
      }

      case "partialReverseTranslate": {
        const editable = document.querySelector('[contenteditable="true"]');
        if (editable && Array.isArray(challenge.displayTokens)) {
          const text = challenge.displayTokens
            .filter((t) => t?.isBlank)
            .map((t) => t.text ?? "")
            .join("");
          fillTextControl(editable, text, "editable");
          await clickCheckIfReady();
          return true;
        }
        return false;
      }

      case "listenComplete": {
        if (!Array.isArray(challenge.displayTokens)) return false;
        const blanks = challenge.displayTokens.filter((t) => t?.isBlank).map((t) => t.text ?? "");
        const inputs = Array.from(document.querySelectorAll('[data-test="challenge-text-input"]'));
        if (inputs.length === 0 || blanks.length === 0) return false;
        for (let i = 0; i < Math.min(inputs.length, blanks.length); i++) {
          fillTextControl(inputs[i], blanks[i], "parent");
          await sleep(50);
        }
        await clickCheckIfReady();
        return true;
      }

      case "tapComplete":
      case "tapCloze":
      case "tapCompleteTable":
      case "tapClozeTable": {
        const { tokens } = extractTapTokens(challenge, type);
        const ok = await tapWordTokens(tokens, isCancelled);
        if (ok) await clickCheckIfReady();
        return ok;
      }

      case "typeCompleteTable":
      case "typeCloze":
      case "typeClozeTable": {
        const inputs = Array.from(document.querySelectorAll(CLOZE_INPUT_SELECTOR));
        let filled = false;
        for (const input of inputs) {
          const info = findInReturnChain(
            getCommittedFiber(input) || getReactFiber(input),
            (f) => {
              const p = f.pendingProps || f.memoizedProps;
              if (p && typeof p.fullText === "string") {
                return { fullText: p.fullText, damageStart: p.damageStart ?? 0 };
              }
              return undefined;
            },
            12
          );
          if (info) {
            fillTextControl(input, info.fullText.substring(info.damageStart));
            filled = true;
            await sleep(50);
          }
        }
        if (filled) await clickCheckIfReady();
        return filled;
      }

      case "characterMatch":
        return solveStandardMatchPairs(
          challenge.pairs,
          PAIR_KEYS.characterMatch.left,
          PAIR_KEYS.characterMatch.right,
          isCancelled
        );

      case "match":
        return solveStandardMatchPairs(
          challenge.pairs,
          PAIR_KEYS.match.left,
          PAIR_KEYS.match.right,
          isCancelled
        );

      case "listenMatch":
        return solveListenMatchPairs(challenge, isCancelled);

      case "characterTrace":
      case "characterWrite":
        return solveStrokes(challenge, isCancelled);

      case "speak": {
        const skip = toButtonControl(document.querySelector('[data-test="player-skip"]'));
        if (isSafeControl(skip)) {
          skip.click();
          return true;
        }
        return false;
      }

      case "binary": {
        if (typeof challenge.isTrue !== "boolean") return false;
        const ok = await clickChoiceIndices([challenge.isTrue ? 0 : 1], isCancelled);
        if (ok) await clickCheckIfReady();
        return ok;
      }

      default: {
        const indices = [];
        if (typeof challenge.correctIndex === "number") indices.push(challenge.correctIndex);
        else if (Array.isArray(challenge.correctIndices)) indices.push(...challenge.correctIndices);
        else if (typeof challenge.correctAnswerIndex === "number") indices.push(challenge.correctAnswerIndex);

        if (indices.length > 0) {
          const ok = await clickChoiceIndices(indices, isCancelled);
          if (ok) await clickCheckIfReady();
          return ok;
        }

        if (Array.isArray(challenge.correctTokens)) {
          const ok = await tapWordTokens(challenge.correctTokens, isCancelled);
          if (ok) await clickCheckIfReady();
          return ok;
        }

        const scalarInput = document.querySelector(
          'input[type="number"], input[inputmode="numeric"], input[inputmode="decimal"], input[data-test="challenge-text-input"], textarea[data-test="challenge-translate-input"], [data-test="challenge-text-input"] input, [data-test="challenge-translate-input"] textarea, input[type="text"], textarea'
        );
        const blob = parseBlobValue(challenge.challengeBlob);
        const deep = blob ? extractDeepSolution(blob, { isChess: false }) : null;
        if (deep?.kind === "choices") {
          const deepIndices =
            deep.indices ||
            (Array.isArray(deep.choices) ? deep.choices.map((c) => c.index - 1) : []);
          if (deepIndices.length > 0 && resolveChoiceElements().length > 0) {
            const ok = await clickChoiceIndices(deepIndices, isCancelled);
            if (ok) await clickCheckIfReady();
            return ok;
          }
        }
        const scalar =
          deep?.primaryText ??
          challenge.correctValue ??
          challenge.correctAnswer ??
          challenge.expectedValue ??
          challenge.answer;
        if (scalarInput && (typeof scalar === "string" || typeof scalar === "number")) {
          fillTextControl(scalarInput, String(scalar));
          await clickCheckIfReady();
          return true;
        }
        return false;
      }
    }
  }

  function filterStoryControls(nodes) {
    return nodes
      .map(toButtonControl)
      .filter((btn, i, arr) => btn && arr.indexOf(btn) === i && isSafeControl(btn));
  }

  function findStoryCandidates() {
    const wordBank = document.querySelector('[data-test="word-bank"]');
    if (wordBank) {
      const bankControls = filterStoryControls(
        Array.from(
          wordBank.querySelectorAll(
            '[data-test="stories-choice"], [data-test$="challenge-tap-token"], [data-test*="tap-token"], button, [role="radio"], [role="option"], [role="button"]'
          )
        )
      );
      if (bankControls.length > 0) return bankControls.reverse();
    }

    const storyEls = Array.from(document.querySelectorAll('[data-test*="stories-element"]'));
    const latestEl = storyEls[storyEls.length - 1];
    if (latestEl) {
      const explicitChoices = filterStoryControls(
        Array.from(
          latestEl.querySelectorAll(
            '[data-test="stories-choice"], [data-test$="challenge-tap-token"], [data-test*="tap-token"], [role="radio"], [role="option"]'
          )
        )
      );
      if (explicitChoices.length > 0) return explicitChoices.reverse();

      const latestControls = filterStoryControls(
        Array.from(latestEl.querySelectorAll('button, [role="button"]'))
      );
      if (latestControls.length >= 2) return latestControls.reverse();
    }

    const all = Array.from(
      document.querySelectorAll(
        '[data-test="stories-choice"], [data-test="word-bank"] [data-test*="tap-token"], [data-test="word-bank"] button, [data-test*="stories-element"] [data-test*="tap-token"], [data-test*="stories-element"] button, [role="radio"], [role="option"]'
      )
    );
    return filterStoryControls(all).reverse();
  }

  async function solveStory(story, isCancelled) {
    const findByText = (target) => {
      const norm = cleanText(target).toLowerCase();
      if (!norm) return null;
      const candidates = findStoryCandidates();
      return (
        candidates.find((b) => cleanText(b.textContent).toLowerCase() === norm) ||
        candidates.find((b) => cleanText(b.textContent).replace(/^\d+\s+/, "").toLowerCase() === norm) ||
        null
      );
    };

    if (story.answerKind === "text" && story.primaryText) {
      const btn = findByText(story.primaryText);
      if (btn) {
        btn.click();
        return true;
      }
    } else if (story.answerKind === "tokens" && story.tokens?.length) {
      for (const tok of story.tokens) {
        if (isCancelled()) return false;
        const btn = findByText(tok);
        if (!btn) return false;
        btn.click();
        await sleep(110);
      }
      return true;
    } else if (story.answerKind === "pairs" && story.pairs?.length) {
      for (const pair of story.pairs) {
        if (isCancelled()) return false;
        const left = findByText(pair.left);
        const right = findByText(pair.right);
        if (left && right) {
          left.click();
          await sleep(60);
          right.click();
          await sleep(110);
        }
      }
      return true;
    }
    return false;
  }

  function createAutoSolveController() {
    let config = {
      enabled: true,
      mode: "speed",
      speedAutoAnswer: true,
      autoNextDelayMs: 350
    };
    let solving = false;
    let lastSolvedSig = "";
    let lastAttemptAt = 0;

    function updateConfig(next) {
      const prevAuto = config.speedAutoAnswer;
      config = {
        enabled: next.enabled !== false,
        mode: next.mode === "study" ? "study" : "speed",
        speedAutoAnswer: next.speedAutoAnswer !== false,
        autoNextDelayMs: Number.isFinite(Number(next.autoNextDelayMs))
          ? Math.min(3000, Math.max(100, Number(next.autoNextDelayMs)))
          : 350
      };
      if ((!prevAuto && config.speedAutoAnswer) || config.mode !== "speed") {
        lastSolvedSig = "";
      }
    }

    function currentChallengeSig(props, story) {
      if (props?.challenge) {
        const c = props.challenge;
        return JSON.stringify([c.id, c.type, c.prompt, c.correctSolutions, c.displayTokens]);
      }
      if (story) return story.questionKey || story.signature;
      return "";
    }

    async function tick() {
      if (solving || !config.enabled || config.mode !== "speed" || !config.speedAutoAnswer) return;
      if (isOnLearnTree() || hasFeedbackBanner()) return;

      const playerNext = toButtonControl(document.querySelector('[data-test="player-next"]'));
      if (isSafeControl(playerNext) && CONTINUE_TEXT_RE.test(cleanText(playerNext.textContent))) {
        return;
      }

      const status = getPlayerStatus();
      if (status && status !== "GUESSING") return;

      const now = Date.now();
      if (now - lastAttemptAt < Math.max(350, config.autoNextDelayMs)) return;

      const props = readChallengeProps();
      const story = props ? null : readStorySolution();
      if (!props?.challenge && !story) return;
      if (props && !status && !hasActiveChallengeUi()) return;

      const sig = currentChallengeSig(props, story);
      if (!sig || (sig === lastSolvedSig && now - lastAttemptAt < 8000)) return;

      solving = true;
      lastAttemptAt = now;
      const isCancelled = () =>
        !config.enabled ||
        config.mode !== "speed" ||
        !config.speedAutoAnswer ||
        currentChallengeSig(readChallengeProps(), props ? null : readStorySolution()) !== sig;

      try {
        await sleep(Math.min(250, Math.max(80, Math.floor(config.autoNextDelayMs * 0.5))));
        if (isCancelled()) return;

        const ok = props
          ? await solveChallenge(props, isCancelled)
          : await solveStory(story, isCancelled);
        if (ok) {
          lastSolvedSig = sig;
        }
      } finally {
        solving = false;
        lastAttemptAt = Date.now();
      }
    }

    return {
      updateConfig,
      tick,
      reset() {
        lastSolvedSig = "";
        lastAttemptAt = 0;
      }
    };
  }

  ns.autoSolve = {
    createAutoSolveController
  };
})();
