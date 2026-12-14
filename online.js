"use strict";

const onlineLobby = document.getElementById("online-lobby");
const roomAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const roomPeerPrefix = "draka-ebat-eight-room-";
const onlineChannelLabel = "draka-room-v5";
const inviteField = "invite";
const onlineRemote = { held: new Set(), pressed: new Set(), dash: new Set() };
const onlineStates = new Set(["ready", "fight", "paused", "roundEnd", "matchEnd", "fatality", "victory", "slot", "kings"]);
let onlineSession = null;
let onlineStep = "choice";
let onlinePicker;

function resetOnlineInput() {
  for (const keys of Object.values(onlineRemote)) keys.clear();
  resetSquadRemotes();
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
  session.peer.destroy();
}

function onlineStatus(message) {
  byId("online-status").textContent = message;
}

function setOnlineStep(step) {
  onlineStep = step;
  const drafting = step === "draft";
  const localReady = drafting && onlineSession.fighter != null;
  onlineLobby.classList.toggle("match-selection", drafting);
  byId("online-title").textContent = drafting ? "БОЙЦЫ И АРЕНА" : "ОНЛАЙН НА ДВОИХ";
  byId("online-create").hidden = step !== "choice";
  byId("online-join").hidden = step !== "choice";
  byId("online-reset").hidden = step === "choice";
  byId("online-reset").textContent = drafting ? "Выйти из комнаты" : "Начать заново";
  byId("online-options").hidden = !drafting;
  byId("online-ready").hidden = !drafting;
  byId("online-ready").disabled = localReady;
  byId("online-ready").textContent = localReady ? "Готово" : "Готов";
  const showOutput = step === "waiting";
  byId("online-out-label").hidden = !showOutput;
  byId("online-copy").hidden = !showOutput;
  byId("online-share").hidden = !showOutput;
  byId("online-link-label").hidden = true;
  byId("online-in-group").hidden = step !== "join";
}

function resetOnlineLobby(message = "После подключения каждый выбирает своего бойца. Арену выбирает создатель боя.") {
  closeOnline();
  setOnlineStep("choice");
  byId("online-in").value = "";
  byId("online-out").value = "";
  byId("online-link").value = "";
  onlineStatus(message);
}

function onlineDisconnected(session, message) {
  if (onlineSession !== session) return;
  if (mode === "online") showMainMenu();
  resetOnlineLobby(message);
  if (!onlineLobby.open) onlineLobby.showModal();
}

function sendOnline(message) {
  const channel = onlineSession?.channel;
  if (channel?.open) channel.send(JSON.stringify(message));
}

function newRoomCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(5));
  return Array.from(bytes, (byte) => roomAlphabet[byte % roomAlphabet.length]).join("");
}

function readRoomCode(value) {
  const code = value.trim().toUpperCase();
  if (code.length !== 5 || [...code].some((letter) => !roomAlphabet.includes(letter))) {
    throw new Error("Введи пятисимвольный код комнаты.");
  }
  return code;
}

function onlineInviteUrl(code) {
  const url = new URL(location.protocol === "file:"
    ? "https://lehastrimer-stack.github.io/draka-ebat/" : location.href);
  url.search = "";
  url.hash = new URLSearchParams({ [inviteField]: code }).toString();
  return url.href;
}

function openOnlineInvite() {
  const code = new URLSearchParams(location.hash.slice(1)).get(inviteField);
  if (code == null || onlineSession) return;
  resetOnlineLobby();
  setOnlineStep("join");
  if (!onlineLobby.open) onlineLobby.showModal();
  try {
    byId("online-in").value = readRoomCode(code);
    onlineStatus("Код комнаты уже вставлен. Нажми «Подключиться».");
    byId("online-apply").focus();
  } catch (error) {
    onlineStatus(error.message);
    byId("online-in").focus();
  }
  const url = new URL(location.href);
  url.hash = "";
  try { history.replaceState(history.state, "", url); } catch {}
}

