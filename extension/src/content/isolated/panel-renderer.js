(() => {
  const ns = (globalThis.__duolingoHelperPanel = globalThis.__duolingoHelperPanel || {});

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function getCopyableText(state) {
    if (state.article && state.primaryText) return `${state.article} ${state.primaryText}`;
    if (state.primaryText) return state.primaryText;
    if (state.tokens?.length) return state.tokens.join(" ");
    if (state.blanks?.length) return state.blanks.join(" ");
    if (state.choices?.length) return state.choices.map((c) => c.text).join(", ");
    if (state.pairs?.length) {
      return state.pairs
        .map((p) => {
          const l = p.leftIndex != null ? `#${p.leftIndex} ${p.left}` : p.left;
          const r = p.rightIndex != null ? `#${p.rightIndex} ${p.right}` : p.right;
          return `${l} -> ${r}`;
        })
        .join("\n");
    }
    if (state.note) return state.note;
    return "";
  }

  function maskWord(word) {
    if (!word) return "";
    if (word.length <= 2) return `${word[0]}_`;
    return `${word[0]}${"_".repeat(Math.min(4, word.length - 1))}`;
  }

  function buildStudyClue(state) {
    if (state.status === "idle") return null;

    if (state.answerKind === "choices" && state.choices?.length) {
      const n = state.choices.length;
      return n === 1
        ? "Select 1 correct option."
        : `Select ${n} correct options.`;
    }

    if (state.answerKind === "name") {
      const artLen = state.article ? `${state.article.length}-letter article` : "Article";
      const first = state.primaryText ? maskWord(state.primaryText) : "";
      return first ? `${artLen} + noun (${first})` : `${artLen} + noun`;
    }

    if (state.answerKind === "tokens" && state.tokens?.length) {
      return `${state.tokens.length} word${state.tokens.length === 1 ? "" : "s"} · starts with “${maskWord(state.tokens[0])}”`;
    }

    if (state.answerKind === "blanks" && state.blanks?.length) {
      return `${state.blanks.length} blank${state.blanks.length === 1 ? "" : "s"} · starts with “${maskWord(state.blanks[0])}”`;
    }

    if (state.answerKind === "pairs" && state.pairs?.length) {
      return `${state.pairs.length} matching pair${state.pairs.length === 1 ? "" : "s"}`;
    }

    if (state.primaryText) {
      const words = state.primaryText.split(/\s+/).filter(Boolean);
      if (words.length > 1) {
        return `${words.length} words · ${words.slice(0, 3).map(maskWord).join(" ")}${words.length > 3 ? " …" : ""}`;
      }
      return `1 word · ${maskWord(words[0])}`;
    }

    return null;
  }

  function renderAnswerContent(container, state) {
    if (state.status === "idle") {
      container.appendChild(el("div", "dh-note", state.note || "Start a Duolingo lesson to see answers here."));
      return;
    }

    if (state.prompt && state.prompt !== state.primaryText && state.answerKind !== "speak") {
      const promptWrap = el("div");
      promptWrap.appendChild(el("div", "dh-section-label", "Prompt"));
      promptWrap.appendChild(el("div", "dh-note", state.prompt));
      container.appendChild(promptWrap);
    }

    if (state.answerKind === "choices" && state.choices?.length) {
      const list = el("div", "dh-choice-list");
      for (const item of state.choices) {
        const row = el("div", "dh-choice-item");
        row.appendChild(el("span", "dh-choice-num", `#${item.index}`));
        row.appendChild(el("span", "dh-choice-text", item.text));
        list.appendChild(row);
      }
      container.appendChild(list);
    } else if (state.answerKind === "tokens") {
      if (state.primaryText) {
        container.appendChild(el("div", "dh-main-box", state.primaryText));
      }
      if (state.tokens?.length) {
        container.appendChild(el("div", "dh-section-label", "Word order"));
        const wrap = el("div", "dh-tokens");
        state.tokens.forEach((tok, idx) => {
          const chip = el("span", "dh-token");
          chip.appendChild(el("span", "dh-token-idx", `${idx + 1}.`));
          chip.appendChild(document.createTextNode(tok));
          wrap.appendChild(chip);
        });
        container.appendChild(wrap);
      }
    } else if (state.answerKind === "name") {
      const box = el("div", "dh-main-box");
      const row = el("div", "dh-article-row");
      if (state.article) {
        row.appendChild(el("span", "dh-article-pill", state.article));
      }
      row.appendChild(document.createTextNode(state.primaryText || ""));
      box.appendChild(row);
      container.appendChild(box);
    } else if (state.answerKind === "blanks") {
      if (state.blanks?.length) {
        container.appendChild(el("div", "dh-section-label", "Fill in"));
        const wrap = el("div", "dh-tokens");
        state.blanks.forEach((blank, idx) => {
          const chip = el("span", "dh-token");
          if (state.blanks.length > 1) {
            chip.appendChild(el("span", "dh-token-idx", `${idx + 1}.`));
          }
          chip.appendChild(document.createTextNode(blank));
          wrap.appendChild(chip);
        });
        container.appendChild(wrap);
      }
      if (state.primaryText) {
        container.appendChild(el("div", "dh-section-label", "Full sentence"));
        container.appendChild(el("div", "dh-main-box", state.primaryText));
      }
    } else if (state.answerKind === "pairs" && state.pairs?.length) {
      const renderSide = (index, text) => {
        const side = el("span", "dh-pair-side");
        if (index != null) {
          side.appendChild(el("span", "dh-pair-num", `${index}`));
        }
        side.appendChild(document.createTextNode(text || ""));
        return side;
      };

      const list = el("div", "dh-pair-list");
      for (const pair of state.pairs) {
        const row = el("div", "dh-pair-row");
        row.appendChild(renderSide(pair.leftIndex, pair.left));
        row.appendChild(el("span", "dh-pair-arrow", "→"));
        row.appendChild(renderSide(pair.rightIndex, pair.right));
        list.appendChild(row);
      }
      container.appendChild(list);
    } else if (state.primaryText) {
      container.appendChild(el("div", "dh-main-box", state.primaryText));
    } else {
      container.appendChild(el("div", "dh-note", "No solution fields detected for this screen yet."));
    }

    if (state.alternatives?.length) {
      const alts = el("div", "dh-alts");
      alts.appendChild(el("div", "dh-section-label", "Also accepted"));
      for (const alt of state.alternatives) {
        alts.appendChild(el("div", "", `• ${alt}`));
      }
      container.appendChild(alts);
    }

    if (state.note) {
      container.appendChild(el("div", "dh-note", state.note));
    }
  }

  ns.renderer = {
    el,
    getCopyableText,
    buildStudyClue,
    renderAnswerContent
  };
})();
