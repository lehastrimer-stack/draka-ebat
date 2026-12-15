"use strict";

const defeatSprites = ["bashik-lipstick", "goshan-cry", "goshan-sleep", "mipsh-phone", "abdullin-angry", "igor-sit", "artem-broken", "lekha-knees", "lekha-kneel-drop"].map((pose) => {
  const image = new Image();
  image.src = "assets/defeat-" + pose + ".png";
  return image;
});
const cucumberMove = { kind: "cucumber", damage: 8, push: 180, color: "#b2e577" };
const carPassiveMove = { kind: "lada", damage: 24, push: 625, stun: .25, color: "#d8edf8" };
const ladaScale = 1.46;
const ladaHalfWidth = 181 * ladaScale;
const ladaEntry = ladaHalfWidth + 40;
const ladaSpeed = 1510;
const defeatHeights = [267, 214, 119, 158, 304, 177, 283, 179, 220];
let defeat;
let slotSpin;
let passiveEvents;
let chipNoise;

function resetRoundEffects() {
  defeat = null;
  slotSpin = null;
  passiveEvents = [];
}

function arcadeVocal(notes, step = .105) {
  notes.forEach((note, i) => tone(note, note * .72, step * .9, "square", .055, i * step));
}

function noiseHit(duration, volume, frequency, delay = 0) {
  if (onlineSession?.role === "host" && onlineSession.active && onlineSession.sounds.length < 24) {
    onlineSession.sounds.push(["noise", duration, volume, frequency, delay]);
  }
  if (screenView !== "game" || !enabledSound || !audio || audio.state !== "running") return;
  if (!chipNoise) {
    chipNoise = audio.createBuffer(1, Math.ceil(audio.sampleRate * .19), audio.sampleRate);
    const data = chipNoise.getChannelData(0);
    let bits = 97;
    for (let i = 0; i < data.length; i++) {
      if (i % 5 === 0) bits = ((bits << 1) ^ ((bits & 64) ? 9 : 0)) & 127;
      data[i] = bits & 1 ? .7 : -.7;
    }
  }
  const start = audio.currentTime + delay;
  const sample = audio.createBufferSource();
  sample.buffer = chipNoise;
  const filter = audio.createBiquadFilter();
  filter.type = "highpass";
  filter.frequency.value = frequency;
  const gain = audio.createGain();
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(.001, start + duration);
  sample.connect(filter).connect(gain).connect(audioOutput);
  sample.start(start);
  sample.stop(start + duration);
}

function rapBeat() {
  const step = .135;
  const melody = [261.63, 0, 311.13, 233.08, 0, 196, 233.08, 0, 261.63, 0, 392, 311.13, 0, 233.08, 196, 0];
  for (let i = 0; i < melody.length; i++) {
    const delay = i * step;
    if (i % 4 === 0 || i === 6 || i === 11) tone(126, 40, .15, "sine", .22, delay);
    if (i === 4 || i === 12) noiseHit(.12, .15, 720, delay);
    if (i % 2 === 0 || i === 13 || i === 15) noiseHit(.055, .061, 2400, delay);
    if (i % 4 === 0 || i === 10) {
      const bass = i < 8 ? 65.41 : 58.27;
      tone(bass, bass * .99, .24, "triangle", .143, delay);
    }
    if (melody[i]) tone(melody[i], melody[i] * .992, .105, i % 2 ? "square" : "triangle", .063, delay);
  }
}

function startDefeat(loser, overlay) {
  const pose = loser.id === 1 ? (Math.random() < .5 ? 1 : 2) : [0, 1, 3, 4, 5, 6, 7, 9, 10][loser.id];
  defeat = { loser, pose, t: 0, overlay };
  ui.overlay.hidden = true;
  projectiles = [];
  effects = effects.filter(({ kind }) => kind !== "bigerek" && kind !== "beat-salad" && kind !== "lekha-flash");
  passiveEvents = [];
  for (const actor of team) {
    actor.action = actor.flight = actor.slide = null;
    actor.guard = false;
    actor.hurt = actor.flash = actor.walking = actor.lineTime = actor.y = 0;
  }
  clearKeys();
}

