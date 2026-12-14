"use strict";

const onlineLobby = document.getElementById("online-lobby");
const onlineCodePrefix = "DS1.";
const onlineRemote = { held: new Set(), pressed: new Set(), dash: new Set() };
const onlineStates = new Set(["ready", "fight", "paused", "roundEnd", "matchEnd", "fatality", "slot"]);
let onlineSession = null;
let onlineStep = "choice";

function resetOnlineInput() {
  for (const keys of Object.values(onlineRemote)) keys.clear();
}

function isOnlineGuest() {
  return onlineSession?.role === "guest" && onlineSession.active;
}

function closeOnline() {
  const session = onlineSession;
  onlineSession = null;
  resetOnlineInput();
  if (!session) return;
  clearTimeout(session.timeout);
  session.channel?.close();
  session.peer.close();
}

function onlineStatus(message) {
  byId("online-status").textContent = message;
}

function setOnlineStep(step) {
  onlineStep = step;
  byId("online-create").hidden = step !== "choice";
  byId("online-join").hidden = step !== "choice";
  byId("online-reset").hidden = step === "choice";
  byId("online-arena-label").hidden = step === "offer-input" || onlineSession?.role === "guest";
  byId("online-fighter").disabled = step !== "choice" && step !== "offer-input";
  byId("online-arena").disabled = step !== "choice";
  const showOutput = step === "answer-input" || step === "answer-ready";
  byId("online-out-label").hidden = !showOutput;
  byId("online-copy").hidden = !showOutput;
  byId("online-in-group").hidden = step !== "offer-input" && step !== "answer-input";
  byId("online-out-caption").textContent = step === "answer-ready" ? "Ответный код для друга" : "Код приглашения для друга";
  byId("online-in-caption").textContent = step === "answer-input" ? "Ответный код друга" : "Код приглашения друга";
  byId("online-apply").textContent = step === "answer-input" ? "Начать подключение" : "Получить ответный код";
}

function resetOnlineLobby(message = "Каждый выбирает своего бойца. Арену выбирает создатель боя.") {
  closeOnline();
  setOnlineStep("choice");
  byId("online-in").value = "";
  byId("online-out").value = "";
  onlineStatus(message);
}

function onlineDisconnected(session, message) {
  if (onlineSession !== session) return;
  if (session.active) showMainMenu();
  resetOnlineLobby(message);
  if (!onlineLobby.open) onlineLobby.showModal();
}

function sendOnline(message) {
  const channel = onlineSession?.channel;
  if (channel?.readyState === "open") channel.send(JSON.stringify(message));
}

function encodeOnlineCode(description) {
  return onlineCodePrefix + btoa(JSON.stringify({ type: description.type, sdp: description.sdp }));
}

function readOnlineCode(value, type) {
  const code = value.replace(/\s/g, "");
  if (!code.startsWith(onlineCodePrefix) || code.length > 16000) throw new Error("Проверь код и вставь его целиком.");
  let description;
  try { description = JSON.parse(atob(code.slice(onlineCodePrefix.length))); } catch {
    throw new Error("Проверь код и вставь его целиком.");
  }
  if (description?.type !== type || typeof description.sdp !== "string" ||
      !description.sdp.startsWith("v=0") || !description.sdp.includes("m=application")) {
    throw new Error(type === "offer" ? "Нужен код приглашения." : "Нужен ответный код друга.");
  }
  return { type, sdp: description.sdp };
}

function waitForOnlineCandidates(peer) {
  if (peer.iceGatheringState === "complete") return Promise.resolve();
  return new Promise((resolve) => {
    const finish = () => {
      clearTimeout(timeout);
      peer.removeEventListener("icegatheringstatechange", change);
      resolve();
    };
    const change = () => {
      if (peer.iceGatheringState === "complete") finish();
    };
    const timeout = setTimeout(finish, 8000);
    peer.addEventListener("icegatheringstatechange", change);
  });
}

function attachOnlineChannel(session, channel) {
  if (channel.label !== "draka" || session.channel) {
    channel.close();
    return;
  }
  session.channel = channel;
  channel.addEventListener("open", () => {
    if (onlineSession !== session) return;
    clearTimeout(session.timeout);
    onlineStatus("Соединение установлено. Начинаем бой…");
    if (session.role === "guest") sendOnline({ type: "hello", fighter: session.fighter });
  });
  channel.addEventListener("message", ({ data }) => {
    if (onlineSession !== session || typeof data !== "string" || data.length > 64000) return;
    try { receiveOnline(session, JSON.parse(data)); } catch {
      onlineDisconnected(session, "Не удалось синхронизировать бой. Откройте одинаковую версию игры и подключитесь заново.");
    }
  });
  channel.addEventListener("close", () => onlineDisconnected(session, "Соединение с другом закрыто."));
}

