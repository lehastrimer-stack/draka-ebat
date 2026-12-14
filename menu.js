"use strict";

const menuTrack = document.getElementById("menu-track");
const menuTitle = document.getElementById("menu-title");
const menuArenaOrder = arenas.flatMap((arena, index) => arena.menuDemo === false ? [] : [index]);
let screenView = "menu";
let menuDemoIndex = -1;
let menuArenaSlot = 0;
let menuArenaTime = 0;
let beatIndex = -1;
let beatTime = 0;
let mainVolume = .60;
let lastVolume = .60;
let pendingTheme = false;
const menuSpawns = [
  { offset: -345, depth: 1 }, { offset: -154, depth: 2.6 },
  { offset: 12, depth: 1.8 }, { offset: 188, depth: 1 }, { offset: 381, depth: 2.6 }, { offset: 405, depth: .5 },
  { offset: -423, depth: .65 },
  { offset: -255, depth: 2.3 },
  { offset: 290, depth: 1.5 },
];
const menuDemoMoves = new Set(["wind", "chirp", "joke", "burp"]);

function resetMenuDemo() {
  menuArenaSlot = 0;
  resetRound(arenas[menuArenaOrder[menuArenaSlot]]);
  menuArenaTime = 0;
  menuDemoIndex = (menuDemoIndex + 1) % fighters.length;
  team = menuSpawns.map(({ offset, depth }, slot) => {
    const actor = makeFighter(slot, (slot + menuDemoIndex) % fighters.length);
    actor.x = arenaWidth / 2 + offset;
    actor.face = offset < 0 ? 1 : -1;
    actor.demoLane = depth;
    actor.aiThink = .20 + slot * .09;
    return actor;
  });
  camera.zoom = .80;
  camera.x = arenaWidth / 2;
  camera.groundY = 362;
}

function restartDemoFighter(defeated) {
  const { offset, depth } = menuSpawns[defeated.index];
  const actor = makeFighter(defeated.index, defeated.id);
  actor.demoLane = depth;
  actor.demoEntry = arenaWidth / 2 + offset;
  actor.x = defeated.x < arenaWidth / 2 ? -32 : arenaWidth + 32;
  actor.face = actor.x < actor.demoEntry ? 1 : -1;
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
    if (enemy === actor) continue;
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
  const previous = menuArenaTime;
  menuArenaTime += dt;
  if (previous < 30 && menuArenaTime >= 30) menuArenaSlot = (menuArenaSlot + 1) % menuArenaOrder.length;
  if (menuArenaTime >= 30.65) menuArenaTime -= 30;
  const casts = [];
  team.forEach((actor, index) => {
    if (actor.life <= 0) {
      actor.y = Math.max(0, actor.y - 430 * dt);
      actor.demoDown = (actor.demoDown ?? 0) + dt;
      if (actor.demoDown >= 1.17) team[index] = restartDemoFighter(actor);
    } else if (actor.demoEntry != null) {
      stepMenuEntrant(actor, dt);
    }
  });
  const living = team.filter((actor) => actor.life > 0 && actor.demoEntry == null);
  for (const actor of living) {
    const target = actor.action?.demoTarget?.life > 0 ? actor.action.demoTarget : chooseDemoOpponent(actor, living);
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
  living.forEach((a, index) => {
    for (let i = index + 1; i < living.length; i++) {
      const b = living[i];
      if (Math.abs(a.demoLane - b.demoLane) < .31) separateDemoFighters(a, b);
    }
  });
  for (const { actor, target, action } of casts) {
    if (actor.life > 0 && target.life > 0) tagDemoEffects(actor.demoLane, () => cast(actor, target, action));
  }
}

function separateDemoFighters(a, b) {
  const spacing = Math.max(100, (fighters[a.id].hurtWidth + fighters[b.id].hurtWidth) * .93);
  if (Math.abs(b.x - a.x) >= spacing || Math.abs(a.y - b.y) >= 70) return;
  const midpoint = clamp((a.x + b.x) / 2, wall + spacing / 2, arenaWidth - wall - spacing / 2);
  const direction = b.x >= a.x ? 1 : -1;
  a.x = midpoint - direction * spacing / 2;
  b.x = midpoint + direction * spacing / 2;
  if (direction * b.vx < 0) b.vx = 0;
  if (direction * a.vx > 0) a.vx = 0;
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
        ctx.fillStyle = fighters[actor.id].color + "7d";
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
  const desktopShift = window.innerWidth > 560 ? 150 : 0;
  const half = viewWidth / (2 * camera.zoom);
  const desiredX = clamp(middle - desktopShift, half, arenaWidth - half);
  camera.x += (desiredX - camera.x) * (1 - Math.exp(-4 * dt));
}

function showMainMenu() {
  if (mode === "online") {
    closeOnline();
    mode = "cpu";
  }
  squad = null;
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
  const idle = Math.sin(time / 510);
  menuTitle.style.setProperty("--thump", reduceMotion.matches ? "1" : (1 + energy * .095 + idle * .015).toFixed(3));
  menuTitle.style.setProperty("--swing", reduceMotion.matches ? "0deg" : (idle * 4.1 - energy * 4.4) + "deg");
  menuTitle.style.setProperty("--glow-turn", (Math.max(beatIndex, 0) * 28 + energy * 25) % 360 + "deg");
  menuTitle.style.setProperty("--beat-light", (.95 + energy * .37).toFixed(3));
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
    ["Удар ногой", [8]], ["Три спецприёма", [5, 6, 7]], ["Предмет на арене", [9]],
  ];
  byId("controls-rows").innerHTML = actions.map(([name, slots]) => "<tr><th scope='row'>" + name + "</th>" +
    keysets.map(({ labels }) => "<td>" + slots.map((slot) => "<kbd>" + labels[slot] + "</kbd>").join(" ") + "</td>").join("") + "</tr>").join("");
  const depthActions = [["Ходьба", [0, 1]], ["Вглубь и ближе", [10, 11]], ["Прыжок", [2]], ["Блок", [3]], ...actions.slice(3)];
  byId("controls-depth-rows").innerHTML = depthActions.map(([name, slots]) => "<tr><th scope='row'>" + name + "</th>" +
    squadKeysets.map(({ labels }) => "<td>" + slots.map((slot) => "<kbd>" + labels[slot] + "</kbd>").join(" ") + "</td>").join("") + "</tr>").join("");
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