function defeatPose(actor) {
  if (actor.id === 9 || defeat?.loser !== actor) return null;
  const { pose, t } = defeat;
  if (pose === 10) return vanekDefeatPose(t);
  if (pose === 9) return { image: alexnetFall[t < .35 ? 0 : 1], size: [.45, t < .35 ? 211 : 166], tilt: 0 };
  const frame = pose === 7 && t < .32 ? 8 : pose;
  return {
    image: defeatSprites[frame], size: [.5, defeatHeights[frame]],
    tilt: pose === 2 ? Math.sin(t * 3.5) * .013 : pose === 4 ? Math.sin(t * 15) * .018 : Math.sin(t * 5) * .024,
  };
}

function updateDefeat(dt) {
  const { loser, pose, overlay } = defeat;
  const previous = defeat.t;
  const t = defeat.t = Math.min(7, previous + dt);
  const crossed = (cue) => previous < cue && t >= cue;
  loser.lineTime = Math.max(0, loser.lineTime - dt);
  if (crossed(1.82)) showOverlay(overlay.kicker, overlay.title, overlay.action);
  if (pose === 0 && (crossed(.27) || crossed(.98) || crossed(1.44))) arcadeVocal([323, 688, 215], .075);
  if (pose === 1 && (crossed(.24) || crossed(1.19))) arcadeVocal([286, 260, 184, 159], .11);
  if (pose === 2 && [.38, 1.55, 2.74, 3.96, 5.19].some(crossed)) {
    tone(81, 43, .32, "sawtooth", .063);
    tone(47, 77, .23, "triangle", .09, .40);
  }
  if (pose === 3 && crossed(.60)) {
    say(loser, "… ♡ · %? ♥ … ✦");
    loser.lineTime = 3.2;
    arcadeVocal([740, 988, 1175], .10);
  }
  if (pose === 3 && crossed(1.33)) loser.line = "♥ … #@? · ♡ ♡ …";
  if (pose === 4 && crossed(.53)) {
    say(loser, "Нахуй я с вами играю…");
    loser.lineTime = 2.6;
    tone(194, 66, .32, "triangle", .14);
    arcadeVocal([277, 318, 243, 181, 266, 151], .081);
  }
  if (pose === 4 && [.64, .89, 1.13, 1.41, 1.71].some(crossed)) {
    burst(loser.x + loser.face * 33, ground - 260, "#f76b62", 9, 232);
  }
  if (pose === 6 && [.28, .71, 1.22].some(crossed)) {
    tone(121, 71, .18, "square", .056);
    burst(loser.x + loser.face * 32, ground - 200, "#ff6d66", 12, 163);
  }
  if (pose === 7 && crossed(.32)) {
    tone(121, 44, .17, "triangle", .14);
    burst(loser.x, ground - 8, "#cbb5a7", 11, 112);
  }
  if (pose === 7 && crossed(.43)) {
    say(loser, "Да ёбаный метроном!");
    loser.lineTime = 2.8;
    arcadeVocal([280, 290, 632, 221, 175], .072);
  }
}

