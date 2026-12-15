"use strict";

// Онлайн-комната до четырёх игроков. Создатель комнаты считает бой и рассылает
// снимки, остальные шлют ему нажатия. Двое игроков идут вместе по лестнице
// ботов, трое или четверо дерутся команда на команду (пустое место занимает бот).
// Работает через тот же onlineSession, что и онлайн на двоих, но в своих комнатах.

const squadLobby = document.getElementById("squad-lobby");
const squadRoomPrefix = "draka-ebat-squad9-room-";
const squadChannelLabel = "draka-squad-v2";
const squadInviteField = "squad";
const squadRemotes = [0, 1, 2, 3].map(() => ({ held: new Set(), pressed: new Set(), dash: new Set() }));
const squadDefaultStatus = "Двое — вместе против лестницы ботов. Трое или четверо — 2 на 2, свободное место займёт бот.";

function squadRemoteInput(player) {
  return squadRemotes[player];
}

function clearSquadRemoteTaps() {
  for (const remote of squadRemotes) {
    remote.pressed.clear();
    remote.dash.clear();
  }
}

function resetSquadRemotes() {
  for (const remote of squadRemotes) for (const keys of Object.values(remote)) keys.clear();
}

function squadSnapshot() {
  return { ladder: squad.ladder, stage: squad.stage, stages: squad.stages, humans: squad.humans.length };
}

function applySquadSnapshot(data) {
  if (!data || typeof data !== "object") return;
  squad.ladder = Boolean(data.ladder);
  if (Number.isInteger(data.stage) && data.stage > 0) squad.stage = data.stage;
  if (Number.isInteger(data.stages) && data.stages > 0) squad.stages = data.stages;
}

function squadStatus(message) {
  byId("squad-status").textContent = message;
}

function squadView(view) {
  byId("squad-choice").hidden = view !== "choice";
  byId("squad-join-group").hidden = view !== "join";
  byId("squad-room").hidden = view !== "room";
}

function squadInviteUrl(code) {
  const url = new URL(location.protocol === "file:" ? "https://lehastrimer-stack.github.io/draka-ebat/" : location.href);
  url.search = "";
  url.hash = new URLSearchParams({ [squadInviteField]: code }).toString();
  return url.href;
}

function squadBroadcast(session) {
  const open = () => session.guests.filter(({ channel }) => channel.open);
  return {
    get open() { return open().length > 0; },
    get bufferSize() { return Math.max(0, ...open().map(({ channel }) => channel.bufferSize ?? 0)); },
    dataChannel: {
      get bufferedAmount() { return Math.max(0, ...open().map(({ channel }) => channel.dataChannel?.bufferedAmount ?? 0)); },
    },
    send(data) { for (const { channel } of open()) channel.send(data); },
    close() { for (const { channel } of session.guests) channel.close(); },
  };
}

function sendSquadTo(channel, message) {
  if (channel?.open) channel.send(JSON.stringify(message));
}

function createSquadSession(role, code, retries = 4) {
  if (!window.RTCPeerConnection) throw new Error("Браузер не поддерживает WebRTC.");
  if (!window.Peer) throw new Error("Не загрузилась библиотека подключения. Обнови страницу.");
  closeOnline();
  const id = role === "host" ? squadRoomPrefix + code : "draka-ebat-squad-guest-" + crypto.randomUUID();
  const peer = new Peer(id, { secure: true, config: { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] } });
  const fighter = lineup[0] ?? 0;
  const session = onlineSession = {
    squad: true, peer, role, code, active: false, roomOpen: false, lastSnapshot: -Infinity, sounds: [], timeout: null,
    guests: [], channel: null, me: role === "host" ? 0 : -1, player: role === "host" ? 0 : -1,
    slots: [role === "host" ? { fighter, ready: false } : null, null, null, null],
    arena: selectedArena, fighter, ready: false,
  };
  if (role === "host") session.channel = squadBroadcast(session);
  squadView("working");
  squadStatus(role === "host" ? "Создаём комнату…" : "Ищем комнату…");
  session.timeout = setTimeout(() => squadDisconnected(session, "Сервис подключения не ответил. Попробуй ещё раз."), 16000);
  peer.once("open", () => {
    if (onlineSession !== session) return;
    clearTimeout(session.timeout);
    session.roomOpen = true;
    if (role === "host") {
      showSquadRoom(session);
      return;
    }
    try {
      const channel = peer.connect(squadRoomPrefix + code, { label: squadChannelLabel, reliable: true, serialization: "raw" });
      if (!channel) throw new Error("Missing PeerJS data channel");
      attachSquadGuestChannel(session, channel);
    } catch {
      squadDisconnected(session, "Не удалось подключиться к комнате. Попробуй ещё раз.");
    }
  });
  peer.on("connection", (channel) => {
    if (role === "host" && onlineSession === session) acceptSquadGuest(session, channel);
    else channel.close();
  });
  peer.on("error", (error) => {
    if (onlineSession !== session) return;
    if (error.type === "unavailable-id" && role === "host" && retries > 0) {
      createSquadSession(role, newRoomCode(), retries - 1);
    } else if (role === "host" ? !session.roomOpen : !session.channel?.open) {
      squadDisconnected(session, error.type === "peer-unavailable"
        ? "Комната не найдена. Проверь код и попроси друга оставить комнату открытой."
        : "Сервис подключения недоступен. Попробуй ещё раз.");
    }
  });
  peer.on("disconnected", () => {
    if (onlineSession !== session) return;
    if (role === "host" && session.roomOpen) peer.reconnect();
    else if (!session.channel?.open) squadDisconnected(session, "Связь с сервисом подключения потеряна.");
  });
}

