"use strict";

const selection = document.getElementById("selection");

const fighterTaunts = [
  { lines: ["Я тебя сдую. Вообще без рук!", "Чик-чирик, чемпион уже тут."], notes: [960, 1480, 1110], wave: "triangle" },
  { lines: ["Пиво поставил. Держи хук!", "У тебя шансы как у меня в слоте."], notes: [196, 146, 174], wave: "sawtooth" },
  { lines: ["Такси ждёт. У тебя один куплет.", "Руки вверх, бит пошёл!"], notes: [262, 196, 311, 233], wave: "square" },
  { lines: ["В рюкзаке для тебя кое-что есть.", "Обнимемся? Ты уже пожалеешь."], notes: [325, 487, 410], wave: "triangle" },
  { lines: ["Бургер доем и разберёмся.", "Алёна, подержи мою сметану!"], notes: [158, 234, 176], wave: "triangle" },
  { lines: ["Тебя в 1С уже списали.", "Удар тростью входит в смету."], notes: [455, 607, 481], wave: "square" },
  { lines: ["Сейчас басом сдует. Держись!", "Не стой перед синтом, гений."], notes: [104, 132, 95, 173], wave: "triangle" },
  { lines: ["Э-э… отойди с дороги!", "Кх… колёса не трогай."], notes: [410, 188, 284], wave: "sawtooth" },
  { lines: ["Эмульсия! Чё, сложно?", "Молочка хочешь, умник?"], notes: [396, 528, 668, 447], wave: "square" },
  { lines: ["Димас, держись!", "Сухарики будешь?"], notes: [156, 233, 622], wave: "triangle" },
];

function bindFighterTaunts(roster) {
  const dialog = roster.closest("dialog");
  const bubble = document.createElement("p");
  bubble.className = "pick-taunt";
  bubble.setAttribute("role", "status");
  roster.after(bubble);
  let current;
  let delay;
  let dismiss;
  const turns = fighterTaunts.map(() => 0);

  function clear() {
    clearTimeout(delay);
    clearTimeout(dismiss);
    current = null;
    bubble.textContent = "";
  }

  function hover(button) {
    if (!button || button.disabled || button === current) return;
    clear();
    current = button;
    delay = setTimeout(() => {
      if (!dialog?.open || document.hidden || button.disabled || !roster.getClientRects().length) {
        clear();
        return;
      }
      const id = Array.prototype.indexOf.call(roster.children, button);
      const { lines, notes, wave } = fighterTaunts[id];
      const line = lines[turns[id]++ % lines.length];
      bubble.style.setProperty("--taunt-accent", fighters[id].color);
      bubble.textContent = fighters[id].name + " · «" + line + "»";
      notes.forEach((note, i) => playTone(note, note * .78, .09, wave, .045, i * .092));
      dismiss = setTimeout(() => { bubble.textContent = ""; }, 2450);
    }, 1000);
  }

  const buttonAt = (event) => event.target.closest(".pick-fighter");
  roster.addEventListener("pointerover", (event) => {
    if (event.pointerType !== "touch") hover(buttonAt(event));
  });
  roster.addEventListener("pointerout", (event) => {
    if (event.pointerType !== "touch" && current && !current.contains(event.relatedTarget) && buttonAt(event) === current) clear();
  });
  roster.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "touch") hover(buttonAt(event));
  });
  roster.addEventListener("pointercancel", clear);
  roster.addEventListener("focusin", (event) => {
    const button = buttonAt(event);
    if (button?.matches(":focus-visible")) hover(button);
  });
  roster.addEventListener("focusout", (event) => { if (buttonAt(event) === current) clear(); });
  roster.addEventListener("click", (event) => hover(buttonAt(event)));
  dialog?.addEventListener("close", clear);
  return clear;
}