function updatePassives(dt) {
  for (const actor of team) {
    if (actor.life <= 0) continue;
    const enemy = enemyOf(actor);
    const passive = actor.passive;
    if (actor.id === 3) {
      passive.timer -= dt;
      if (passive.timer <= 0) {
        passive.timer = rand(6.7, 10.2);
        const face = enemy.x > arenaWidth / 2 ? 1 : -1;
        const x = enemy.x - face * 475;
        projectiles.push({
          actor, target: enemy, move: cucumberMove, face, x, y: ground - 172, t: 0,
          life: .76, speed: 805, delay: 0, radius: 25, vy: -106, item: lootItems[1],
        });
        burst(x, ground - 172, "#ade772", 13, 109);
      }
    } else if (actor.id === 7 || actor.id === 8 || actor.id === 9) {
      continue;
    } else if (actor.id === 6) {
      updateLekhaPassive(actor);
    } else if (actor.id === 2) {
      updateGuardAura(actor, enemy, dt);
    } else if (!passive.used && actor.life <= 23) {
      passive.used = true;
      if (actor.id === 1) {
        slotSpin = { actor, t: 0, heal: Math.random() < .5, lastTick: -1 };
        state = "slot";
        ui["fight-call"].textContent = "";
        clearKeys();
        syncControls();
        break;
      }
      const face = actor.id === 0 && enemy.x > arenaWidth / 2 ? 1 : actor.id === 0 ? -1 : actor.face;
      const x = actor.id === 0 ? (face > 0 ? -ladaEntry : arenaWidth + ladaEntry) : clamp(actor.x - face * 178, 45, arenaWidth - 45);
      const type = actor.id === 0 ? "lada" : actor.id === 5 ? "artem-steam" : "alena";
      passiveEvents.push({ type, actor, enemy, face, x: type === "artem-steam" ? actor.x : x, t: 0, hit: false });
    }
  }
  if (state !== "fight") return;
  for (const event of passiveEvents) {
    const { type, actor, enemy, face } = event;
    const previous = event.t;
    event.t += dt;
    if (type === "lada") {
      if (previous === 0) {
        tone(74, 145, .72, "sawtooth", .065);
        arcadeVocal([512, 512], .17);
      }
      const x = ladaX(event);
      const oldX = ladaX(event, previous);
      if (!event.hit && (enemy.x - oldX) * face >= -ladaHalfWidth &&
          (enemy.x - x) * face <= ladaHalfWidth && enemy.y < 103 * ladaScale) {
        event.hit = true;
        applyHit(actor, enemy, carPassiveMove, face);
      }
    } else if (type === "artem-steam") {
      if (previous === 0) {
        tone(263, 57, .41, "sawtooth", .075);
        burst(event.x, ground - 112, "#dfd667", 39, 265);
      }
      if (!event.hit && event.t >= .25 && Math.abs(enemy.x - event.x) < 430 && enemy.y < 165 && enemy.life > 0) {
        event.hit = true;
        const pushFace = Math.sign(enemy.x - event.x) || face;
        applyHit(actor, enemy, { kind: "artem-steam", damage: 4, poison: 4.5, push: 470, color: "#e5d76b" }, pushFace);
      }
    } else if (type === "alena") {
      if (previous === 0) tone(2050, 1570, .23, "sine", .24);
      if (!event.hit && event.t >= .65) {
        event.hit = true;
        enemy.guard = false;
        enemy.action = null;
        enemy.flight = null;
        enemy.stun = Math.max(enemy.stun, 1.58);
        burst(enemy.x, ground - fighters[enemy.id].height, "#f7b2fc", 22, 185);
        arcadeVocal([660, 760, 425, 317], .085);
        say(enemy, "А?..");
      }
    }
  }
  passiveEvents = passiveEvents.filter(({ t, type }) => t < (type === "lada" ? (arenaWidth + 2 * ladaEntry) / ladaSpeed :
    type === "alena" ? 1.77 : type === "artem-steam" ? .88 : .48));
  if (team.some((actor) => actor.life <= 0)) finishRound();
}

function updateGuardAura(actor, enemy, dt) {
  const passive = actor.passive;
  if (actor.guard) passive.charge = Math.min(1, passive.charge + dt / .95);
  else if (passive.held) {
    if (passive.charge > .02) {
      const strength = passive.charge;
      const face = Math.sign(enemy.x - actor.x) || actor.face;
      passiveEvents.push({ type: "aura", actor, x: actor.x, t: 0, strength });
      if (Math.abs(enemy.x - actor.x) < 180 + strength * 194 && Math.abs(enemy.y - actor.y) < 147) {
        enemy.vx = face * (220 + strength * 540);
        enemy.hurt = Math.max(enemy.hurt, .25);
        enemy.action = null;
        burst(enemy.x, ground - enemy.y - 143, "#a9f6b0", 22, 220);
      }
      tone(430, 74, .29, "triangle", .13);
    }
    passive.charge = 0;
  }
  passive.held = actor.guard;
}