function squadDisconnected(session, message) {
  if (onlineSession !== session) return;
  const inMatch = mode === "online";
  closeOnline();
  resetSquadRemotes();
  if (inMatch) showMainMenu();
  squadView("choice");
  squadStatus(message);
  if (!squadLobby.open) squadLobby.showModal();
}

// Создатель комнаты: новый игрок занимает первое свободное место.
function acceptSquadGuest(session, channel) {
  const slot = session.slots.findIndex((taken, index) => index > 0 && !taken);
  if (channel.label !== squadChannelLabel || slot < 0 || session.active) {
    const refuse = () => {
      sendSquadTo(channel, { type: "full" });
      setTimeout(() => channel.close(), 400);
    };
    if (channel.open) refuse();
    else channel.once("open", refuse);
    return;
  }
  const taken = session.slots.filter(Boolean).map(({ fighter }) => fighter);
  const guest = { channel, slot, player: -1 };
  session.guests.push(guest);
  session.slots[slot] = { fighter: fighters.findIndex((_, id) => !taken.includes(id)), ready: false, joining: true };
  const opened = () => {
    if (onlineSession !== session || !session.slots[slot]) return;
    session.slots[slot].joining = false;
    broadcastSquadLobby(session);
  };
  if (channel.open) opened();
  else channel.once("open", opened);
  channel.on("data", (data) => {
    if (onlineSession !== session || typeof data !== "string" || data.length > 4000) return;
    let message;
    try { message = JSON.parse(data); } catch { return; }
    receiveSquadFromGuest(session, guest, message);
  });
  const gone = () => dropSquadGuest(session, guest);
  channel.on("close", gone);
  channel.on("error", gone);
  watchSquadConnection(channel, gone, () => {
    for (const keys of Object.values(squadRemotes[guest.player] ?? {})) keys.clear();
  });
}

// Закрытую вкладку канал сам не замечает: следим за состоянием соединения.
function watchSquadConnection(channel, lost, stalled = () => {}) {
  let timer;
  channel.peerConnection?.addEventListener("connectionstatechange", () => {
    const connection = channel.peerConnection.connectionState;
    clearTimeout(timer);
    if (connection === "failed" || connection === "closed") lost();
    else if (connection === "disconnected") {
      stalled();
      timer = setTimeout(lost, 8000);
    }
  });
}

function dropSquadGuest(session, guest) {
  if (onlineSession !== session || !session.guests.includes(guest)) return;
  session.guests = session.guests.filter((other) => other !== guest);
  session.slots[guest.slot] = null;
  if (session.active && guest.player >= 0) {
    // Вылетевшего игрока подменяет бот, чтобы бой не развалился.
    for (const human of squad.humans) if (human.player === guest.player) human.control = "bot";
    for (const actor of team) {
      if (actor.player !== guest.player) continue;
      actor.control = "bot";
      say(actor, "Игрок вышел, играет бот");
    }
    for (const keys of Object.values(squadRemotes[guest.player])) keys.clear();
    syncControls();
  }
  if (!session.active) broadcastSquadLobby(session);
}

function squadLobbySlots(session) {
  return session.slots.map((slot) => slot && !slot.joining ? { fighter: slot.fighter, ready: slot.ready } : null);
}

function broadcastSquadLobby(session) {
  const slots = squadLobbySlots(session);
  for (const guest of session.guests) {
    sendSquadTo(guest.channel, { type: "lobby", slots, arena: session.arena, you: guest.slot });
  }
  renderSquadRoom(session);
}

