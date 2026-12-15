"use strict";

const arenas = [
  { name: "Подвал", file: "arena-retro.png", props: ["tire", "can", "crate", "bell", "can"] },
  { name: "Дача баширова", file: "arena-dacha.png", props: ["crate", "jar", "medkit", "crate", "bell"], wall: ["#302725", "#554033", "#8b6651", "#72573f"] },
  { name: "Забегаловка", file: "arena-university.png", props: ["cone", "crate", "can", "medkit", "cone"], menuDemo: false, floorLine: 258 / 417, backdropScale: 1 / .42, wall: ["#3a4750", "#647785", "#a4b7c0", "#8298a7"], spectatorWindow: true },
  { name: "Лицей 1", file: "arena-lyceum.png", props: ["ball", "cone", "bell", "ball", "medkit"], menuDemo: false, floorLine: 267 / 417, backdropScale: 1 / .39, wall: ["#443845", "#73636d", "#b8a594", "#927c70"] },
  { name: "Зига", file: "arena-village.png", props: ["jar", "cabbage", "bell", "tire", "crate"], wall: ["#332522", "#684d37", "#a8865c", "#8a6c4a"] },
  { name: "Крыши", file: "arena-roofs.png?v=2", fullResolution: true, lights: drawRoofLights, props: ["crate", "can", "bell", "can", "crate"], wall: ["#11142f", "#343050", "#967699", "#51477d"] },
];
let selectedArena = 0;
const arenaImages = arenas.map(({ file }) => {
  const image = new Image();
  image.src = "assets/" + file;
  return image;
});
const goshanSpectator = new Image();
goshanSpectator.src = "assets/goshan-retro-portrait.png";

function paintArenaBackdrop(surface, index, x, y, width, height, lineup) {
  surface.drawImage(arenaImages[index], x, y, width, height);
  if (!arenas[index].spectatorWindow || lineup.includes(1) || !goshanSpectator.naturalWidth) return;
  surface.save();
  surface.translate(x, y);
  surface.scale(width / 1000, height / 417);
  surface.imageSmoothingEnabled = false;
  surface.fillStyle = "#1c2438";
  surface.fillRect(903, 76, 12, 14);
  surface.drawImage(goshanSpectator, 5, 0, 55, 48, 903, 77, 12, 12);
  surface.restore();
}

// Coordinates follow the original 1140 × 541 pixel grid of the rooftop art.
const roofStars = [
  [344,234], [396,246], [426,231], [438,263], [453,243], [475,258],
  [489,235], [514,246], [542,230], [601,233], [626,244], [642,265],
  [656,236], [666,256], [680,244], [766,237], [789,262], [811,247],
  ...Array.from({ length: 92 }, (_, i) => [12 + i * 173 % 1116, 9 + i * 79 % 185])
    .filter(([x, y]) => y < 93 || (x > 339 && x < 798 && Math.abs(x - 636) > 37))
];

function drawRoofLights(t) {
  ctx.fillStyle = "#fff6ee";
  roofStars.forEach(([x, y], i) => {
    const light = (.5 + .5 * Math.sin(t * (1.7 + i % 7 * .29) + i * 8.3)) ** 3;
    ctx.globalAlpha = .12 + .85 * light;
    ctx.fillRect(x, y, 1, 1);
    if (light > .65 && i % 3 === 0) {
      ctx.globalAlpha = (light - .65) * 1.65;
      ctx.fillRect(x - 1, y, 3, 1);
      ctx.fillRect(x, y - 2, 1, 5);
    }
  });

  const meteor = (t + 7) % 12;
  if (meteor < 1) {
    for (let i = 0; i < 22; i++) {
      const p = meteor - i * .012;
      if (p <= 0) break;
      ctx.globalAlpha = Math.sin(p * Math.PI) * (1 - i / 22);
      ctx.fillRect(Math.round(508 - 80 * p), Math.round(224 + 41 * p), 2, 1);
    }
  }

  // Light the two halves of the school sign separately to keep the tower dark.
  function neon(x, y, w, h, color, power) {
    ctx.globalAlpha = power;
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  ctx.globalCompositeOperation = "lighter";
  const pink = .12 + .09 * Math.sin(t * 3);
  const blue = .13 + .1 * Math.sin(t * 2.2);
  neon(341, 251, 78, 35, "#ff3876", pink);
  neon(655, 279, 40, 28, "#23cfff", blue);
  neon(746, 279, 63, 28, "#23cfff", .26 - blue);

  const glow = .5 + .5 * Math.sin(t * 2.6);
  ctx.globalAlpha = .15 + .35 * glow;
  ctx.strokeStyle = "#ff363e";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(570, 300, 63, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = .2 + .55 * glow;
  ctx.strokeStyle = "#ffae6a";
  ctx.lineWidth = 2;
  ctx.setLineDash([35, 430]);
  ctx.lineDashOffset = -t * 95;
  ctx.beginPath();
  ctx.moveTo(527, 335);
  for (const [x, y] of [[553,248],[560,244],[607,265],[570,293],[624,317],[575,356],[560,244]]) {
    ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function drawArena(requestedIndex) {
  const requested = arenaImages[requestedIndex];
  const index = requested.complete && requested.naturalWidth ? requestedIndex : 0;
  const image = arenaImages[index];
  if (!image.complete || !image.naturalWidth) return;
  const { floorLine = 860 / 1082, lights } = arenas[index];
  const backdropHeight = 1082 * arenaWidth / baseArenaWidth;
  const top = Math.round(ground - floorLine * backdropHeight);
  paintArenaBackdrop(ctx, index, 0, top, arenaWidth, backdropHeight, state === "demo" ? [] : lineup);
  if (lights && !reduceMotion.matches) {
    ctx.save();
    ctx.translate(0, top);
    ctx.scale(arenaWidth / 1140, backdropHeight / 541);
    lights(clock);
    ctx.restore();
  }
}