function updateSlot(dt) {
  const spin = slotSpin;
  spin.t += dt;
  const tick = Math.floor(spin.t * 12);
  if (tick !== spin.lastTick && spin.t < 1.25) {
    spin.lastTick = tick;
    tone(320 + tick * 20, 200 + tick * 18, .05, "square", .062);
  }
  if (spin.t < 1.82) return;
  slotSpin = null;
  state = "fight";
  if (!spin.heal) {
    const enemy = enemyOf(spin.actor);
    const face = Math.sign(enemy.x - spin.actor.x) || spin.actor.face;
    enemy.vx = face * 780;
    enemy.hurt = Math.max(enemy.hurt, .25);
    enemy.action = null;
    enemy.flight = null;
    enemy.slide = null;
    burst(enemy.x, ground - enemy.y - 115, "#fdb27f", 28, 284);
    tone(202, 44, .25, "triangle", .17);
    shake = Math.max(shake, 11);
    syncControls();
    updateHud();
    return;
  }
  spin.actor.life = Math.min(100, spin.actor.life + 24);
  say(spin.actor, "+24 HP");
  arcadeVocal([392, 523, 784], .11);
  burst(spin.actor.x, ground - 115, "#9dff83", 27, 247);
  syncControls();
  updateHud();
}

function drawSlotMachine() {
  if (!slotSpin) return;
  const { t, heal } = slotSpin;
  const settled = t > 1.22;
  ctx.save();
  ctx.fillStyle = "#0e1114b0";
  ctx.fillRect(0, 0, viewWidth, viewHeight);
  ctx.fillStyle = "#100e19";
  ctx.fillRect(416, 143, 368, 216);
  ctx.strokeStyle = "#ffc374";
  ctx.lineWidth = 6;
  ctx.strokeRect(416, 143, 368, 216);
  ctx.textAlign = "center";
  ctx.font = '19px "Squad Pixel OT", monospace';
  ctx.fillStyle = "#ffda80";
  ctx.fillText("СЛОТ ГОШАНА", 600, 187);
  const signs = ["♥", "7", "★", "×"];
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = "#4c3952";
    ctx.fillRect(455 + i * 101, 207, 87, 76);
    ctx.fillStyle = settled && heal ? "#a4ef80" : "#ffd3a0";
    ctx.font = '33px "Squad Pixel OT", "Segoe UI Symbol", sans-serif';
    ctx.fillText(settled ? (heal ? "♥" : "×") : signs[(Math.floor(t * 14) + i * 3) % 4], 499 + i * 101, 264);
  }
  ctx.fillStyle = settled && !heal ? "#ff777a" : "#dddec6";
  ctx.font = '16px "Squad Pixel OT", monospace';
  ctx.fillText(settled ? (heal ? "+24 HP" : "ОТТАЛКИВАНИЕ") : "КРУТИТСЯ…", 600, 328);
  ctx.restore();
}

function ladaX(event, t = event.t) {
  return event.x + event.face * t * ladaSpeed;
}

function drawLada(x, face) {
  ctx.save();
  ctx.translate(x, ground - 25 * ladaScale);
  ctx.scale(face * ladaScale, ladaScale);
  polygon("#fff0b230", [152, -62, 343, -102, 343, 10, 155, -35]);
  polygon("#11161e", [-181, -11, -177, -66, -102, -75, -74, -117, 51, -117, 111, -73, 163, -67, 181, -44, 178, 0, -173, 0]);
  polygon("#4f6672", [-171, -53, -101, -68, -70, -112, 52, -112, 112, -68, 160, -61, 169, -55, 77, -57, -168, -45]);
  polygon("#27333d", [-86, -73, -64, -103, -17, -103, -17, -74, 4, -74, 4, -103, 49, -103, 91, -73]);
  ctx.fillStyle = "#f5e6a4";
  ctx.fillRect(156, -52, 23, 12);
  ctx.fillStyle = "#ff7971";
  ctx.fillRect(-176, -52, 19, 10);
  ctx.fillStyle = "#59636a";
  ctx.fillRect(-159, -13, 320, 7);
  for (const wx of [-109, 111]) {
    ctx.beginPath(); ctx.arc(wx, -1, 30, 0, Math.PI * 2);
    ctx.fillStyle = "#12171e"; ctx.fill();
    ctx.beginPath(); ctx.arc(wx, -1, 16, 0, Math.PI * 2);
    ctx.fillStyle = "#8c9295"; ctx.fill();
  }
  ctx.restore();
}