function receiveSquadFromGuest(session, guest, message) {
  const slot = session.slots[guest.slot];
  if (!slot) return;
  if (!session.active) {
    if (message.type === "pick" && Number.isInteger(message.fighter) && fighters[message.fighter] && !slot.ready) {
      slot.fighter = message.fighter;
      broadcastSquadLobby(session);
    }
    if (message.type === "ready") {
      slot.ready = message.ready === true;
      broadcastSquadLobby(session);
    }
    return;
  }
  if (guest.player < 0) return;
  const remote = squadRemotes[guest.player];
  if (message.type === "keys-reset") for (const keys of Object.values(remote)) keys.clear();
  if (message.type === "key" && state === "fight") {
    const code = squadKeysets[0].codes[message.slot];
    if (!Number.isInteger(message.slot) || !code) return;
    if (message.down === true && !remote.held.has(code)) {
      remote.held.add(code);
      remote.pressed.add(code);
      if (message.slot < 2 && message.dash === true) remote.dash.add(code);
    } else if (message.down === false) remote.held.delete(code);
  }
  if (message.type === "command") {
    if (message.command === "pause" && (state === "fight" || (state === "paused" && !document.hidden))) togglePause();
    if (message.command === "start" && !ui.overlay.hidden && !document.hidden) startFight();
    if (message.command === "lobby") squadBackToLobby();
  }
}

function attachSquadGuestChannel(session, channel) {
  session.channel = channel;
  session.timeout = setTimeout(() => squadDisconnected(session, "Не удалось соединиться. Проверь код и попробуй другую сеть."), 22000);
  const opened = () => {
    if (onlineSession !== session) return;
    clearTimeout(session.timeout);
    squadStatus("Подключились. Ждём список игроков…");
    sendSquadTo(channel, { type: "pick", fighter: session.fighter });
  };
  if (channel.open) opened();
  else channel.once("open", opened);
  channel.on("data", (data) => {
    if (onlineSession !== session || typeof data !== "string" || data.length > 96000) return;
    try {
      receiveSquadFromHost(session, JSON.parse(data));
    } catch {
      squadDisconnected(session, "Не удалось синхронизировать бой. Откройте одинаковую версию игры и подключитесь заново.");
    }
  });
  channel.on("close", () => squadDisconnected(session, "Соединение с комнатой закрыто."));
  channel.on("error", () => squadDisconnected(session, "Прямое соединение не установилось. Попробуйте другую сеть."));
  watchSquadConnection(channel, () => squadDisconnected(session, "Связь с комнатой потеряна."), clearKeys);
}

function validSquadMember(member, sides = [0, 1]) {
  return member && Number.isInteger(member.id) && fighters[member.id] && sides.includes(member.side);
}

function receiveSquadFromHost(session, message) {
  if (message.type === "full") {
    squadDisconnected(session, "Комната заполнена или бой уже идёт. Подожди конца боя или создай свою.");
    return;
  }
  if (message.type === "lobby" && Array.isArray(message.slots) && message.slots.length === 4) {
    session.slots = message.slots.map((slot) => slot && fighters[slot.fighter] ? { fighter: slot.fighter, ready: Boolean(slot.ready) } : null);
    session.me = Number.isInteger(message.you) ? message.you : -1;
    if (Number.isInteger(message.arena) && arenas[message.arena]) session.arena = message.arena;
    const mine = session.slots[session.me];
    if (mine) {
      session.fighter = mine.fighter;
      session.ready = mine.ready;
    }
    if (!session.active) showSquadRoom(session);
    return;
  }
  if (message.type === "match" && !session.active) {
    const config = message.config;
    if (!config || !Array.isArray(config.humans) || !config.humans.every((member) => validSquadMember(member) && Number.isInteger(member.player)) ||
        !Array.isArray(config.fillers) || !config.fillers.every((member) => validSquadMember(member)) ||
        !Array.isArray(config.stageList) || !config.stageList.every((group) => Array.isArray(group) && group.every((id) => fighters[id])) ||
        !Number.isInteger(message.player) || !arenas[message.arena]) throw new Error("Invalid match");
    enterSquadMatch(session, config, message.arena, message.player);
    return;
  }
  if (message.type === "lobby-return" && session.active) {
    leaveSquadMatch(session);
    return;
  }
  if (message.type === "state" && session.active) applyOnlineSnapshot(message);
}

