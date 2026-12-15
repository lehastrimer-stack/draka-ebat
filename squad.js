"use strict";

// Режимы с глубиной арены: лестница против ботов (соло и вдвоём за одним ПК)
// и онлайн 2 на 2. Всё здесь работает только когда squad не null, поэтому
// классические режимы остаются как были.

// Порядок клавиш как в keysets, плюс «вглубь» и «ближе» в конце.
const squadKeysets = [
  {
    codes: ["KeyA", "KeyD", "Space", "KeyQ", "KeyF", "KeyG", "KeyH", "KeyJ", "KeyR", "KeyE", "KeyW", "KeyS"],
    labels: ["A", "D", "Пробел", "Q", "F", "G", "H", "J", "R", "E", "W", "S"],
  },
  {
    codes: ["ArrowLeft", "ArrowRight", "Enter", "ShiftRight", "KeyL", "KeyI", "KeyO", "KeyP", "KeyK", "KeyU", "ArrowUp", "ArrowDown"],
    labels: ["←", "→", "Enter", "Правый Shift", "L", "I", "O", "P", "K", "U", "↑", "↓"],
  },
];
const squadGameKeys = new Set(squadKeysets.flatMap(({ codes }) => codes));
const squadLaneMax = 2;
const squadLaneReach = .44;
const squadLaneSpeed = 1.6;
const squadToughnessStep = .25;
const squadIdleControl = { walk: 0, dash: 0, jump: false, block: false, attack: -1, kick: false, interact: false, depth: 0 };
let squad = null;

const squadModeNames = { ladder: "Лестница", coop: "Вдвоём против ботов", online: "Онлайн 2 на 2" };