function drawRoundEffects() {
  for (const actor of team) {
    if (!actor.guard || !actor.passive.charge) continue;
    const strength = actor.passive.charge;
    ctx.save();
    ctx.globalAlpha = .35 + strength * .60;
    for (let i = 0; i < 7; i++) {
      const orbit = i * .897 + clock * 4;
      glint(actor.x + Math.cos(orbit) * (67 + strength * 55), ground - 135 + Math.sin(orbit) * 112, 7 + strength * 11, "#8bfbb0");
    }
    ctx.restore();
  }
  for (const event of passiveEvents) {
    const { t, type, actor, x, face } = event;
    if (type === "lada") {
      drawLada(ladaX(event), face);
    } else if (type === "alena") {
      const step = smooth(progress(t, 0, .54));
      const guestX = clamp(mix(x - face * 240, x, step), 45, arenaWidth - 45);
      const alpha = 1 - progress(t, 1.32, 1.77);
      const image = extraPoses["alena-retro-shout"];
      if (image.complete && image.naturalWidth) paintFinisherSprite(image, image, { x: guestX, y: ground, height: 233, face, alpha });
      if (event.hit) {
        for (let i = 0; i < 3; i++) {
          const age = Math.max(0, t - .65);
          const gx = guestX + face * (84 + i * 28 + age * 270);
          glint(gx, ground - 169 + (i - 1) * 22, (25 + i * 4) * alpha, "#eeb0fa");
        }
      }
    } else if (type === "artem-steam") {
      ctx.save();
      const fade = 1 - t / .88;
      ctx.globalAlpha = Math.min(1, fade * 1.5);
      for (let i = 0; i < 32; i++) {
        const drift = ((i * .618034) % 1) * (67 + t * 315);
        const px = x + (i % 2 ? -1 : 1) * drift;
        const py = ground - 93 - t * (61 + i % 8 * 18) + Math.sin(i * 6.3) * 55;
        polygon(["#c9bf55", "#aaa046", "#e7d36c", "#e3d794"][i % 4],
          [px - 14, py - 4, px - 7, py - 12, px + 9, py - 12, px + 18, py - 4, px + 18, py + 8, px - 10, py + 8]);
      }
      ctx.restore();
    } else {
      const p = progress(t, 0, .48);
      ctx.save();
      ctx.globalAlpha = 1 - p;
      ctx.beginPath();
      ctx.ellipse(x, ground - actor.y - 123, 69 + p * (102 + event.strength * 145), 91 + p * 34, 0, 0, Math.PI * 2);
      ctx.lineWidth = 7 - p * 4;
      ctx.strokeStyle = "#9effa3";
      ctx.stroke();
      ctx.restore();
    }
  }
  if (defeat?.pose === 6) {
    ctx.save();
    ctx.textAlign = "center";
    ctx.font = '23px "Squad Pixel OT", monospace';
    const symbols = ["#", "$", "!", "*"];
    for (let i = 0; i < symbols.length; i++) {
      const phase = (defeat.t * .71 + i * .24) % 1;
      ctx.fillStyle = i % 2 ? "#ffaaa4" : "#f34657";
      ctx.globalAlpha = Math.min(1, (1 - phase) * 2);
      ctx.fillText(symbols[i], defeat.loser.x + (i - 1.5) * 49, ground - 256 - phase * 101);
    }
    ctx.restore();
  }
  if (defeat?.pose !== 2) return;
  const y = ground - defeatHeights[2] - 13;
  ctx.save();
  ctx.fillStyle = "#bcd2ef";
  ctx.font = '19px "Squad Pixel OT", monospace';
  for (let i = 0; i < 3; i++) {
    const drift = (clock * .44 + i / 3) % 1;
    ctx.globalAlpha = 1 - drift;
    ctx.fillText("Z", defeat.loser.x + defeat.loser.face * (39 + drift * 61), y - drift * 84);
  }
  ctx.restore();
}
