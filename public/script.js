const socket = io();

const audioManager = new AudioManager();
const gameRenderer = new GameRenderer();

const lobbyScreen = document.getElementById('lobby-screen');
const roomScreen = document.getElementById('room-screen');
const gameScreen = document.getElementById('game-screen');
const resultScreen = document.getElementById('result-screen');

const roomCodeSpan = document.getElementById('room-code');
const playersList = document.getElementById('players-list');
const readyBtn = document.getElementById('ready-btn');
const leaveRoomBtn = document.getElementById('leave-room-btn');
const leaveGameBtn = document.getElementById('leave-game-btn');
const replayBtn = document.getElementById('replay-btn');
const leaveResultBtn = document.getElementById('leave-result-btn');
const resultTitle = document.getElementById('result-title');
const resultMessage = document.getElementById('result-message');
const lobbyError = document.getElementById('lobby-error');

let playerId = null;
let currentRoomId = null;
let isReady = false;
let micActive = false;
let voiceInterval = null;

function showScreen(screen) {
  document.querySelectorAll('.screen').forEach((s) => {
    s.classList.remove('active');
    s.classList.remove('hidden');
  });
  screen.classList.add('active');
}

function getPlayerName() {
  const input = document.getElementById('player-name');
  return input.value.trim() || 'Player';
}

document.getElementById('create-room-btn').addEventListener('click', () => {
  socket.emit('create-room', getPlayerName());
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
  if (e.key === 'Enter') {
    document.getElementById('confirm-join-btn').click();
  }
});

document.getElementById('player-name').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    document.getElementById('create-room-btn').click();
  }
});

readyBtn.addEventListener('click', () => {
  socket.emit('player-ready');
});

leaveRoomBtn.addEventListener('click', () => {
  socket.emit('leave-room');
});

leaveGameBtn.addEventListener('click', () => {
  stopMic();
  socket.emit('leave-room');
});

replayBtn.addEventListener('click', () => {
  stopMic();
  socket.emit('replay');
  showScreen(roomScreen);
});

leaveResultBtn.addEventListener('click', () => {
  stopMic();
  socket.emit('leave-room');
});

function renderPlayers(players) {
  playersList.innerHTML = '';
  for (let i = 0; i < 2; i++) {
    const p = players[i];
    if (p) {
      const card = document.createElement('div');
      card.className = 'player-card';
      const status = p.ready ? 'Ready!' : 'Connected';
      const statusClass = p.ready ? 'ready' : 'connected';
      card.innerHTML = `
        <div class="player-nick">${p.name}</div>
        <div class="player-status ${statusClass}">${status}</div>
      `;
      playersList.appendChild(card);
    } else {
      const slot = document.createElement('div');
      slot.className = 'empty-slot';
      slot.textContent = 'Waiting for player...';
      playersList.appendChild(slot);
    }
  }
  isReady = players.find((p) => p.id === playerId)?.ready || false;
  readyBtn.textContent = isReady ? 'Not Ready' : 'Ready';
}

async function startMic() {
  if (micActive) return;
  try {
    await audioManager.start();
    micActive = true;
    audioManager.onVolume = (volume) => {
      socket.emit('voice-data', volume);
    };
  } catch (e) {
    console.error('Failed to start mic:', e);
  }
}

function stopMic() {
  micActive = false;
  audioManager.stop();
  if (voiceInterval) {
    clearInterval(voiceInterval);
    voiceInterval = null;
  }
}

function showResult(winnerId) {
  showScreen(resultScreen);
  const players = JSON.parse(sessionStorage.getItem('roomPlayers') || '[]');
  const isWin = winnerId === playerId;
  resultTitle.textContent = isWin ? 'YOU WIN!' : 'YOU LOSE!';
  resultTitle.className = isWin ? 'win' : 'lose';
  const winnerName = players.find((p) => p.id === winnerId)?.name || 'Opponent';
  resultMessage.textContent = isWin ? 'You are the loudest dog!' : `${winnerName} barked louder!`;
}

/* SOCKET EVENTS */

socket.on('room-created', (data) => {
  playerId = data.playerId;
  currentRoomId = data.roomId;
  roomCodeSpan.textContent = data.roomId;
  showScreen(roomScreen);
});

socket.on('room-joined', (data) => {
  playerId = data.playerId;
  currentRoomId = data.roomId;
  roomCodeSpan.textContent = data.roomId;
  showScreen(roomScreen);
});

socket.on('room-update', (data) => {
  renderPlayers(data.players);
  sessionStorage.setItem('roomPlayers', JSON.stringify(data.players));
});

const countdownOverlay = document.getElementById('countdown-overlay');
const countdownNumber = document.getElementById('countdown-number');

socket.on('countdown', (data) => {
  if (data.count === 3) {
    showScreen(gameScreen);
    const players = JSON.parse(sessionStorage.getItem('roomPlayers') || '[]');
    gameRenderer.setPlayerNames(players[0]?.name || 'Player 1', players[1]?.name || 'Player 2');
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

socket.on('room-left', () => {
  stopMic();
  showScreen(lobbyScreen);
});

socket.on('player-left', () => {
  stopMic();
  showScreen(roomScreen);
});

socket.on('error', (msg) => {
  lobbyError.textContent = msg;
  lobbyError.classList.remove('hidden');
  setTimeout(() => lobbyError.classList.add('hidden'), 3000);
});
