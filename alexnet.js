"use strict";

const alexnetRollTime = .68;
const alexnetFinisher = { fall: .84, land: 1.27, end: 5.3 };
const alexnetFall = ["tipping", "floor"].map((pose) => {
  const image = new Image();
  image.src = "assets/alexnet-fatality-" + pose + ".png?v=23";
  return image;
});

function castAlexnetMove(actor, { move, face }) {
  if (move.kind === "chair-ram") {
    actor.action = null;
    actor.y = actor.vy = actor.vx = 0;
    actor.flight = { t: 0, x: actor.x, face, move, hit: false };
    tone(113, 236, .49, "triangle", .10);
    noiseHit(.12, .05, 490);
    return true;
  }
  if (move.kind === "alex-yell") {
    say(actor, "ЭЭААА… Ы-Ы-Ы!");
    arcadeVocal([408, 523, 577, 321], .081);
    noiseHit(.11, .047, 1050, .06);
    return true;
  }
  if (move.kind !== "alex-wheeze") return false;
  say(actor, "хх… кх… шш…");
  noiseHit(.17, .024, 1150);
  noiseHit(.13, .021, 840, .13);
  tone(109, 71, .24, "triangle", .026);
  return true;
}

function updateAlexnetRam(actor, target, dt) {
  const flight = actor.flight;
  const oldX = actor.x;
  const previous = flight.t;
  flight.t = Math.min(alexnetRollTime, previous + dt);
  const { t, x, face, move } = flight;
  const reach = 53 + fighters[target.id].hurtWidth;
  const destination = x + face * move.range * (t / alexnetRollTime) ** 1.16;
  actor.x = clamp(destination, wall, arenaWidth - wall);
  actor.walking = 0;
  actor.guard = false;
  if (!flight.hit && target.life > 0 && target.y < 115 &&
      (target.x - oldX) * face >= -reach && (target.x - actor.x) * face <= reach) {
    flight.hit = true;
    applyHit(actor, target, move, face);
    burst(target.x, ground - 84, "#c2f0ff", 19, 278);
  }
  if (Math.floor(previous / .052) !== Math.floor(t / .052)) {
    burst(actor.x - face * 52, ground - 7, "#c5b7a2", 4, 125);
  }
  if (t >= alexnetRollTime || actor.x !== destination) actor.flight = null;
}

function cueAlexnetFatality(crossed, { x, targetX }) {
  if (crossed(alexnetFinisher.fall)) tone(288, 70, .31, "triangle", .15);
  if (crossed(alexnetFinisher.land)) {
    shake = 7;
    burst(x + fatality.face * 61, ground - 14, "#c9bfb3", 21, 174);
    tone(115, 39, .24, "triangle", .17);
    noiseHit(.14, .075, 570);
  }
  if ([1.54, 2.67, 3.91].some(crossed)) arcadeVocal([211, 278, 156, 315, 175], .075);
  if ([1.93, 3.16, 4.46].some(crossed)) {
    arcadeVocal([552, 622, 523, 610], .102);
    burst(targetX, ground - 203, "#ffce98", 8, 118);
  }
}

function drawAlexnetBubble(line, x, y, color) {
  ctx.save();
  ctx.font = '17px "Squad Pixel OT", monospace';
  ctx.textAlign = "center";
  const width = ctx.measureText(line).width + 26;
  ctx.fillStyle = "#271c32";
  ctx.fillRect(x - width / 2 - 3, y - 25, width + 6, 40);
  ctx.fillStyle = color;
  ctx.fillRect(x - width / 2, y - 22, width, 34);
  ctx.fillStyle = "#291d37";
  ctx.fillText(line, x, y + 2);
  ctx.restore();
}

function drawAlexnetFatality({ x, y, targetX, targetY }) {
  const { t, face, loser } = fatality;
  const { fall, land } = alexnetFinisher;
  const fallen = t >= land;
  const tipping = t >= fall && !fallen;
  const heave = fallen ? Math.max(0, Math.sin((t - land) * 7)) : 0;
  const laugh = t >= 1.85 ? Math.sin(t * 18) : 0;
  finisherShadow(x, fallen ? 127 : 97);
  paintFinisherSprite(fallen ? alexnetFall[1] : tipping ? alexnetFall[0] : sprites[7], sprites[7], {
    x: x + face * 11 * heave, y, face, height: fallen ? 165 : tipping ? 211 : fighters[7].height,
    anchor: fallen || tipping ? .45 : .5, tall: 1 + .045 * heave, tilt: -.04 * heave,
  });
  finisherShadow(targetX, 88);
  const height = fighters[loser].height;
  paintFinisherSprite(sprites[loser], sprites[loser], {
    x: targetX, y: targetY, face: -face, height, tall: 1 + laugh * .024, tilt: .063 * laugh,
  });
  if (t >= 1.53) {
    const lines = ["БЛЯ, КОЛЕСО!", "ЧЁ РЖЁШЬ?!", "ДА Ё-МОЁ!"];
    drawAlexnetBubble(lines[t < 2.67 ? 0 : t < 3.91 ? 1 : 2], x, y - 191 - heave * 7, "#b3def4");
  }
  if (t >= 1.9) drawAlexnetBubble("ХА-ХА-ХА!", targetX, targetY - height - 33 - laugh * 4, "#ffdbab");
}
