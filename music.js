"use strict";

const scores = {
  fight: {
    step: .145, loop: true, volume: .125,
    lead: [69, 0, 72, 76, 0, 74, 72, 0, 67, 69, 0, 72, 74, 0, 71, 0,
      69, 0, 76, 79, 0, 76, 74, 0, 72, 69, 0, 67, 71, 72, 0, 64],
    bass: [45, 45, 43, 43, 41, 41, 43, 40],
    accent: [57, 57, 55, 55, 53, 53, 55, 52],
  },
  victory: {
    step: .123, loop: false, volume: .15,
    lead: [72, 76, 79, 84, 0, 81, 79, 0, 76, 79, 84, 88, 0, 0, 0, 0],
    bass: [48, 53, 55, 48],
    accent: [64, 69, 67, 72],
  },
  fatality: {
    step: .188, loop: true, volume: .14,
    lead: [51, 0, 63, 54, 0, 51, 58, 0, 48, 0, 60, 53, 0, 49, 56, 0,
      51, 0, 66, 63, 58, 0, 54, 0, 49, 0, 61, 58, 52, 0, 48, 0],
    bass: [39, 39, 36, 37, 39, 42, 37, 36],
    accent: [51, 54, 48, 52, 51, 54, 49, 47],
  },
};
const scoreBuffers = new Map();
let activeScore;
let activeCue;
let scoreHushed = false;

function synthScore(name) {
  const score = scores[name];
  const sampleRate = 22050;
  const sampleCount = Math.round(score.lead.length * score.step * sampleRate);
  const buffer = audio.createBuffer(1, sampleCount, sampleRate);
  const data = buffer.getChannelData(0);
  const add = (time, duration, waveform) => {
    const offset = Math.round(time * sampleRate);
    const samples = Math.min(sampleCount - offset, Math.round(duration * sampleRate));
    for (let i = 0; i < samples; i++) data[offset + i] += waveform(i / sampleRate);
  };
  const note = (beat, pitch, body, loudness, square) => {
    if (!pitch) return;
    const pitchHz = 440 * 2 ** ((pitch - 69) / 12);
    add(beat, body, (t) => {
      const period = (t * pitchHz) % 1;
      const wave = square ? (period < .30 ? .70 : -.30) : 1 - 4 * Math.abs(period - .5);
      return wave * loudness * Math.min(1, t / .005, (body - t) / .026);
    });
  };
  let noise = 38164;
  score.lead.forEach((pitch, i) => {
    const beat = i * score.step;
    const bar = Math.floor(i / 4);
    const lastVictoryNote = name === "victory" && i === 11;
    note(beat, pitch, score.step * (lastVictoryNote ? 3.8 : .8), .43, true);
    if (i % 4 === 0) note(beat, score.bass[bar], score.step * 2.72, .35, false);
    if (i % 4 === 2 || lastVictoryNote) note(beat, score.accent[bar], score.step * (lastVictoryNote ? 3.2 : .95), .125, true);
    if (i % 4 === 0 || (name === "fight" && i % 8 === 6)) {
      add(beat, .13, (t) => Math.sin(2 * Math.PI * (47 * t + 6 * (1 - Math.exp(-34 * t)))) * .23 * Math.exp(-t * 29));
    }
    if (name !== "victory" && i % 2 === 0) {
      const snare = i % 8 === 4;
      add(beat, snare ? .103 : .043, (t) => {
        noise = (noise * 1664525 + 1013904223) >>> 0;
        return (noise > 2147483648 ? 1 : -1) * (snare ? .16 : .062) * Math.exp(-t * (snare ? 35 : 80));
      });
    }
  });
  scoreBuffers.set(name, buffer);
  return buffer;
}

function updateGameMusic() {
  if (!audio || audio.state !== "running") return;
  const game = screenView === "game";
  const hush = game && (state === "paused" || state === "slot");
  if (hush && activeScore) {
    if (!scoreHushed) activeScore.gain.gain.setTargetAtTime(0, audio.currentTime, .036);
    scoreHushed = true;
    return;
  }
  const cue = game ? ({ fight: "fight", fatality: "fatality", victory: "victory", roundEnd: "victory", matchEnd: "victory" })[state] : undefined;
  if (cue === activeCue) {
    if (scoreHushed && activeScore) activeScore.gain.gain.setTargetAtTime(scores[cue].volume, audio.currentTime, .055);
    scoreHushed = false;
    return;
  }
  if (activeScore) {
    activeScore.gain.gain.setTargetAtTime(0, audio.currentTime, .025);
    activeScore.source.stop(audio.currentTime + .13);
    activeScore = null;
  }
  scoreHushed = false;
  activeCue = cue;
  if (!cue) return;
  const score = scores[cue];
  const source = audio.createBufferSource();
  const gain = audio.createGain();
  source.buffer = scoreBuffers.get(cue) ?? synthScore(cue);
  source.loop = score.loop;
  gain.gain.value = 0;
  source.connect(gain).connect(audioOutput);
  gain.gain.setTargetAtTime(score.volume, audio.currentTime, .055);
  source.start();
  source.addEventListener("ended", () => {
    source.disconnect();
    gain.disconnect();
    if (activeScore?.source === source) activeScore = null;
  }, { once: true });
  activeScore = { source, gain };
}
