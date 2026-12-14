"use strict";

const arenaPropTypes = {
  tire: { name: "Покрышка", color: "#9289a9", size: 31, damage: 12, speed: 805, push: 350 },
  crate: { name: "Ящик", color: "#d8a46c", size: 32, damage: 14, speed: 825, push: 425 },
  cone: { name: "Конус", color: "#ffa36a", size: 28, damage: 10, speed: 1010, push: 280 },
  can: { name: "Банка", color: "#8cdace", size: 24, damage: 8, speed: 1070, push: 230, loot: 5 },
  jar: { name: "Банка огурцов", color: "#a9d172", size: 24, damage: 10, speed: 960, push: 290, loot: 1 },
  ball: { name: "Баскетбольный мяч", color: "#ff9457", size: 28, damage: 9, speed: 1160, push: 325, loot: 0 },
  cabbage: { name: "Капуста", color: "#b9d883", size: 27, damage: 9, speed: 990, push: 265, loot: 7 },
  bell: { name: "Звонок", color: "#ffe290", size: 31, action: "ring" },
  medkit: { name: "Аптечка", color: "#99e5b3", size: 26, action: "heal" },
};
const arenaPropPositions = [.16, .33, .46, .56, .81];
const arenaPropsEnabled = false;
let arenaProps = [];

function resetArenaProps(arena) {
  arenaProps = arenaPropsEnabled
    ? arena.props.map((kind, index) => ({ kind, x: arenaWidth * arenaPropPositions[index], availableAt: 0, usedAt: null }))
    : [];
}

function nearbyArenaProp(actor) {
  if (!actor || actor.y > 0) return null;
  let closest = null;
  let reach = 154;
  for (const prop of arenaProps) {
    if (clock < prop.availableAt || (prop.kind === "medkit" && actor.life >= 100)) continue;
    const distance = Math.abs(prop.x - actor.x);
    if (distance < reach) {
      closest = prop;
      reach = distance;
    }
  }
  return closest;
}

function useArenaProp(actor, target) {
  if (!arenaPropsEnabled) return false;
  if (actor.heldProp) {
    const kind = actor.heldProp;
    const { color, size, damage, speed, push } = arenaPropTypes[kind];
    actor.heldProp = null;
    actor.propThrow = .24;
    const { face } = actor;
    projectiles.push({
      actor, target, move: { kind: "arena-prop", color, damage, push }, face,
      x: actor.x + face * 52, y: ground - actor.y - 132, t: 0, delay: 0,
      life: 760 / speed, speed, vy: -104, radius: size, item: { arenaKind: kind, color },
    });
    tone(312, 156, .17, "triangle", .10);
    return true;
  }
  const prop = nearbyArenaProp(actor);
  if (!prop) return false;
  const item = arenaPropTypes[prop.kind];
  prop.usedAt = clock;
  if (item.action === "ring") {
    prop.availableAt = clock + 12;
    const face = Math.sign(target.x - prop.x) || actor.face;
    if (Math.abs(target.x - prop.x) < 356 && target.y < 146 && target.life > 0) {
      applyHit(actor, target, { kind: "arena-bell", color: item.color, damage: 4, push: 300, stun: .68 }, face);
    }
    burst(prop.x, ground - 77, item.color, 28, 240);
    tone(760, 455, .37, "triangle", .16);
    tone(1130, 705, .29, "sine", .09, .04);
  } else if (item.action === "heal") {
    prop.availableAt = clock + 16;
    const heal = Math.min(12, 100 - actor.life);
    actor.life += heal;
    say(actor, "+" + Math.ceil(heal) + " HP");
    burst(actor.x, ground - 94, item.color, 22, 185);
    tone(359, 736, .25, "triangle", .12);
  } else {
    actor.heldProp = prop.kind;
    prop.availableAt = clock + 9;
    burst(prop.x, ground - 49, item.color, 8, 94);
    tone(288, 475, .11, "triangle", .08);
  }
  return true;
}