function shuffledIds() {
  const ids = fighters.map((_, id) => id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids;
}

function makeLocalSquad(kind, picks) {
  const humans = picks.slice(0, kind === "coop" ? 2 : 1)
    .map((id, player) => ({ id, side: 0, player, control: player ? "p2" : "p1" }));
  return { kind, ladder: true, humans, fillers: [], botsPerStage: 1, stage: 1, stages: 0, stageList: [] };
}

// Состав этапов: все бойцы по очереди в случайном порядке, группами по
// botsPerStage. Последнюю неполную группу добиваем случайным бойцом.
function resetSquadLadder() {
  squad.stage = 1;
  if (!squad.ladder) return;
  const order = shuffledIds();
  const size = squad.botsPerStage;
  squad.stageList = [];
  for (let i = 0; i < order.length; i += size) {
    const group = order.slice(i, i + size);
    const spare = order.filter((id) => !group.includes(id));
    while (group.length < size) group.push(spare.splice(Math.floor(Math.random() * spare.length), 1)[0]);
    squad.stageList.push(group);
  }
  squad.stages = squad.stageList.length;
}

function squadToughness() {
  return 1 + squadToughnessStep * (squad.stage - 1);
}

function squadRoster() {
  const enemies = squad.ladder
    ? (squad.stageList[squad.stage - 1] ?? []).map((id) => ({ id, side: 1, control: "bot", toughness: squadToughness() }))
    : squad.fillers.map(({ id, side }) => ({ id, side, control: "bot" }));
  return [...squad.humans, ...enemies].sort((a, b) => a.side - b.side);
}

function ensureSquadBubbles(count) {
  const layer = speechBubbles[0].parentElement;
  while (speechBubbles.length < count) {
    const bubble = document.createElement("span");
    bubble.className = "speech";
    bubble.hidden = true;
    layer.append(bubble);
    speechBubbles.push(bubble);
  }
}

function makeSquadTeam() {
  const roster = squadRoster();
  ensureSquadBubbles(roster.length);
  lineup = roster.map(({ id }) => id);
  return roster.map((member, index) => {
    const actor = makeFighter(index, member.id);
    const mates = roster.filter(({ side }) => side === member.side);
    const rank = mates.indexOf(member);
    const away = member.side ? 1 : -1;
    Object.assign(actor, {
      side: member.side, control: member.control, player: member.player ?? -1,
      toughness: member.toughness ?? 1,
      x: arenaWidth / 2 + away * (285 + rank * 90), face: -away,
      lane: mates.length === 1 ? 1 : rank ? 1.7 : .3,
      aiThink: .65 + index * .17,
    });
    return actor;
  });
}

function squadMyPlayer() {
  if (mode !== "online") return -1;
  return onlineSession?.role === "guest" ? onlineSession.player ?? -1 : 0;
}

// Клавиши, которыми этим бойцом управляют с этого устройства, либо null.
function squadLocalKeys(actor) {
  if (actor.control === "bot") return null;
  if (mode === "online") return actor.player === squadMyPlayer() ? squadKeysets[0] : null;
  return actor.control === "p2" ? squadKeysets[1] : squadKeysets[0];
}

function squadTag(actor) {
  if (actor.control === "bot") return "БОТ";
  if (mode === "online" && actor.player === squadMyPlayer()) return "ТЫ";
  return "P" + (actor.player + 1);
}

function enemyOf(actor) {
  if (!squad) return team[1 - actor.index];
  return squadTarget(actor) ?? team.find(({ side }) => side !== actor.side);
}

function squadTarget(actor) {
  let best = null;
  let bestDistance = Infinity;
  for (const enemy of team) {
    if (enemy.side === actor.side || enemy.life <= 0) continue;
    const distance = Math.abs(enemy.x - actor.x) + Math.abs(enemy.lane - actor.lane) * 295;
    if (distance < bestDistance) {
      best = enemy;
      bestDistance = distance;
    }
  }
  return best;
}

// Кого бьёт сработавший приём: живой враг на той же линии, лучше тот, что
// впереди. Если на линии никого нет, удар уходит в пустоту.
function squadStrikeTarget(actor) {
  const inLane = team.filter((enemy) => enemy.side !== actor.side && enemy.life > 0 &&
    Math.abs(enemy.lane - actor.lane) < squadLaneReach);
  const ahead = inLane.filter((enemy) => (enemy.x - actor.x) * actor.face >= -20);
  const pool = ahead.length ? ahead : inLane;
  if (pool.length) return pool.reduce((a, b) => Math.abs(a.x - actor.x) <= Math.abs(b.x - actor.x) ? a : b);
  const nearest = squadTarget(actor) ?? team.find(({ side }) => side !== actor.side);
  return { ...nearest, x: actor.x - actor.face * arenaWidth * 2, y: 0, life: 100, guard: false, action: null, ghost: true };
}

// Прыжок, бургер или таран летят по своей линии: задевают только врага на ней.
function squadFlightTarget(actor) {
  const inLane = team.filter((enemy) => enemy.side !== actor.side && enemy.life > 0 &&
    Math.abs(enemy.lane - actor.lane) < squadLaneReach);
  if (inLane.length) return inLane.reduce((a, b) => Math.abs(a.x - actor.x) <= Math.abs(b.x - actor.x) ? a : b);
  const nearest = squadTarget(actor) ?? team.find(({ side }) => side !== actor.side);
  return { ...nearest, x: -1e5, ghost: true };
}

function squadControl(actor, target, dt) {
  if (actor.life <= 0 || !target) return squadIdleControl;
  if (actor.control === "bot") {
    const control = botInput(actor, target, dt);
    const gap = target.lane - actor.lane;
    control.depth = 0;
    if (Math.abs(gap) > .3) {
      control.depth = Math.sign(gap);
      control.attack = -1;
      control.kick = false;
    }
    return control;
  }
  if (actor.control === "remote") {
    const remote = squadRemoteInput(actor.player);
    return remote ? humanInput(0, remote.held, remote.pressed, remote.dash) : squadIdleControl;
  }
  return humanInput(actor.control === "p2" ? 1 : 0);
}

function moveSquadLane(actor, control, dt) {
  const busy = actor.action || actor.hurt || actor.stun || actor.guard || actor.flight || actor.slide ||
    grapple?.actor === actor || grapple?.target === actor;
  if (!control.depth || busy || actor.life <= 0) return false;
  const lane = clamp(actor.lane + control.depth * squadLaneSpeed * dt * (inSoda(actor) ? .45 : 1), 0, squadLaneMax);
  const moved = lane !== actor.lane;
  actor.lane = lane;
  return moved;
}

function tagSquadLane(lane, action) {
  const firstEffect = effects.length;
  const firstParticle = particles.length;
  const firstShot = projectiles.length;
  action();
  for (let i = firstEffect; i < effects.length; i++) effects[i].lane ??= lane;
  for (let i = firstParticle; i < particles.length; i++) particles[i].lane ??= lane;
  for (let i = firstShot; i < projectiles.length; i++) projectiles[i].lane ??= lane;
}

function nearestLane(x) {
  let lane = 1;
  let best = Infinity;
  for (const actor of team) {
    const distance = Math.abs(actor.x - x) + (actor.life > 0 ? 0 : 400);
    if (distance < best) {
      best = distance;
      lane = actor.lane;
    }
  }
  return lane;
}

// Снаряд летит по своей линии: если цель ушла с неё, снаряд её не заденет.
function updateSquadProjectiles(dt) {
  const swaps = [];
  for (const shot of projectiles) {
    const target = shot.target;
    if (!target || Math.abs((target.lane ?? 1) - (shot.lane ?? target.lane ?? 1)) < squadLaneReach) continue;
    swaps.push([shot, target]);
    shot.target = { ...target, x: -1e5 };
  }
  updateProjectiles(dt);
  for (const [shot, target] of swaps) shot.target = target;
}

function squadSideAlive(side) {
  return team.some((actor) => actor.side === side && actor.life > 0);
}

function updateSquad(dt) {
  if (state === "kings") spawnKingsConfetti(dt);
  if (state !== "fight") return;
  callTime = Math.max(0, callTime - dt);
  if (callTime === 0 && ui["fight-call"].textContent) ui["fight-call"].textContent = "";
  time = Math.max(0, time - dt);
  if (grapple) {
    grapple.target.lane = grapple.actor.lane;
    updateGrapple(dt);
  } else {
    for (const actor of team) {
      const target = squadTarget(actor) ?? team.find(({ side }) => side !== actor.side);
      const control = squadControl(actor, target, dt);
      const flightTarget = actor.flight ? squadFlightTarget(actor) : target;
      const stepping = moveSquadLane(actor, control, dt);
      tagSquadLane(actor.lane, () => updateFighter(actor, flightTarget, control, dt));
      if (stepping && !actor.walking && !actor.y) {
        actor.walking = actor.face;
        actor.stride = (actor.stride + dt * (actor.id === 9 ? .9 : 2.3)) % 1;
      }
    }
    const living = team.filter(({ life }) => life > 0);
    living.forEach((a, index) => {
      for (const b of living.slice(index + 1)) {
        if (Math.abs(a.lane - b.lane) < .31) separateDemoFighters(a, b);
      }
    });
    const casts = [];
    for (const actor of team) {
      const action = actor.action;
      if (!action) continue;
      action.elapsed += dt;
      if (!action.fired && action.elapsed >= action.move.wait) {
        action.fired = true;
        casts.push([actor, action]);
      }
      if (action.elapsed >= action.move.duration) actor.action = null;
    }
    for (const [actor, action] of casts) {
      if (grapple) break;
      if (actor.life > 0) tagSquadLane(actor.lane, () => cast(actor, squadStrikeTarget(actor), action));
    }
    if (!grapple) updateSquadProjectiles(dt);
    updateDuos(dt);
    updateArtemStrikes(dt);
    updateLekhaFields(dt);
  }
  for (const item of effects) item.lane ??= nearestLane(item.x);
  for (const item of particles) item.lane ??= nearestLane(item.x);
  for (const shot of projectiles) shot.lane ??= shot.target?.lane ?? nearestLane(shot.x);
  updateHud();
  const sliding = team.some((actor) => (actor.life <= 0 && actor.slide) || (actor.life > 0 && actor.flight?.move.kind === "chair-ram"));
  if (!grapple && !sliding && (time <= 0 || !squadSideAlive(0) || !squadSideAlive(1))) finishSquadRound();
  else if (state === "fight" && !grapple) updatePassives(dt);
}

function squadSideNames(side) {
  return team.filter((actor) => actor.side === side).map(({ id }) => fighters[id].name.toUpperCase()).join(" И ");
}

function finishSquadRound() {
  const alive = [squadSideAlive(0), squadSideAlive(1)];
  let winner = alive[0] && !alive[1] ? 0 : alive[1] && !alive[0] ? 1 : -1;
  if (alive[0] && alive[1]) {
    const health = [0, 1].map((side) => {
      const members = team.filter((actor) => actor.side === side);
      return members.reduce((sum, { life }) => sum + life, 0) / members.length;
    });
    winner = Math.abs(health[0] - health[1]) < .001 ? -1 : Number(health[1] > health[0]);
  }
  ui["fight-call"].textContent = "";
  if (squad.ladder) {
    const stage = "ЭТАП " + squad.stage + " ИЗ " + squad.stages;
    const many = team.filter(({ side }) => side === 1).length > 1;
    if (winner === 0 && squad.stage >= squad.stages) {
      state = "kings";
      showOverlay("ВСЕ ПОВЕРЖЕНЫ · " + stage, squad.humans.length > 1 ? "КОРОЛИ ЕБАТЬ" : "КОРОЛЬ ЕБАТЬ", "Пройти заново");
    } else if (winner === 0) {
      state = "roundEnd";
      showOverlay(stage + (time <= 0 ? " · ВРЕМЯ ВЫШЛО" : " · НОКАУТ"),
        squadSideNames(1) + (many ? " ПОВЕРЖЕНЫ" : " ПОВЕРЖЕН"), "Следующий этап");
    } else {
      state = "matchEnd";
      showOverlay(stage + (time <= 0 ? " · ВРЕМЯ ВЫШЛО" : ""), winner < 0 ? "НИЧЬЯ" : "ПОЗОРИЩЕ", "Ещё попытка");
    }
  } else {
    if (winner >= 0) wins[winner]++;
    const complete = wins.includes(2);
    state = complete ? "matchEnd" : "roundEnd";
    showOverlay(complete ? "МАТЧ ЗАВЕРШЁН" : time <= 0 ? "ВРЕМЯ ВЫШЛО" : "РАУНД " + pad(round) + " · НОКАУТ",
      winner < 0 ? "НИЧЬЯ" : "КОМАНДА " + (winner + 1) + " ПОБЕДИЛА", complete ? "Реванш" : "Следующий раунд");
  }
  syncControls();
  tone(170, 53, .42, "triangle", .15);
}

// Вызывается из startFight перед новым раундом.
function advanceSquad() {
  if (squad.ladder) {
    if (state === "roundEnd") squad.stage++;
    if (state === "kings") resetSquadLadder();
    return;
  }
  if (state === "roundEnd") round++;
  if (state === "matchEnd") {
    wins = [0, 0];
    round = 1;
  }
}

function squadReadyText() {
  if (!squad.ladder) return ["РАУНД " + pad(round) + " · 2 НА 2", "ГОТОВЫ К БОЮ?", "Начать бой"];
  return ["ЛЕСТНИЦА · ЭТАП 1 ИЗ " + squad.stages, "ГОТОВ" + (squad.humans.length > 1 ? "Ы" : "") + " К БОЮ?", "Начать бой"];
}

function spawnKingsConfetti(dt) {
  const palette = ["#ffe169", "#ff89bc", "#66e4d7", "#bafa64", "#ffa663", "#fff2cc"];
  const half = viewWidth / (2 * camera.zoom);
  const count = Math.floor(dt * 70 + Math.random());
  for (let i = 0; i < count; i++) {
    const life = rand(1.4, 2.4);
    particles.push({
      x: rand(camera.x - half, camera.x + half), y: rand(-60, 40), vx: rand(-60, 60), vy: rand(-40, 60),
      life, max: life, color: palette[Math.floor(Math.random() * palette.length)], size: rand(7, 12), lane: squadLaneMax,
    });
  }
}

// Проекция линии глубины: дальняя линия выше и мельче, ближняя ниже и крупнее.
function squadLaneScale(lane) { return .78 + lane * .11; }
function squadLaneY(lane) { return ground - 52 + lane * 36; }

function onSquadLane(x, lane, draw) {
  const scale = squadLaneScale(lane);
  ctx.save();
  ctx.translate(x, squadLaneY(lane));
  ctx.scale(scale, scale);
  ctx.translate(-x, -ground);
  draw();
  ctx.restore();
}

function drawSquadTag(actor) {
  const top = ground - actor.y - (hasRider(actor) ? duoHeight : fighters[actor.id].height) - 38;
  const local = squadLocalKeys(actor);
  const color = actor.side ? "#ff8a8a" : "#87ffe1";
  ctx.save();
  ctx.font = '20px "Squad Pixel OT", monospace';
  ctx.textAlign = "center";
  ctx.lineWidth = 5;
  ctx.strokeStyle = "#140a1e";
  ctx.fillStyle = local ? "#fff2cc" : color;
  const label = squadTag(actor);
  ctx.strokeText(label, actor.x, top);
  ctx.fillText(label, actor.x, top);
  ctx.fillStyle = "#140a1e";
  ctx.fillRect(actor.x - 40, top + 7, 80, 10);
  ctx.fillStyle = color;
  ctx.fillRect(actor.x - 38, top + 9, 76 * clamp(actor.life / 100, 0, 1), 6);
  ctx.fillStyle = "#140a1e";
  ctx.fillRect(actor.x - 40, top + 17, 80, 6);
  ctx.fillStyle = actor.stamina < punch.staminaCost ? "#ff586a" : "#ffd257";
  ctx.fillRect(actor.x - 38, top + 17, 76 * (actor.stamina ?? 100) / 100, 4);
  ctx.restore();
}

function drawCrown(x, y) {
  polygon("#3a2208", [x - 34, y + 4, x - 38, y - 30, x - 18, y - 12, x, y - 38, x + 18, y - 12, x + 38, y - 30, x + 34, y + 4]);
  polygon("#ffd34a", [x - 29, y, x - 32, y - 22, x - 17, y - 7, x, y - 31, x + 17, y - 7, x + 32, y - 22, x + 29, y]);
  ctx.fillStyle = "#ff5b7f";
  ctx.fillRect(x - 5, y - 12, 10, 8);
  ctx.fillStyle = "#66e4d7";
  ctx.fillRect(x - 22, y - 6, 7, 6);
  ctx.fillRect(x + 15, y - 6, 7, 6);
}

function drawSquadBattle() {
  const saved = { team, passiveEvents, projectiles, floorScuffs, grapple, defeat };
  const byLane = [...team].sort((a, b) => a.lane - b.lane || a.life - b.life);
  try {
    defeat = null;
    for (const actor of byLane) {
      onSquadLane(actor.x, actor.lane, () => {
        drawFighter(actor);
        if (arenaPropsEnabled) drawHeldArenaProp(actor);
        drawCharge(actor);
        team = [actor];
        passiveEvents = [];
        drawRoundEffects();
        team = saved.team;
      });
    }
    projectiles = [];
    onSquadLane(saved.grapple?.actor.x ?? camera.x, saved.grapple?.actor.lane ?? 1, drawRosterCombat);
    floorScuffs = [];
    grapple = null;
    for (const shot of saved.projectiles) {
      projectiles = [shot];
      onSquadLane(shot.x, shot.lane ?? 1, drawRosterCombat);
    }
    projectiles = saved.projectiles;
    team = [];
    for (const event of saved.passiveEvents) {
      passiveEvents = [event];
      onSquadLane(event.x ?? event.actor.x, (event.enemy ?? event.actor).lane ?? 1, drawRoundEffects);
    }
  } finally {
    ({ team, passiveEvents, projectiles, floorScuffs, grapple, defeat } = saved);
  }
  for (const effect of effects) onSquadLane(effect.x, effect.lane ?? 1, () => drawEffect(effect));
  for (const actor of byLane) {
    if (actor.life <= 0) continue;
    onSquadLane(actor.x, actor.lane, () => {
      if (state === "kings" && actor.side === 0) drawCrown(actor.x, ground - actor.y - (hasRider(actor) ? duoHeight : fighters[actor.id].height) - 8 + Math.sin(clock * 4) * 5);
      else if (state === "fight" || state === "paused" || state === "ready") drawSquadTag(actor);
    });
  }
  for (const particle of particles) {
    onSquadLane(particle.x, particle.lane ?? 1, () => {
      ctx.globalAlpha = particle.life / particle.max;
      ctx.fillStyle = particle.color;
      ctx.fillRect(particle.x, particle.y, particle.size * 1.7, particle.size);
    });
  }
}

function squadCameraFocus() {
  const living = team.filter(({ life }) => life > 0);
  return living.length ? living : team;
}

function squadSides() {
  return [0, 1].map((side) => team.filter((actor) => actor.side === side));
}

function squadSideRole(side, members) {
  if (squad.ladder && side === 1) {
    return (members.length > 1 ? "БОТЫ" : "БОТ") + " · HP ×" + String(squadToughness()).replace(".", ",");
  }
  return members.map(squadTag).join(" + ");
}

function syncSquadHud() {
  squadSides().forEach((members, side) => {
    if (!members.length) return;
    const meter = hud[side];
    const lead = fighters[members[0].id];
    const names = members.map(({ id }) => fighters[id].name.toUpperCase()).join(" + ");
    meter.name.textContent = names;
    meter.shell.style.setProperty("--fighter", lead.color);
    meter.shell.querySelector("img").src = fighterImagePath(lead.asset, "portrait");
    meter.hp.setAttribute("aria-label", "Здоровье · " + names);
    meter.role.textContent = squadSideRole(side, members);
  });
}

function updateSquadHud() {
  ui.timer.textContent = pad(Math.ceil(time));
  ui.timer.classList.toggle("urgent", time <= 10);
  ui.round.textContent = squad.ladder ? "ЭТАП " + squad.stage + "/" + squad.stages : "РАУНД " + pad(round);
  squadSides().forEach((members, side) => {
    if (!members.length) return;
    const { hp, wins: markers } = hud[side];
    members.forEach((fighter, slot) => updateStaminaBar(side, fighter, slot, members.length));
    const life = members.reduce((sum, actor) => sum + actor.life, 0) / members.length;
    hp.firstElementChild.style.width = life + "%";
    hp.setAttribute("aria-valuenow", Math.round(life));
    hp.classList.toggle("poisoned", members.some(({ poison }) => poison > 0));
    hp.classList.toggle("powered", members.some(({ buff }) => buff > 0));
    markers.hidden = squad.ladder;
    markers.setAttribute("aria-label", "Выиграно раундов: " + wins[side]);
    Array.from(markers.children).forEach((marker, slot) => marker.classList.toggle("won", wins[side] > slot));
  });
  team.forEach(updateMoveCard);
}

function squadControlsText(keys) {
  return "<kbd>" + keys[0] + "</kbd> <kbd>" + keys[1] + "</kbd> ходьба · <kbd>" + keys[10] + "</kbd> <kbd>" + keys[11] +
    "</kbd> вглубь и ближе · <kbd>" + keys[2] + "</kbd> прыжок · <kbd>" + keys[3] + "</kbd> блок · <kbd>" + keys[4] +
    "</kbd> рука · <kbd>" + keys[8] + "</kbd> нога";
}
