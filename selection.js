"use strict";

const selection = document.getElementById("selection");

function makeMatchPicker(root, { onFighter, onArena, onSide }) {
  root.innerHTML = `
    <div class="pick-preview">
      <img class="pick-background" alt="">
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
    image.src = "assets/" + (file ?? asset + "-portrait.png");
    const label = document.createElement("span");
    label.textContent = name;
    button.append(image, label);
    button.addEventListener("click", () => select(id));
    parent.append(button);
    return button;
  });
  const cards = makeOptions(fighters, roster, "pick-fighter", onFighter);
  const maps = makeOptions(arenas, arenaPicker, "pick-map", onArena);

  function render({ picks, labels, activeSide, arenaIndex, locked = false, canPickArena = true, ready = [] }) {
    const arena = arenas[arenaIndex];
    background.src = "assets/" + arena.file;
    arenaName.textContent = arena.name;
    arenaSection.hidden = !canPickArena;
    sides.forEach((side, index) => {
      const fighter = fighters[picks[index]];
      side.style.setProperty("--pick-accent", fighter?.color ?? "#c4a4dc");
      side.classList.toggle("is-active", index === activeSide && !locked);
      side.classList.toggle("is-ready", Boolean(ready[index]));
      const image = side.querySelector("img");
      image.hidden = !fighter;
      if (fighter) {
        image.src = "assets/" + fighter.asset + ".png";
        image.style.setProperty("--fighter-size", fighter.height / 335);
      }
      side.querySelector(".pick-side-info span").textContent = labels[index];
      side.querySelector("strong").textContent = fighter?.name ?? "Выбирает…";
      side.querySelector("small").textContent = ready[index] ? "Готов" : fighter?.role ?? "";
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
      if (slot === 0) slot = 1;
      render();
    },
    onArena(index) { draftArena = index; render(); },
    onSide(side) { slot = side; render(); },
  });

  function render() {
    for (const button of modeButtons) {
      button.setAttribute("aria-pressed", String(button.dataset.draftMode === draftMode));
    }
    picker.render({
      picks: draft, activeSide: slot, arenaIndex: draftArena,
      labels: ["Игрок 1", draftMode === "cpu" ? "Бот" : "Игрок 2"],
    });
    status.textContent = slot === 0 ? "Выбери бойца для первого игрока." :
      draftMode === "cpu" ? "Выбери бойца для бота." : "Выбери бойца для второго игрока.";
  }

  function open(requestedMode = mode) {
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
    mode = draftMode;
    selectedArena = draftArena;
    selection.close();
    showGameScreen();
    ready();
    startFight();
  });
}
