"use strict";

const selection = document.getElementById("selection");

function initSelection() {
  const matchup = byId("matchup");
  const roster = byId("roster");
  const arenaPicker = byId("arena-picks");
  const status = byId("selection-status");
  const chooser = byId("choose");
  const modeButtons = [...selection.querySelectorAll("[data-draft-mode]")];
  let draft;
  let draftMode;
  let draftArena;
  let slot;
  let resumeAfterClose;

  const sideName = (side) => side === 0 ? "Игрок 1" : draftMode === "cpu" ? "Бот" : "Игрок 2";
  const slots = [0, 1].map((side) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "matchup-slot";
    button.innerHTML = '<img alt=""><span><small></small><strong></strong></span>';
    button.addEventListener("click", () => { slot = side; render(); });
    matchup.append(button);
    return button;
  });
  const cards = fighters.map((fighter, id) => {
    const button = document.createElement("button");
    button.className = "roster-card";
    button.type = "button";
    button.style.setProperty("--fighter", fighter.color);
    button.style.setProperty("--fighter-size", fighter.height / 335);
    button.innerHTML = '<img src="assets/' + fighter.asset + '.png" alt=""><span class="roster-name">' +
      fighter.name + '</span><small>' + fighter.role + '</small><span class="roster-picks"></span>';
    button.addEventListener("click", () => {
      draft[slot] = id;
      if (slot === 0) slot = 1;
      render();
    });
    roster.append(button);
    return button;
  });
  const arenaButtons = arenas.map(({ name, file }, index) => {
    const button = document.createElement("button");
    const preview = new Image();
    preview.src = "assets/" + file;
    preview.alt = "";
    const caption = document.createElement("span");
    caption.textContent = name;
    button.type = "button";
    button.className = "arena-option";
    button.append(preview, caption);
    button.addEventListener("click", () => { draftArena = index; render(); });
    arenaPicker.append(button);
    return button;
  });

  function render() {
    for (const button of modeButtons) {
      button.setAttribute("aria-pressed", String(button.dataset.draftMode === draftMode));
    }
    slots.forEach((button, side) => {
      const fighter = fighters[draft[side]];
      button.style.setProperty("--fighter", fighter.color);
      button.querySelector("img").src = "assets/" + fighter.asset + "-portrait.png";
      button.querySelector("small").textContent = sideName(side);
      button.querySelector("strong").textContent = fighter.name;
      button.setAttribute("aria-pressed", String(side === slot));
    });
    cards.forEach((button, id) => {
      const labels = draft.flatMap((pick, side) => pick === id ? [sideName(side)] : []);
      button.querySelector(".roster-picks").textContent = labels.join(" · ");
      button.setAttribute("aria-pressed", String(draft[slot] === id));
    });
    arenaButtons.forEach((button, index) => button.setAttribute("aria-pressed", String(index === draftArena)));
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
    slots[0].focus();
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
