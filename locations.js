"use strict";

const arenas = [
  { name: "Подвал", file: "arena-retro.png", props: ["tire", "can", "crate", "bell", "can"] },
  { name: "Дача баширова", file: "arena-dacha.png", props: ["crate", "jar", "medkit", "crate", "bell"], wall: ["#302725", "#554033", "#8b6651", "#72573f"] },
  { name: "Забегаловка", file: "arena-university.png", props: ["cone", "crate", "can", "medkit", "cone"], menuDemo: false, floorLine: 258 / 417, backdropScale: 1 / .42, wall: ["#3a4750", "#647785", "#a4b7c0", "#8298a7"], spectatorWindow: true },
  { name: "Лицей 1", file: "arena-lyceum.png", props: ["ball", "cone", "bell", "ball", "medkit"], menuDemo: false, floorLine: 267 / 417, backdropScale: 1 / .39, wall: ["#443845", "#73636d", "#b8a594", "#927c70"] },
  { name: "Зига", file: "arena-village.png", props: ["jar", "cabbage", "bell", "tire", "crate"], wall: ["#332522", "#684d37", "#a8865c", "#8a6c4a"] },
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

function drawArena(requestedIndex) {
  const requested = arenaImages[requestedIndex];
  const index = requested.complete && requested.naturalWidth ? requestedIndex : 0;
  const image = arenaImages[index];
  if (!image.complete || !image.naturalWidth) return;
  const { floorLine = 860 / 1082 } = arenas[index];
  const backdropHeight = 1082 * arenaWidth / baseArenaWidth;
  paintArenaBackdrop(ctx, index, 0, Math.round(ground - floorLine * backdropHeight), arenaWidth, backdropHeight,
    state === "demo" ? [] : lineup);
}