function drawArenaProp(kind, x, y, angle = 0, scale = 1) {
  const item = arenaPropTypes[kind];
  if (item.loot != null) {
    drawLoot(lootItems[item.loot], x, y, angle, scale);
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  if (kind === "crate") {
    polygon("#382629", [-32, -25, -19, -36, 27, -36, 33, -24, 33, 27, -31, 27]);
    polygon("#bd8554", [-24, -23, -15, -31, 25, -31, 28, -23]);
    ctx.fillStyle = "#986441"; ctx.fillRect(-28, -22, 57, 44);
    ctx.fillStyle = "#5b3a31";
    for (const plankY of [-12, 1, 13]) ctx.fillRect(-27, plankY, 55, 3);
    polygon("#d5a171", [-25, 16, -22, 22, 27, -12, 25, -19]);
    ctx.fillStyle = "#453332"; ctx.fillRect(-23, -18, 5, 5); ctx.fillRect(20, 15, 5, 5);
  } else if (kind === "tire") {
    polygon("#141527", [-30, -15, -18, -28, 13, -32, 29, -19, 34, 3, 26, 22, 8, 30, -19, 25, -32, 12]);
    polygon("#444154", [-24, -13, -14, -23, 12, -26, 23, -16, 29, 1, 20, 18, 7, 24, -16, 19, -25, 8]);
    polygon("#1a1829", [-16, -9, -7, -16, 11, -17, 18, -8, 18, 6, 8, 14, -9, 12, -17, 5]);
    ctx.fillStyle = "#746881";
    for (const [tx, ty] of [[-21, -17], [-6, -25], [11, -27], [20, 13], [6, 22]]) ctx.fillRect(tx, ty, 7, 4);
  } else if (kind === "cone") {
    polygon("#4f2b36", [-31, 26, -28, 13, -17, 13, -7, -28, 6, -28, 18, 13, 30, 13, 32, 26]);
    polygon("#e07848", [-14, 14, -4, -25, 4, -25, 15, 14]);
    polygon("#fff0c8", [-10, -3, 9, -3, 12, 7, -12, 7]);
    ctx.fillStyle = "#f9a35c"; ctx.fillRect(-25, 15, 50, 6);
  } else if (kind === "bell") {
    ctx.fillStyle = "#352b34"; ctx.fillRect(-24, -26, 48, 61);
    ctx.fillStyle = "#695649"; ctx.fillRect(-18, -24, 36, 53);
    ctx.fillStyle = "#96785d"; ctx.fillRect(-18, -24, 6, 53);
    polygon("#6e4932", [-26, -8, -20, -14, -16, -30, -7, -41, 8, -41, 17, -30, 21, -15, 27, -8, 27, 0, -26, 0]);
    polygon("#eebc63", [-21, -7, -15, -14, -12, -28, -5, -36, 6, -36, 13, -28, 16, -14, 21, -7]);
    ctx.fillStyle = "#fff0a4"; ctx.fillRect(-10, -27, 4, 17);
    ctx.fillStyle = "#936637"; ctx.fillRect(-20, -5, 40, 4); ctx.fillRect(-4, 2, 8, 8);
  } else {
    ctx.fillStyle = "#3b3544"; ctx.fillRect(-12, -28, 24, 9);
    ctx.fillStyle = "#202c34"; ctx.fillRect(-28, -20, 56, 42);
    ctx.fillStyle = "#ceddd2"; ctx.fillRect(-25, -17, 50, 35);
    ctx.fillStyle = "#7da89d"; ctx.fillRect(-25, 11, 50, 7);
    ctx.fillStyle = "#b74a59"; ctx.fillRect(-5, -13, 10, 25); ctx.fillRect(-13, -5, 26, 9);
  }
  ctx.restore();
}

function arenaPropPlayers() {
  if (squad) return team.filter((actor) => actor.life > 0 && squadLocalKeys(actor));
  if (mode === "local") return team;
  return [team[isOnlineGuest() ? 1 : 0]];
}

function drawArenaProps() {
  const nearby = state === "fight"
    ? arenaPropPlayers().map((actor) => !actor.heldProp && nearbyArenaProp(actor))
    : [];
  for (const prop of arenaProps) {
    const item = arenaPropTypes[prop.kind];
    const present = clock >= prop.availableAt;
    const lift = item.action === "ring" ? 6 : 0;
    const x = prop.x;
    const y = ground - item.size - 23 - lift;
    if (!present && !item.action) continue;
    ctx.save();
    ctx.globalAlpha = present ? .94 : .62;
    ctx.fillStyle = "#120e2166";
    ctx.fillRect(x - item.size - 6, ground - 24, (item.size + 6) * 2, 8);
    drawArenaProp(prop.kind, x, y);
    ctx.restore();
    if (nearby.includes(prop)) {
      polygon(item.color, [x, y - 59, x + 7, y - 50, x, y - 43, x - 7, y - 50]);
    }
    const wave = prop.usedAt == null ? 1 : clock - prop.usedAt;
    if (item.action === "ring" && wave >= 0 && wave < .44) {
      ctx.save();
      ctx.globalAlpha = 1 - wave / .44;
      for (const side of [-1, 1]) {
        const extent = 40 + wave * 610;
        polygon(item.color, [x + side * extent, y - 35, x + side * (extent + 9), y - 19, x + side * (extent + 12), y, x + side * (extent + 10), y + 22,
          x + side * extent, y + 35, x + side * (extent + 3), y + 1]);
      }
      ctx.restore();
    }
  }
}

function drawHeldArenaProp(actor) {
  if (!actor.heldProp || actor.life <= 0) return;
  drawArenaProp(actor.heldProp, actor.x + actor.face * 49, ground - actor.y - (actor.guard ? 104 : 132), actor.face * .12, .83);
}

function updateArenaPropHint() {
  const hint = byId("arena-item-hint");
  hint.hidden = !arenaPropsEnabled || state !== "fight";
  if (hint.hidden) return;
  const lines = arenaPropPlayers().flatMap((actor) => {
    const near = nearbyArenaProp(actor);
    const kind = actor.heldProp ?? near?.kind;
    if (!kind) return [];
    const item = arenaPropTypes[kind];
    const key = touchInput ? "Предмет" : bindings(actor.index).labels[9];
    const action = actor.heldProp ? "бросить" : item.action === "ring" ? "позвонить" : item.action === "heal" ? "лечиться" : "подобрать";
    const player = mode === "local" ? "P" + (actor.index + 1) + " · " : "";
    return [player + key + " · " + action + " — " + item.name];
  });
  const fallback = touchInput ? "Подойди к предмету и нажми «Предмет»." : "Подойди к предмету и нажми " + (mode === "local" ? "E или U." : "E.");
  const text = lines.join("  /  ") || fallback;
  if (hint.textContent !== text) hint.textContent = text;
}