function makeMatchPicker(root, { onFighter, onArena, onSide }) {
  root.innerHTML = `
    <div class="pick-preview">
      <img class="pick-background" alt="">
      <canvas class="pick-background pick-window-preview" aria-hidden="true" hidden></canvas>
      <div class="pick-arena-name"></div>
      <div class="pick-sides" role="group" aria-label="Участники боя"></div>
      <div class="pick-versus" aria-hidden="true">VS</div>
    </div>
    <h3 class="pick-heading">Бойцы</h3>
    <div class="pick-roster" role="group" aria-label="Выбор бойца"></div>
    <div class="pick-arenas-section">
      <h3 class="pick-heading">Арены</h3>
      <div class="pick-arenas" role="group" aria-label="Выбор арены"></div>
    </div>`;
  const background = root.querySelector(".pick-background");
  const windowPreview = root.querySelector(".pick-window-preview");
  const windowContext = windowPreview.getContext("2d");
  const arenaName = root.querySelector(".pick-arena-name");
  const matchup = root.querySelector(".pick-sides");
  const roster = root.querySelector(".pick-roster");
  const arenaPicker = root.querySelector(".pick-arenas");
  const arenaSection = root.querySelector(".pick-arenas-section");
  if (onSide) {
    matchup.id = "matchup";
    roster.id = "roster";
    arenaPicker.id = "arena-picks";
  }
  const sides = [0, 1].map((side) => {
    const node = document.createElement(onSide ? "button" : "div");
    node.className = "pick-side";
    node.innerHTML = '<div class="pick-side-art"><img alt=""></div><div class="pick-side-info"><span></span><strong></strong><small></small></div>';
    if (onSide) {
      node.type = "button";
      node.addEventListener("click", () => onSide(side));
    }
    matchup.append(node);
    return node;
  });
  const makeOptions = (items, parent, kind, select) => items.map(({ name, file, asset, color }, id) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "pick-option " + kind;
    if (color) button.style.setProperty("--pick-accent", color);
    const image = new Image();
    image.alt = "";
    image.src = file ? "assets/" + file : fighterImagePath(asset, "portrait");
    const label = document.createElement("span");
    label.textContent = name;
    button.append(image, label);
    button.addEventListener("click", () => select(id));
    parent.append(button);
    return button;
  });
  const cards = makeOptions(fighters, roster, "pick-fighter", onFighter);
  const maps = makeOptions(arenas, arenaPicker, "pick-map", onArena);
  const clearTaunt = bindFighterTaunts(roster);

  let preview;
  function drawWindowPreview() {
    if (!preview) return;
    const { arenaIndex, picks } = preview;
    const image = arenaImages[arenaIndex];
    const show = arenas[arenaIndex].spectatorWindow && image.naturalWidth > 0;
    windowPreview.hidden = !show;
    background.hidden = show;
    if (!show) return;
    windowPreview.width = image.naturalWidth;
    windowPreview.height = image.naturalHeight;
    paintArenaBackdrop(windowContext, arenaIndex, 0, 0, windowPreview.width, windowPreview.height, picks);
  }
  arenaImages.forEach((image, index) => {
    if (arenas[index].spectatorWindow) image.addEventListener("load", drawWindowPreview);
  });
  goshanSpectator.addEventListener("load", drawWindowPreview);

  function render({ picks, labels, activeSide, arenaIndex, locked = false, canPickArena = true, ready = [], empty = [] }) {
    const arena = arenas[arenaIndex];
    background.src = "assets/" + arena.file;
    preview = { arenaIndex, picks };
    drawWindowPreview();
    arenaName.textContent = arena.name;
    arenaSection.hidden = !canPickArena;
    if (locked) clearTaunt();
    sides.forEach((side, index) => {
      const fighter = fighters[picks[index]];
      side.style.setProperty("--pick-accent", fighter?.color ?? "#c4a4dc");
      side.classList.toggle("is-active", index === activeSide && !locked);
      side.classList.toggle("is-ready", Boolean(ready[index]));
      const image = side.querySelector("img");
      image.hidden = !fighter;
      if (fighter) {
        image.src = fighterImagePath(fighter.asset);
        image.style.setProperty("--fighter-size", fighter.height / 335);
      }
      side.querySelector(".pick-side-info span").textContent = labels[index];
      side.querySelector("strong").textContent = fighter?.name ?? empty[index]?.[0] ?? "Выбирает…";
      side.querySelector("small").textContent = ready[index] ? "Готов" : fighter?.role ?? empty[index]?.[1] ?? "";
      if (onSide) side.setAttribute("aria-pressed", String(index === activeSide));
    });
    cards.forEach((button, id) => {
      button.setAttribute("aria-pressed", String(picks[activeSide] === id));
      button.disabled = locked;
    });
    maps.forEach((button, id) => {
      button.setAttribute("aria-pressed", String(arenaIndex === id));
      button.disabled = locked || !canPickArena;
    });
  }

  return { render, focus: () => (onSide ? sides[0] : cards[0]).focus() };
}