function enterSquadMatch(session, config, arena, player) {
  session.active = true;
  session.player = player;
  mode = "online";
  squad = {
    kind: "online", ladder: Boolean(config.ladder), botsPerStage: config.botsPerStage ?? 2,
    humans: config.humans.map(({ id, side, player: number, control }) => ({ id, side, player: number, control })),
    fillers: config.fillers.map(({ id, side }) => ({ id, side })),
    stage: 1, stages: config.stages ?? config.stageList?.length ?? 0, stageList: config.stageList ?? [],
  };
  selectedArena = arena;
  resetSquadRemotes();
  squadLobby.close();
  showGameScreen();
  ready();
  if (session.role !== "host") return;
  startFight();
  if (document.hidden) togglePause();
  sendOnlineSnapshot(performance.now(), true);
}

function startSquadMatch() {
  const session = onlineSession;
  if (!session?.squad || session.role !== "host" || session.active) return;
  const present = session.slots.map((slot, index) => slot && !slot.joining ? { ...slot, index } : null).filter(Boolean);
  if (present.length < 2) {
    squadStatus("Нужен хотя бы ещё один игрок. Отправь друзьям код комнаты.");
    return;
  }
  if (present.some(({ index, ready }) => index > 0 && !ready)) {
    squadStatus("Ещё не все нажали «Готов».");
    return;
  }
  wakeAudio();
  const count = present.length;
  const humans = present.map(({ fighter }, number) => ({
    id: fighter, player: number, side: count === 2 || number < 2 ? 0 : 1, control: number ? "remote" : "p1",
  }));
  const fillers = count === 3 ? [{ id: Math.floor(Math.random() * fighters.length), side: 1 }] : [];
  for (const guest of session.guests) guest.player = present.findIndex(({ index }) => index === guest.slot);
  enterSquadMatch(session, { ladder: count === 2, humans, fillers, botsPerStage: 2 }, session.arena, 0);
  const config = { ladder: squad.ladder, humans, fillers, botsPerStage: 2, stageList: squad.stageList, stages: squad.stages };
  for (const guest of session.guests) {
    if (guest.player >= 0) sendSquadTo(guest.channel, { type: "match", player: guest.player, arena: session.arena, config });
  }
}

function squadBackToLobby() {
  const session = onlineSession;
  if (!session?.squad || !session.active || (state !== "matchEnd" && state !== "kings")) return;
  if (session.role === "guest") {
    sendOnline({ type: "command", command: "lobby" });
    return;
  }
  sendOnline({ type: "lobby-return" });
  leaveSquadMatch(session);
}

function leaveSquadMatch(session) {
  session.active = false;
  session.ready = false;
  resetSquadRemotes();
  if (session.role === "host") {
    for (const slot of session.slots) if (slot) slot.ready = false;
    for (const guest of session.guests) guest.player = -1;
    broadcastSquadLobby(session);
  }
  showSquadRoom(session);
  if (!squadLobby.open) squadLobby.showModal();
}

function showSquadRoom(session) {
  squadView("room");
  byId("squad-code-out").value = session.code;
  renderSquadRoom(session);
}

function renderSquadRoom(session) {
  if (onlineSession !== session) return;
  const host = session.role === "host";
  const count = session.slots.filter(Boolean).length;
  byId("squad-slots").innerHTML = session.slots.map((slot, index) => {
    const label = "Игрок " + (index + 1) + (index === session.me ? " · ты" : index === 0 ? " · создатель" : "");
    if (!slot) return '<li class="squad-slot is-empty"><span>' + label + "</span><b>Свободно</b></li>";
    const fighter = fighters[slot.fighter];
    const ready = index === 0 ? "создатель" : slot.ready ? "готов" : "выбирает";
    return '<li class="squad-slot' + (slot.ready ? " is-ready" : "") + '" style="--pick-accent:' + fighter.color + '"><img src="' +
      fighterImagePath(fighter.asset, "portrait") + '" alt=""><span>' + label + "</span><b>" + fighter.name + "</b><small>" + ready + "</small></li>";
  }).join("");
  const locked = !host && session.ready;
  byId("squad-roster").querySelectorAll("button").forEach((button, id) => {
    button.setAttribute("aria-pressed", String(session.fighter === id));
    button.disabled = locked;
  });
  const arena = byId("squad-arena");
  arena.value = String(session.arena);
  arena.disabled = !host;
  const readyButton = byId("squad-ready");
  readyButton.hidden = host;
  readyButton.textContent = session.ready ? "Не готов" : "Готов";
  const go = byId("squad-go");
  go.hidden = !host;
  go.disabled = count < 2 || session.slots.some((slot, index) => slot && index > 0 && (!slot.ready || slot.joining));
  squadStatus(count < 2 ? (host ? "Отправь друзьям код комнаты или ссылку. Ждём игроков…" : "Ждём игроков…") :
    count === 2 ? "Двое: вместе против лестницы ботов, по два бота за этап." :
    count === 3 ? "Трое: 2 на 2. Игроки 1 и 2 против игрока 3 с ботом." : "Четверо: игроки 1 и 2 против игроков 3 и 4.");
}

