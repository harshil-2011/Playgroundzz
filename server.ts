import http from 'http';
import path from 'path';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import {
  CHARADES_PROMPTS,
  DEFAULT_TREASURE_CLUES,
  DRAWING_PROMPTS,
  IMPOSTER_WORD_PAIRS,
  QUIZ_QUESTIONS,
  SECRET_MISSIONS,
  SIMON_COMMANDS,
  TEAM_CHALLENGES_DECK,
  WHO_AM_I_CHARACTERS,
  WORD_BATTLE_CATEGORIES,
  getGameById,
} from './src/data/games';
import {
  drawUniqueBatch,
  drawUniqueIndices,
  drawUniqueItem,
} from './src/lib/deck';
import type {
  DrawStroke,
  GameSession,
  GameSettings,
  Player,
  RoomState,
  RoomSummary,
  ServerMessage,
  TeamId,
} from './src/shared/types';

const PORT = Number(process.env.PORT) || 3000;
const app = express();
app.use(express.json());

// Basic health check endpoint
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, rooms: rooms.size });
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

interface ClientMeta {
  ws: WebSocket;
  playerId: string | null;
  roomCode: string | null;
}

const rooms = new Map<string, RoomState>();
const clients = new Set<ClientMeta>();
let serverUsedDeck: Record<string, string[]> = {};

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function send(ws: WebSocket, msg: ServerMessage) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function broadcastRoom(room: RoomState) {
  room.version += 1;
  const payload = JSON.stringify({ type: 'room:state', room } satisfies ServerMessage);
  for (const client of clients) {
    if (client.roomCode === room.code && client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(payload);
    }
  }
}

function getRoomSummaries(): RoomSummary[] {
  const list: RoomSummary[] = [];
  for (const room of rooms.values()) {
    const game = getGameById(room.selectedGameId);
    const host = room.players.find((p) => p.id === room.hostId);
    list.push({
      code: room.code,
      name: room.name,
      hostName: host?.name ?? 'Host',
      gameId: room.selectedGameId,
      playerCount: room.players.length,
      maxPlayers: game.maxPlayers,
      status: room.status,
    });
  }
  return list.sort((a, b) => b.playerCount - a.playerCount);
}

function broadcastRoomList() {
  const payload = JSON.stringify({
    type: 'room:list',
    rooms: getRoomSummaries(),
  } satisfies ServerMessage);
  for (const client of clients) {
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(payload);
    }
  }
}

function getDeckMap(room: RoomState): Record<string, string[]> {
  if (!room.usedDeck) room.usedDeck = { ...serverUsedDeck };
  return room.usedDeck;
}

