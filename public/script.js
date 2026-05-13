const socket = io();

const audioManager = new AudioManager();
const gameRenderer = new GameRenderer();

const lobbyScreen = document.getElementById('lobby-screen');
const battleRoomScreen = document.getElementById('battle-room-screen');
const gameScreen = document.getElementById('game-screen');
const resultScreen = document.getElementById('result-screen');
const partyRoomScreen = document.getElementById('party-room-screen');

const lobbyError = document.getElementById('lobby-error');
const micIndicator = document.getElementById('mic-indicator');

let playerId = null;
let currentRoomId = null;
let roomMode = null;
let isReady = false;
let micActive = false;

function showScreen(screen) {
  document.querySelectorAll('.screen').forEach((s) => {
    s.classList.remove('active');
    s.classList.remove('hidden');
  });
  screen.classList.add('active');
}

function getPlayerName() {
  return document.getElementById('player-name').value.trim() || 'Player';
}

/* LOBBY */
document.getElementById('create-battle-btn').addEventListener('click', () => {
  socket.emit('create-room', { name: getPlayerName(), mode: 'battle' });
});
document.getElementById('create-party-btn').addEventListener('click', () => {
  socket.emit('create-room', { name: getPlayerName(), mode: 'party' });
});
document.getElementById('join-room-btn').addEventListener('click', () => {
  document.getElementById('join-input').classList.toggle('hidden');
});
document.getElementById('confirm-join-btn').addEventListener('click', () => {
  const roomId = document.getElementById('room-id-input').value.trim().toUpperCase();
  if (!roomId) return;
  socket.emit('join-room', { roomId, name: getPlayerName() });
});
document.getElementById('room-id-input').addEventListener('keydown', (e) => {
  e.target.value = e.target.value.toUpperCase();
  if (e.key === 'Enter') document.getElementById('confirm-join-btn').click();
});
document.getElementById('player-name').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') document.getElementById('create-battle-btn').click();
});

/* MIC */
async function startMic() {
  if (micActive) return;
  try {
    await audioManager.start();
    micActive = true;
    if (micIndicator) { micIndicator.textContent = 'ON'; micIndicator.className = 'mic-on'; }
    audioManager.onVolume = (volume) => socket.emit('voice-data', volume);
  } catch (e) { console.error('Mic failed:', e); }
}
function stopMic() {
  micActive = false;
  if (micIndicator) { micIndicator.textContent = 'OFF'; micIndicator.className = 'mic-off'; }
  audioManager.stop();
}

/* BATTLE UI */
function renderBattlePlayers(players) {
  const list = document.getElementById('battle-players-list');
  list.innerHTML = '';
  for (let i = 0; i < 2; i++) {
    const p = players[i];
    if (p) {
      const card = document.createElement('div');
      card.className = 'player-card';
      const status = p.ready ? 'Ready!' : 'Connected';
      card.innerHTML = `<div class="player-nick">${p.name}</div><div class="player-status ${p.ready ? 'ready' : 'connected'}">${status}</div>`;
      list.appendChild(card);
    } else {
      const slot = document.createElement('div');
      slot.className = 'empty-slot';
      slot.textContent = 'Waiting for player...';
      list.appendChild(slot);
    }
  }
  isReady = players.find((p) => p.id === playerId)?.ready || false;
  document.getElementById('ready-btn').textContent = isReady ? 'Not Ready' : 'Ready';
}

function showResult(winnerId) {
  showScreen(resultScreen);
  const players = JSON.parse(sessionStorage.getItem('roomPlayers') || '[]');
  const isWin = winnerId === playerId;
  document.getElementById('result-title').textContent = isWin ? 'YOU WIN!' : 'YOU LOSE!';
  document.getElementById('result-title').className = isWin ? 'win' : 'lose';
  const winnerName = players.find((p) => p.id === winnerId)?.name || 'Opponent';
  document.getElementById('result-message').textContent = isWin ? 'You are the loudest dog!' : `${winnerName} barked louder!`;
}

/* EVENT LISTENERS */
document.getElementById('ready-btn').addEventListener('click', () => socket.emit('player-ready'));
document.getElementById('battle-leave-btn').addEventListener('click', () => { stopMic(); socket.emit('leave-room'); });
document.getElementById('leave-game-btn').addEventListener('click', () => { stopMic(); socket.emit('leave-room'); });
document.getElementById('replay-btn').addEventListener('click', () => { stopMic(); socket.emit('replay'); showScreen(battleRoomScreen); });
document.getElementById('leave-result-btn').addEventListener('click', () => { stopMic(); socket.emit('leave-room'); });
document.getElementById('party-leave-btn').addEventListener('click', () => { stopMic(); socket.emit('leave-room'); });

/* SOCKET EVENTS */

socket.on('room-created', (data) => {
  playerId = data.playerId;
  currentRoomId = data.roomId;
  roomMode = data.mode;
  if (roomMode === 'battle') {
    document.getElementById('battle-room-code').textContent = data.roomId;
    showScreen(battleRoomScreen);
  } else {
    document.getElementById('party-room-code').textContent = data.roomId;
    showScreen(partyRoomScreen);
    startMic();
  }
});

socket.on('room-joined', (data) => {
  playerId = data.playerId;
  currentRoomId = data.roomId;
  roomMode = data.mode;
  if (roomMode === 'battle') {
    document.getElementById('battle-room-code').textContent = data.roomId;
    showScreen(battleRoomScreen);
  } else {
    document.getElementById('party-room-code').textContent = data.roomId;
    showScreen(partyRoomScreen);
    startMic();
  }
});

socket.on('room-update', (data) => {
  if (roomMode === 'battle') {
    renderBattlePlayers(data.players);
    sessionStorage.setItem('roomPlayers', JSON.stringify(data.players));
  } else {
    gameRenderer.partyRenderPlayers(data.players);
  }
});

/* BATTLE GAME EVENTS */
const countdownOverlay = document.getElementById('countdown-overlay');
const countdownNumber = document.getElementById('countdown-number');

socket.on('countdown', (data) => {
  if (data.count === 3) {
    showScreen(gameScreen);
    const players = JSON.parse(sessionStorage.getItem('roomPlayers') || '[]');
    gameRenderer.setPlayerNames(players[0]?.name || 'P1', players[1]?.name || 'P2');
    startMic();
  }
  countdownOverlay.classList.remove('hidden');
  countdownNumber.textContent = data.count;
  countdownNumber.style.animation = 'none';
  void countdownNumber.offsetWidth;
  countdownNumber.style.animation = 'countdownPulse 1s ease-out';
});

socket.on('game-start', () => {
  countdownOverlay.classList.add('hidden');
});

socket.on('game-sync', (data) => {
  gameRenderer.update(data);
});

socket.on('game-over', (data) => {
  stopMic();
  showResult(data.winner);
});

/* PARTY EVENTS */
socket.on('player-volume', (data) => {
  gameRenderer.partyUpdateVolume(data.playerId, data.volume);
});

/* COMMON */
socket.on('room-left', () => {
  stopMic();
  roomMode = null;
  currentRoomId = null;
  showScreen(lobbyScreen);
});

socket.on('error', (msg) => {
  lobbyError.textContent = msg;
  lobbyError.classList.remove('hidden');
  setTimeout(() => lobbyError.classList.add('hidden'), 3000);
});
