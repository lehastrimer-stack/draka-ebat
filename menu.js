"use strict";

const menuTrack = document.getElementById("menu-track");
const menuTitleGroup = document.getElementById("menu-title-group");
let screenView = "menu";
let menuDemoIndex = -1;
let beatIndex = -1;
let beatTime = 0;
let mainVolume = .60;
let lastVolume = .60;
let pendingTheme = false;
const menuFormations = [[0, 2, 4, 1], [3, 4, 0, 2]];
const menuLaneOffsets = [-309, -103, 103, 309];
const menuDemoMoves = new Set(["wind", "chirp", "joke", "burp"]);

function resetMenuDemo() {
  resetRound(arenas[0]);
  menuDemoIndex = (menuDemoIndex + 1) % fighters.length;
  team = menuFormations.flatMap((formation, side) => formation.map((id, lane) => {
    const actor = makeFighter(side, (id + menuDemoIndex) % fighters.length);
    actor.x = arenaWidth / 2 + menuLaneOffsets[lane] + (side ? 153 : -153);
    actor.demoLane = lane;
    actor.demoSlot = lane;
    actor.aiThink = .20 + lane * .064 + side * .14;
    return actor;
  }));
  camera.zoom = .58;
  camera.x = arenaWidth / 2;
  camera.groundY = 362;
}

function replaceDemoFighter(defeated) {
  const { index: side, demoSlot: slot } = defeated;
  const allies = team.filter((actor) => actor.index === side && actor !== defeated).map(({ id }) => id);
  const available = fighters.map((_, id) => id).filter((id) => !allies.includes(id) && id !== defeated.id);
  const actor = makeFighter(side, available[0] ?? (defeated.id + 1) % fighters.length);
  actor.demoLane = slot;
  actor.demoSlot = slot;
  actor.demoEntry = arenaWidth / 2 + menuLaneOffsets[slot] + (side ? 195 : -195);
  actor.x = side ? arenaWidth + 32 : -32;
  return actor;
}

function stepMenuEntrant(actor, dt) {
  const difference = actor.demoEntry - actor.x;
  actor.face = actor.walking = Math.sign(difference) || actor.face;
  const stride = Math.min(Math.abs(difference), 475 * dt);
  actor.x += actor.walking * stride;
  actor.stride = (actor.stride + stride / 128) % 1;
  if (stride >= Math.abs(difference)) actor.demoEntry = null;
}

function chooseDemoOpponent(actor, enemies) {
  let best;
  let bestDistance = Infinity;
  for (const enemy of enemies) {
    const distance = Math.abs(enemy.x - actor.x) + Math.abs(enemy.demoLane - actor.demoLane) * 295;
    if (distance < bestDistance) {
      best = enemy;
      bestDistance = distance;
    }
  }
  return best;
}

function tagDemoEffects(lane, action) {
  const firstEffect = effects.length;
  const firstParticle = particles.length;
  action();
  for (let i = firstEffect; i < effects.length; i++) effects[i].demoLane = lane;
  for (let i = firstParticle; i < particles.length; i++) particles[i].demoLane = lane;
}

function updateMenuDemo(dt) {
  const casts = [];
  team.forEach((actor, index) => {
    if (actor.life <= 0) {
      actor.y = Math.max(0, actor.y - 430 * dt);
      actor.demoDown = (actor.demoDown ?? 0) + dt;
      if (actor.demoDown >= 1.17) team[index] = replaceDemoFighter(actor);
    } else if (actor.demoEntry != null) {
      stepMenuEntrant(actor, dt);
    }
  });
  const living = [0, 1].map((side) => team.filter((actor) => actor.index === side && actor.life > 0 && actor.demoEntry == null));
  for (const actor of living.flat()) {
    const target = actor.action?.demoTarget?.life > 0 ? actor.action.demoTarget : chooseDemoOpponent(actor, living[1 - actor.index]);
    if (!target) {
      actor.walking = actor.vx = 0;
      actor.guard = false;
      actor.action = null;
      actor.y = Math.max(0, actor.y - 430 * dt);
      continue;
    }
    const laneGap = target.demoLane - actor.demoLane;
    const control = botInput(actor, target, dt, menuDemoMoves);
    if (Math.abs(laneGap) > .30) {
      actor.demoLane += clamp(laneGap, -dt * 1.7, dt * 1.7);
      control.attack = -1;
      control.kick = false;
    }
    tagDemoEffects(actor.demoLane, () => updateFighter(actor, target, control, dt));
    actor.x = clamp(actor.x, arenaWidth / 2 - 485, arenaWidth / 2 + 485);
    const action = actor.action;
    if (!action) continue;
    action.demoTarget ??= target;
    action.elapsed += dt;
    if (!action.fired && action.elapsed >= action.move.wait) {
      action.fired = true;
      if (Math.abs(actor.demoLane - target.demoLane) < .44) casts.push({ actor, target, action });
    }
    if (action.elapsed >= action.move.duration) actor.action = null;
  }
  for (const a of living[0]) {
    for (const b of living[1]) {
      if (Math.abs(a.demoLane - b.demoLane) < .31) separateFighters(a, b);
    }
  }
  for (const { actor, target, action } of casts) {
    if (actor.life > 0 && target.life > 0) tagDemoEffects(actor.demoLane, () => cast(actor, target, action));
  }
}

