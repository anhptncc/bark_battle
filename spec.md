# Bark Battle - Web Multiplayer Game Specification

## Overview

A real-time multiplayer web game where 2 players compete by barking into their microphones to push a power bar toward the opponent's side. The louder and more consistently a player barks, the more advantage they gain.

Players are represented as dogs. During gameplay, the dog changes animation/state based on whether the player is barking or idle.

---

# Core Gameplay

## Game Flow

1. Player opens website
2. Player creates room or joins room
3. Room supports maximum 2 players
4. When 2 players are present:
   - Both players can press "Ready"
5. After both players are ready:
   - Game starts
6. During game:
   - Players use microphone input
   - Voice volume controls pushing power bar
7. If power bar reaches one side:
   - Corresponding player wins
8. After game ends:
   - Both players return to room lobby
   - Can replay or leave room

---

# Features

## Room System

### Create Room

- Generate unique room ID
- Creator automatically joins room
- Shareable room code/link

### Join Room

- Player enters room ID
- Join existing room
- Reject if room already full

### Room Rules

- Maximum 2 players
- Show player connection status
- Show ready status
- Support replay after match ends

---

# Multiplayer Requirements

## Real-time Synchronization

Need real-time sync for:

- Player join/leave
- Ready status
- Game start
- Voice power values
- Power bar position
- Dog animation state
- Win/lose state
- Replay actions

Recommended:

- WebSocket
- Socket.IO

---

# Gameplay Mechanics

## Power Bar

### Initial State

- Positioned exactly at center
- Equal territory for both players

### During Gameplay

- Each player's microphone volume generates force
- Louder barking pushes bar toward opponent
- Continuous barking gives advantage
- Optional smoothing/filter to avoid noisy spikes

### Win Condition

- If bar reaches left edge:
  - Right player wins
- If bar reaches right edge:
  - Left player wins

---

# Audio Detection

## Microphone System

### Requirements

- Ask microphone permission
- Detect real-time audio volume
- Convert volume into force/power

### Recommended Web APIs

- Web Audio API
- AudioContext
- AnalyserNode
- getUserMedia()

### Suggested Logic

- Measure microphone loudness
- Apply threshold:
  - Ignore low background noise
- Normalize volume values
- Send volume data through WebSocket

---

# Dog Character System

## Dog States

### Normal State

- Idle dog image
- Uses:
  - `dog_normal.png`

### Barking State

- Activated when microphone volume exceeds threshold
- Uses:
  - `dog_barking.png`

### Bark Effect

When barking:

- Display floating text near dog:
  - "BARK!"
  - "WOOF!"
  - "GRRR!"
- Text floats upward then fades out

### State Logic

```ts
if (micVolume > barkThreshold) {
  dogState = 'barking';
} else {
  dogState = 'normal';
}
```
