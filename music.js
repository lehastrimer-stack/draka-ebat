"use strict";

const scores = {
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
// Мелодии записаны нотами по шестнадцатым: "." — пауза, "-" — тянуть предыдущую ноту,
// 16 шагов на такт. Аккорды задают бас по тактам.
const drumKits = {
  cellar: { kick: "x..x..x...x..x..", snare: "....x.......x...", hat: "..x...x...x...x." },
  boss: { kick: "x.x.x.x.x.x.x.x.", snare: "....x.......x...", hat: ".x.x.x.x.x.x.x.x" },
};
const tracks = {
  cellar: {
    step: .14, duty: .5, bass: "pulse", drums: "cellar", loop: true, volume: .13,
    chords: ["Em", "Em", "C", "D", "Em", "Em", "C", "B"],
    lead: `E4 . E4 G4 . E4 A4 . E4 . Bb4 A4 . G4 . .
           E4 . E4 G4 . E4 B4 . A4 G4 . E4 . D4 E4 .
           C5 . . B4 . G4 . E4 G4 . C5 . B4 . G4 .
           D5 - - . C5 B4 A4 . F#4 . A4 . D5 - - .
           E5 . B4 G4 E5 . B4 G4 F#5 . B4 G4 G5 . F#5 E5
           B4 - - . E5 - - . G5 . F#5 . E5 . D5 .
           C5 . E5 G5 . E5 C5 . B4 . D5 G5 . D5 B4 .
           B4 - D#5 - F#5 - B5 - A5 - F#5 - D#5 - B4 -`,
  },
  boss: {
    step: .12, duty: .5, bass: "pulse", drums: "boss", loop: true, volume: .13,
    chords: ["Bm", "G", "Em", "F#", "Bm", "G", "A", "F#"],
    lead: `B4 - - D5 - - F#5 - - B5 - - A#5 - - -
           B5 - - A5 - - G5 - - F#5 - - G5 - - -
           E5 - - G5 - - B5 - - E6 - - D6 - - -
           C#6 - - - A#5 - - - F#5 - - - C#5 - - -
           F#5 F#5 . F#5 . D5 . B4 F#5 F#5 . G5 . F#5 . E5
           D5 D5 . D5 . B4 . G4 D5 D5 . E5 . D5 . C#5
           C#5 C#5 . C#5 . E5 . A5 G5 . F#5 . E5 . C#5 .
           F#5 - - - - - - - A#5 - - - C#6 - - -`,
  },
  again: {
    step: .12, duty: .5, bass: "hit", loop: false, tail: 1.4, volume: .15,
    chords: ["Am"],
    lead: "A4 C5 E5 A5 G5 E5 F5 - - . E5 D5 E5 - - -",
  },
  loser: {
    step: .17, duty: .5, bass: "hit", loop: false, tail: 1.4, volume: .15,
    chords: ["A"],
    lead: "E5 . D#5 . D5 . C#5 - - - - - . . . .",
  },
};
const fightTracks = ["cellar", "boss"];
const cueTracks = { roundEnd: "again", matchEnd: "loser" };
const scoreBuffers = new Map();
let activeScore;
let activeCue;
let scoreHushed = false;

function synthTrack(name) {
  const track = tracks[name];
  const letters = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const pitchClass = (text) => letters[text[0]] + (text[1] === "#" ? 1 : text[1] === "b" ? -1 : 0);
  const steps = track.lead.trim().split(/\s+/);
  const sampleRate = 22050;
  const loopLength = steps.length * track.step;
  const sampleCount = Math.round((loopLength + (track.loop ? 0 : track.tail)) * sampleRate);
  const buffer = audio.createBuffer(1, sampleCount, sampleRate);
  const data = buffer.getChannelData(0);
  const add = (time, duration, waveform) => {
    const offset = Math.round(time * sampleRate);
    const samples = Math.round(duration * sampleRate);
    for (let i = 0; i < samples; i++) {
      let index = offset + i;
      if (index >= sampleCount) {
        if (!track.loop) break;
        index -= sampleCount;
      }
      data[index] += waveform(i / sampleRate);
    }
  };
  const hertz = (pitch) => 440 * 2 ** ((pitch - 69) / 12);
  const triangle = (phase) => 1 - 4 * Math.abs(phase - .5);
  steps.forEach((token, i) => {
    if (token === "." || token === "-") return;
    let end = i + 1;
    while (steps[end] === "-") end++;
    const length = end - i;
    const pitch = hertz(pitchClass(token) + (Number(token.at(-1)) + 1) * 12);
    const duration = length * track.step * .92;
    add(i * track.step, duration, (t) => {
      const vibrato = length > 3 ? .05 * Math.min(1, t / .3) * Math.sin(2 * Math.PI * 5.5 * t) : 0;
      const phase = (t * pitch + vibrato) % 1;
      const wave = phase < track.duty ? 1 - track.duty : -track.duty;
      return wave * .34 * (.72 + .28 * Math.exp(-t * 7)) * Math.min(1, t / .004, (duration - t) / .02);
    });
  });
  let noise = 38164;
  const noiseSample = () => (noise = (noise * 1664525 + 1013904223) >>> 0) > 2147483648 ? 1 : -1;
  const kit = drumKits[track.drums];
  const bars = steps.length / 16;
  for (let i = 0; i < steps.length; i++) {
    const bar = Math.floor(i / 16);
    const [, rootName] = /^([A-G][#b]?)m?$/.exec(track.chords[bar % track.chords.length]);
    const root = 36 + pitchClass(rootName);
    const bassRoot = root > 45 ? root - 12 : root;
    const at = i * track.step;
    const bass = (pitch, duration, loudness) => {
      const hz = hertz(pitch);
      add(at, duration, (t) => triangle((t * hz) % 1) * loudness * Math.min(1, t / .004, (duration - t) / .02));
    };
    if (track.bass === "pulse") bass(bassRoot, track.step * .7, .42);
    if (track.bass === "hit" && i === 0) bass(bassRoot, loopLength + track.tail * .7, .45);
    if (!kit) continue;
    const beat = i % 16;
    const fill = bar === bars - 1 && beat >= 12;
    if (kit.kick[beat] === "x") {
      add(at, .14, (t) => Math.sin(2 * Math.PI * (47 * t + 6 * (1 - Math.exp(-34 * t)))) * .32 * Math.exp(-t * 26));
    }
    if (kit.snare[beat] === "x" || fill) add(at, .11, (t) => noiseSample() * .17 * Math.exp(-t * 32));
    else if (kit.hat[beat] === "x") add(at, .04, (t) => noiseSample() * .05 * Math.exp(-t * 90));
  }
  let peak = 0;
  for (let i = 0; i < sampleCount; i++) peak = Math.max(peak, Math.abs(data[i]));
  if (peak) for (let i = 0; i < sampleCount; i++) data[i] *= .9 / peak;
  scoreBuffers.set(name, buffer);
  return buffer;
}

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
  const hush = game && (state === "paused" || state === "slot" || (state === "fatality" && fatality?.hero === 6));
  if (hush) {
    if (activeScore && !scoreHushed) activeScore.gain.gain.setTargetAtTime(0, audio.currentTime, .036);
    scoreHushed = true;
    return;
  }
  const cue = game ? ({ fight: "fight", fatality: "fatality", victory: "victory", kings: "victory", roundEnd: "roundEnd", matchEnd: "matchEnd" })[state] : undefined;
  if (cue === activeCue) {
    if (scoreHushed && activeScore) activeScore.gain.gain.setTargetAtTime(activeScore.volume, audio.currentTime, .055);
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
  // В каждом раунде музыка боя выбирается заново случайным образом.
  const name = cue === "fight" ? fightTracks[Math.floor(Math.random() * fightTracks.length)] : cueTracks[cue] ?? cue;
  const score = tracks[name] ?? scores[name];
  const source = audio.createBufferSource();
  const gain = audio.createGain();
  source.buffer = scoreBuffers.get(name) ?? (tracks[name] ? synthTrack(name) : synthScore(name));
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
  activeScore = { source, gain, name, volume: score.volume };
}