function createOnlineSession(role) {
  if (!window.RTCPeerConnection) throw new Error("Браузер не поддерживает WebRTC.");
  closeOnline();
  const peer = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }], iceCandidatePoolSize: 1 });
  const session = onlineSession = {
    peer, role, fighter: Number(byId("online-fighter").value), arena: Number(byId("online-arena").value),
    active: false, lastSnapshot: -Infinity, sounds: [], timeout: null,
  };
  peer.addEventListener("datachannel", ({ channel }) => attachOnlineChannel(session, channel));
  peer.addEventListener("connectionstatechange", () => {
    if (onlineSession !== session) return;
    if (peer.connectionState === "failed") {
      onlineDisconnected(session, "Прямое соединение не установилось. Попробуйте другую сеть.");
    } else if (peer.connectionState === "disconnected") {
      clearTimeout(session.timeout);
      session.timeout = setTimeout(() => onlineDisconnected(session, "Связь с другом потеряна."), 10000);
      resetOnlineInput();
      clearKeys();
    } else if (peer.connectionState === "connected") {
      clearTimeout(session.timeout);
    }
  });
  if (role === "host") attachOnlineChannel(session, peer.createDataChannel("draka"));
  return session;
}

async function prepareOnlineCode(session, description) {
  await session.peer.setLocalDescription(description);
  await waitForOnlineCandidates(session.peer);
  if (onlineSession !== session) return;
  byId("online-out").value = encodeOnlineCode(session.peer.localDescription);
  const host = session.role === "host";
  setOnlineStep(host ? "answer-input" : "answer-ready");
  onlineStatus(host
    ? "Отправь код приглашения другу и вставь его ответный код."
    : "Отправь ответный код создателю боя и дождись подключения.");
}

function enterOnlineMatch(session, picks, arena) {
  session.active = true;
  mode = "online";
  lineup = picks;
  selectedArena = arena;
  onlineLobby.close();
  showGameScreen();
  ready();
  if (session.role === "host") {
    startFight();
    if (document.hidden) togglePause();
    sendOnlineSnapshot(performance.now(), true);
  }
}

function receiveOnline(session, message) {
  if (session.role === "host") {
    if (message.type === "hello" && !session.active && Number.isInteger(message.fighter) && fighters[message.fighter]) {
      const picks = [session.fighter, message.fighter];
      sendOnline({ type: "match", picks, arena: session.arena });
      enterOnlineMatch(session, picks, session.arena);
    } else if (session.active) {
      if (message.type === "keys-reset") resetOnlineInput();
      if (message.type === "key" && state === "fight") {
        const code = keysets[0].codes[message.slot];
        if (!Number.isInteger(message.slot) || !code) return;
        if (message.down === true && !onlineRemote.held.has(code)) {
          onlineRemote.held.add(code);
          onlineRemote.pressed.add(code);
          if (message.slot < 2 && message.dash === true) onlineRemote.dash.add(code);
        } else if (message.down === false) onlineRemote.held.delete(code);
      }
      if (message.type === "command") {
        if (message.command === "pause" && (state === "fight" || (state === "paused" && !document.hidden))) togglePause();
        if (message.command === "start" && !ui.overlay.hidden && !document.hidden) startFight();
        if (message.command === "skip" && state === "fatality") finishFatality();
      }
    }
    return;
  }
  if (message.type === "match" && !session.active &&
      Array.isArray(message.picks) && message.picks.length === 2 &&
      message.picks.every((id) => Number.isInteger(id) && fighters[id]) &&
      Number.isInteger(message.arena) && arenas[message.arena]) {
    enterOnlineMatch(session, message.picks, message.arena);
  }
  if (message.type === "state" && session.active) applyOnlineSnapshot(message);
}

function onlineInputChange(code, down, dash = false) {
  if (!isOnlineGuest()) return;
  const slot = keysets[0].codes.indexOf(code);
  if (slot !== -1) sendOnline({ type: "key", slot, down, dash });
}

function sendOnlineSnapshot(timestamp, force = false) {
  const session = onlineSession;
  if (session?.role !== "host" || !session.active || session.channel.readyState !== "open" ||
      (!force && timestamp - session.lastSnapshot < 1000 / 30) || session.channel.bufferedAmount > 32000) return;
  session.lastSnapshot = timestamp;
  const snapshot = {
    type: "state", state, round, time, wins, clock, shake, team: team.map((actor) => ({ ...actor })),
    effects, particles: particles.slice(-64), floorScuffs, grapple, projectiles, passiveEvents, defeat, slotSpin, fatality,
    sounds: session.sounds.splice(0),
    call: ui["fight-call"].textContent,
    overlay: ui.overlay.hidden ? null : [ui["overlay-kicker"].textContent, ui["overlay-title"].textContent, ui.start.firstChild.textContent.trim()],
  };
  session.channel.send(JSON.stringify(snapshot, (_, value) => {
    const index = team.indexOf(value);
    return index === -1 ? value : { fighterRef: index };
  }));
}

