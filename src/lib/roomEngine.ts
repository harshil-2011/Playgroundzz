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
} from '../data/games';
import {
  drawUniqueBatch,
  drawUniqueIndices,
  drawUniqueItem,
  mergeWithStoredDecks,
  persistUsedDecks,
} from './deck';
import type {
  GameSession,
  GameSettings,
  Player,
  RoomState,
  TeamId,
} from '../shared/types';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function makeLocalCode(): string {
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function addLog(session: GameSession, text: string) {
  session.log = [
    {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
      text,
    },
    ...session.log.slice(0, 24),
  ];
}

export function createLocalRoom(params: {
  player: { id: string; name: string; avatarEmoji: string; avatarColor: string };
  gameId: string;
  roomName?: string;
}): RoomState {
  const game = getGameById(params.gameId);
  const host: Player = {
    id: params.player.id,
    name: params.player.name,
    avatarEmoji: params.player.avatarEmoji,
    avatarColor: params.player.avatarColor,
    isHost: true,
    isReady: true,
    isConnected: true,
    team: game.defaultSettings.teamMode ? 'ALPHA' : 'NONE',
    status: 'ACTIVE',
    score: 0,
    wins: 0,
    lastSeen: Date.now(),
  };
  return {
    code: makeLocalCode(),
    name: params.roomName || `${host.name}'s Room`,
    hostId: host.id,
    createdAt: Date.now(),
    status: 'LOBBY',
    selectedGameId: game.id,
    settings: { ...game.defaultSettings },
    players: [host],
    session: null,
    connectionMode: 'local',
    version: 1,
  };
}

export function buildLocalSession(room: RoomState): GameSession {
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

  room.players.forEach((p) => {
    p.status = 'ACTIVE';
    p.roleLabel = undefined;
    p.secretWord = undefined;
    p.missionText = undefined;
    p.missionDone = false;
  });

  const deckMapStart = mergeWithStoredDecks(room.usedDeck);
  const saveDeck = (next: Record<string, string[]>) => {
    room.usedDeck = next;
    persistUsedDecks(next);
  };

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
      s.hidingSeconds > 0 ? now + s.hidingSeconds * 1000 : now + s.durationMinutes * 60 * 1000;
  } else if (game.engineType === 'imposter') {
    const res = drawUniqueItem('imposter', IMPOSTER_WORD_PAIRS, (p) => p.word, deckMapStart);
    saveDeck(res.usedDeck);
    const pair = res.item;
    const impCount = Math.min(Math.max(1, s.imposterCount), Math.max(1, Math.floor(room.players.length / 2)));
    const impIds = shuffle(activeIds).slice(0, impCount);
    session.secretWord = pair.word;
    session.currentCategory = pair.category;
    session.imposterHint = pair.hint;
    session.imposterIds = impIds;
    room.players.forEach((p) => {
      const isImp = impIds.includes(p.id);
      p.status = isImp ? 'IMPOSTER' : 'CREW';
      p.roleLabel = isImp ? 'Imposter' : 'Crew';
      p.secretWord = isImp ? `HINT: ${pair.hint}` : pair.word;
    });
  } else if (game.engineType === 'charades') {
    const res = drawUniqueItem('charades', CHARADES_PROMPTS, (p) => p.text, deckMapStart);
    saveDeck(res.usedDeck);
    session.currentPrompt = res.item.text;
    session.currentCategory = res.item.category;
    session.phaseEndsAt = now + s.turnSeconds * 1000;
  } else if (game.engineType === 'drawing') {
    const res = drawUniqueItem('drawing', DRAWING_PROMPTS, (p) => p, deckMapStart);
    saveDeck(res.usedDeck);
    session.currentPrompt = res.item;
    session.currentCategory = 'Sketch';
    session.phaseEndsAt = now + s.turnSeconds * 1000;
  } else if (game.engineType === 'quiz') {
    const count = Math.min(s.rounds, QUIZ_QUESTIONS.length);
    const res = drawUniqueIndices('quiz', QUIZ_QUESTIONS.length, count, deckMapStart);
    saveDeck(res.usedDeck);
    session.quizOrder = res.indices;
    session.quizIndex = 0;
    const firstQ = QUIZ_QUESTIONS[res.indices[0]];
    session.currentPrompt = firstQ.q;
    session.currentCategory = firstQ.category;
    session.phaseEndsAt = now + s.turnSeconds * 1000;
  } else if (game.engineType === 'word_battle') {
    const res = drawUniqueItem('word_battle', WORD_BATTLE_CATEGORIES, (p) => p, deckMapStart);
    saveDeck(res.usedDeck);
    session.currentPrompt = res.item;
    session.currentCategory = 'Rapid Chain';
    session.phaseEndsAt = now + s.turnSeconds * 1000;
  } else if (game.engineType === 'who_am_i') {
    const res = drawUniqueItem('who_am_i', WHO_AM_I_CHARACTERS, (c) => c.name, deckMapStart);
    saveDeck(res.usedDeck);
    session.currentPrompt = res.item.name;
    session.currentCategory = res.item.category;
    session.phaseEndsAt = now + s.turnSeconds * 1000;
  } else if (game.engineType === 'simon_says') {
    const res = drawUniqueItem('simon_says', SIMON_COMMANDS, (c) => c.text, deckMapStart);
    saveDeck(res.usedDeck);
    session.simonCommand = res.item.text;
    session.simonIsTrap = res.item.isTrap;
    session.currentPrompt = res.item.text;
    session.phaseEndsAt = null;
  } else if (game.engineType === 'mission') {
    const res = drawUniqueBatch('mission', SECRET_MISSIONS, room.players.length, (m) => m, deckMapStart);
    saveDeck(res.usedDeck);
    room.players.forEach((p, idx) => {
      p.missionText = res.batch[idx % res.batch.length];
      p.missionDone = false;
    });
  } else if (game.engineType === 'treasure_hunt') {
    const res = drawUniqueBatch('treasure', DEFAULT_TREASURE_CLUES, 6, (c) => c.id, deckMapStart);
    saveDeck(res.usedDeck);
    session.customClues = res.batch.map((c) => ({ ...c }));
  } else if (game.engineType === 'team_challenge') {
    const res = drawUniqueItem('team_challenge', TEAM_CHALLENGES_DECK, (c) => c.title, deckMapStart);
    saveDeck(res.usedDeck);
    session.currentPrompt = res.item.title;
    session.currentCategory = res.item.detail;
    session.phaseEndsAt = now + s.turnSeconds * 1000;
  }

  return session;
}