function onDemoLane(x, lane, draw) {
  const scale = .68 + lane * .105;
  const y = ground - 106 + lane * 54;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.translate(-x, -ground);
  draw();
  ctx.restore();
}

function drawMenuBattle() {
  for (const actor of [...team].sort((a, b) => a.demoLane - b.demoLane)) {
    onDemoLane(actor.x, actor.demoLane, () => {
      if (actor.demoDown) ctx.globalAlpha = 1 - progress(actor.demoDown, .49, 1.17);
      if (actor.life > 0) {
        ctx.fillStyle = actor.index ? "#ff85b07d" : "#6cffe37d";
        ctx.fillRect(actor.x - 39, ground + 8, 78, 4);
      }
      drawFighter(actor);
      drawCharge(actor);
    });
  }
  for (const effect of effects) onDemoLane(effect.x, effect.demoLane ?? 1, () => drawEffect(effect));
  for (const particle of particles) {
    onDemoLane(particle.x, particle.demoLane ?? 1, () => {
      ctx.globalAlpha = particle.life / particle.max;
      ctx.fillStyle = particle.color;
      ctx.fillRect(particle.x, particle.y, particle.size * 1.7, particle.size);
    });
  }
}

function updateMenuCamera(dt) {
  const fightersX = team.filter((actor) => actor.life > 0 && actor.demoEntry == null).map(({ x }) => x);
  if (!fightersX.length) return;
  const middle = (Math.min(...fightersX) + Math.max(...fightersX)) / 2;
  const desktopShift = window.innerWidth > 720 ? 62 : 0;
  const desiredX = clamp(middle - desktopShift, 1060, arenaWidth - 1060);
  camera.x += (desiredX - camera.x) * (1 - Math.exp(-4 * dt));
}

function showMainMenu() {
  screenView = "menu";
  state = "demo";
  byId("game-screen").hidden = true;
  byId("game-topbar").hidden = true;
  byId("main-menu").hidden = false;
  byId("menu-arena").append(canvas);
  canvas.setAttribute("aria-hidden", "true");
  resetMenuDemo();
  updateGameMusic();
  playMenuTheme();
}

function showGameScreen() {
  screenView = "game";
  menuTrack.pause();
  byId("main-menu").hidden = true;
  byId("game-screen").hidden = false;
  byId("game-topbar").hidden = false;
  byId("game-ring").prepend(canvas);
  canvas.removeAttribute("aria-hidden");
  window.scrollTo(0, 0);
  syncVolume();
}

function syncVolume() {
  const effective = enabledSound ? mainVolume : 0;
  if (audioOutput && audio) audioOutput.gain.setTargetAtTime(effective, audio.currentTime, .018);
  menuTrack.volume = effective * .80;
  menuTrack.muted = effective === 0;
  const value = Math.round(mainVolume * 100);
  const slider = byId("volume");
  slider.value = value;
  slider.setAttribute("aria-valuetext", value + "%");
  slider.style.setProperty("--volume", value + "%");
  byId("volume-value").textContent = value + "%";
  const blockedMenu = screenView === "menu" && menuTrack.paused && effective > 0;
  ui.sound.setAttribute("aria-pressed", String(effective > 0 && !blockedMenu));
  ui["sound-label"].textContent = blockedMenu ? "Вкл. музыку" : effective > 0 ? "Звук вкл." : "Звук выкл.";
}

