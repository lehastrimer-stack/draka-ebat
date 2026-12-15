"use strict";

const landingDuration = .15;

// Coordinates in sprite space, normalized to 200 units tall. The waist
// separates the guarded upper body from the tucked legs of the air pose.
const jumpCuts = [
  { hip: 42, waist: 90, knee: 72, cut: 86, width: 146, scale: .76 },
  { hip: 75, waist: 133, knee: 66, cut: 114, width: 134, scale: .88, overlap: 10 },
  { hip: 48, waist: 109, knee: 54, cut: 97, width: 132, overlap: 10, scale: .81 },
  { hip: 66, waist: 103, knee: 75, cut: 102, width: 137, overlap: 9, scale: .74 },
  { hip: 54, waist: 112, knee: 60, cut: 113, width: 136, overlap: 10, scale: .81 },
  { hip: 43, waist: 102, knee: 78, cut: 89, width: 112, scale: .75 },
  { hip: 64, waist: 109, knee: 59, cut: 102, width: 130, overlap: 11, scale: .88 },
  null, // The wheelchair pitches as a single unit.
  { hip: 59, waist: 106, knee: 42, cut: 101, width: 101, scale: .75 },
  { hip: 60, waist: 124, knee: 81, cut: 111, width: 157, overlap: 12, scale: .78 },
];

function animateJump(actor) {
  const h = fighters[actor.id].height;
  const chair = actor.id === 7;
  if (!actor.y) {
    const bend = Math.sin(Math.PI * actor.landing / landingDuration);
    ctx.scale(1 + .035 * bend, 1 - (chair ? .055 : .12) * bend);
    return;
  }
  const rise = clamp(actor.vy / 515, -1, 1);
  const lean = chair ? -.24 * rise - .12 : -.085 * rise + .055 * actor.walking * actor.face;
  ctx.translate(0, -h * .48);
  ctx.rotate(lean);
  ctx.translate(0, h * .48);
}

function drawJumpPose(actor) {
  const id = actor.id;
  const cut = jumpCuts[id];
  if (!cut || actor.y < 32) return false;
  const duo = id === 9;
  const body = duo ? duoSheet : sprites[id];
  const legs = duo ? duoAir : attackSprites[id]["air-punch"];
  if (!body.naturalWidth || !legs.naturalWidth) return false;
  const height = fighters[id].height;
  const rise = reduceMotion.matches ? 0 : clamp(actor.vy / 515, -1, 1);
  const tuck = 1 - rise * rise;
  const scale = height / 200;
  const top = -height + 5 * tuck;
  const rider = hasRider(actor);
  const stage = rider && dimasStage(actor.dimasHits);
  const phase = Math.PI * (1 - rise);
  if (rider) drawSeatedDimas(stage, false, phase, false, 0, -top);

  ctx.save();
  ctx.translate(0, top);
  ctx.scale(scale, scale);
  ctx.save();
  ctx.translate(cut.hip - (duo ? 65 : body.naturalWidth * 100 / body.naturalHeight), cut.waist - (cut.overlap ?? 5));
  ctx.rotate(.31 * rise - .09 * tuck);
  ctx.scale(cut.scale, cut.scale);
  ctx.translate(-cut.knee, -cut.cut);
  ctx.beginPath();
  const left = id === 5 ? 39 : id === 6 ? 21 : 0;
  const right = left + cut.width;
  ctx.moveTo(left, 200);
  if (id === 3) {
    ctx.lineTo(0, 115);
    ctx.lineTo(50, 123);
    ctx.lineTo(45, cut.cut);
  } else ctx.lineTo(left, cut.cut);
  if (id === 2) {
    ctx.lineTo(90, cut.cut);
    ctx.lineTo(right, 123);
  } else if (id === 9) {
    ctx.lineTo(130, cut.cut);
    ctx.lineTo(right, 133);
  } else if (id === 8) {
    ctx.lineTo(85, cut.cut);
    ctx.lineTo(right, 112);
  } else ctx.lineTo(right, cut.cut);
  ctx.lineTo(right, 200);
  ctx.clip();
  if (duo) {
    const [x,y,w,h] = duoAirFrames["air-punch"].rect;
    ctx.drawImage(legs, x,y,w,h, 0,0,200*w/h,200);
  } else ctx.drawImage(legs, 0,0,200*legs.naturalWidth/legs.naturalHeight,200);
  ctx.restore();

  if (duo) {
    const [x,y,w,h] = slavyanFrames[0];
    ctx.drawImage(body, x,y,w,h*cut.waist/200, -100*w/h,0,200*w/h,cut.waist);
  } else {
    const w = 200 * body.naturalWidth / body.naturalHeight;
    ctx.beginPath();
    ctx.rect(-w/2, 0, w, cut.waist);
    if (id === 5) ctx.rect(36, cut.waist, 18, 200 - cut.waist);
    ctx.clip();
    ctx.drawImage(body, -w/2,0,w,200);
  }
  ctx.restore();
  if (rider) drawSeatedDimas(stage, false, phase, true, 0, -top);
  return true;
}