function saveDeckMap(room: RoomState, next: Record<string, string[]>) {
  room.usedDeck = next;
  serverUsedDeck = next;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function createInitialSession(room: RoomState): GameSession {
  const game = getGameById(room.selectedGameId);
  const now = Date.now();
  const s = room.settings;
  const activeIds = room.players.map((p) => p.id);

  const session: GameSession = {
    gameId: game.id,
    engineType: game.engineType,
    phase: 'ACTIVE',
    round: 1,
    maxRounds: s.rounds,
    startedAt: now,
    phaseEndsAt: now + s.durationMinutes * 60 * 1000,
    pausedRemainingMs: null,
    isPaused: false,
    activePlayerId: activeIds[0] ?? null,
    currentPrompt: '',
    currentCategory: '',
    secretWord: '',
    imposterHint: '',
    imposterIds: [],
    votes: {},
    roundWinner: null,
    teamScores: { ALPHA: 0, BRAVO: 0 },
    quizIndex: 0,
    quizAnswers: {},
    wordChain: [],
    checkedClues: [],
    customClues: [...DEFAULT_TREASURE_CLUES],
    drawStrokes: [],
    log: [
      {
        id: `log-${now}`,
        timestamp: now,
        text: `${game.name} started with ${room.players.length} players.`,
      },
    ],
    revealedCards: [],
    simonCommand: SIMON_COMMANDS[0].text,
    simonIsTrap: SIMON_COMMANDS[0].isTrap,
    roundPointsEarned: 0,
    foundOrder: [],
  };

  // Reset player statuses & role labels
  room.players.forEach((p) => {
    p.status = 'ACTIVE';
    p.roleLabel = undefined;
    p.secretWord = undefined;
    p.missionText = undefined;
    p.missionDone = false;
  });

  if (game.engineType === 'hide_seek' || game.engineType === 'tag_referee') {
    const count = Math.min(Math.max(1, s.seekerCount), Math.max(1, room.players.length - 1));
    const seekerPool = s.randomSeeker ? shuffle(activeIds) : activeIds;
    const seekerIds = new Set(seekerPool.slice(0, count));
    room.players.forEach((p) => {
      if (seekerIds.has(p.id)) {
        p.status = 'SEEKING';
        p.roleLabel = game.id === 'manhunt' ? 'Hunter' : game.id === 'sardines' ? 'Hider' : 'Seeker';
      } else {
        p.status = 'HIDING';
        p.roleLabel = game.id === 'manhunt' ? 'Runner' : game.id === 'sardines' ? 'Searcher' : 'Hider';
      }
    });
    session.phase = s.hidingSeconds > 0 ? 'HIDING' : 'ACTIVE';
    session.phaseEndsAt =
      s.hidingSeconds > 0
        ? now + s.hidingSeconds * 1000
        : now + s.durationMinutes * 60 * 1000;
  } else if (game.engineType === 'imposter') {
    const res = drawUniqueItem('imposter', IMPOSTER_WORD_PAIRS, (p) => p.word, getDeckMap(room));
    saveDeckMap(room, res.usedDeck);
    const pair = res.item;
    const impCount = Math.min(Math.max(1, s.imposterCount), Math.max(1, Math.floor(room.players.length / 2)));
    const impIds = shuffle(activeIds).slice(0, impCount);
    session.secretWord = pair.word;
    session.currentCategory = pair.category;
    session.imposterHint = pair.hint;
    session.imposterIds = impIds;
    session.phaseEndsAt = now + s.durationMinutes * 60 * 1000;
    room.players.forEach((p) => {
      const isImp = impIds.includes(p.id);
      p.status = isImp ? 'IMPOSTER' : 'CREW';
      p.roleLabel = isImp ? 'Imposter' : 'Crew';
      p.secretWord = isImp ? `HINT: ${pair.hint}` : pair.word;
    });
  } else if (game.engineType === 'charades') {
    const res = drawUniqueItem('charades', CHARADES_PROMPTS, (p) => p.text, getDeckMap(room));
    saveDeckMap(room, res.usedDeck);
    session.currentPrompt = res.item.text;
    session.currentCategory = res.item.category;
    session.phaseEndsAt = now + s.turnSeconds * 1000;
  } else if (game.engineType === 'drawing') {
    const res = drawUniqueItem('drawing', DRAWING_PROMPTS, (p) => p, getDeckMap(room));
    saveDeckMap(room, res.usedDeck);
    session.currentPrompt = res.item;
    session.currentCategory = 'Sketch';
    session.phaseEndsAt = now + s.turnSeconds * 1000;
  } else if (game.engineType === 'quiz') {
    const count = Math.min(s.rounds, QUIZ_QUESTIONS.length);
    const res = drawUniqueIndices('quiz', QUIZ_QUESTIONS.length, count, getDeckMap(room));
    saveDeckMap(room, res.usedDeck);
    session.quizOrder = res.indices;
    session.quizIndex = 0;
    const firstQ = QUIZ_QUESTIONS[res.indices[0]];
    session.currentPrompt = firstQ.q;
    session.currentCategory = firstQ.category;
    session.phaseEndsAt = now + s.turnSeconds * 1000;
  } else if (game.engineType === 'word_battle') {
    const res = drawUniqueItem('word_battle', WORD_BATTLE_CATEGORIES, (p) => p, getDeckMap(room));
    saveDeckMap(room, res.usedDeck);
    session.currentPrompt = res.item;
    session.currentCategory = 'Rapid Chain';
    session.phaseEndsAt = now + s.turnSeconds * 1000;
  } else if (game.engineType === 'who_am_i') {
    const res = drawUniqueItem('who_am_i', WHO_AM_I_CHARACTERS, (c) => c.name, getDeckMap(room));
    saveDeckMap(room, res.usedDeck);
    session.currentPrompt = res.item.name;
    session.currentCategory = res.item.category;
    session.phaseEndsAt = now + s.turnSeconds * 1000;
  } else if (game.engineType === 'simon_says') {
    const res = drawUniqueItem('simon_says', SIMON_COMMANDS, (c) => c.text, getDeckMap(room));
    saveDeckMap(room, res.usedDeck);
    session.simonCommand = res.item.text;
    session.simonIsTrap = res.item.isTrap;
    session.currentPrompt = res.item.text;
    session.phaseEndsAt = null;
  } else if (game.engineType === 'mission') {
    const res = drawUniqueBatch('mission', SECRET_MISSIONS, room.players.length, (m) => m, getDeckMap(room));
    saveDeckMap(room, res.usedDeck);
    room.players.forEach((p, idx) => {
      p.missionText = res.batch[idx % res.batch.length];
      p.missionDone = false;
    });
    session.phaseEndsAt = now + s.durationMinutes * 60 * 1000;
  } else if (game.engineType === 'treasure_hunt') {
    const res = drawUniqueBatch('treasure', DEFAULT_TREASURE_CLUES, 6, (c) => c.id, getDeckMap(room));
    saveDeckMap(room, res.usedDeck);
    session.customClues = res.batch.map((c) => ({ ...c }));
  } else if (game.engineType === 'team_challenge') {
    const res = drawUniqueItem('team_challenge', TEAM_CHALLENGES_DECK, (c) => c.title, getDeckMap(room));
    saveDeckMap(room, res.usedDeck);
    session.currentPrompt = res.item.title;
    session.currentCategory = res.item.detail;
    session.phaseEndsAt = now + s.turnSeconds * 1000;
  }

  return session;
}

function advanceTurn(room: RoomState) {
  const s = room.session;
  if (!s || room.players.length === 0) return;
  const idx = room.players.findIndex((p) => p.id === s.activePlayerId);
  const nextIdx = (idx + 1) % room.players.length;
  s.activePlayerId = room.players[nextIdx].id;
  if (nextIdx === 0) {
    s.round += 1;
  }
}

function addLog(session: GameSession, text: string) {
  session.log = [
    { id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, timestamp: Date.now(), text },
    ...session.log.slice(0, 24),
  ];
}

wss.on('connection', (ws) => {
  const meta: ClientMeta = { ws, playerId: null, roomCode: null };
  clients.add(meta);

  // Immediately publish discoverable LAN rooms
  send(ws, { type: 'room:list', rooms: getRoomSummaries() });

  ws.on('message', (raw) => {
    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(String(raw));
    } catch {
      return;
    }

    const type = String(msg.type || '');

    if (type === 'ping') {
      send(ws, { type: 'pong', ts: Date.now() });
      return;
    }

    if (type === 'room:list') {
      send(ws, { type: 'room:list', rooms: getRoomSummaries() });
      return;
    }

    if (type === 'room:create') {
      const player = msg.player as { id: string; name: string; avatarEmoji: string; avatarColor: string };
      if (!player?.id || !player?.name) {
        send(ws, { type: 'room:error', message: 'Invalid player profile.' });
        return;
      }
      const gameId = String(msg.gameId || 'hide-and-seek');
      const game = getGameById(gameId);
      const code = generateRoomCode();
      const host: Player = {
        id: player.id,
        name: player.name.trim().slice(0, 24),
        avatarEmoji: player.avatarEmoji || '🦊',
        avatarColor: player.avatarColor || '#B8F830',
        isHost: true,
        isReady: true,
        isConnected: true,
        team: game.defaultSettings.teamMode ? 'ALPHA' : 'NONE',
        status: 'ACTIVE',
        score: 0,
        wins: 0,
        lastSeen: Date.now(),
      };
      const room: RoomState = {
        code,
        name: String(msg.roomName || `${host.name}'s Room`).slice(0, 32),
        hostId: host.id,
        createdAt: Date.now(),
        status: 'LOBBY',
        selectedGameId: game.id,
        settings: { ...game.defaultSettings },
        players: [host],
        session: null,
        connectionMode: 'lan',
        version: 1,
      };
      rooms.set(code, room);
      meta.playerId = host.id;
      meta.roomCode = code;
      broadcastRoom(room);
      broadcastRoomList();
      return;
    }

    if (type === 'room:join') {
      const code = String(msg.code || '').toUpperCase().trim();
      const player = msg.player as { id: string; name: string; avatarEmoji: string; avatarColor: string };
      const room = rooms.get(code);
      if (!room) {
        send(ws, { type: 'room:error', message: `Room ${code} not found on this local network.` });
        return;
      }
      if (!player?.id || !player?.name) {
        send(ws, { type: 'room:error', message: 'Invalid player profile.' });
        return;
      }
      // Idempotent join: avoid duplicate player entries on reconnect
      const existing = room.players.find((p) => p.id === player.id);
      if (existing) {
        existing.isConnected = true;
        existing.name = player.name.trim().slice(0, 24);
        existing.avatarEmoji = player.avatarEmoji || existing.avatarEmoji;
        existing.avatarColor = player.avatarColor || existing.avatarColor;
        existing.lastSeen = Date.now();
      } else {
        const game = getGameById(room.selectedGameId);
        if (room.players.length >= game.maxPlayers) {
          send(ws, { type: 'room:error', message: `Room ${code} is full (${game.maxPlayers} max).` });
          return;
        }
        const alphaCount = room.players.filter((p) => p.team === 'ALPHA').length;
        const bravoCount = room.players.filter((p) => p.team === 'BRAVO').length;
        const autoTeam: TeamId = room.settings.teamMode
          ? alphaCount <= bravoCount
            ? 'ALPHA'
            : 'BRAVO'
          : 'NONE';

        room.players.push({
          id: player.id,
          name: player.name.trim().slice(0, 24),
          avatarEmoji: player.avatarEmoji || '🐺',
          avatarColor: player.avatarColor || '#38BDF8',
          isHost: false,
          isReady: false,
          isConnected: true,
          team: autoTeam,
          status: 'ACTIVE',
          score: 0,
          wins: 0,
          lastSeen: Date.now(),
        });
      }
      meta.playerId = player.id;
      meta.roomCode = code;
      broadcastRoom(room);
      broadcastRoomList();
      return;
    }

    const room = meta.roomCode ? rooms.get(meta.roomCode) : undefined;
    if (!room) return;

    if (type === 'room:leave') {
      const pid = meta.playerId;
      if (pid) {
        room.players = room.players.filter((p) => p.id !== pid);
        if (room.players.length === 0) {
          rooms.delete(room.code);
        } else {
          if (room.hostId === pid) {
            const nextHost = room.players.find((p) => p.isConnected && !p.isLocalGhost) ?? room.players[0];
            room.hostId = nextHost.id;
            room.players.forEach((p) => {
              p.isHost = p.id === nextHost.id;
            });
          }
          broadcastRoom(room);
        }
      }
      meta.roomCode = null;
      send(ws, { type: 'room:left' });
      broadcastRoomList();
      return;
    }

    if (type === 'room:update_player') {
      const targetId = String(msg.targetId || meta.playerId || '');
      const target = room.players.find((p) => p.id === targetId);
      if (!target) return;
      if (meta.playerId !== room.hostId && meta.playerId !== targetId) return;
      if (typeof msg.isReady === 'boolean') target.isReady = msg.isReady;
      if (typeof msg.team === 'string' && ['NONE', 'ALPHA', 'BRAVO'].includes(msg.team)) {
        target.team = msg.team as TeamId;
      }
      if (typeof msg.name === 'string' && msg.name.trim()) {
        target.name = msg.name.trim().slice(0, 24);
      }
      target.lastSeen = Date.now();
      broadcastRoom(room);
      return;
    }

    if (type === 'room:add_local' && meta.playerId === room.hostId) {
      const name = String(msg.name || '').trim().slice(0, 24);
      if (!name) return;
      const alphaCount = room.players.filter((p) => p.team === 'ALPHA').length;
      const bravoCount = room.players.filter((p) => p.team === 'BRAVO').length;
      room.players.push({
        id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name,
        avatarEmoji: String(msg.avatarEmoji || '🦉'),
        avatarColor: String(msg.avatarColor || '#F59E0B'),
        isHost: false,
        isReady: true,
        isConnected: true,
        isLocalGhost: true,
        team: room.settings.teamMode ? (alphaCount <= bravoCount ? 'ALPHA' : 'BRAVO') : 'NONE',
        status: 'ACTIVE',
        score: 0,
        wins: 0,
        lastSeen: Date.now(),
      });
      broadcastRoom(room);
      broadcastRoomList();
      return;
    }

    if (type === 'room:kick' && meta.playerId === room.hostId) {
      const targetId = String(msg.targetId || '');
      if (targetId === room.hostId) return;
      room.players = room.players.filter((p) => p.id !== targetId);
      for (const c of clients) {
        if (c.roomCode === room.code && c.playerId === targetId) {
          c.roomCode = null;
          send(c.ws, { type: 'room:left', reason: 'Removed by host.' });
        }
      }
      broadcastRoom(room);
      broadcastRoomList();
      return;
    }

    if (type === 'room:select_game' && meta.playerId === room.hostId) {
      const game = getGameById(String(msg.gameId || 'hide-and-seek'));
      room.selectedGameId = game.id;
      room.settings = { ...game.defaultSettings };
      if (game.defaultSettings.teamMode) {
        room.players.forEach((p, i) => {
          p.team = i % 2 === 0 ? 'ALPHA' : 'BRAVO';
        });
      } else {
        room.players.forEach((p) => {
          p.team = 'NONE';
        });
      }
      broadcastRoom(room);
      broadcastRoomList();
      return;
    }

    if (type === 'room:config' && meta.playerId === room.hostId) {
      const patch = (msg.settings || {}) as Partial<GameSettings>;
      room.settings = { ...room.settings, ...patch };
      broadcastRoom(room);
      return;
    }

    if (type === 'room:start' && meta.playerId === room.hostId) {
      room.status = 'PLAYING';
      room.session = createInitialSession(room);
      broadcastRoom(room);
      broadcastRoomList();
      return;
    }

    if (type === 'room:return_lobby' && meta.playerId === room.hostId) {
      room.status = 'LOBBY';
      room.session = null;
      room.players.forEach((p) => {
        p.status = 'ACTIVE';
        p.roleLabel = undefined;
        p.secretWord = undefined;
        p.missionText = undefined;
        p.missionDone = false;
      });
      broadcastRoom(room);
      broadcastRoomList();
      return;
    }

    if (type === 'game:draw_stroke') {
      const stroke = msg.stroke as DrawStroke;
      if (!stroke || !room.session) return;
      if (!room.session.drawStrokes.some((s) => s.id === stroke.id)) {
        room.session.drawStrokes.push(stroke);
      }
      const payload = JSON.stringify({
        type: 'game:stroke',
        roomCode: room.code,
        stroke,
      } satisfies ServerMessage);
      for (const c of clients) {
        if (c.roomCode === room.code && c.ws !== ws && c.ws.readyState === WebSocket.OPEN) {
          c.ws.send(payload);
        }
      }
      return;
    }

    if (type === 'game:clear_canvas') {
      if (!room.session) return;
      room.session.drawStrokes = [];
      const payload = JSON.stringify({
        type: 'game:clear_canvas',
        roomCode: room.code,
      } satisfies ServerMessage);
      for (const c of clients) {
        if (c.roomCode === room.code && c.ws.readyState === WebSocket.OPEN) {
          c.ws.send(payload);
        }
      }
      return;
    }

    if (type === 'game:action') {
      const session = room.session;
      if (!session) return;
      const action = String(msg.action || '');
      const now = Date.now();

      if (action === 'begin_seeking') {
        session.phase = 'ACTIVE';
        session.phaseEndsAt = now + room.settings.durationMinutes * 60 * 1000;
        addLog(session, 'Hiding countdown finished. Seekers released!');
      } else if (action === 'toggle_pause') {
        if (!session.isPaused) {
          session.isPaused = true;
          session.pausedRemainingMs = session.phaseEndsAt ? Math.max(0, session.phaseEndsAt - now) : null;
          session.phaseEndsAt = null;
        } else {
          session.isPaused = false;
          session.phaseEndsAt = session.pausedRemainingMs != null ? now + session.pausedRemainingMs : null;
          session.pausedRemainingMs = null;
        }
      } else if (action === 'set_player_status') {
        const target = room.players.find((p) => p.id === msg.targetId);
        if (target && typeof msg.status === 'string') {
          target.status = msg.status as Player['status'];
          if (target.status === 'FOUND' || target.status === 'OUT') {
            if (!session.foundOrder.includes(target.id)) {
              session.foundOrder.push(target.id);
            }
            const seeker = room.players.find((p) => p.status === 'SEEKING');
            if (seeker) seeker.score += 30;
            addLog(session, `${target.name} marked ${target.status.toLowerCase()}.`);
            const remainingHiders = room.players.filter((p) => p.status === 'HIDING' || p.status === 'ACTIVE');
            if (remainingHiders.length <= 1 && (session.engineType === 'hide_seek' || session.engineType === 'tag_referee' || session.engineType === 'simon_says')) {
              const winner = remainingHiders[0] ?? room.players.find((p) => p.status === 'SEEKING');
              if (winner) {
                winner.score += 60;
                winner.wins += 1;
                session.roundWinner = winner.name;
                addLog(session, `${winner.name} wins Round ${session.round}!`);
              }
              session.phase = session.round >= session.maxRounds ? 'FINISHED' : 'ROUND_END';
            }
          } else if (target.status === 'FROZEN') {
            addLog(session, `${target.name} was frozen.`);
          } else if (target.status === 'HIDING' || target.status === 'ACTIVE') {
            addLog(session, `${target.name} is back in play.`);
          }
        }
      } else if (action === 'award_point') {
        const target = room.players.find((p) => p.id === msg.targetId);
        const delta = Number(msg.delta || 10);
        if (target) {
          target.score = Math.max(0, target.score + delta);
          addLog(session, `${target.name} ${delta >= 0 ? '+' : ''}${delta} pts.`);
        }
      } else if (action === 'team_score') {
        const team = msg.team as 'ALPHA' | 'BRAVO';
        const delta = Number(msg.delta || 1);
        if (team === 'ALPHA' || team === 'BRAVO') {
          session.teamScores[team] = Math.max(0, session.teamScores[team] + delta);
          addLog(session, `Team ${team} ${delta >= 0 ? '+' : ''}${delta} pts.`);
        }
      } else if (action === 'imposter_vote') {
        const voterId = String(msg.voterId || meta.playerId || '');
        const suspectId = String(msg.suspectId || '');
        if (voterId && suspectId) {
          session.votes[voterId] = suspectId;
          addLog(session, `A vote has been locked in (${Object.keys(session.votes).length}/${room.players.length}).`);
        }
      } else if (action === 'imposter_reveal') {
        session.phase = 'FINISHED';
        const counts = new Map<string, number>();
        Object.values(session.votes).forEach((id) => counts.set(id, (counts.get(id) ?? 0) + 1));
        let topId = '';
        let topVotes = -1;
        counts.forEach((v, k) => {
          if (v > topVotes) {
            topVotes = v;
            topId = k;
          }
        });
        const imposterWon = !session.imposterIds.includes(topId);
        if (imposterWon) {
          room.players.forEach((p) => {
            if (session.imposterIds.includes(p.id)) {
              p.score += 80;
              p.wins += 1;
            }
          });
          session.roundWinner = 'Imposter Survived';
          addLog(session, `Imposter escaped! Secret word was ${session.secretWord}.`);
        } else {
          room.players.forEach((p) => {
            if (!session.imposterIds.includes(p.id)) {
              p.score += 40;
              p.wins += 1;
            }
          });
          session.roundWinner = 'Crew Caught the Imposter';
          addLog(session, `Crew wins! Secret word was ${session.secretWord}.`);
        }
      } else if (action === 'next_prompt') {
        const scored = Boolean(msg.scored);
        if (scored && session.activePlayerId) {
          const p = room.players.find((pl) => pl.id === session.activePlayerId);
          if (p) {
            p.score += session.engineType === 'drawing' ? 30 : session.engineType === 'who_am_i' ? 35 : 25;
            if (p.team === 'ALPHA' || p.team === 'BRAVO') {
              session.teamScores[p.team] += 1;
            }
            addLog(session, `${p.name} scored on "${session.currentPrompt}"!`);
          }
        }
        if (session.engineType === 'charades') {
          const res = drawUniqueItem('charades', CHARADES_PROMPTS, (p) => p.text, getDeckMap(room));
          saveDeckMap(room, res.usedDeck);
          session.currentPrompt = res.item.text;
          session.currentCategory = res.item.category;
          if (msg.rotateTurn) {
            advanceTurn(room);
            session.phaseEndsAt = now + room.settings.turnSeconds * 1000;
          }
        } else if (session.engineType === 'drawing') {
          const res = drawUniqueItem('drawing', DRAWING_PROMPTS, (p) => p, getDeckMap(room));
          saveDeckMap(room, res.usedDeck);
          session.currentPrompt = res.item;
          session.drawStrokes = [];
          advanceTurn(room);
          session.phaseEndsAt = now + room.settings.turnSeconds * 1000;
        } else if (session.engineType === 'who_am_i') {
          const res = drawUniqueItem('who_am_i', WHO_AM_I_CHARACTERS, (c) => c.name, getDeckMap(room));
          saveDeckMap(room, res.usedDeck);
          session.currentPrompt = res.item.name;
          session.currentCategory = res.item.category;
          advanceTurn(room);
          session.phaseEndsAt = now + room.settings.turnSeconds * 1000;
        } else if (session.engineType === 'simon_says') {
          const res = drawUniqueItem('simon_says', SIMON_COMMANDS, (c) => c.text, getDeckMap(room));
          saveDeckMap(room, res.usedDeck);
          session.simonCommand = res.item.text;
          session.simonIsTrap = res.item.isTrap;
          session.currentPrompt = res.item.text;
        } else if (session.engineType === 'team_challenge') {
          const res = drawUniqueItem('team_challenge', TEAM_CHALLENGES_DECK, (c) => c.title, getDeckMap(room));
          saveDeckMap(room, res.usedDeck);
          session.currentPrompt = res.item.title;
          session.currentCategory = res.item.detail;
          session.round += 1;
          session.phaseEndsAt = now + room.settings.turnSeconds * 1000;
        }
      } else if (action === 'quiz_answer') {
        const playerId = String(msg.playerId || meta.playerId || '');
        const choice = Number(msg.choice);
        const qIdx = session.quizOrder?.[session.quizIndex] ?? (session.quizIndex % QUIZ_QUESTIONS.length);
        const q = QUIZ_QUESTIONS[qIdx];
        session.quizAnswers[playerId] = choice;
        if (choice === q.answer) {
          const p = room.players.find((pl) => pl.id === playerId);
          if (p) p.score += 20;
        }
      } else if (action === 'quiz_next') {
        const nextIdx = session.quizIndex + 1;
        const limit = session.quizOrder?.length ?? Math.min(room.settings.rounds, QUIZ_QUESTIONS.length);
        if (nextIdx >= limit) {
          session.phase = 'FINISHED';
          const sorted = [...room.players].sort((a, b) => b.score - a.score);
          session.roundWinner = sorted[0]?.name ?? 'Winner';
          if (sorted[0]) sorted[0].wins += 1;
        } else {
          session.quizIndex = nextIdx;
          session.quizAnswers = {};
          const qIdx = session.quizOrder?.[nextIdx] ?? (nextIdx % QUIZ_QUESTIONS.length);
          session.currentPrompt = QUIZ_QUESTIONS[qIdx].q;
          session.currentCategory = QUIZ_QUESTIONS[qIdx].category;
          session.phaseEndsAt = now + room.settings.turnSeconds * 1000;
        }
      } else if (action === 'word_pass') {
        const word = String(msg.word || '').trim();
        if (word) {
          session.wordChain.unshift(word);
          const p = room.players.find((pl) => pl.id === session.activePlayerId);
          if (p) p.score += 5;
        }
        advanceTurn(room);
        session.phaseEndsAt = now + room.settings.turnSeconds * 1000;
      } else if (action === 'word_new_category') {
        const res = drawUniqueItem('word_battle', WORD_BATTLE_CATEGORIES, (p) => p, getDeckMap(room));
        saveDeckMap(room, res.usedDeck);
        session.currentPrompt = res.item;
        session.wordChain = [];
        session.phaseEndsAt = now + room.settings.turnSeconds * 1000;
      } else if (action === 'toggle_clue') {
        const clueId = String(msg.clueId || '');
        const clue = session.customClues.find((c) => c.id === clueId);
        if (clue) {
          if (session.checkedClues.includes(clueId)) {
            session.checkedClues = session.checkedClues.filter((id) => id !== clueId);
          } else {
            session.checkedClues.push(clueId);
            addLog(session, `Clue completed: "${clue.text}" (+${clue.points} pts)`);
          }
        }
      } else if (action === 'add_clue') {
        const text = String(msg.text || '').trim().slice(0, 120);
        if (text) {
          session.customClues.push({
            id: `clue-${now}`,
            text,
            points: Number(msg.points || 30),
          });
        }
      } else if (action === 'complete_mission') {
        const target = room.players.find((p) => p.id === msg.targetId);
        if (target && !target.missionDone) {
          target.missionDone = true;
          target.score += 50;
          addLog(session, `${target.name} completed a secret mission (+50 pts).`);
        }
      } else if (action === 'next_round') {
        const nextRound = session.round + 1;
        const fresh = createInitialSession(room);
        fresh.round = nextRound;
        room.session = fresh;
      } else if (action === 'end_game') {
        session.phase = 'FINISHED';
        room.status = 'ENDED';
        if (room.settings.teamMode) {
          session.roundWinner =
            session.teamScores.ALPHA === session.teamScores.BRAVO
              ? 'Draw'
              : session.teamScores.ALPHA > session.teamScores.BRAVO
                ? 'Team Alpha'
                : 'Team Bravo';
        } else {
          const sorted = [...room.players].sort((a, b) => b.score - a.score);
          session.roundWinner = sorted[0]?.name ?? 'Everyone';
          if (sorted[0]) sorted[0].wins += 1;
        }
        addLog(session, `Match complete! Winner: ${session.roundWinner}.`);
      }

      broadcastRoom(room);
    }
  });

  ws.on('close', () => {
    clients.delete(meta);
    if (meta.roomCode && meta.playerId) {
      const room = rooms.get(meta.roomCode);
      if (room) {
        const player = room.players.find((p) => p.id === meta.playerId);
        if (player) {
          player.isConnected = false;
          player.lastSeen = Date.now();
        }
        if (room.hostId === meta.playerId) {
          const fallbackHost = room.players.find((p) => p.isConnected && !p.isLocalGhost);
          if (fallbackHost) {
            room.hostId = fallbackHost.id;
            room.players.forEach((p) => {
              p.isHost = p.id === fallbackHost.id;
            });
          }
        }
        broadcastRoom(room);
        broadcastRoomList();
      }
    }
  });
});

async function start() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`PLAYGROUND server listening on http://localhost:${PORT}`);
  });
}

start();