function playMenuTheme() {
  if (screenView !== "menu" || !enabledSound || !mainVolume || document.hidden || !menuTrack.paused || pendingTheme) return;
  pendingTheme = true;
  menuTrack.play().catch(() => {}).finally(() => {
    pendingTheme = false;
    if (screenView !== "menu") menuTrack.pause();
    syncVolume();
  });
}

function animateMenuTitle(time) {
  if (screenView !== "menu") return;
  const trackTime = menuTrack.currentTime;
  if (trackTime < beatTime) beatIndex = -1;
  beatTime = trackTime;
  while (beatIndex + 1 < menuBeats.length && menuBeats[beatIndex + 1][0] <= trackTime + .018) beatIndex++;
  const beat = menuBeats[beatIndex];
  const energy = beat && !menuTrack.paused && enabledSound && mainVolume
    ? beat[1] * Math.exp(-Math.max(0, trackTime - beat[0]) * 9.5) : 0;
  const idle = Math.sin(time / 730);
  menuTitleGroup.style.setProperty("--thump", reduceMotion.matches ? "1" : (1 + energy * .084 + idle * .009).toFixed(3));
  menuTitleGroup.style.setProperty("--swing", reduceMotion.matches ? "0deg" : (idle * .65 - energy * 1.9) + "deg");
  menuTitleGroup.style.setProperty("--glow-turn", (Math.max(beatIndex, 0) * 28 + energy * 25) % 360 + "deg");
  menuTitleGroup.style.setProperty("--beat-light", (.95 + energy * .37).toFixed(3));
}

function initMenu() {
  const slider = byId("volume");
  const controls = byId("controls-dialog");
  try {
    const stored = localStorage.getItem("abdulm-volume");
    if (stored !== null && Number.isFinite(Number(stored))) mainVolume = clamp(Number(stored), 0, 1);
  } catch {}
  if (mainVolume) lastVolume = mainVolume;
  slider.addEventListener("input", () => {
    mainVolume = Number(slider.value) / 100;
    if (mainVolume > 0) lastVolume = mainVolume;
    enabledSound = true;
    try { localStorage.setItem("abdulm-volume", String(mainVolume)); } catch {}
    syncVolume();
    wakeAudio();
    playMenuTheme();
  });
  ui.sound.addEventListener("click", () => {
    if (enabledSound && mainVolume && screenView === "menu" && menuTrack.paused) {
      playMenuTheme();
      return;
    }
    if (!mainVolume) {
      mainVolume = lastVolume;
      enabledSound = true;
      try { localStorage.setItem("abdulm-volume", String(mainVolume)); } catch {}
    } else enabledSound = !enabledSound;
    syncVolume();
    if (enabledSound) { wakeAudio(); playMenuTheme(); }
  });
  byId("pause-exit").addEventListener("click", () => {
    showMainMenu();
    document.querySelector("[data-menu-mode]").focus();
  });
  const actions = [
    ["Ходьба", [0, 1]], ["Прыжок", [2]], ["Блок", [3]], ["Удар рукой", [4]],
    ["Удар ногой", [8]], ["Три спецприёма", [5, 6, 7]],
  ];
  byId("controls-rows").innerHTML = actions.map(([name, slots]) => "<tr><th scope='row'>" + name + "</th>" +
    keysets.map(({ labels }) => "<td>" + slots.map((slot) => "<kbd>" + labels[slot] + "</kbd>").join(" ") + "</td>").join("") + "</tr>").join("");
  byId("show-controls").addEventListener("click", () => {
    playMenuTheme();
    controls.showModal();
  });
  document.addEventListener("pointerdown", (event) => {
    if (!ui.sound.contains(event.target) && event.target !== slider) playMenuTheme();
  });
  document.addEventListener("keydown", (event) => {
    if (!ui.sound.contains(event.target) && event.target !== slider) playMenuTheme();
  });
  menuTrack.addEventListener("playing", syncVolume);
  menuTrack.addEventListener("pause", syncVolume);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && screenView === "menu") menuTrack.pause();
    else playMenuTheme();
  });
  syncVolume();
  showMainMenu();
}