function attachOnlineChannel(session, channel) {
  if (onlineSession !== session || channel.label !== onlineChannelLabel || session.channel) {
    channel.close();
    return;
  }
  session.channel = channel;
  clearTimeout(session.timeout);
  session.timeout = setTimeout(() => onlineDisconnected(session, "Не удалось соединиться с другом. Проверь код и попробуй другую сеть."), 22000);
  const openDraft = () => {
    if (onlineSession !== session) return;
    clearTimeout(session.timeout);
    setOnlineStep("draft");
    updateOnlineDraft(session);
    sendOnlineDraftPreview(session);
    onlinePicker.focus();
  };
  if (channel.open) openDraft();
  else channel.once("open", openDraft);
  channel.on("data", (data) => {
    if (onlineSession !== session || typeof data !== "string" || data.length > 64000) return;
    try { receiveOnline(session, JSON.parse(data)); } catch {
      onlineDisconnected(session, "Не удалось синхронизировать бой. Откройте одинаковую версию игры и подключитесь заново.");
    }
  });
  channel.on("close", () => onlineDisconnected(session, "Соединение с другом закрыто."));
  channel.on("error", () => onlineDisconnected(session, "Прямое соединение не установилось. Попробуйте другую сеть."));
  channel.peerConnection?.addEventListener("connectionstatechange", () => {
    if (onlineSession !== session) return;
    const connection = channel.peerConnection.connectionState;
    if (connection === "failed") {
      onlineDisconnected(session, "Прямое соединение не установилось. Попробуйте другую сеть.");
    } else if (connection === "disconnected") {
      clearTimeout(session.timeout);
      session.timeout = setTimeout(() => onlineDisconnected(session, "Связь с другом потеряна."), 10000);
      resetOnlineInput();
      clearKeys();
    } else if (connection === "connected" && channel.open) {
      clearTimeout(session.timeout);
    }
  });
}

function createOnlineSession(role, code, retries = 4) {
  if (!window.RTCPeerConnection) throw new Error("Браузер не поддерживает WebRTC.");
  if (!window.Peer) throw new Error("Не загрузилась библиотека подключения. Обнови страницу.");
  closeOnline();
  const id = role === "host" ? roomPeerPrefix + code : "draka-ebat-guest-" + crypto.randomUUID();
  const peer = new Peer(id, {
    secure: true,
    config: { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] },
  });
  const session = onlineSession = {
    peer, role, fighter: null, remoteFighter: null, arena: null,
    fighterPick: role === "host" ? 0 : 1, remotePick: null,
    arenaPick: role === "host" ? selectedArena : 0,
    active: false, lastSnapshot: -Infinity, sounds: [], timeout: null,
  };
  setOnlineStep("working");
  onlineStatus(role === "host" ? "Создаём комнату…" : "Ищем комнату друга…");
  session.timeout = setTimeout(() => onlineDisconnected(session, "Сервис подключения не ответил. Попробуй ещё раз."), 16000);
  peer.once("open", () => {
    if (onlineSession !== session) return;
    clearTimeout(session.timeout);
    if (role === "host") {
      byId("online-out").value = code;
      byId("online-link").value = onlineInviteUrl(code);
      setOnlineStep("waiting");
      onlineStatus("Отправь другу код комнаты или ссылку. Оставь эту вкладку открытой.");
    } else {
      try {
        const channel = peer.connect(roomPeerPrefix + code, { label: onlineChannelLabel, reliable: true, serialization: "raw" });
        if (!channel) throw new Error("Missing PeerJS data channel");
        attachOnlineChannel(session, channel);
      } catch {
        onlineDisconnected(session, "Не удалось подключиться к комнате. Попробуй ещё раз.");
      }
    }
  });
  peer.on("connection", (channel) => {
    if (role === "host") attachOnlineChannel(session, channel);
    else channel.close();
  });
  peer.on("error", (error) => {
    if (onlineSession !== session) return;
    if (error.type === "unavailable-id" && role === "host" && retries > 0) {
      createOnlineSession(role, newRoomCode(), retries - 1);
    } else if (!session.channel?.open) {
      onlineDisconnected(session, error.type === "peer-unavailable"
        ? "Комната не найдена. Проверь код и попроси друга оставить комнату открытой."
        : "Сервис подключения недоступен. Попробуй ещё раз.");
    }
  });
  peer.on("disconnected", () => {
    if (!session.channel?.open) onlineDisconnected(session, "Связь с сервисом подключения потеряна.");
  });
}

function updateOnlineDraft(session) {
  const host = session.role === "host";
  const local = session.fighter ?? session.fighterPick;
  const remote = session.remoteFighter ?? session.remotePick;
  const localReady = session.fighter != null;
  const remoteReady = session.remoteFighter != null;
  onlinePicker.render({
    picks: host ? [local, remote] : [remote, local],
    labels: host ? ["Ты", "Друг"] : ["Друг", "Ты"],
    ready: host ? [localReady, remoteReady] : [remoteReady, localReady],
    activeSide: host ? 0 : 1,
    arenaIndex: session.arena ?? session.arenaPick,
    locked: localReady,
    canPickArena: host,
  });
  onlineStatus(localReady ? "Ждём, пока друг подтвердит выбор." :
    host ? "Выбери своего бойца и арену." : "Выбери своего бойца. Арену выбирает друг.");
}

