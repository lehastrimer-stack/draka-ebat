"use strict";

const dashArt = [
  { palette: { a: "#68d7e5", b: "#ecfff7", c: "#327887" }, glyph: ["..aaa..", ".ab....", "..abba.", "aaaa.aa", "...aba.", "..aa..."] },
  { palette: { a: "#ffc26b", b: "#fff3c7", c: "#9b4e32" }, glyph: [".bbb...", "baabab.", "caaacbc", "caaac.c", "caaacc.", ".ccc..."] },
  { palette: { a: "#f49ac5", b: "#fff1c8", c: "#9553c9" }, glyph: ["..abc.", "..a.ac", "..a...", ".ba...", "baa...", ".a...."] },
  { palette: { a: "#b67fea", b: "#f6bad9", c: "#723a5f" }, glyph: ["..bb..", ".c..c.", "caaaac", "cababc", "cbbacc", ".cccc."] },
  { palette: { a: "#ffa955", b: "#ffe39a", c: "#9c4a31", g: "#9abd55" }, glyph: ["..bbbb..", ".baaaab.", "aaaaaaaa", "gggggggg", "cccccccc", ".baaaab."] },
  { palette: { a: "#ffca73", b: "#fff2b0", c: "#a95b37" }, glyph: ["....bb", "...bab", "...ab.", "..ac..", ".ac...", "ac...."] },
  { palette: { a: "#ba82fb", b: "#ffe2ff", c: "#704ba2" }, glyph: ["...b...", "...a.b.", ".b.a.a.", ".a.a.a.", "bababab", "ccccccc"] },
  { palette: { a: "#a6d9fc", b: "#ecf9ff", c: "#415d80" }, glyph: [".bbbb.", "bacacb", "bcaacb", "bacacb", "bcaacb", ".bbbb."] },
  { palette: { a: "#ff9cca", b: "#fff4eb", c: "#b665a7" }, glyph: ["...b..", "..bb..", ".bba..", "babac.", "baaac.", ".ccc.."] },
  { palette: { a: "#ffa639", b: "#ffea96", c: "#833825" }, glyph: ["..bbbb.", ".baaabc", "baaabac", ".bbbaac", ".aaacc.", "..cc..."] },
];

function spawnDashEffect(actor, direction) {
  const duration = .37;
  effects.push({ kind: "dash-style", id: actor.id, x: actor.x, y: ground - 8,
    face: direction, duration, life: duration });
  burst(actor.x - direction * 24, ground - 6, dashArt[actor.id].palette.a, 9, 126);
}

function drawDashEffect({ id, x, y, face, duration, life }) {
  const { palette, glyph } = dashArt[id];
  const age = 1 - life / duration;
  const fighterHeight = fighters[id].height;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(face, 1);
  for (let i = 0; i < 5; i++) {
    const tail = -19 - 22 * i - age * 65;
    const height = -6 - fighterHeight * i * .184;
    ctx.globalAlpha = (1 - age) * (.78 - .09 * i);
    polygon(i % 2 ? palette.c : palette.a, [tail - 32, height, tail + 46 + age * 40, height - 4,
      tail + 25, height + 3, tail - 6, height + 5]);
    ctx.fillStyle = palette.b;
    ctx.fillRect(tail + 8, height - 7, 17 + i * 5, 2);
  }
  for (let i = 0; i < 5; i++) {
    ctx.globalAlpha = (1 - age) * (.91 - .084 * i);
    const lift = age * (17 + i * 9);
    const height = -24 - fighterHeight * i * .169 - lift;
    pixelGlyph(glyph, palette, 8 - i * 24 - age * 43, height, 3.2 - i * .3);
  }
  ctx.restore();
}
