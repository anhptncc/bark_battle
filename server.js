const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const crypto = require('crypto');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, 'public')));
app.use('/images', express.static(path.join(__dirname, 'images')));

const rooms = new Map();

const GAME_TICK_RATE = 50;
const POWER_BAR_SPEED = 0.01;
const COUNTDOWN_SECONDS = 3;

function generateRoomId() {
  return crypto.randomBytes(3).toString('hex').toUpperCase().slice(0, 6);
}

function createGameState() {
  return {
    barPosition: 0.5,
    player1Volume: 0,
    player2Volume: 0,
    winner: null,
  };
}

function startGameLoop(roomId) {
  const room = rooms.get(roomId);
  if (!room) return;

  room.gameLoop = setInterval(() => {
    const r = rooms.get(roomId);
    if (!r || !r.gameState) return;

    const gs = r.gameState;
    if (gs.winner) return;

    const netForce = (gs.player1Volume || 0) - (gs.player2Volume || 0);
    gs.barPosition += netForce * POWER_BAR_SPEED;
    gs.barPosition = Math.max(0, Math.min(1, gs.barPosition));

    let winner = null;
    if (gs.barPosition <= 0) {
      winner = r.players[1]?.id || null;
    } else if (gs.barPosition >= 1) {
      winner = r.players[0]?.id || null;
    }

    if (winner) {
      gs.winner = winner;
      io.to(roomId).emit('game-over', { winner, barPosition: gs.barPosition });
      clearInterval(r.gameLoop);
      r.gameLoop = null;
    } else {
      io.to(roomId).emit('game-sync', {
        barPosition: gs.barPosition,
        player1Volume: gs.player1Volume,
        player2Volume: gs.player2Volume,
      });
    }

    gs.player1Volume = 0;
    gs.player2Volume = 0;
  }, GAME_TICK_RATE);
}

io.on('connection', (socket) => {
  let currentRoomId = null;
  let playerName = '';

  socket.on('create-room', (name) => {
    playerName = name || 'Player';
    const roomId = generateRoomId();

    const room = {
      id: roomId,
      players: [{ id: socket.id, name: playerName, ready: false, connected: true }],
      gameState: null,
      gameLoop: null,
    };
    rooms.set(roomId, room);
    currentRoomId = roomId;

    socket.join(roomId);
    socket.emit('room-created', { roomId, playerId: socket.id });
    io.to(roomId).emit('room-update', { players: room.players });
  });

  socket.on('join-room', ({ roomId, name }) => {
    playerName = name || 'Player';
    const room = rooms.get(roomId);
    if (!room) {
      socket.emit('error', 'Room not found');
      return;
    }
    if (room.players.length >= 2) {
      socket.emit('error', 'Room is full');
      return;
    }

    currentRoomId = roomId;
    room.players.push({ id: socket.id, name: playerName, ready: false, connected: true });
    socket.join(roomId);
    socket.emit('room-joined', { roomId, playerId: socket.id });
    io.to(roomId).emit('room-update', { players: room.players });
  });

  socket.on('player-ready', () => {
    if (!currentRoomId) return;
    const room = rooms.get(currentRoomId);
    if (!room) return;

    const player = room.players.find((p) => p.id === socket.id);
    if (player) {
      player.ready = !player.ready;
    }
    io.to(currentRoomId).emit('room-update', { players: room.players });

    const allReady = room.players.length === 2 && room.players.every((p) => p.ready);
    if (allReady) {
      room.gameState = createGameState();
      let count = COUNTDOWN_SECONDS;
      io.to(currentRoomId).emit('countdown', { count });
      const countdownTimer = setInterval(() => {
        count--;
        if (count > 0) {
          io.to(currentRoomId).emit('countdown', { count });
        } else {
          clearInterval(countdownTimer);
          io.to(currentRoomId).emit('game-start');
          startGameLoop(currentRoomId);
        }
      }, 1000);
    }
  });

  socket.on('voice-data', (volume) => {
    if (!currentRoomId) return;
    const room = rooms.get(currentRoomId);
    if (!room || !room.gameState || room.gameState.winner) return;

    const v = Math.max(0, Math.min(1, volume));
    if (room.players[0]?.id === socket.id) {
      room.gameState.player1Volume = Math.max(room.gameState.player1Volume, v);
    } else if (room.players[1]?.id === socket.id) {
      room.gameState.player2Volume = Math.max(room.gameState.player2Volume, v);
    }
  });

  socket.on('replay', () => {
    if (!currentRoomId) return;
    const room = rooms.get(currentRoomId);
    if (!room) return;

    room.players.forEach((p) => (p.ready = false));
    room.gameState = null;
    if (room.gameLoop) {
      clearInterval(room.gameLoop);
      room.gameLoop = null;
    }
    io.to(currentRoomId).emit('room-update', { players: room.players });
  });

  socket.on('leave-room', () => {
    if (!currentRoomId) return;
    const room = rooms.get(currentRoomId);
    if (!room) return;

    room.players = room.players.filter((p) => p.id !== socket.id);

    if (room.gameLoop) {
      clearInterval(room.gameLoop);
      room.gameLoop = null;
    }
    room.gameState = null;

    socket.emit('room-left');
    socket.leave(currentRoomId);

    if (room.players.length === 0) {
      rooms.delete(currentRoomId);
    } else {
      io.to(currentRoomId).emit('room-update', { players: room.players });
      io.to(currentRoomId).emit('player-left');
    }
    currentRoomId = null;
  });

  socket.on('disconnect', () => {
    if (!currentRoomId) return;
    const room = rooms.get(currentRoomId);
    if (!room) return;

    room.players = room.players.filter((p) => p.id !== socket.id);

    if (room.gameLoop) {
      clearInterval(room.gameLoop);
      room.gameLoop = null;
    }
    room.gameState = null;

    if (room.players.length === 0) {
      rooms.delete(currentRoomId);
    } else {
      io.to(currentRoomId).emit('room-update', { players: room.players });
      io.to(currentRoomId).emit('player-left');
    }
    currentRoomId = null;
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Bark Battle server running on http://localhost:${PORT}`);
});