function sendOnlineDraftPreview(session) {
  sendOnline({ type: "draft-preview", fighter: session.fighterPick, arena: session.arenaPick });
}

function startOnlineDraftMatch(session) {
  if (session.role !== "host" || session.fighter == null || session.remoteFighter == null || session.active) return;
  const picks = [session.fighter, session.remoteFighter];
  sendOnline({ type: "match", picks, arena: session.arena });
  enterOnlineMatch(session, picks, session.arena);
}

function confirmOnlineDraft() {
  const session = onlineSession;
  if (onlineStep !== "draft" || !session?.channel?.open || session.fighter != null) return;
  wakeAudio();
  session.fighter = session.fighterPick;
  if (session.role === "host") session.arena = session.arenaPick;
  setOnlineStep("draft");
  updateOnlineDraft(session);
  sendOnline({ type: "draft-ready", fighter: session.fighter, arena: session.arena });
  startOnlineDraftMatch(session);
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

function reopenOnlineDraft(session) {
  const host = session.role === "host";
  session.active = false;
  session.fighter = session.remoteFighter = session.arena = null;
  session.fighterPick = lineup[host ? 0 : 1];
  session.remotePick = lineup[host ? 1 : 0];
  session.arenaPick = selectedArena;
  setOnlineStep("draft");
  updateOnlineDraft(session);
  if (!onlineLobby.open) onlineLobby.showModal();
  onlinePicker.focus();
  sendOnlineDraftPreview(session);
}

function requestOnlineRedraft() {
  const session = onlineSession;
  if (!session?.active || state !== "matchEnd") return;
  if (session.role === "guest") sendOnline({ type: "command", command: "redraft" });
  else {
    sendOnline({ type: "redraft" });
    reopenOnlineDraft(session);
  }
}

function receiveOnline(session, message) {
  if (message.type === "draft-preview" && !session.active && session.remoteFighter == null &&
      Number.isInteger(message.fighter) && fighters[message.fighter]) {
    session.remotePick = message.fighter;
    if (session.role === "guest" && Number.isInteger(message.arena) && arenas[message.arena]) {
      session.arenaPick = message.arena;
    }
    if (onlineStep === "draft") updateOnlineDraft(session);
    return;
  }
  if (message.type === "draft-ready" && !session.active && session.remoteFighter == null &&
      Number.isInteger(message.fighter) && fighters[message.fighter]) {
    if (session.role === "guest") {
      if (!Number.isInteger(message.arena) || !arenas[message.arena]) return;
      session.arena = message.arena;
    }
    session.remoteFighter = message.fighter;
    if (onlineStep === "draft") updateOnlineDraft(session);
    startOnlineDraftMatch(session);
    return;
  }
  if (session.role === "host") {
    if (session.active) {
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
        if (message.command === "redraft") requestOnlineRedraft();
      }
    }
    return;
  }
  if (message.type === "match" && !session.active &&
      Array.isArray(message.picks) && message.picks.length === 2 &&
      message.picks[0] === session.remoteFighter && message.picks[1] === session.fighter &&
      message.arena === session.arena && session.fighter != null) {
    enterOnlineMatch(session, message.picks, message.arena);
  }
  if (message.type === "redraft" && session.active) reopenOnlineDraft(session);
  if (message.type === "state" && session.active) applyOnlineSnapshot(message);
}

function onlineInputChange(code, down, dash = false) {
  if (!isOnlineGuest()) return;
  const slot = bindings(0).codes.indexOf(code);
  if (slot !== -1) sendOnline({ type: "key", slot, down, dash });
}