function initSelection() {
  const status = byId("selection-status");
  const chooser = byId("choose");
  const modeButtons = [...selection.querySelectorAll("[data-draft-mode]")];
  let draft;
  let draftMode;
  let draftArena;
  let slot;
  let resumeAfterClose;

  const picker = makeMatchPicker(byId("selection-picker"), {
    onFighter(id) {
      draft[slot] = id;
      if (slot === 0 && draftMode !== "ladder") slot = 1;
      render();
    },
    onArena(index) { draftArena = index; render(); },
    onSide(side) { slot = draftMode === "ladder" ? 0 : side; render(); },
  });

  function render() {
    for (const button of modeButtons) {
      button.setAttribute("aria-pressed", String(button.dataset.draftMode === draftMode));
    }
    const ladder = draftMode === "ladder";
    picker.render({
      picks: ladder ? [draft[0], null] : draft, activeSide: slot, arenaIndex: draftArena,
      labels: ["Игрок 1", draftMode === "cpu" ? "Бот" : ladder ? "Лестница" : "Игрок 2"],
      empty: [null, ["Все бойцы", "HP ботов +25% за этап"]],
    });
    status.textContent = ladder ? "Выбери бойца и победи всех по очереди. Бот крепчает с каждым этапом." :
      slot === 0 ? "Выбери бойца для первого игрока." :
      draftMode === "cpu" ? "Выбери бойца для бота." :
      draftMode === "coop" ? "Выбери бойца для второго игрока. Вдвоём против лестницы ботов." :
      "Выбери бойца для второго игрока.";
  }

  function open(requestedMode = squad?.kind ?? mode) {
    wakeAudio();
    draft = [...lineup];
    draftMode = requestedMode;
    draftArena = selectedArena;
    slot = 0;
    resumeAfterClose = state === "fight";
    if (resumeAfterClose) togglePause();
    render();
    selection.showModal();
    picker.focus();
  }

  modeButtons.forEach((button) => button.addEventListener("click", () => {
    draftMode = button.dataset.draftMode;
    if (draftMode === "ladder") slot = 0;
    render();
  }));
  chooser.addEventListener("click", () => open());
  for (const button of document.querySelectorAll("[data-menu-mode]")) {
    button.addEventListener("click", () => {
      playMenuTheme();
      open(button.dataset.menuMode);
    });
  }
  byId("selection-close").addEventListener("click", () => selection.close());
  selection.addEventListener("close", () => {
    if (!selection.open && resumeAfterClose && state === "paused") togglePause();
    resumeAfterClose = false;
  });
  byId("selection-start").addEventListener("click", () => {
    resumeAfterClose = false;
    lineup = draft;
    const depthMode = draftMode === "ladder" || draftMode === "coop";
    mode = draftMode === "ladder" ? "cpu" : draftMode === "coop" ? "local" : draftMode;
    squad = depthMode ? makeLocalSquad(draftMode, draft) : null;
    selectedArena = draftArena;
    selection.close();
    showGameScreen();
    ready();
    startFight();
  });
}
