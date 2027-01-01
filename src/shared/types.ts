export type GameCategory =
  | 'Stealth'
  | 'Physical'
  | 'Social'
  | 'Word'
  | 'Team'
  | 'Quick';

export type GameEnvironment = 'outdoor' | 'indoor' | 'both';

export type GameEngineType =
  | 'hide_seek'
  | 'imposter'
  | 'charades'
  | 'drawing'
  | 'quiz'
  | 'word_battle'
  | 'who_am_i'
  | 'simon_says'
  | 'mission'
  | 'tag_referee'
  | 'ctf'
  | 'treasure_hunt'
  | 'team_challenge';

export type TeamId = 'NONE' | 'ALPHA' | 'BRAVO';

export type PlayerMatchStatus =
  | 'ACTIVE'
  | 'HIDING'
  | 'SEEKING'
  | 'FOUND'
  | 'OUT'
  | 'FROZEN'
  | 'SAFE'
  | 'IMPOSTER'
  | 'CREW';

export interface GameSettings {
  durationMinutes: number;
  hidingSeconds: number;
  rounds: number;
  seekerCount: number;
  randomSeeker: boolean;
  teamMode: boolean;
  imposterCount: number;
  turnSeconds: number;
  difficulty: 'easy' | 'medium' | 'hard';
  customNote: string;
}

export interface GameDefinition {
  id: string;
  name: string;
  shortTag: string;
  description: string;
  category: GameCategory;
  environment: GameEnvironment;
  minPlayers: number;
  maxPlayers: number;
  estimatedMinutes: number;
  featured?: boolean;
  image?: string;
  accentTone: 'lime' | 'amber' | 'sky' | 'rose' | 'zinc';
  engineType: GameEngineType;
  rules: string[];
  scoringRules: string;
  defaultSettings: GameSettings;
}

export interface Player {
  id: string;
  name: string;
  avatarEmoji: string;
  avatarColor: string;
  isHost: boolean;
  isReady: boolean;
  isConnected: boolean;
  isLocalGhost?: boolean;
  team: TeamId;
  status: PlayerMatchStatus;
  score: number;
  wins: number;
  roleLabel?: string;
  secretWord?: string;
  missionText?: string;
  missionDone?: boolean;
  lastSeen: number;
}

export interface DrawStroke {
  id: string;
  color: string;
  size: number;
  points: Array<{ x: number; y: number }>;
}

export interface HideSeekLogItem {
  id: string;
  timestamp: number;
  text: string;
}

export interface GameSession {
  gameId: string;
  engineType: GameEngineType;
  phase: 'INTRO' | 'HIDING' | 'ACTIVE' | 'VOTING' | 'ROUND_END' | 'FINISHED';
  round: number;
  maxRounds: number;
  startedAt: number;
  phaseEndsAt: number | null;
  pausedRemainingMs: number | null;
  isPaused: boolean;
  activePlayerId: string | null;
  currentPrompt: string;
  currentCategory: string;
  secretWord: string;
  imposterHint: string;
  imposterIds: string[];
  votes: Record<string, string>;
  roundWinner: string | null;
  teamScores: { ALPHA: number; BRAVO: number };
  quizIndex: number;
  quizOrder?: number[];
  quizAnswers: Record<string, number>;
  wordChain: string[];
  checkedClues: string[];
  customClues: Array<{ id: string; text: string; points: number }>;
  drawStrokes: DrawStroke[];
  log: HideSeekLogItem[];
  revealedCards: string[];
  simonCommand: string;
  simonIsTrap: boolean;
  roundPointsEarned: number;
  foundOrder: string[];
}

export type RoomStatus = 'LOBBY' | 'PLAYING' | 'ENDED';

export interface RoomState {
  code: string;
  name: string;
  hostId: string;
  createdAt: number;
  status: RoomStatus;
  selectedGameId: string;
  settings: GameSettings;
  players: Player[];
  session: GameSession | null;
  connectionMode: 'lan' | 'local';
  version: number;
  usedDeck?: Record<string, string[]>;
}

export interface RoomSummary {
  code: string;
  name: string;
  hostName: string;
  gameId: string;
  playerCount: number;
  maxPlayers: number;
  status: RoomStatus;
}

export interface PlayerProfile {
  id: string;
  username: string;
  avatarEmoji: string;
  avatarColor: string;
  xp: number;
  level: number;
  gamesPlayed: number;
  gamesWon: number;
  currentStreak: number;
  bestStreak: number;
  minutesPlayed: number;
  unlockedAchievements: string[];
  dailyCompletedIds: string[];
  dailyDateKey: string;
  favoriteGameId: string | null;
}

export interface MatchRecord {
  id: string;
  gameId: string;
  gameName: string;
  playedAt: number;
  durationMinutes: number;
  playerCount: number;
  winnerName: string;
  didWin: boolean;
  xpEarned: number;
  roomCode: string;
  mode: 'lan' | 'local';
  topScores: Array<{ name: string; score: number }>;
}

export interface FriendRecord {
  id: string;
  name: string;
  avatarEmoji: string;
  avatarColor: string;
  gamesTogether: number;
  winsAgainst: number;
  lastPlayedAt: number;
  favoriteGameId: string;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  xpReward: number;
  requirementText: string;
}

export interface DailyChallengeDef {
  id: string;
  title: string;
  description: string;
  xpReward: number;
  targetGameId?: string;
}

export type AppScreen =
  | 'home'
  | 'library'
  | 'lobby'
  | 'gameplay'
  | 'friends'
  | 'profile';

export type ServerMessage =
  | { type: 'room:list'; rooms: RoomSummary[] }
  | { type: 'room:state'; room: RoomState }
  | { type: 'room:error'; message: string }
  | { type: 'room:left'; reason?: string }
  | { type: 'game:stroke'; roomCode: string; stroke: DrawStroke }
  | { type: 'game:clear_canvas'; roomCode: string }
  | { type: 'pong'; ts: number };