function applyOnlineSnapshot(snapshot) {
  const { team: actors, overlay } = snapshot;
  if (!onlineStates.has(snapshot.state) || !Array.isArray(actors) || actors.length !== 2 ||
      actors.some((actor, index) => actor?.id !== lineup[index] || actor?.index !== index ||
        !Array.isArray(actor.cooldowns) || !Number.isFinite(actor.x) || !Number.isFinite(actor.life)) ||
      !Array.isArray(snapshot.wins) || snapshot.wins.length !== 2) throw new Error("Invalid snapshot");
  const revive = (value) => {
    if (value && typeof value === "object") {
      if (value.fighterRef === 0 || value.fighterRef === 1) return actors[value.fighterRef];
      for (const key of Object.keys(value)) value[key] = revive(value[key]);
    }
    return value;
  };
  const renderControls = state !== snapshot.state || Boolean(fatality) !== Boolean(snapshot.fatality);
  team = revive(actors);
  ({ state, round, time, wins, clock, shake, fatality } = snapshot);
  effects = revive(snapshot.effects);
  particles = snapshot.particles;
  floorScuffs = snapshot.floorScuffs;
  grapple = revive(snapshot.grapple);
  projectiles = revive(snapshot.projectiles);
  passiveEvents = revive(snapshot.passiveEvents);
  defeat = revive(snapshot.defeat);
  slotSpin = revive(snapshot.slotSpin);
  ui["fight-call"].textContent = snapshot.call;
  if (overlay) showOverlay(...overlay);
  else ui.overlay.hidden = true;
  if (renderControls) {
    clearKeys();
    syncControls();
  } else updateHud();
  for (const args of snapshot.sounds) tone(...args);
}

function initOnline() {
  byId("online-fighter").replaceChildren(...fighters.map(({ name }, i) => new Option(name, i)));
  byId("online-arena").replaceChildren(...arenas.map(({ name }, i) => new Option(name, i)));
  byId("show-online").addEventListener("click", () => {
    resetOnlineLobby();
    onlineLobby.showModal();
  });
  onlineLobby.addEventListener("close", () => {
    if (!onlineSession?.active) closeOnline();
  });
  byId("online-reset").addEventListener("click", () => resetOnlineLobby());
  byId("online-join").addEventListener("click", () => {
    setOnlineStep("offer-input");
    onlineStatus("Вставь код приглашения от друга и выбери своего бойца.");
    byId("online-in").focus();
  });
  byId("online-create").addEventListener("click", async () => {
    wakeAudio();
    let session;
    try {
      session = createOnlineSession("host");
      setOnlineStep("working");
      onlineStatus("Готовим код приглашения…");
      await prepareOnlineCode(session, await session.peer.createOffer());
    } catch (error) {
      if (!session || onlineSession === session) resetOnlineLobby(error.message);
    }
  });
  byId("online-apply").addEventListener("click", async () => {
    wakeAudio();
    const join = onlineStep === "offer-input";
    let session = onlineSession;
    try {
      const description = readOnlineCode(byId("online-in").value, join ? "offer" : "answer");
      if (join) session = createOnlineSession("guest");
      setOnlineStep("working");
      onlineStatus(join ? "Готовим ответный код…" : "Соединяемся с другом…");
      await session.peer.setRemoteDescription(description);
      if (onlineSession !== session) return;
      if (join) await prepareOnlineCode(session, await session.peer.createAnswer());
      else if (!session.active) {
        session.timeout = setTimeout(() => onlineDisconnected(session, "Подключение не ответило. Проверьте коды или попробуйте другую сеть."), 25000);
      }
    } catch (error) {
      if (onlineSession !== session) return;
      if (onlineStep === "working" && join) closeOnline();
      setOnlineStep(join ? "offer-input" : "answer-input");
      onlineStatus(error.message);
    }
  });
  byId("online-copy").addEventListener("click", async () => {
    const field = byId("online-out");
    try {
      await navigator.clipboard.writeText(field.value);
      onlineStatus(onlineStep === "answer-ready" ? "Ответный код скопирован. Отправь его создателю боя." : "Код скопирован. Отправь его другу.");
    } catch {
      field.focus();
      field.select();
      onlineStatus("Код выделен. Скопируй его через меню телефона или Ctrl+C.");
    }
  });
}
