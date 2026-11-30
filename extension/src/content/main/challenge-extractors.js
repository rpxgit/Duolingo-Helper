(() => {
  const ns = (window.__duolingoHelperInternal = window.__duolingoHelperInternal || {});
  const { cleanText, getReactFiber, getCommittedFiber, findInReturnChain, choiceTextFromValue } = ns.fiber;

  const FRIENDLY_LABELS = {
    translate: "Translate",
    assist: "Select Meaning",
    form: "Choose Form",
    gapFill: "Fill the Gap",
    readComprehension: "Reading Comprehension",
    characterSelect: "Select Character",
    binary: "True / False",
    judge: "Correct Sentence",
    select: "Select Match",
    selectTranscription: "Select Transcription",
    characterIntro: "Character Intro",
    selectPronunciation: "Select Pronunciation",
    listenComprehension: "Listening Comprehension",
    dialogue: "Dialogue",
    definition: "Definition",
    listenIsolation: "Listen & Choose",
    listen: "Type What You Hear",
    listenTap: "Tap What You Hear",
    name: "Article & Noun",
    tapComplete: "Tap to Complete",
    tapCloze: "Tap Cloze",
    tapCompleteTable: "Complete Table",
    tapClozeTable: "Cloze Table",
    typeCompleteTable: "Type Table",
    typeCloze: "Type Cloze",
    typeClozeTable: "Type Cloze Table",
    completeReverseTranslation: "Complete Translation",
    partialReverseTranslate: "Fill in Blank",
    listenComplete: "Listen & Complete",
    characterMatch: "Match Characters",
    match: "Match Pairs",
    listenMatch: "Listen & Match",
    speak: "Speak",
    characterTrace: "Trace Character",
    characterWrite: "Write Character",
    mathChallengeBlob: "Math Challenge"
  };

  const CHOICE_SELECTORS = [
    '[data-test="challenge-choice-card"]',
    '[data-test="challenge-choice"]',
    '[data-test="challenge-judge-text"]',
    '[data-test*="challenge-choice"]'
  ];

  const CLOZE_INPUT_SELECTOR = 'input[type="text"], input:not([type]), [data-test="challenge-text-input"]';

  const PAIR_KEYS = {
    characterMatch: {
      left: ["character", "learningToken", "learningWord"],
      right: ["transliteration", "fromToken", "translation"]
    },
    match: {
      left: ["learningToken", "learningWord", "character"],
      right: ["fromToken", "translation", "transliteration"]
    }
  };

  function normalizeType(type) {
    if (!type || typeof type !== "string") return "";
    if (FRIENDLY_LABELS[type]) return type;
    const radioMatch = /^radio([A-Z].*)$/.exec(type);
    if (radioMatch) {
      const inner = radioMatch[1];
      return inner.charAt(0).toLowerCase() + inner.slice(1);
    }
    return type;
  }

  function formatLabel(type) {
    const normalized = normalizeType(type);
    if (FRIENDLY_LABELS[normalized]) return FRIENDLY_LABELS[normalized];
    if (!type) return "Challenge";
    return type
      .replace(/([A-Z])/g, " $1")
      .replace(/^./, (c) => c.toUpperCase())
      .trim();
  }

  function readDomChoiceTexts(selectors) {
    for (const sel of selectors) {
      const els = Array.from(document.querySelectorAll(sel));
      if (els.length > 0) {
        return els.map((el) => {
          const textNode =
            el.querySelector('[data-test="challenge-judge-text"], [data-test="challenge-tap-token-text"]') ||
            el;
          return cleanText(textNode.innerText || textNode.textContent);
        });
      }
    }
    return [];
  }

  function resolveChoices(indices, challenge, selectors) {
    const domTexts = readDomChoiceTexts(selectors);
    const rawChoices = Array.isArray(challenge.choices) ? challenge.choices : [];
    return indices
      .filter((idx) => typeof idx === "number" && Number.isInteger(idx) && idx >= 0)
      .map((idx) => {
        const fromModel = choiceTextFromValue(rawChoices[idx]);
        const fromDom = domTexts[idx] || "";
        return {
          index: idx + 1,
          text: fromModel || fromDom || `Choice #${idx + 1}`
        };
      });
  }

  function extractChallengePropsFromFiber(fiber) {
    if (!fiber) return null;
    return (
      findInReturnChain(
        fiber,
        (f) => {
          for (const p of [f.memoizedProps, f.pendingProps]) {
            if (!p || typeof p !== "object") continue;
            if (p.challenge && typeof p.challenge === "object" && typeof p.challenge.type === "string") {
              return p;
            }
            const children = p.children;
            if (children && typeof children === "object") {
              if (!Array.isArray(children) && children.props?.challenge?.type) {
                return children.props;
              }
              if (Array.isArray(children)) {
                for (const c of children) {
                  if (c?.props?.challenge?.type) return c.props;
                }
              }
            }
          }
          return undefined;
        },
        120
      ) || null
    );
  }

  function readChallengeProps() {
    const candidates = [
      document.querySelector('[data-test="challenge-header"]'),
      ...Array.from(document.querySelectorAll('[data-test*="challenge"]')).slice(0, 8),
      ...Array.from(document.querySelectorAll('[data-test*="math"], [data-test*="chess"], [data-test*="radio"], [data-test*="podcast"]')).slice(0, 6),
      document.querySelector('[data-test="player-next"]'),
      document.querySelector('[data-test="player-skip"]'),
      document.querySelector('[data-test="cta-button"]')
    ].filter(Boolean);

    const seen = new Set();
    for (const el of candidates) {
      if (seen.has(el)) continue;
      seen.add(el);

      const committed = getCommittedFiber(el);
      const fromCommitted = extractChallengePropsFromFiber(committed);
      if (fromCommitted) return fromCommitted;

      const raw = getReactFiber(el);
      if (raw && raw !== committed) {
        const fromRaw = extractChallengePropsFromFiber(raw);
        if (fromRaw) return fromRaw;
      }
    }
    return null;
  }

  function stripShortcutPrefix(text) {
    return cleanText(text).replace(/^\d+\s+/, "");
  }

  function collectMatchColumns() {
    const rawEls = Array.from(
      document.querySelectorAll(
        '[data-test*="-challenge-tap-token"], [data-test$="challenge-tap-token"], [data-test="challenge-tap-token-text"]'
      )
    );
    const seen = new Set();
    const items = [];
    for (const raw of rawEls) {
      const btn =
        raw.closest('button, [data-test$="challenge-tap-token"], [data-test*="-challenge-tap-token"]') ||
        raw;
      if (seen.has(btn)) continue;
      seen.add(btn);

      const rect = btn.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;

      const textSpan = btn.querySelector('[data-test="challenge-tap-token-text"]');
      const rawText = cleanText(
        textSpan ? textSpan.innerText || textSpan.textContent : btn.innerText || btn.textContent
      );
      const text = textSpan ? rawText : stripShortcutPrefix(rawText);

      items.push({
        el: btn,
        dt: btn.getAttribute("data-test") || raw.getAttribute("data-test") || "",
        text,
        rawText,
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2
      });
    }

    if (items.length === 0) return { leftCol: [], rightCol: [] };

    const xs = items.map((i) => i.x).sort((a, b) => a - b);
    const midX = ((xs[0] ?? 0) + (xs[xs.length - 1] ?? 0)) / 2;
    const leftCol = items
      .filter((i) => i.x <= midX)
      .sort((a, b) => a.y - b.y)
      .map((item, idx) => ({ ...item, rank: idx + 1 }));
    const rightCol = items
      .filter((i) => i.x > midX)
      .sort((a, b) => a.y - b.y)
      .map((item, idx) => ({ ...item, rank: idx + 1 }));

    return { leftCol, rightCol };
  }

  function findColumnMatch(col, target, used) {
    const norm = cleanText(target).toLowerCase();
    if (!norm) return null;
    return (
      col.find((i) => !used.has(i.el) && i.text.toLowerCase() === norm) ||
      col.find((i) => !used.has(i.el) && stripShortcutPrefix(i.rawText).toLowerCase() === norm) ||
      null
    );
  }

  function extractPairs(pairsList, leftKeys, rightKeys) {
    if (!Array.isArray(pairsList)) return [];
    const pick = (obj, keys) => {
      for (const k of keys) {
        if (typeof obj?.[k] === "string" && obj[k].trim()) return cleanText(obj[k]);
      }
      return "";
    };

    const { leftCol, rightCol } = collectMatchColumns();
    const usedLeft = new Set();
    const usedRight = new Set();

    const pairs = pairsList
      .map((p, idx) => {
        const left = pick(p, leftKeys);
        const right = pick(p, rightKeys);
        let lMatch = findColumnMatch(leftCol, left, usedLeft);
        let rMatch = findColumnMatch(rightCol, right, usedRight);

        if (!lMatch && !rMatch) {
          const altL = findColumnMatch(rightCol, left, usedRight);
          const altR = findColumnMatch(leftCol, right, usedLeft);
          if (altL && altR) {
            lMatch = altR;
            rMatch = altL;
          }
        }

        if (lMatch) usedLeft.add(lMatch.el);
        if (rMatch) usedRight.add(rMatch.el);

        return {
          left,
          right,
          leftIndex: lMatch ? lMatch.rank : null,
          rightIndex: rMatch ? rMatch.rank : null,
          order: lMatch ? lMatch.rank : idx + 100
        };
      })
      .filter((p) => p.left || p.right);

    return pairs
      .sort((a, b) => a.order - b.order)
      .map(({ left, right, leftIndex, rightIndex }) => ({
        left,
        right,
        leftIndex,
        rightIndex
      }));
  }

  function extractListenMatchPairs(challenge) {
    const { leftCol, rightCol } = collectMatchColumns();
    const all = [...leftCol, ...rightCol];
    if (all.length > 0) {
      const grouped = new Map();
      for (const item of all) {
        if (!item.dt) continue;
        const list = grouped.get(item.dt) || [];
        list.push(item);
        grouped.set(item.dt, list);
      }

      const pairs = [];
      for (const [, group] of grouped.entries()) {
        if (group.length === 2) {
          const [leftItem, rightItem] = [...group].sort((a, b) => a.x - b.x);
          const leftIsAudio = !leftItem.text || /^\d+$/.test(leftItem.text);
          pairs.push({
            left: leftIsAudio ? "Audio" : leftItem.text,
            right: rightItem.text || `Option #${rightItem.rank}`,
            leftIndex: leftItem.rank,
            rightIndex: rightItem.rank,
            order: leftItem.rank
          });
        }
      }
      if (pairs.length > 0) {
        return pairs
          .sort((a, b) => a.order - b.order)
          .map(({ left, right, leftIndex, rightIndex }) => ({
            left,
            right,
            leftIndex,
            rightIndex
          }));
      }
    }

    return extractPairs(
      challenge.pairs,
      ["learningWord", "learningToken", "character", "translation"],
      ["translation", "fromToken", "transliteration", "learningWord"]
    );
  }

  function extractNameParts(challenge) {
    const solutions = Array.isArray(challenge.correctSolutions)
      ? challenge.correctSolutions.filter((s) => typeof s === "string").map(cleanText)
      : [];
    const full = solutions[0] || "";
    const articles = Array.isArray(challenge.articles) ? challenge.articles : [];
    const rawArticle = articles.find((a) => full.startsWith(a)) || null;
    return {
      rawArticle,
      article: rawArticle ? cleanText(rawArticle) : null,
      noun: rawArticle ? cleanText(full.slice(rawArticle.length)) : full,
      alternatives: solutions.slice(1, 4)
    };
  }

  function extractTapTokens(challenge, type) {
    switch (type) {
      case "tapComplete": {
        const indices = Array.isArray(challenge.correctIndices) ? challenge.correctIndices : [];
        const choices = Array.isArray(challenge.choices) ? challenge.choices : [];
        return {
          tokens: indices.map((i) => choiceTextFromValue(choices[i])).filter(Boolean),
          fullText: null
        };
      }
      case "tapCloze": {
        if (!Array.isArray(challenge.displayTokens)) return { tokens: [], fullText: null };
        return {
          tokens: challenge.displayTokens
            .filter((t) => t?.damageStart !== undefined)
            .map((t) => cleanText((t.text ?? "").substring(t.damageStart))),
          fullText: challenge.displayTokens
            .map((t) => t?.text ?? "")
            .join("")
            .replace(/\s+/g, " ")
            .trim()
        };
      }
      case "tapCompleteTable":
      case "tapClozeTable": {
        if (!Array.isArray(challenge.displayTableTokens)) return { tokens: [], fullText: null };
        const tokens = [];
        for (const row of challenge.displayTableTokens) {
          for (const cell of row) {
            const item = cell?.[0];
            if (!item) continue;
            if (type === "tapCompleteTable" && item.isBlank) {
              tokens.push(cleanText(item.text));
            } else if (type === "tapClozeTable" && item.damageStart !== undefined) {
              tokens.push(cleanText((item.text ?? "").substring(item.damageStart)));
            }
          }
        }
        return { tokens, fullText: tokens.join(" · ") };
      }
      default:
        return { tokens: [], fullText: null };
    }
  }

  function extractClozeInputs() {
    const inputs = Array.from(document.querySelectorAll(CLOZE_INPUT_SELECTOR));
    const blanks = [];
    const fullWords = [];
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
        blanks.push(info.fullText.substring(info.damageStart));
        fullWords.push(info.fullText);
      }
    }
    return { blanks, fullWords };
  }

  const FALLBACK_SCALAR_KEYS = [
    "correctMove",
    "bestMove",
    "expectedMove",
    "correctValue",
    "correctAnswer",
    "expectedValue",
    "targetValue",
    "expectedAnswer",
    "correctExpression",
    "correctOption",
    "solution",
    "answer",
    "result",
    "correctSquare"
  ];

  const FALLBACK_ARRAY_KEYS = [
    "correctMoves",
    "bestMoves",
    "expectedMoves",
    "pv",
    "line",
    "correctSquares",
    "correctValues",
    "correctAnswers",
    "acceptedAnswers",
    "validAnswers"
  ];

  const SKIP_WALK_KEYS = new Set([
    "trackingMetadata",
    "latexColorConfig",
    "metadata",
    "analytics",
    "audio",
    "svg",
    "style",
    "colors",
    "theme"
  ]);

  function parseBlobValue(raw) {
    if (!raw) return null;
    if (typeof raw === "object") return raw;
    if (typeof raw !== "string") return null;
    const trimmed = raw.trim();
    if (!trimmed) return null;

    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      try {
        return JSON.parse(trimmed);
      } catch {
        return null;
      }
    }

    try {
      const decoded = atob(trimmed).trim();
      if (decoded.startsWith("{") || decoded.startsWith("[")) {
        return JSON.parse(decoded);
      }
    } catch {
      // Not base64 JSON.
    }
    return null;
  }

  function formatChessMove(val) {
    if (typeof val === "string" && /^[a-h][1-8][a-h][1-8][qrbn]?$/i.test(val.trim())) {
      const s = val.trim();
      return `${s.slice(0, 2)} → ${s.slice(2, 4)}${s.length > 4 ? `=${s.slice(4).toUpperCase()}` : ""}`;
    }
    return choiceTextFromValue(val);
  }

  function formatFenTurn(fen) {
    if (typeof fen !== "string") return null;
    const parts = fen.trim().split(/\s+/);
    if (parts[1] === "w") return "White to move";
    if (parts[1] === "b") return "Black to move";
    return null;
  }

  function extractDeepSolution(node, options = {}, visited = new WeakSet(), depth = 0) {
    if (!node || typeof node !== "object" || depth > 6) return null;
    if (visited.has(node)) return null;
    visited.add(node);

    const isChess = Boolean(options.isChess);
    const fmt = (v) => (isChess ? formatChessMove(v) : choiceTextFromValue(v));

    if (!Array.isArray(node)) {
      const direct = fmt(node);
      if (direct && ("numerator" in node || "hours" in node || ("from" in node && "to" in node))) {
        return { kind: "text", primaryText: direct };
      }

      if (typeof node.correctIndex === "number" || Array.isArray(node.correctIndices)) {
        const indices =
          typeof node.correctIndex === "number" ? [node.correctIndex] : node.correctIndices;
        const pool = Array.isArray(node.choices)
          ? node.choices
          : Array.isArray(node.options)
            ? node.options
            : [];
        if (pool.length > 0) {
          const choices = indices
            .filter((i) => typeof i === "number" && i >= 0)
            .map((i) => ({ index: i + 1, text: fmt(pool[i]) || `Choice #${i + 1}` }));
          if (choices.length > 0) return { kind: "choices", choices };
        }
        return { kind: "choices", indices };
      }

      if (typeof node.correctAnswerIndex === "number") {
        const pool = Array.isArray(node.answers)
          ? node.answers
          : Array.isArray(node.choices)
            ? node.choices
            : Array.isArray(node.options)
              ? node.options
              : [];
        const picked = fmt(pool[node.correctAnswerIndex]);
        if (picked) {
          return {
            kind: "choices",
            choices: [{ index: node.correctAnswerIndex + 1, text: picked }]
          };
        }
      }

      for (const poolKey of ["choices", "options", "answers", "cards"]) {
        const pool = node[poolKey];
        if (!Array.isArray(pool) || pool.length === 0) continue;
        const matched = [];
        pool.forEach((item, idx) => {
          if (item && typeof item === "object" && (item.isCorrect === true || item.correct === true || item.isAnswer === true)) {
            matched.push({ index: idx + 1, text: fmt(item) || `Choice #${idx + 1}` });
          }
        });
        if (matched.length > 0) return { kind: "choices", choices: matched };
      }

      for (const key of FALLBACK_SCALAR_KEYS) {
        const val = node[key];
        if (val === undefined || val === null) continue;
        const text = fmt(val);
        if (text) return { kind: "text", primaryText: text };
        if (Array.isArray(val) && val.length > 0) {
          const list = val.map(fmt).filter(Boolean);
          if (list.length > 0) {
            return {
              kind: "tokens",
              tokens: list,
              primaryText: list.join(isChess ? " → " : " · ")
            };
          }
        }
      }

      const arrayKeys = isChess ? [...FALLBACK_ARRAY_KEYS, "moves"] : FALLBACK_ARRAY_KEYS;
      for (const key of arrayKeys) {
        const val = node[key];
        if (!Array.isArray(val) || val.length === 0) continue;
        const list = val.map(fmt).filter(Boolean);
        if (list.length > 0) {
          const sep = isChess || /move|pv|line/i.test(key) ? " → " : " · ";
          return { kind: "tokens", tokens: list, primaryText: list.join(sep) };
        }
      }

      for (const [k, v] of Object.entries(node)) {
        if (!/^(correct|expected|solution|best|target|answer|valid)/i.test(k)) continue;
        if (/correctness|isCorrect|tracking|analytics|hint|explanation|solutions/i.test(k)) continue;
        const text = fmt(v);
        if (text) return { kind: "text", primaryText: text };
        if (Array.isArray(v) && v.length > 0) {
          const list = v.map(fmt).filter(Boolean);
          if (list.length > 0) {
            return { kind: "tokens", tokens: list, primaryText: list.join(isChess ? " → " : " · ") };
          }
        }
      }

      for (const [k, v] of Object.entries(node)) {
        if (SKIP_WALK_KEYS.has(k) || !v || typeof v !== "object") continue;
        const nested = extractDeepSolution(v, options, visited, depth + 1);
        if (nested) return nested;
      }
    } else {
      for (const item of node) {
        if (!item || typeof item !== "object") continue;
        const nested = extractDeepSolution(item, options, visited, depth + 1);
        if (nested) return nested;
      }
    }

    return null;
  }

  function describeShape(obj, maxDepth = 2, depth = 0) {
    if (!obj || typeof obj !== "object") return typeof obj;
    if (Array.isArray(obj)) {
      const sample = obj.length > 0 && typeof obj[0] === "object" && depth < maxDepth
        ? describeShape(obj[0], maxDepth, depth + 1)
        : typeof obj[0];
      return `[${obj.length}: ${sample}]`;
    }
    const entries = Object.keys(obj)
      .filter((k) => !SKIP_WALK_KEYS.has(k) && typeof obj[k] !== "function")
      .slice(0, 10)
      .map((k) => {
        const v = obj[k];
        if (depth < maxDepth && v && typeof v === "object") {
          return `${k}${Array.isArray(v) ? describeShape(v, maxDepth, depth + 1) : `{${Object.keys(v).slice(0, 6).join(",")}}`}`;
        }
        return k;
      });
    return entries.join(", ");
  }

  function extractStructuredFallback(challenge) {
    return extractDeepSolution(challenge, {
      isChess: Boolean(challenge.chessPuzzleInfo || challenge.fen)
    });
  }

  function buildStandardSolution(props) {
    const challenge = props.challenge;
    const rawType = challenge.type;
    const type = normalizeType(rawType);
    const toggleState = props.challengeToggleState || {};
    const isChess = Boolean(challenge.chessPuzzleInfo || challenge.fen);

    const base = {
      status: "challenge",
      type: rawType,
      label: isChess && rawType === "normal" ? "Chess Puzzle" : formatLabel(rawType),
      prompt:
        typeof challenge.prompt === "string"
          ? cleanText(challenge.prompt)
          : isChess
            ? formatFenTurn(challenge.fen)
            : null,
      answerKind: "unknown",
      primaryText: null,
      alternatives: [],
      tokens: [],
      choices: [],
      pairs: [],
      article: null,
      blanks: [],
      note: null
    };

    const solutions = Array.isArray(challenge.correctSolutions)
      ? challenge.correctSolutions.filter((s) => typeof s === "string").map(cleanText)
      : [];

    switch (type) {
      case "translate": {
        const tokens = Array.isArray(challenge.correctTokens)
          ? challenge.correctTokens.map(cleanText)
          : [];
        const typing =
          Boolean(toggleState.isToggledToTyping) ||
          Boolean(document.querySelector('[data-test="challenge-translate-input"]'));
        base.answerKind = !typing && tokens.length > 0 ? "tokens" : "text";
        base.tokens = tokens;
        base.primaryText = solutions[0] || (tokens.length ? tokens.join(" ") : null);
        base.alternatives = solutions.slice(1, 4);
        break;
      }

      case "listen":
      case "listenTap": {
        const tokens = Array.isArray(challenge.correctTokens)
          ? challenge.correctTokens.map(cleanText)
          : [];
        base.answerKind = tokens.length > 0 && type === "listenTap" ? "tokens" : "text";
        base.tokens = tokens;
        base.primaryText =
          typeof challenge.prompt === "string"
            ? cleanText(challenge.prompt)
            : solutions[0] || (tokens.length ? tokens.join(" ") : null);
        base.alternatives = solutions.filter((s) => s !== base.primaryText).slice(0, 3);
        break;
      }

      case "name": {
        const parts = extractNameParts(challenge);
        base.answerKind = "name";
        base.article = parts.article;
        base.primaryText = parts.noun;
        base.alternatives = parts.alternatives;
        break;
      }

      case "completeReverseTranslation": {
        const best = challenge.challengeResponseTrackingProperties?.best_solution;
        base.answerKind = "text";
        base.primaryText = typeof best === "string" ? cleanText(best) : solutions[0] || null;
        if (Array.isArray(challenge.displayTokens)) {
          base.blanks = challenge.displayTokens
            .filter((t) => t?.isBlank)
            .map((t) => cleanText(t.text));
        }
        base.alternatives = solutions.filter((s) => s !== base.primaryText).slice(0, 3);
        break;
      }

      case "partialReverseTranslate":
      case "listenComplete": {
        if (Array.isArray(challenge.displayTokens)) {
          base.answerKind = "blanks";
          base.blanks = challenge.displayTokens
            .filter((t) => t?.isBlank)
            .map((t) => cleanText(t.text));
          base.primaryText = challenge.displayTokens
            .map((t) => t?.text ?? "")
            .join("")
            .replace(/\s+/g, " ")
            .trim();
        }
        break;
      }

      case "tapComplete":
      case "tapCloze":
      case "tapCompleteTable":
      case "tapClozeTable": {
        const { tokens, fullText } = extractTapTokens(challenge, type);
        base.answerKind = "tokens";
        base.tokens = tokens;
        base.primaryText = fullText || tokens.join(" ");
        break;
      }

      case "typeCompleteTable":
      case "typeCloze":
      case "typeClozeTable": {
        const { blanks, fullWords } = extractClozeInputs();
        base.answerKind = "blanks";
        base.blanks = blanks;
        base.primaryText = blanks.join(" · ") || null;
        if (fullWords.length > 0) {
          base.note = `Full words: ${fullWords.join(", ")}`;
        }
        break;
      }

      case "characterMatch": {
        base.answerKind = "pairs";
        base.pairs = extractPairs(
          challenge.pairs,
          PAIR_KEYS.characterMatch.left,
          PAIR_KEYS.characterMatch.right
        );
        break;
      }

      case "match": {
        base.answerKind = "pairs";
        base.pairs = extractPairs(
          challenge.pairs,
          PAIR_KEYS.match.left,
          PAIR_KEYS.match.right
        );
        break;
      }

      case "listenMatch": {
        base.answerKind = "pairs";
        base.pairs = extractListenMatchPairs(challenge);
        base.note = "Left numbers match the audio button order when text is hidden.";
        break;
      }

      case "characterTrace":
      case "characterWrite": {
        base.answerKind = "strokes";
        base.primaryText = cleanText(challenge.character || challenge.prompt || "Trace character");
        const count = Array.isArray(challenge.strokes) ? challenge.strokes.length : 0;
        base.note = count ? `${count} stroke${count === 1 ? "" : "s"}` : "Follow the guided stroke order.";
        break;
      }

      case "speak": {
        base.answerKind = "speak";
        base.primaryText = cleanText(challenge.prompt || "Read the prompt aloud");
        base.note = 'You can also click "Can\'t speak now" to skip without losing hearts.';
        break;
      }

      case "binary": {
        if (typeof challenge.isTrue === "boolean") {
          const idx = challenge.isTrue ? 0 : 1;
          base.answerKind = "choices";
          base.choices = resolveChoices([idx], challenge, ['[data-test="challenge-choice"]']);
        }
        break;
      }

      case "assist":
      case "form":
      case "gapFill":
      case "readComprehension":
      case "characterSelect":
      case "judge":
      case "select":
      case "selectTranscription":
      case "characterIntro":
      case "selectPronunciation":
      case "listenComprehension":
      case "dialogue":
      case "definition":
      case "listenIsolation": {
        const indices = [];
        if (typeof challenge.correctIndex === "number") {
          indices.push(challenge.correctIndex);
        } else if (Array.isArray(challenge.correctIndices)) {
          indices.push(...challenge.correctIndices);
        }
        base.answerKind = "choices";
        base.choices = resolveChoices(indices, challenge, CHOICE_SELECTORS);
        break;
      }

      default: {
        if (typeof challenge.correctIndex === "number") {
          base.answerKind = "choices";
          base.choices = resolveChoices([challenge.correctIndex], challenge, CHOICE_SELECTORS);
        } else if (Array.isArray(challenge.correctIndices)) {
          base.answerKind = "choices";
          base.choices = resolveChoices(challenge.correctIndices, challenge, CHOICE_SELECTORS);
        } else if (typeof challenge.correctAnswerIndex === "number") {
          const pool = Array.isArray(challenge.answers)
            ? challenge.answers
            : Array.isArray(challenge.choices)
              ? challenge.choices
              : [];
          const picked = choiceTextFromValue(pool[challenge.correctAnswerIndex]);
          if (picked) {
            base.answerKind = "choices";
            base.choices = [{ index: challenge.correctAnswerIndex + 1, text: picked }];
          } else {
            base.answerKind = "choices";
            base.choices = resolveChoices([challenge.correctAnswerIndex], challenge, CHOICE_SELECTORS);
          }
        } else if (Array.isArray(challenge.correctTokens)) {
          base.answerKind = "tokens";
          base.tokens = challenge.correctTokens.map(cleanText);
          base.primaryText = base.tokens.join(" ");
        } else if (solutions.length > 0) {
          base.answerKind = "text";
          base.primaryText = solutions[0];
          base.alternatives = solutions.slice(1, 4);
        } else if (Array.isArray(challenge.pairs)) {
          base.answerKind = "pairs";
          base.pairs = extractPairs(
            challenge.pairs,
            PAIR_KEYS.match.left,
            PAIR_KEYS.match.right
          );
        } else {
          const parsedBlob = parseBlobValue(challenge.challengeBlob);
          const parsedChess = parseBlobValue(challenge.chessPuzzleInfo);
          const fallback =
            (parsedBlob && extractDeepSolution(parsedBlob, { isChess: false })) ||
            (parsedChess && extractDeepSolution(parsedChess, { isChess: true })) ||
            extractStructuredFallback(challenge);

          if (fallback) {
            base.answerKind = fallback.kind;
            base.primaryText = fallback.primaryText || null;
            base.tokens = fallback.tokens || [];
            if (fallback.choices) {
              base.choices = fallback.choices;
            } else if (fallback.indices) {
              base.choices = resolveChoices(fallback.indices, challenge, CHOICE_SELECTORS);
            }
          } else {
            const detailSource = parsedBlob || parsedChess || challenge;
            const detailName = parsedBlob
              ? "challengeBlob"
              : parsedChess
                ? "chessPuzzleInfo"
                : rawType || "unknown";
            const shape = describeShape(detailSource).slice(0, 320);
            base.note = `Unrecognized format (${rawType || "unknown"} -> ${detailName}). Keys: ${shape}`;
          }
        }
        break;
      }
    }

    base.signature = JSON.stringify({
      s: base.status,
      t: base.type,
      p: base.prompt,
      k: base.answerKind,
      a: base.primaryText,
      c: base.choices,
      tk: base.tokens,
      pr: base.pairs,
      bl: base.blanks,
      ar: base.article
    });

    return base;
  }

  ns.challenges = {
    CHOICE_SELECTORS,
    CLOZE_INPUT_SELECTOR,
    PAIR_KEYS,
    readChallengeProps,
    buildStandardSolution,
    normalizeType,
    collectMatchColumns,
    extractNameParts,
    extractTapTokens,
    parseBlobValue,
    extractDeepSolution
  };
})();
