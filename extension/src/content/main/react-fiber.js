(() => {
  const ns = (window.__duolingoHelperInternal = window.__duolingoHelperInternal || {});

  function cleanText(text) {
    return String(text ?? "").replace(/\s+/g, " ").trim();
  }

  function getReactFiber(el) {
    if (!el) return null;
    const key = Object.keys(el).find((k) => k.startsWith("__reactFiber$"));
    return key ? el[key] : null;
  }

  /**
   * Walks to the HostRoot and replays the path down `stateNode.current` so we
   * always inspect the live committed fiber rather than a stale alternate copy.
   */
  function getCommittedFiber(el) {
    const fiber = getReactFiber(el);
    if (!fiber) return null;

    const path = [];
    let root = fiber;
    for (let i = 0; root.return && i < 128; i++) {
      path.push(root);
      root = root.return;
    }

    const currentRoot = root.stateNode?.current;
    if (root.return || !currentRoot) return fiber;
    if (currentRoot !== root && currentRoot !== root.alternate) return fiber;

    let curr = currentRoot;
    for (let i = path.length - 1; i >= 0; i--) {
      const target = path[i];
      let child = curr.child;
      let steps = 0;
      while (child && steps < 2048 && child !== target && child !== target.alternate) {
        child = child.sibling;
        steps++;
      }
      if (!child || (child !== target && child !== target.alternate)) return fiber;
      curr = child;
    }
    return curr;
  }

  function findInReturnChain(fiber, predicate, maxDepth = 120) {
    let curr = fiber;
    for (let i = 0; curr && i < maxDepth; i++) {
      const val = predicate(curr);
      if (val !== undefined) return val;
      curr = curr.return || null;
    }
    return undefined;
  }

  function choiceTextFromValue(choice) {
    if (typeof choice === "string") return cleanText(choice);
    if (typeof choice === "number" && Number.isFinite(choice)) return String(choice);
    if (!choice || typeof choice !== "object") return "";

    if (
      typeof choice.numerator === "number" &&
      typeof choice.denominator === "number"
    ) {
      return `${choice.numerator}/${choice.denominator}`;
    }
    if (typeof choice.hours === "number" && typeof choice.minutes === "number") {
      return `${choice.hours}:${String(choice.minutes).padStart(2, "0")}`;
    }
    if (typeof choice.from === "string" && typeof choice.to === "string") {
      return choice.san ? `${choice.san} (${choice.from} → ${choice.to})` : `${choice.from} → ${choice.to}`;
    }

    for (const key of [
      "text",
      "phrase",
      "value",
      "number",
      "word",
      "token",
      "character",
      "learningToken",
      "transliteration",
      "tts",
      "prompt",
      "latex",
      "displayText",
      "label",
      "title",
      "san",
      "move",
      "uci"
    ]) {
      const val = choice[key];
      if (typeof val === "string" && val.trim()) {
        return cleanText(val);
      }
      if (typeof val === "number" && Number.isFinite(val)) {
        return String(val);
      }
    }
    return "";
  }

  ns.fiber = {
    cleanText,
    getReactFiber,
    getCommittedFiber,
    findInReturnChain,
    choiceTextFromValue
  };
})();
