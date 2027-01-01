import { ACHIEVEMENTS, AVATAR_OPTIONS, getGameById } from '../data/games';
import type {
  DailyChallengeDef,
  FriendRecord,
  MatchRecord,
  PlayerProfile,
} from '../shared/types';

const KEYS = {
  profile: 'playground_profile_v1',
  history: 'playground_history_v1',
  friends: 'playground_friends_v1',
  muted: 'playground_muted_v1',
};

export function getTodayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function getLevelFromXp(xp: number): {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
} {
  // Progressive curve: Level 1 = 0, Level 2 = 250, Level 3 = 600, Level 4 = 1050...
  let level = 1;
  let threshold = 0;
  let step = 250;
  while (xp >= threshold + step) {
    threshold += step;
    level += 1;
    step += 100;
  }
  return {
    level,
    currentLevelXp: xp - threshold,
    nextLevelXp: step,
    progressPct: Math.min(100, Math.round(((xp - threshold) / step) * 100)),
  };
}

export function getDailyChallenges(): DailyChallengeDef[] {
  const pool: DailyChallengeDef[] = [
    {
      id: 'dc_hide_seek',
      title: 'Run a Classic Hide & Seek match',
      description: 'Host or finish one round of Hide & Seek with 2+ players.',
      xpReward: 90,
      targetGameId: 'hide-and-seek',
    },
    {
      id: 'dc_imposter',
      title: 'Unmask the Secret Imposter',
      description: 'Complete a full Secret Imposter vote and reveal.',
      xpReward: 95,
      targetGameId: 'secret-imposter',
    },
    {
      id: 'dc_charades',
      title: 'Act It Out',
      description: 'Score points in a round of Charades.',
      xpReward: 80,
      targetGameId: 'charades',
    },
    {
      id: 'dc_quiz',
      title: 'Quick Trivia Sprint',
      description: 'Finish a full Quick Quiz session.',
      xpReward: 75,
      targetGameId: 'quick-quiz',
    },
    {
      id: 'dc_word',
      title: 'Beat the Word Clock',
      description: 'Play a match of Word Battle.',
      xpReward: 80,
      targetGameId: 'word-battle',
    },
    {
      id: 'dc_draw',
      title: 'Live Canvas Round',
      description: 'Finish a round of Drawing Battle.',
      xpReward: 85,
      targetGameId: 'drawing-battle',
    },
  ];
  const dateKey = getTodayKey();
  const seed = dateKey.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return [
    pool[seed % pool.length],
    pool[(seed + 2) % pool.length],
    pool[(seed + 4) % pool.length],
  ];
}