function pickSquadFighter(id) {
  const session = onlineSession;
  if (!session?.squad || session.active || !session.roomOpen || (session.role === "guest" && session.ready)) return;
  session.fighter = id;
  if (session.role === "host") {
    session.slots[0].fighter = id;
    broadcastSquadLobby(session);
  } else {
    if (session.slots[session.me]) session.slots[session.me].fighter = id;
    sendOnline({ type: "pick", fighter: id });
    renderSquadRoom(session);
  }
}

function openSquadInvite() {
  const code = new URLSearchParams(location.hash.slice(1)).get(squadInviteField);
  if (code == null || onlineSession) return;
  openSquadLobby();
  squadView("join");
  try {
    byId("squad-code-in").value = readRoomCode(code);
    squadStatus("Код комнаты уже вставлен. Нажми «Подключиться».");
    byId("squad-apply").focus();
  } catch (error) {
    squadStatus(error.message);
  }
  const url = new URL(location.href);
  url.hash = "";
  try { history.replaceState(history.state, "", url); } catch {}
}

function openSquadLobby() {
  if (onlineLobby.open) onlineLobby.close();
  closeOnline();
  squadView("choice");
  squadStatus(squadDefaultStatus);
  if (!squadLobby.open) squadLobby.showModal();
}

function initSquadOnline() {
  const roster = byId("squad-roster");
  fighters.forEach(({ name, asset, color }, id) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "pick-option pick-fighter";
    button.style.setProperty("--pick-accent", color);
    button.innerHTML = '<img alt="" src="' + fighterImagePath(asset, "portrait") + '"><span>' + name + "</span>";
    button.addEventListener("click", () => pickSquadFighter(id));
    roster.append(button);
  });
  bindFighterTaunts(roster);
  const arena = byId("squad-arena");
  arena.innerHTML = arenas.map(({ name }, index) => '<option value="' + index + '">' + name + "</option>").join("");
  arena.addEventListener("change", () => {
    const session = onlineSession;
    if (!session?.squad || session.role !== "host" || session.active) return;
    session.arena = Number(arena.value);
    broadcastSquadLobby(session);
  });
  byId("show-squad-online").addEventListener("click", () => {
    playMenuTheme();
    openSquadLobby();
  });
  byId("squad-create").addEventListener("click", () => {
    wakeAudio();
    try {
      createSquadSession("host", newRoomCode());
    } catch (error) {
      squadView("choice");
      squadStatus(error.message);
    }
  });
  byId("squad-join").addEventListener("click", () => {
    squadView("join");
    squadStatus("Введи пятисимвольный код комнаты.");
    byId("squad-code-in").focus();
  });
  byId("squad-apply").addEventListener("click", () => {
    wakeAudio();
    try {
      createSquadSession("guest", readRoomCode(byId("squad-code-in").value));
    } catch (error) {
      closeOnline();
      squadView("join");
      squadStatus(error.message);
    }
  });
  byId("squad-code-in").addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    byId("squad-apply").click();
  });
  byId("squad-copy").addEventListener("click", async () => {
    const link = squadInviteUrl(byId("squad-code-out").value);
    try {
      await navigator.clipboard.writeText(link);
      squadStatus("Ссылка скопирована. Отправь её друзьям.");
    } catch {
      squadStatus("Не удалось скопировать. Ссылка: " + link);
    }
  });
  byId("squad-ready").addEventListener("click", () => {
    const session = onlineSession;
    if (!session?.squad || session.role !== "guest" || session.active) return;
    session.ready = !session.ready;
    if (session.slots[session.me]) session.slots[session.me].ready = session.ready;
    sendOnline({ type: "ready", ready: session.ready });
    renderSquadRoom(session);
  });
  byId("squad-go").addEventListener("click", startSquadMatch);
  byId("squad-leave").addEventListener("click", () => squadLobby.close());
  squadLobby.addEventListener("close", () => {
    if (onlineSession?.squad && onlineSession.active) return;
    const inMatch = mode === "online";
    if (onlineSession?.squad) closeOnline();
    if (inMatch) showMainMenu();
  });
  window.addEventListener("hashchange", openSquadInvite);
  openSquadInvite();
}
