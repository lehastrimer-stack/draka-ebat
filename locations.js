"use strict";

const arenas = [
  { name: "Подвал", file: "arena-retro.png" },
  { name: "Дача баширова", file: "arena-dacha.png", wall: ["#302725", "#554033", "#8b6651", "#72573f"] },
  { name: "Забегаловка", file: "arena-university.png", menuDemo: false, floorLine: 258 / 417, backdropScale: 1 / .42, wall: ["#3a4750", "#647785", "#a4b7c0", "#8298a7"] },
  { name: "Лицей 1", file: "arena-lyceum.png", menuDemo: false, floorLine: 267 / 417, backdropScale: 1 / .39, wall: ["#443845", "#73636d", "#b8a594", "#927c70"] },
  { name: "Зига", file: "arena-village.png", wall: ["#332522", "#684d37", "#a8865c", "#8a6c4a"] },
];
let selectedArena = 0;
const arenaImages = arenas.map(({ file }) => {
  const image = new Image();
  image.src = "assets/" + file;
  return image;
});

function drawArena(requestedIndex) {
  const requested = arenaImages[requestedIndex];
  const index = requested.complete && requested.naturalWidth ? requestedIndex : 0;
  const image = arenaImages[index];
  if (!image.complete || !image.naturalWidth) return;
  const { floorLine = 860 / 1082 } = arenas[index];
  const backdropHeight = 1082 * arenaWidth / baseArenaWidth;
  ctx.drawImage(image, 0, Math.round(ground - floorLine * backdropHeight), arenaWidth, backdropHeight);
}