export function applyLocalAction(
  prev: RoomState,
  action: string,
  payload: Record<string, unknown>,
  actorId: string
): RoomState {
  const room: RoomState = structuredClone(prev);
  room.version += 1;

  if (action === 'update_player') {
    const target = room.players.find((p) => p.id === (payload.targetId ?? actorId));
    if (target) {
      if (typeof payload.isReady === 'boolean') target.isReady = payload.isReady;
      if (typeof payload.team === 'string') target.team = payload.team as TeamId;
      if (typeof payload.name === 'string' && payload.name.trim()) {
        target.name = payload.name.trim().slice(0, 24);
      }
    }
    return room;
  }

  if (action === 'add_local') {
    const name = String(payload.name || '').trim().slice(0, 24);
    if (name) {
      const alphaCount = room.players.filter((p) => p.team === 'ALPHA').length;
      const bravoCount = room.players.filter((p) => p.team === 'BRAVO').length;
      room.players.push({
        id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name,
        avatarEmoji: String(payload.avatarEmoji || '🦉'),
        avatarColor: String(payload.avatarColor || '#F59E0B'),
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
    }
    return room;
  }

  if (action === 'kick') {
    const targetId = String(payload.targetId || '');
    if (targetId !== room.hostId) {
      room.players = room.players.filter((p) => p.id !== targetId);
    }
    return room;
  }

  if (action === 'select_game') {
    const game = getGameById(String(payload.gameId || 'hide-and-seek'));
    room.selectedGameId = game.id;
    room.settings = { ...game.defaultSettings };
    room.players.forEach((p, i) => {
      p.team = game.defaultSettings.teamMode ? (i % 2 === 0 ? 'ALPHA' : 'BRAVO') : 'NONE';
    });
    return room;
  }

  if (action === 'config') {
    room.settings = { ...room.settings, ...(payload.settings as Partial<GameSettings>) };
    return room;
  }

  if (action === 'start') {
    room.status = 'PLAYING';
    room.session = buildLocalSession(room);
    return room;
  }

  if (action === 'return_lobby') {
    room.status = 'LOBBY';
    room.session = null;
    room.players.forEach((p) => {
      p.status = 'ACTIVE';
      p.roleLabel = undefined;
      p.secretWord = undefined;
      p.missionText = undefined;
      p.missionDone = false;
    });
    return room;
  }

  const session = room.session;
  if (!session) return room;
  const now = Date.now();

  const advanceTurn = () => {
    if (room.players.length === 0) return;
    const idx = room.players.findIndex((p) => p.id === session.activePlayerId);
    const nextIdx = (idx + 1) % room.players.length;
    session.activePlayerId = room.players[nextIdx].id;
    if (nextIdx === 0) session.round += 1;
  };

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
    const target = room.players.find((p) => p.id === payload.targetId);
    if (target && typeof payload.status === 'string') {
      target.status = payload.status as Player['status'];
      if (target.status === 'FOUND' || target.status === 'OUT') {
        if (!session.foundOrder.includes(target.id)) session.foundOrder.push(target.id);
        const seeker = room.players.find((p) => p.status === 'SEEKING');
        if (seeker) seeker.score += 30;
        addLog(session, `${target.name} marked ${target.status.toLowerCase()}.`);
        const rem = room.players.filter((p) => p.status === 'HIDING' || p.status === 'ACTIVE');
        if (rem.length <= 1 && (session.engineType === 'hide_seek' || session.engineType === 'tag_referee' || session.engineType === 'simon_says')) {
          const winner = rem[0] ?? room.players.find((p) => p.status === 'SEEKING');
          if (winner) {
            winner.score += 60;
            winner.wins += 1;
            session.roundWinner = winner.name;
            addLog(session, `${winner.name} wins Round ${session.round}!`);
          }
          session.phase = session.round >= session.maxRounds ? 'FINISHED' : 'ROUND_END';
        }
      } else {
        addLog(session, `${target.name} status set to ${target.status.toLowerCase()}.`);
      }
    }
  } else if (action === 'award_point') {
    const target = room.players.find((p) => p.id === payload.targetId);
    const delta = Number(payload.delta ?? 10);
    if (target) {
      target.score = Math.max(0, target.score + delta);
      addLog(session, `${target.name} ${delta >= 0 ? '+' : ''}${delta} pts.`);
    }
  } else if (action === 'team_score') {
    const team = payload.team as 'ALPHA' | 'BRAVO';
    const delta = Number(payload.delta ?? 1);
    if (team === 'ALPHA' || team === 'BRAVO') {
      session.teamScores[team] = Math.max(0, session.teamScores[team] + delta);
      addLog(session, `Team ${team} ${delta >= 0 ? '+' : ''}${delta} pts.`);
    }
  } else if (action === 'imposter_vote') {
    const voterId = String(payload.voterId ?? actorId);
    const suspectId = String(payload.suspectId ?? '');
    if (voterId && suspectId) {
      session.votes[voterId] = suspectId;
      addLog(session, `Vote locked (${Object.keys(session.votes).length}/${room.players.length}).`);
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
    } else {
      room.players.forEach((p) => {
        if (!session.imposterIds.includes(p.id)) {
          p.score += 40;
          p.wins += 1;
        }
      });
      session.roundWinner = 'Crew Caught the Imposter';
    }
  } else if (action === 'next_prompt') {
    if (payload.scored && session.activePlayerId) {
      const p = room.players.find((pl) => pl.id === session.activePlayerId);
      if (p) {
        p.score += session.engineType === 'drawing' ? 30 : session.engineType === 'who_am_i' ? 35 : 25;
        if (p.team === 'ALPHA' || p.team === 'BRAVO') session.teamScores[p.team] += 1;
        addLog(session, `${p.name} scored on "${session.currentPrompt}"!`);
      }
    }
    const deckMap = mergeWithStoredDecks(room.usedDeck);
    const saveDeck = (next: Record<string, string[]>) => {
      room.usedDeck = next;
      persistUsedDecks(next);
    };
    if (session.engineType === 'charades') {
      const res = drawUniqueItem('charades', CHARADES_PROMPTS, (p) => p.text, deckMap);
      saveDeck(res.usedDeck);
      session.currentPrompt = res.item.text;
      session.currentCategory = res.item.category;
      if (payload.rotateTurn) {
        advanceTurn();
        session.phaseEndsAt = now + room.settings.turnSeconds * 1000;
      }
    } else if (session.engineType === 'drawing') {
      const res = drawUniqueItem('drawing', DRAWING_PROMPTS, (p) => p, deckMap);
      saveDeck(res.usedDeck);
      session.currentPrompt = res.item;
      session.drawStrokes = [];
      advanceTurn();
      session.phaseEndsAt = now + room.settings.turnSeconds * 1000;
    } else if (session.engineType === 'who_am_i') {
      const res = drawUniqueItem('who_am_i', WHO_AM_I_CHARACTERS, (c) => c.name, deckMap);
      saveDeck(res.usedDeck);
      session.currentPrompt = res.item.name;
      session.currentCategory = res.item.category;
      advanceTurn();
      session.phaseEndsAt = now + room.settings.turnSeconds * 1000;
    } else if (session.engineType === 'simon_says') {
      const res = drawUniqueItem('simon_says', SIMON_COMMANDS, (c) => c.text, deckMap);
      saveDeck(res.usedDeck);
      session.simonCommand = res.item.text;
      session.simonIsTrap = res.item.isTrap;
      session.currentPrompt = res.item.text;
    } else if (session.engineType === 'team_challenge') {
      const res = drawUniqueItem('team_challenge', TEAM_CHALLENGES_DECK, (c) => c.title, deckMap);
      saveDeck(res.usedDeck);
      session.currentPrompt = res.item.title;
      session.currentCategory = res.item.detail;
      session.round += 1;
      session.phaseEndsAt = now + room.settings.turnSeconds * 1000;
    }
  } else if (action === 'quiz_answer') {
    const pid = String(payload.playerId ?? actorId);
    const choice = Number(payload.choice);
    const qIdx = session.quizOrder?.[session.quizIndex] ?? (session.quizIndex % QUIZ_QUESTIONS.length);
    const q = QUIZ_QUESTIONS[qIdx];
    session.quizAnswers[pid] = choice;
    if (choice === q.answer) {
      const p = room.players.find((pl) => pl.id === pid);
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
    const word = String(payload.word || '').trim();
    if (word) {
      session.wordChain.unshift(word);
      const p = room.players.find((pl) => pl.id === session.activePlayerId);
      if (p) p.score += 5;
    }
    advanceTurn();
    session.phaseEndsAt = now + room.settings.turnSeconds * 1000;
  } else if (action === 'word_new_category') {
    const res = drawUniqueItem('word_battle', WORD_BATTLE_CATEGORIES, (p) => p, mergeWithStoredDecks(room.usedDeck));
    room.usedDeck = res.usedDeck;
    persistUsedDecks(res.usedDeck);
    session.currentPrompt = res.item;
    session.wordChain = [];
    session.phaseEndsAt = now + room.settings.turnSeconds * 1000;
  } else if (action === 'toggle_clue') {
    const clueId = String(payload.clueId || '');
    if (session.checkedClues.includes(clueId)) {
      session.checkedClues = session.checkedClues.filter((id) => id !== clueId);
    } else {
      session.checkedClues.push(clueId);
    }
  } else if (action === 'add_clue') {
    const text = String(payload.text || '').trim().slice(0, 120);
    if (text) {
      session.customClues.push({
        id: `clue-${now}`,
        text,
        points: Number(payload.points || 30),
      });
    }
  } else if (action === 'complete_mission') {
    const target = room.players.find((p) => p.id === payload.targetId);
    if (target && !target.missionDone) {
      target.missionDone = true;
      target.score += 50;
      addLog(session, `${target.name} completed a secret mission.`);
    }
  } else if (action === 'next_round') {
    const nextRound = session.round + 1;
    const fresh = buildLocalSession(room);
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
  }

  return room;
}