function sendOnlineSnapshot(timestamp, force = false) {
  const session = onlineSession;
  if (session?.role !== "host" || !session.active || !session.channel.open ||
      (!force && timestamp - session.lastSnapshot < 1000 / 30) ||
      session.channel.bufferSize > 2 || session.channel.dataChannel.bufferedAmount > 32000) return;
  session.lastSnapshot = timestamp;
  const snapshot = {
    type: "state", state, round, time, wins, clock, shake, team: team.map((actor) => ({ ...actor })),
    effects, particles: particles.slice(-64), floorScuffs, grapple, projectiles, passiveEvents, defeat, slotSpin, fatality, arenaProps,
    sounds: session.sounds.splice(0),
    squad: squad && squadSnapshot(),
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
  const size = squad ? actors?.length : 2;
  if (!onlineStates.has(snapshot.state) || !Array.isArray(actors) || actors.length !== size || size < 2 || size > 4 ||
      actors.some((actor, index) => (!squad && actor?.id !== lineup[index]) || !fighters[actor?.id] || actor?.index !== index ||
        !Array.isArray(actor.cooldowns) || !Number.isFinite(actor.x) || !Number.isFinite(actor.life)) ||
      !Array.isArray(snapshot.wins) || snapshot.wins.length !== 2) throw new Error("Invalid snapshot");
  const revive = (value) => {
    if (value && typeof value === "object") {
      if (Number.isInteger(value.fighterRef) && actors[value.fighterRef]) return actors[value.fighterRef];
      for (const key of Object.keys(value)) value[key] = revive(value[key]);
    }
    return value;
  };
  const renderControls = state !== snapshot.state || Boolean(fatality) !== Boolean(snapshot.fatality);
  team = revive(actors);
  ({ state, round, time, wins, clock, shake, fatality } = snapshot);
  if (squad) applySquadSnapshot(snapshot.squad);
  effects = revive(snapshot.effects);
  particles = snapshot.particles;
  floorScuffs = snapshot.floorScuffs;
  grapple = revive(snapshot.grapple);
  projectiles = revive(snapshot.projectiles);
  arenaProps = snapshot.arenaProps;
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
  for (const args of snapshot.sounds) {
    if (args[0] === "noise") noiseHit(...args.slice(1));
    else tone(...args);
  }
}

function initOnline() {
  onlinePicker = makeMatchPicker(byId("online-options"), {
    onFighter(id) {
      if (onlineStep !== "draft" || onlineSession.fighter != null) return;
      onlineSession.fighterPick = id;
      updateOnlineDraft(onlineSession);
      sendOnlineDraftPreview(onlineSession);
    },
    onArena(index) {
      if (onlineStep !== "draft" || onlineSession.role !== "host" || onlineSession.fighter != null) return;
      onlineSession.arenaPick = index;
      updateOnlineDraft(onlineSession);
      sendOnlineDraftPreview(onlineSession);
    },
  });
  byId("show-online").addEventListener("click", () => {
    resetOnlineLobby();
    onlineLobby.showModal();
  });
  onlineLobby.addEventListener("close", () => {
    if (onlineSession?.active) return;
    if (mode === "online") showMainMenu();
    else closeOnline();
  });
  byId("online-reset").addEventListener("click", () => {
    if (mode === "online") {
      onlineLobby.close();
      showMainMenu();
    } else resetOnlineLobby();
  });
  byId("online-ready").addEventListener("click", confirmOnlineDraft);
  window.addEventListener("hashchange", openOnlineInvite);
  byId("online-join").addEventListener("click", () => {
    setOnlineStep("join");
    onlineStatus("Введи пятисимвольный код комнаты друга.");
    byId("online-in").focus();
  });
  byId("online-create").addEventListener("click", () => {
    wakeAudio();
    try {
      createOnlineSession("host", newRoomCode());
    } catch (error) {
      resetOnlineLobby(error.message);
    }
  });
  byId("online-apply").addEventListener("click", () => {
    wakeAudio();
    try {
      createOnlineSession("guest", readRoomCode(byId("online-in").value));
    } catch (error) {
      closeOnline();
      setOnlineStep("join");
      onlineStatus(error.message);
    }
  });
  byId("online-in").addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      byId("online-apply").click();
    }
  });
  byId("online-copy").addEventListener("click", async () => {
    const field = byId("online-out");
    try {
      await navigator.clipboard.writeText(field.value);
      onlineStatus("Код комнаты скопирован. Отправь его другу.");
    } catch {
      field.focus();
      field.select();
      onlineStatus("Код выделен. Скопируй его через меню телефона или Ctrl+C.");
    }
  });
  byId("online-share").addEventListener("click", async () => {
    const field = byId("online-link");
    try {
      await navigator.clipboard.writeText(field.value);
      onlineStatus("Ссылка скопирована. Отправь её другу.");
    } catch {
      byId("online-link-label").hidden = false;
      field.focus();
      field.select();
      onlineStatus("Ссылка выделена. Скопируй её через меню телефона или Ctrl+C.");
    }
  });
  openOnlineInvite();
}