function createDefaultProfile(): PlayerProfile {
  const avatar = AVATAR_OPTIONS[0];
  return {
    id: `pl-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    username: 'Player One',
    avatarEmoji: avatar.emoji,
    avatarColor: avatar.color,
    xp: 0,
    level: 1,
    gamesPlayed: 0,
    gamesWon: 0,
    currentStreak: 0,
    bestStreak: 0,
    minutesPlayed: 0,
    unlockedAchievements: [],
    dailyCompletedIds: [],
    dailyDateKey: getTodayKey(),
    favoriteGameId: null,
  };
}

export function loadProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(KEYS.profile);
    if (!raw) {
      const def = createDefaultProfile();
      saveProfile(def);
      return def;
    }
    const parsed = JSON.parse(raw) as PlayerProfile;
    const today = getTodayKey();
    if (parsed.dailyDateKey !== today) {
      parsed.dailyDateKey = today;
      parsed.dailyCompletedIds = [];
      saveProfile(parsed);
    }
    return parsed;
  } catch {
    return createDefaultProfile();
  }
}

export function saveProfile(profile: PlayerProfile) {
  const lvl = getLevelFromXp(profile.xp);
  profile.level = lvl.level;
  try {
    localStorage.setItem(KEYS.profile, JSON.stringify(profile));
  } catch {
    // Ignore storage quota issues safely
  }
}

export function loadHistory(): MatchRecord[] {
  try {
    const raw = localStorage.getItem(KEYS.history);
    return raw ? (JSON.parse(raw) as MatchRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveHistory(records: MatchRecord[]) {
  try {
    localStorage.setItem(KEYS.history, JSON.stringify(records.slice(0, 60)));
  } catch {
    // ignore
  }
}

export function loadFriends(): FriendRecord[] {
  try {
    const raw = localStorage.getItem(KEYS.friends);
    return raw ? (JSON.parse(raw) as FriendRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveFriends(friends: FriendRecord[]) {
  try {
    localStorage.setItem(KEYS.friends, JSON.stringify(friends.slice(0, 50)));
  } catch {
    // ignore
  }
}

export function loadMuted(): boolean {
  try {
    return localStorage.getItem(KEYS.muted) === '1';
  } catch {
    return false;
  }
}

export function saveMuted(muted: boolean) {
  try {
    localStorage.setItem(KEYS.muted, muted ? '1' : '0');
  } catch {
    // ignore
  }
}

export function recordCompletedMatch(params: {
  gameId: string;
  durationMinutes: number;
  players: Array<{ id: string; name: string; avatarEmoji: string; avatarColor: string; score: number }>;
  winnerName: string;
  myId: string;
  myName: string;
  roomCode: string;
  mode: 'lan' | 'local';
}): {
  profile: PlayerProfile;
  newlyUnlocked: string[];
  xpEarned: number;
} {
  const game = getGameById(params.gameId);
  const profile = loadProfile();
  const history = loadHistory();
  const friends = loadFriends();

  const sorted = [...params.players].sort((a, b) => b.score - a.score);
  const didWin =
    params.winnerName.toLowerCase() === params.myName.toLowerCase() ||
    (sorted[0]?.id === params.myId && sorted[0]?.score > 0);

  let xpEarned = didWin ? 120 : 65;
  xpEarned += Math.min(60, Math.round(params.durationMinutes * 3));

  profile.gamesPlayed += 1;
  profile.minutesPlayed += Math.max(1, Math.round(params.durationMinutes));
  if (didWin) {
    profile.gamesWon += 1;
    profile.currentStreak += 1;
    profile.bestStreak = Math.max(profile.bestStreak, profile.currentStreak);
  } else {
    profile.currentStreak = 0;
  }

  // Daily challenge completion
  const dailies = getDailyChallenges();
  for (const dc of dailies) {
    if (
      dc.targetGameId === params.gameId &&
      !profile.dailyCompletedIds.includes(dc.id)
    ) {
      profile.dailyCompletedIds.push(dc.id);
      xpEarned += dc.xpReward;
    }
  }

  profile.xp += xpEarned;

  // Favorite game from history frequency
  const match: MatchRecord = {
    id: `m-${Date.now()}`,
    gameId: game.id,
    gameName: game.name,
    playedAt: Date.now(),
    durationMinutes: Math.max(1, Math.round(params.durationMinutes)),
    playerCount: params.players.length,
    winnerName: params.winnerName,
    didWin,
    xpEarned,
    roomCode: params.roomCode,
    mode: params.mode,
    topScores: sorted.slice(0, 5).map((p) => ({ name: p.name, score: p.score })),
  };
  const updatedHistory = [match, ...history];
  const counts = new Map<string, number>();
  updatedHistory.forEach((h) => counts.set(h.gameId, (counts.get(h.gameId) ?? 0) + 1));
  let favId = game.id;
  let favCount = 0;
  counts.forEach((v, k) => {
    if (v > favCount) {
      favCount = v;
      favId = k;
    }
  });
  profile.favoriteGameId = favId;

  // Check achievements
  const newlyUnlocked: string[] = [];
  const check = (id: string, condition: boolean) => {
    if (condition && !profile.unlockedAchievements.includes(id)) {
      profile.unlockedAchievements.push(id);
      newlyUnlocked.push(id);
      const def = ACHIEVEMENTS.find((a) => a.id === id);
      if (def) profile.xp += def.xpReward;
    }
  };
  const levelNow = getLevelFromXp(profile.xp).level;
  check('first_match', profile.gamesPlayed >= 1);
  check('first_win', profile.gamesWon >= 1);
  check('streak_3', profile.currentStreak >= 3);
  check('host_legend', profile.gamesPlayed >= 5);
  check('level_3', levelNow >= 3);
  check('stealth_master', game.id === 'hide-and-seek' || game.id === 'sardines');
  check('party_starter', game.id === 'secret-imposter' || game.id === 'charades');

  // Update local friends directory
  const now = Date.now();
  for (const p of params.players) {
    if (p.id === params.myId) continue;
    const existing = friends.find(
      (f) => f.id === p.id || f.name.toLowerCase() === p.name.toLowerCase()
    );
    if (existing) {
      existing.gamesTogether += 1;
      existing.lastPlayedAt = now;
      existing.favoriteGameId = game.id;
      if (didWin) existing.winsAgainst += 1;
    } else {
      friends.push({
        id: p.id,
        name: p.name,
        avatarEmoji: p.avatarEmoji,
        avatarColor: p.avatarColor,
        gamesTogether: 1,
        winsAgainst: didWin ? 1 : 0,
        lastPlayedAt: now,
        favoriteGameId: game.id,
      });
    }
  }

  saveProfile(profile);
  saveHistory(updatedHistory);
  saveFriends(friends);

  return { profile, newlyUnlocked, xpEarned };
}

export function exportAllOfflineData(): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      profile: loadProfile(),
      history: loadHistory(),
      friends: loadFriends(),
    },
    null,
    2
  );
}

export function resetAllOfflineData(): PlayerProfile {
  localStorage.removeItem(KEYS.profile);
  localStorage.removeItem(KEYS.history);
  localStorage.removeItem(KEYS.friends);
  const fresh = createDefaultProfile();
  saveProfile(fresh);
  return fresh;
}
