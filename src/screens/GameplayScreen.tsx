import React, { useEffect, useRef, useState } from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  Check,
  SkipForward,
  Eye,
  EyeOff,
  Trophy,
  Plus,
  Flag,
  LogOut,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { QUIZ_QUESTIONS, getGameById } from '../data/games';
import { soundFX } from '../lib/sound';
import { loadMuted, saveMuted } from '../lib/storage';
import type { DrawStroke, PlayerProfile, RoomState } from '../shared/types';
import { SharedTimer } from '../components/gameplay/SharedTimer';
import { DrawingCanvas } from '../components/gameplay/DrawingCanvas';

interface GameplayScreenProps {
  room: RoomState;
  profile: PlayerProfile;
  isHost: boolean;
  onAction: (action: string, payload?: Record<string, unknown>) => void;
  onReturnLobby: () => void;
  onLeave: () => void;
  incomingStroke: { stroke: DrawStroke; nonce: number } | null;
  clearCanvasNonce: number;
  onEmitStroke: (stroke: DrawStroke) => void;
  onClearCanvas: () => void;
  onMatchFinished: (summary: {
    gameId: string;
    durationMinutes: number;
    winnerName: string;
    players: Array<{ id: string; name: string; avatarEmoji: string; avatarColor: string; score: number }>;
    roomCode: string;
    mode: 'lan' | 'local';
  }) => { xpEarned: number; newlyUnlocked: string[] };
}

export const GameplayScreen: React.FC<GameplayScreenProps> = ({
  room,
  profile,
  isHost,
  onAction,
  onReturnLobby,
  onLeave,
  incomingStroke,
  clearCanvasNonce,
  onEmitStroke,
  onClearCanvas,
  onMatchFinished,
}) => {
  const session = room.session;
  const game = getGameById(room.selectedGameId);
  const [muted, setMuted] = useState(loadMuted());
  const [peekPlayerId, setPeekPlayerId] = useState<string | null>(null);
  const [showPrompt, setShowPrompt] = useState(true);
  const [wordInput, setWordInput] = useState('');
  const [newClueText, setNewClueText] = useState('');
  const [selectedVoteId, setSelectedVoteId] = useState<string>('');
  const [matchReward, setMatchReward] = useState<{
    xpEarned: number;
    newlyUnlocked: string[];
  } | null>(null);
  const savedMatchKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!session) return;
    if (session.phase === 'FINISHED') {
      const key = `${room.code}-${session.startedAt}-${session.round}`;
      if (savedMatchKeyRef.current !== key) {
        savedMatchKeyRef.current = key;
        soundFX.victory();
        const elapsedMin = Math.max(1, (Date.now() - session.startedAt) / 60000);
        const res = onMatchFinished({
          gameId: game.id,
          durationMinutes: elapsedMin,
          winnerName:
            session.roundWinner ??
            [...room.players].sort((a, b) => b.score - a.score)[0]?.name ??
            profile.username,
          players: room.players.map((p) => ({
            id: p.id,
            name: p.name,
            avatarEmoji: p.avatarEmoji,
            avatarColor: p.avatarColor,
            score: p.score,
          })),
          roomCode: room.code,
          mode: room.connectionMode,
        });
        setMatchReward(res);
      }
    }
  }, [session, room.code, room.players, room.connectionMode, game.id, profile.username, onMatchFinished]);

  if (!session) return null;

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    saveMuted(next);
  };

  const activePlayer =
    room.players.find((p) => p.id === session.activePlayerId) ?? room.players[0];
  const sortedPlayers = [...room.players].sort((a, b) => b.score - a.score);

  const headerBar = (
    <div className="flex items-center justify-between gap-4 pb-5 border-b border-[#262B33]">
      <div className="min-w-0">
        <div className="flex items-center gap-2 text-xs text-[#8A93A2]">
          <span>Room {room.code}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            Round {session.round}
            {session.maxRounds > 1 ? ` of ${session.maxRounds}` : ''}
          </span>
        </div>
        <h1 className="mt-0.5 text-xl sm:text-2xl font-bold text-[#F4F6F2] truncate">
          {game.name}
        </h1>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={toggleMute}
          aria-label={muted ? 'Unmute audio cues' : 'Mute audio cues'}
          className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border border-[#262B33] bg-[#181B20] text-[#C4CAD4] hover:text-[#F4F6F2] cursor-pointer"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>

        {isHost && session.phase !== 'FINISHED' && (
          <button
            onClick={() => onAction('toggle_pause')}
            aria-label={session.isPaused ? 'Resume timer' : 'Pause timer'}
            className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border border-[#262B33] bg-[#181B20] text-[#C4CAD4] hover:text-[#F4F6F2] cursor-pointer"
          >
            {session.isPaused ? (
              <Play className="w-4 h-4" />
            ) : (
              <Pause className="w-4 h-4" />
            )}
          </button>
        )}

        <button
          onClick={() => {
            if (isHost && session.phase !== 'FINISHED') {
              onAction('end_game');
            } else {
              onLeave();
            }
          }}
          className="min-h-[42px] px-3.5 inline-flex items-center gap-1.5 rounded-xl border border-[#343B46] text-xs font-medium text-[#C4CAD4] hover:bg-[#22262E] hover:text-[#F4F6F2] whitespace-nowrap cursor-pointer"
        >
          {isHost && session.phase !== 'FINISHED' ? (
            <>
              <Flag className="w-3.5 h-3.5" />
              End Match
            </>
          ) : (
            <>
              <LogOut className="w-3.5 h-3.5" />
              Leave
            </>
          )}
        </button>
      </div>
    </div>
  );

  // MATCH FINISHED / WINNER ANNOUNCEMENT
  if (session.phase === 'FINISHED') {
    return (
      <div className="space-y-6">
        {headerBar}

        <div className="rounded-3xl border border-[#262B33] bg-[#181B20] p-6 sm:p-10 text-center">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-[#C3FF2A]/15 flex items-center justify-center text-[#C3FF2A]">
            <Trophy className="w-7 h-7" />
          </div>
          <p className="mt-4 text-xs font-medium text-[#C3FF2A]">Match complete</p>
          <h2 className="mt-1 text-3xl sm:text-4xl font-bold text-[#F4F6F2]">
            {session.roundWinner || sortedPlayers[0]?.name || 'Well played'}
          </h2>
          {session.engineType === 'imposter' && (
            <p className="mt-2 text-sm text-[#C4CAD4]">
              Secret word was{' '}
              <strong className="text-[#F4F6F2]">{session.secretWord}</strong> ·
              Imposter:{' '}
              <strong className="text-[#F43F5E]">
                {room.players
                  .filter((p) => session.imposterIds.includes(p.id))
                  .map((p) => p.name)
                  .join(', ')}
              </strong>
            </p>
          )}
          {matchReward && (
            <p className="mt-3 text-sm font-mono-tabular text-[#C3FF2A]">
              +{matchReward.xpEarned} XP saved offline
              {matchReward.newlyUnlocked.length > 0
                ? ` · ${matchReward.newlyUnlocked.length} achievement unlocked`
                : ''}
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-[#262B33] bg-[#181B20] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#262B33] flex items-center justify-between">
            <h3 className="text-base font-semibold text-[#F4F6F2]">Final Scoreboard</h3>
            <span className="text-xs text-[#8A93A2] tabular-nums">
              {room.players.length} players
            </span>
          </div>
          <div className="divide-y divide-[#262B33]">
            {sortedPlayers.map((p, idx) => (
              <div
                key={p.id}
                className="flex items-center justify-between gap-4 px-5 py-3.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono-tabular text-sm font-semibold text-[#8A93A2] w-6">
                    {idx + 1}.
                  </span>
                  <div
                    className="w-9 h-9 rounded-full flex items-center justify-center text-base shrink-0"
                    style={{ backgroundColor: `${p.avatarColor}22` }}
                  >
                    {p.avatarEmoji}
                  </div>
                  <span className="text-sm font-semibold text-[#F4F6F2] truncate">
                    {p.name}
                  </span>
                </div>
                <span className="font-mono-tabular text-base font-bold text-[#C3FF2A]">
                  {p.score} pts
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          {isHost && (
            <button
              onClick={() => {
                savedMatchKeyRef.current = null;
                setMatchReward(null);
                onAction('next_round');
              }}
              className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#C3FF2A] px-6 text-sm font-semibold text-[#0B0C0E] hover:bg-[#A5E61E] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Play Another Round
            </button>
          )}
          <button
            onClick={onReturnLobby}
            className="flex-1 min-h-[48px] rounded-xl border border-[#343B46] px-6 text-sm font-medium text-[#F4F6F2] hover:bg-[#22262E] transition-colors cursor-pointer"
          >
            Back to Lobby
          </button>
        </div>
      </div>
    );
  }

  // ROUND END (multi-round Hide & Seek / Tag)
  if (session.phase === 'ROUND_END') {
    return (
      <div className="space-y-6">
        {headerBar}
        <div className="rounded-3xl border border-[#262B33] bg-[#181B20] p-8 text-center">
          <p className="text-xs font-medium text-[#C3FF2A]">Round {session.round} complete</p>
          <h2 className="mt-2 text-3xl font-bold text-[#F4F6F2]">
            {session.roundWinner} survived!
          </h2>
          <p className="mt-2 text-sm text-[#8A93A2]">
            Ready for Round {session.round + 1} of {session.maxRounds}?
          </p>
          <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
            {isHost && (
              <button
                onClick={() => onAction('next_round')}
                className="min-h-[48px] px-8 rounded-xl bg-[#C3FF2A] text-sm font-semibold text-[#0B0C0E] hover:bg-[#A5E61E] cursor-pointer"
              >
                Start Round {session.round + 1}
              </button>
            )}
            <button
              onClick={() => onAction('end_game')}
              className="min-h-[48px] px-6 rounded-xl border border-[#343B46] text-sm font-medium text-[#F4F6F2] hover:bg-[#22262E] cursor-pointer"
            >
              Finish Match
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ENGINE 1: HIDE & SEEK / SARDINES / MANHUNT / FREEZE TAG
  if (session.engineType === 'hide_seek' || session.engineType === 'tag_referee') {
    const isHidingPhase = session.phase === 'HIDING';
    const remainingCount = room.players.filter(
      (p) => p.status === 'HIDING' || p.status === 'ACTIVE'
    ).length;
    const foundCount = room.players.filter(
      (p) => p.status === 'FOUND' || p.status === 'OUT'
    ).length;
    const frozenCount = room.players.filter((p) => p.status === 'FROZEN').length;

    return (
      <div className="space-y-6">
        {headerBar}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-7 rounded-2xl border border-[#262B33] bg-[#181B20] p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-[#8A93A2]">
                {isHidingPhase
                  ? game.id === 'manhunt'
                    ? 'Head-start countdown'
                    : 'Hiding countdown'
                  : 'Round timer'}
              </p>
              <div className="mt-2">
                <SharedTimer
                  endsAt={session.phaseEndsAt}
                  pausedRemainingMs={session.pausedRemainingMs}
                  isPaused={session.isPaused}
                  tone={isHidingPhase ? 'amber' : 'lime'}
                  onExpire={() => {
                    if (isHost && isHidingPhase) {
                      onAction('begin_seeking');
                    } else if (isHost && !isHidingPhase) {
                      onAction('end_game');
                    }
                  }}
                />
              </div>
              <p className="mt-3 text-sm text-[#C4CAD4]">
                {isHidingPhase
                  ? 'Hiders spread out silently inside the agreed boundary.'
                  : game.id === 'freeze-tag'
                    ? 'Tap players to mark them Frozen or back to Free.'
                    : 'Tap Found as soon as a seeker spots and tags a player.'}
              </p>
            </div>

            {isHost && isHidingPhase && (
              <button
                onClick={() => {
                  soundFX.whistle();
                  onAction('begin_seeking');
                }}
                className="mt-6 w-full sm:w-auto self-start min-h-[48px] px-6 rounded-xl bg-[#C3FF2A] text-sm font-semibold text-[#0B0C0E] hover:bg-[#A5E61E] cursor-pointer"
              >
                Release Seekers Now
              </button>
            )}
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-[#262B33] bg-[#181B20] p-6 flex flex-col justify-between gap-4">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-[#121417] p-3">
                <p className="font-mono-tabular text-2xl font-bold text-[#C3FF2A]">
                  {remainingCount}
                </p>
                <p className="mt-1 text-xs text-[#8A93A2]">
                  {game.id === 'manhunt' ? 'Runners' : 'Hidden'}
                </p>
              </div>
              <div className="rounded-xl bg-[#121417] p-3">
                <p className="font-mono-tabular text-2xl font-bold text-[#F43F5E]">
                  {game.id === 'freeze-tag' ? frozenCount : foundCount}
                </p>
                <p className="mt-1 text-xs text-[#8A93A2]">
                  {game.id === 'freeze-tag' ? 'Frozen' : 'Found'}
                </p>
              </div>
              <div className="rounded-xl bg-[#121417] p-3">
                <p className="font-mono-tabular text-2xl font-bold text-[#F4F6F2]">
                  {room.players.filter((p) => p.status === 'SEEKING').length}
                </p>
                <p className="mt-1 text-xs text-[#8A93A2]">
                  {game.id === 'manhunt' ? 'Hunters' : 'Seekers'}
                </p>
              </div>
            </div>
            <div className="border-t border-[#262B33] pt-3">
              <p className="text-xs font-medium text-[#8A93A2]">Recent activity</p>
              <div className="mt-2 space-y-1.5 max-h-24 overflow-y-auto text-xs text-[#C4CAD4]">
                {session.log.slice(0, 4).map((item) => (
                  <p key={item.id}>{item.text}</p>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="text-base font-semibold text-[#F4F6F2]">
            Players & Status Tracking
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {room.players.map((p) => {
              const isSeeker = p.status === 'SEEKING';
              const isFound = p.status === 'FOUND' || p.status === 'OUT';
              const isFrozen = p.status === 'FROZEN';
              return (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-[#262B33] bg-[#181B20] p-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-11 h-11 rounded-full flex items-center justify-center text-lg shrink-0"
                      style={{ backgroundColor: `${p.avatarColor}22` }}
                    >
                      {p.avatarEmoji}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#F4F6F2] truncate">
                        {p.name}
                      </p>
                      <p className="text-xs text-[#8A93A2]">
                        <span
                          className={
                            isSeeker
                              ? 'text-[#F59E0B] font-medium'
                              : isFound
                                ? 'text-[#F43F5E] font-medium'
                                : isFrozen
                                  ? 'text-[#38BDF8] font-medium'
                                  : 'text-[#C3FF2A] font-medium'
                          }
                        >
                          {p.status}
                        </span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span className="tabular-nums">{p.score} pts</span>
                      </p>
                    </div>
                  </div>

                  {isHost && !isSeeker && (
                    <div className="flex items-center gap-2 shrink-0">
                      {game.id === 'freeze-tag' ? (
                        <button
                          onClick={() => {
                            soundFX.tap();
                            onAction('set_player_status', {
                              targetId: p.id,
                              status: isFrozen ? 'HIDING' : 'FROZEN',
                            });
                          }}
                          className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                            isFrozen
                              ? 'bg-[#C3FF2A] text-[#0B0C0E]'
                              : 'border border-[#343B46] text-[#F4F6F2] hover:bg-[#22262E]'
                          }`}
                        >
                          {isFrozen ? 'Unfreeze' : 'Freeze'}
                        </button>
                      ) : (
                        <button
                          onClick={() => {
                            soundFX.caught();
                            onAction('set_player_status', {
                              targetId: p.id,
                              status: isFound
                                ? 'HIDING'
                                : game.id === 'manhunt'
                                  ? 'SEEKING'
                                  : 'FOUND',
                            });
                          }}
                          className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                            isFound
                              ? 'border border-[#343B46] text-[#C4CAD4] hover:bg-[#22262E]'
                              : 'bg-[#F43F5E]/15 text-[#F43F5E] hover:bg-[#F43F5E]/25'
                          }`}
                        >
                          {isFound
                            ? 'Restore'
                            : game.id === 'manhunt'
                              ? 'Tag → Hunter'
                              : 'Mark Found'}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // ENGINE 2: SECRET IMPOSTER
  if (session.engineType === 'imposter') {
    const myCard = room.players.find((p) => p.id === profile.id);
    const voteCount = Object.keys(session.votes).length;

    return (
      <div className="space-y-6">
        {headerBar}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 rounded-2xl border border-[#262B33] bg-[#181B20] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-[#8A93A2]">Discussion Timer</p>
              <span className="text-xs text-[#C4CAD4]">
                Category: {session.currentCategory}
              </span>
            </div>
            <SharedTimer
              endsAt={session.phaseEndsAt}
              pausedRemainingMs={session.pausedRemainingMs}
              isPaused={session.isPaused}
            />
            <p className="text-sm text-[#C4CAD4] leading-relaxed">
              Give one clue word around the circle. Spot who is bluffing without giving away the secret word.
            </p>
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-[#262B33] bg-[#181B20] p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#F4F6F2]">
              Private Role Cards (Tap to Peek & Pass)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(room.connectionMode === 'lan' && myCard && !room.players.some((p) => p.isLocalGhost)
                ? [myCard]
                : room.players
              ).map((p) => {
                const peeking = peekPlayerId === p.id;
                const isImp = session.imposterIds.includes(p.id);
                return (
                  <button
                    key={p.id}
                    onClick={() => {
                      soundFX.tap();
                      setPeekPlayerId(peeking ? null : p.id);
                    }}
                    className={`min-h-[104px] rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                      peeking
                        ? isImp
                          ? 'border-[#F43F5E] bg-[#F43F5E]/10'
                          : 'border-[#C3FF2A] bg-[#C3FF2A]/10'
                        : 'border-[#262B33] bg-[#121417] hover:border-[#343B46]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#F4F6F2]">
                        {p.avatarEmoji} {p.name}
                      </span>
                      {peeking ? (
                        <EyeOff className="w-4 h-4 text-[#C4CAD4]" />
                      ) : (
                        <Eye className="w-4 h-4 text-[#8A93A2]" />
                      )}
                    </div>
                    {peeking ? (
                      <div className="mt-3">
                        <p
                          className={`text-xs font-semibold ${
                            isImp ? 'text-[#F43F5E]' : 'text-[#C3FF2A]'
                          }`}
                        >
                          {isImp ? 'YOU ARE THE IMPOSTER' : 'CREW WORD'}
                        </p>
                        <p className="mt-0.5 text-lg font-bold text-[#F4F6F2]">
                          {isImp ? session.imposterHint : session.secretWord}
                        </p>
                      </div>
                    ) : (
                      <p className="mt-3 text-xs text-[#8A93A2]">
                        Tap to privately reveal role
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#262B33] bg-[#181B20] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#F4F6F2]">Vote Out the Imposter</h2>
              <p className="text-xs text-[#8A93A2] tabular-nums">
                {voteCount} of {room.players.length} votes recorded
              </p>
            </div>
            {isHost && (
              <button
                onClick={() => onAction('imposter_reveal')}
                className="min-h-[44px] px-5 rounded-xl bg-[#C3FF2A] text-sm font-semibold text-[#0B0C0E] hover:bg-[#A5E61E] cursor-pointer"
              >
                Reveal Imposter
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {room.players.map((p) => {
              const votesFor = Object.values(session.votes).filter((id) => id === p.id).length;
              const active = selectedVoteId === p.id;
              return (
                <button
                  key={p.id}
                  onClick={() => {
                    soundFX.tap();
                    setSelectedVoteId(p.id);
                    onAction('imposter_vote', {
                      voterId: profile.id,
                      suspectId: p.id,
                    });
                  }}
                  className={`min-h-[56px] rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-[#F43F5E] bg-[#F43F5E]/15'
                      : 'border-[#262B33] bg-[#121417] hover:border-[#343B46]'
                  }`}
                >
                  <p className="text-sm font-semibold text-[#F4F6F2] truncate">
                    {p.avatarEmoji} {p.name}
                  </p>
                  <p className="text-xs text-[#8A93A2] tabular-nums">
                    {votesFor} vote{votesFor === 1 ? '' : 's'}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // ENGINE 3: CHARADES
  if (session.engineType === 'charades') {
    return (
      <div className="space-y-6">
        {headerBar}

        <div className="rounded-3xl border border-[#262B33] bg-[#181B20] p-6 sm:p-10 text-center space-y-6">
          <div className="flex flex-wrap items-center justify-center gap-4 text-sm text-[#C4CAD4]">
            <span>Actor: <strong className="text-[#F4F6F2]">{activePlayer?.name}</strong></span>
            <span aria-hidden="true">·</span>
            <span>{session.currentCategory}</span>
          </div>

          <SharedTimer
            endsAt={session.phaseEndsAt}
            pausedRemainingMs={session.pausedRemainingMs}
            isPaused={session.isPaused}
          />

          <div className="mx-auto max-w-xl rounded-2xl border border-[#343B46] bg-[#121417] px-6 py-10">
            {showPrompt ? (
              <p className="font-display text-3xl sm:text-5xl font-bold text-[#F4F6F2] leading-tight">
                {session.currentPrompt}
              </p>
            ) : (
              <p className="text-base text-[#8A93A2]">Prompt hidden — hand device to actor</p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={() => setShowPrompt((s) => !s)}
              className="min-h-[48px] px-5 inline-flex items-center gap-2 rounded-xl border border-[#343B46] text-sm font-medium text-[#C4CAD4] hover:bg-[#22262E] cursor-pointer"
            >
              {showPrompt ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              {showPrompt ? 'Hide' : 'Show'}
            </button>
            <button
              onClick={() => {
                soundFX.tap();
                onAction('next_prompt', { scored: false, rotateTurn: false });
              }}
              className="min-h-[48px] px-6 inline-flex items-center gap-2 rounded-xl border border-[#343B46] bg-[#22262E] text-sm font-semibold text-[#F4F6F2] hover:bg-[#2A2F3A] cursor-pointer"
            >
              <SkipForward className="w-4 h-4" />
              Skip
            </button>
            <button
              onClick={() => {
                soundFX.score();
                onAction('next_prompt', { scored: true, rotateTurn: false });
              }}
              className="min-h-[48px] px-8 inline-flex items-center gap-2 rounded-xl bg-[#C3FF2A] text-sm font-semibold text-[#0B0C0E] hover:bg-[#A5E61E] cursor-pointer"
            >
              <Check className="w-4 h-4" />
              Got It (+25)
            </button>
            <button
              onClick={() => {
                soundFX.whistle();
                onAction('next_prompt', { scored: false, rotateTurn: true });
              }}
              className="min-h-[48px] px-5 rounded-xl border border-[#343B46] text-sm font-medium text-[#F4F6F2] hover:bg-[#22262E] cursor-pointer"
            >
              Next Player
            </button>
          </div>
        </div>

        <ScoreStrip players={room.players} teamMode={room.settings.teamMode} teamScores={session.teamScores} />
      </div>
    );
  }

  // ENGINE 4: DRAWING BATTLE
  if (session.engineType === 'drawing') {
    return (
      <div className="space-y-5">
        {headerBar}

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#262B33] bg-[#181B20] px-5 py-4">
          <div>
            <p className="text-xs text-[#8A93A2]">
              Artist: <strong className="text-[#F4F6F2]">{activePlayer?.name}</strong>
            </p>
            <p className="mt-0.5 text-lg font-bold text-[#C3FF2A]">
              {showPrompt ? session.currentPrompt : 'Prompt hidden'}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <SharedTimer
              endsAt={session.phaseEndsAt}
              pausedRemainingMs={session.pausedRemainingMs}
              isPaused={session.isPaused}
              size="md"
            />
            <button
              onClick={() => setShowPrompt((s) => !s)}
              className="min-h-[40px] px-3 rounded-xl border border-[#343B46] text-xs font-medium text-[#C4CAD4] hover:bg-[#22262E] cursor-pointer"
            >
              {showPrompt ? 'Hide' : 'Show'}
            </button>
          </div>
        </div>

        <DrawingCanvas
          initialStrokes={session.drawStrokes}
          incomingStroke={incomingStroke}
          clearNonce={clearCanvasNonce}
          onEmitStroke={onEmitStroke}
          onClear={onClearCanvas}
        />

        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => {
              soundFX.score();
              onAction('next_prompt', { scored: true });
            }}
            className="flex-1 min-h-[48px] rounded-xl bg-[#C3FF2A] text-sm font-semibold text-[#0B0C0E] hover:bg-[#A5E61E] cursor-pointer"
          >
            Guessed Correctly (+30) & Next Artist
          </button>
          <button
            onClick={() => {
              soundFX.tap();
              onAction('next_prompt', { scored: false });
            }}
            className="min-h-[48px] px-6 rounded-xl border border-[#343B46] text-sm font-medium text-[#F4F6F2] hover:bg-[#22262E] cursor-pointer"
          >
            Skip Prompt
          </button>
        </div>

        <ScoreStrip players={room.players} teamMode={false} teamScores={session.teamScores} />
      </div>
    );
  }

  // ENGINE 5: QUICK QUIZ
  if (session.engineType === 'quiz') {
    const qIdx =
      session.quizOrder?.[session.quizIndex] ??
      session.quizIndex % QUIZ_QUESTIONS.length;
    const q = QUIZ_QUESTIONS[qIdx];
    const myChoice = session.quizAnswers[profile.id];
    const revealed = myChoice !== undefined;

    return (
      <div className="space-y-6">
        {headerBar}

        <div className="rounded-3xl border border-[#262B33] bg-[#181B20] p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between gap-4">
            <span className="text-xs font-medium text-[#C3FF2A]">
              {q.category} · Question {session.quizIndex + 1} of{' '}
              {session.quizOrder?.length ?? Math.min(room.settings.rounds, QUIZ_QUESTIONS.length)}
            </span>
            <SharedTimer
              endsAt={session.phaseEndsAt}
              pausedRemainingMs={session.pausedRemainingMs}
              isPaused={session.isPaused}
              size="md"
            />
          </div>

          <h2 className="text-2xl sm:text-3xl font-bold text-[#F4F6F2] leading-snug">
            {q.q}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {q.options.map((opt, idx) => {
              const isCorrect = idx === q.answer;
              const isPicked = myChoice === idx;
              let style = 'border-[#262B33] bg-[#121417] text-[#F4F6F2] hover:border-[#C3FF2A]/60';
              if (revealed) {
                if (isCorrect) style = 'border-[#C3FF2A] bg-[#C3FF2A]/15 text-[#C3FF2A]';
                else if (isPicked) style = 'border-[#F43F5E] bg-[#F43F5E]/15 text-[#F43F5E]';
                else style = 'border-[#262B33] bg-[#121417] text-[#8A93A2]';
              }
              return (
                <button
                  key={opt}
                  disabled={revealed}
                  onClick={() => {
                    if (idx === q.answer) soundFX.score();
                    else soundFX.buzz();
                    onAction('quiz_answer', { playerId: profile.id, choice: idx });
                  }}
                  className={`min-h-[56px] rounded-xl border px-4 py-3 text-left text-sm font-semibold transition-colors cursor-pointer disabled:cursor-default ${style}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          {(revealed || isHost) && (
            <button
              onClick={() => onAction('quiz_next')}
              className="w-full sm:w-auto min-h-[48px] px-8 rounded-xl bg-[#C3FF2A] text-sm font-semibold text-[#0B0C0E] hover:bg-[#A5E61E] cursor-pointer"
            >
              Next Question
            </button>
          )}
        </div>

        <ScoreStrip players={room.players} teamMode={false} teamScores={session.teamScores} />
      </div>
    );
  }

  // ENGINE 6: WORD BATTLE
  if (session.engineType === 'word_battle') {
    const submitWord = (e: React.FormEvent) => {
      e.preventDefault();
      soundFX.score();
      onAction('word_pass', { word: wordInput.trim() || '(spoken)' });
      setWordInput('');
    };

    return (
      <div className="space-y-6">
        {headerBar}

        <div className="rounded-3xl border border-[#262B33] bg-[#181B20] p-6 sm:p-10 text-center space-y-5">
          <p className="text-xs font-medium text-[#F59E0B]">
            Active turn: {activePlayer?.name}
          </p>
          <SharedTimer
            endsAt={session.phaseEndsAt}
            pausedRemainingMs={session.pausedRemainingMs}
            isPaused={session.isPaused}
            tone="rose"
          />
          <h2 className="text-2xl sm:text-4xl font-bold text-[#F4F6F2]">
            {session.currentPrompt}
          </h2>

          <form onSubmit={submitWord} className="mx-auto max-w-md flex gap-2.5 pt-2">
            <input
              type="text"
              value={wordInput}
              onChange={(e) => setWordInput(e.target.value)}
              placeholder="Optional word log..."
              className="flex-1 min-h-[48px] rounded-xl border border-[#343B46] bg-[#121417] px-4 text-sm text-[#F4F6F2] placeholder:text-[#6B7280] focus:border-[#C3FF2A] focus:outline-none"
            />
            <button
              type="submit"
              className="min-h-[48px] px-6 rounded-xl bg-[#C3FF2A] text-sm font-semibold text-[#0B0C0E] hover:bg-[#A5E61E] cursor-pointer whitespace-nowrap"
            >
              Pass Turn
            </button>
          </form>

          <button
            onClick={() => onAction('word_new_category')}
            className="min-h-[40px] px-4 rounded-xl border border-[#343B46] text-xs font-medium text-[#C4CAD4] hover:bg-[#22262E] cursor-pointer"
          >
            New Category
          </button>

          {session.wordChain.length > 0 && (
            <div className="pt-4 border-t border-[#262B33] text-xs text-[#C4CAD4]">
              Used: {session.wordChain.slice(0, 12).join(' · ')}
            </div>
          )}
        </div>

        <ScoreStrip players={room.players} teamMode={false} teamScores={session.teamScores} />
      </div>
    );
  }

  // ENGINE 7: WHO AM I?
  if (session.engineType === 'who_am_i') {
    return (
      <div className="space-y-6">
        {headerBar}

        <div className="rounded-3xl border border-[#262B33] bg-[#181B20] p-6 sm:p-10 text-center space-y-6">
          <p className="text-sm text-[#C4CAD4]">
            Guessing: <strong className="text-[#F4F6F2]">{activePlayer?.name}</strong> ·{' '}
            {session.currentCategory}
          </p>
          <SharedTimer
            endsAt={session.phaseEndsAt}
            pausedRemainingMs={session.pausedRemainingMs}
            isPaused={session.isPaused}
          />
          <div className="mx-auto max-w-lg rounded-2xl border border-[#343B46] bg-[#121417] px-6 py-12">
            {showPrompt ? (
              <p className="font-display text-4xl sm:text-5xl font-bold text-[#F4F6F2]">
                {session.currentPrompt}
              </p>
            ) : (
              <p className="text-sm text-[#8A93A2]">
                Identity hidden — tap Show when facing the group
              </p>
            )}
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              onClick={() => setShowPrompt((s) => !s)}
              className="min-h-[48px] px-5 rounded-xl border border-[#343B46] text-sm font-medium text-[#C4CAD4] hover:bg-[#22262E] cursor-pointer"
            >
              {showPrompt ? 'Hide Card' : 'Show Card'}
            </button>
            <button
              onClick={() => {
                soundFX.tap();
                onAction('next_prompt', { scored: false });
              }}
              className="min-h-[48px] px-6 rounded-xl border border-[#343B46] text-sm font-medium text-[#F4F6F2] hover:bg-[#22262E] cursor-pointer"
            >
              Skip / Next Player
            </button>
            <button
              onClick={() => {
                soundFX.score();
                onAction('next_prompt', { scored: true });
              }}
              className="min-h-[48px] px-8 rounded-xl bg-[#C3FF2A] text-sm font-semibold text-[#0B0C0E] hover:bg-[#A5E61E] cursor-pointer"
            >
              Guessed It (+35)
            </button>
          </div>
        </div>

        <ScoreStrip players={room.players} teamMode={false} teamScores={session.teamScores} />
      </div>
    );
  }

  // ENGINE 8: SIMON SAYS
  if (session.engineType === 'simon_says') {
    return (
      <div className="space-y-6">
        {headerBar}

        <div className="rounded-3xl border border-[#262B33] bg-[#181B20] p-6 sm:p-10 text-center space-y-5">
          <p
            className={`text-xs font-semibold ${
              session.simonIsTrap ? 'text-[#F43F5E]' : 'text-[#C3FF2A]'
            }`}
          >
            {session.simonIsTrap ? 'TRAP COMMAND — Do NOT move' : 'VALID COMMAND — Follow immediately'}
          </p>
          <p className="font-display text-3xl sm:text-5xl font-bold text-[#F4F6F2] max-w-2xl mx-auto">
            {session.simonCommand}
          </p>
          <button
            onClick={() => {
              soundFX.tap();
              onAction('next_prompt', { scored: false });
            }}
            className="min-h-[48px] px-8 rounded-xl bg-[#C3FF2A] text-sm font-semibold text-[#0B0C0E] hover:bg-[#A5E61E] cursor-pointer"
          >
            Next Command
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {room.players.map((p) => {
            const out = p.status === 'OUT';
            return (
              <button
                key={p.id}
                onClick={() => {
                  soundFX.caught();
                  onAction('set_player_status', {
                    targetId: p.id,
                    status: out ? 'ACTIVE' : 'OUT',
                  });
                }}
                className={`flex items-center justify-between gap-3 rounded-xl border p-4 text-left cursor-pointer transition-colors ${
                  out
                    ? 'border-[#F43F5E]/40 bg-[#F43F5E]/10 opacity-75'
                    : 'border-[#262B33] bg-[#181B20] hover:border-[#343B46]'
                }`}
              >
                <span className="text-sm font-semibold text-[#F4F6F2] truncate">
                  {p.avatarEmoji} {p.name}
                </span>
                <span
                  className={`text-xs font-semibold ${
                    out ? 'text-[#F43F5E]' : 'text-[#C3FF2A]'
                  }`}
                >
                  {out ? 'OUT' : 'IN'}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // ENGINE 9: SECRET MISSIONS
  if (session.engineType === 'mission') {
    return (
      <div className="space-y-6">
        {headerBar}

        <div className="rounded-2xl border border-[#262B33] bg-[#181B20] p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#8A93A2]">Hangout mission window</p>
            <p className="mt-1 text-sm text-[#C4CAD4]">
              Tap your name to privately view your objective, then mark complete when pulled off cleanly.
            </p>
          </div>
          <SharedTimer
            endsAt={session.phaseEndsAt}
            pausedRemainingMs={session.pausedRemainingMs}
            isPaused={session.isPaused}
            size="md"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {room.players.map((p) => {
            const open = peekPlayerId === p.id;
            return (
              <div
                key={p.id}
                className="rounded-2xl border border-[#262B33] bg-[#181B20] p-5 space-y-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-[#F4F6F2]">
                    {p.avatarEmoji} {p.name}
                  </span>
                  <span className="text-xs font-mono-tabular text-[#C3FF2A]">
                    {p.score} pts
                  </span>
                </div>
                {open ? (
                  <p className="text-sm text-[#F4F6F2] leading-relaxed bg-[#121417] rounded-xl p-3 border border-[#343B46]">
                    {p.missionText}
                  </p>
                ) : (
                  <p className="text-xs text-[#8A93A2]">Mission hidden for privacy</p>
                )}
                <div className="flex gap-2">
                  <button
                    onClick={() => setPeekPlayerId(open ? null : p.id)}
                    className="flex-1 min-h-[40px] rounded-xl border border-[#343B46] text-xs font-medium text-[#C4CAD4] hover:bg-[#22262E] cursor-pointer"
                  >
                    {open ? 'Hide Mission' : 'Peek Mission'}
                  </button>
                  <button
                    disabled={p.missionDone}
                    onClick={() => {
                      soundFX.score();
                      onAction('complete_mission', { targetId: p.id });
                    }}
                    className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold cursor-pointer ${
                      p.missionDone
                        ? 'bg-[#C3FF2A]/15 text-[#C3FF2A] cursor-default'
                        : 'bg-[#C3FF2A] text-[#0B0C0E] hover:bg-[#A5E61E]'
                    }`}
                  >
                    {p.missionDone ? 'Completed' : 'Mark Done'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ENGINE 10: TREASURE HUNT
  if (session.engineType === 'treasure_hunt') {
    const addClue = (e: React.FormEvent) => {
      e.preventDefault();
      if (!newClueText.trim()) return;
      onAction('add_clue', { text: newClueText.trim(), points: 30 });
      setNewClueText('');
    };

    const totalPts = session.customClues
      .filter((c) => session.checkedClues.includes(c.id))
      .reduce((acc, c) => acc + c.points, 0);

    return (
      <div className="space-y-6">
        {headerBar}

        <div className="rounded-2xl border border-[#262B33] bg-[#181B20] p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#8A93A2]">Checkpoints solved</p>
            <p className="mt-1 font-mono-tabular text-3xl font-bold text-[#C3FF2A]">
              {session.checkedClues.length}/{session.customClues.length} · {totalPts} pts
            </p>
          </div>
          <SharedTimer
            endsAt={session.phaseEndsAt}
            pausedRemainingMs={session.pausedRemainingMs}
            isPaused={session.isPaused}
            size="md"
          />
        </div>

        <div className="space-y-2.5">
          {session.customClues.map((clue) => {
            const done = session.checkedClues.includes(clue.id);
            return (
              <button
                key={clue.id}
                onClick={() => {
                  soundFX.score();
                  onAction('toggle_clue', { clueId: clue.id });
                }}
                className={`w-full flex items-center justify-between gap-4 rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                  done
                    ? 'border-[#C3FF2A]/60 bg-[#C3FF2A]/10'
                    : 'border-[#262B33] bg-[#181B20] hover:border-[#343B46]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-6 h-6 rounded-md border flex items-center justify-center shrink-0 ${
                      done
                        ? 'border-[#C3FF2A] bg-[#C3FF2A] text-[#0B0C0E]'
                        : 'border-[#343B46]'
                    }`}
                  >
                    {done && <Check className="w-4 h-4" />}
                  </div>
                  <span
                    className={`text-sm font-medium ${
                      done ? 'text-[#C3FF2A] line-through' : 'text-[#F4F6F2]'
                    }`}
                  >
                    {clue.text}
                  </span>
                </div>
                <span className="font-mono-tabular text-xs text-[#C4CAD4] shrink-0">
                  +{clue.points}
                </span>
              </button>
            );
          })}
        </div>

        <form onSubmit={addClue} className="flex gap-2.5">
          <input
            type="text"
            value={newClueText}
            onChange={(e) => setNewClueText(e.target.value)}
            placeholder="Add a custom neighborhood clue..."
            className="flex-1 min-h-[46px] rounded-xl border border-[#343B46] bg-[#121417] px-4 text-sm text-[#F4F6F2] placeholder:text-[#6B7280] focus:border-[#C3FF2A] focus:outline-none"
          />
          <button
            type="submit"
            className="min-h-[46px] px-5 inline-flex items-center gap-1.5 rounded-xl bg-[#C3FF2A] text-sm font-semibold text-[#0B0C0E] hover:bg-[#A5E61E] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add
          </button>
        </form>
      </div>
    );
  }

  // ENGINE 11: CAPTURE THE FLAG & TEAM CHALLENGES
  return (
    <div className="space-y-6">
      {headerBar}

      <div className="rounded-3xl border border-[#262B33] bg-[#181B20] p-6 sm:p-8 text-center space-y-5">
        <SharedTimer
          endsAt={session.phaseEndsAt}
          pausedRemainingMs={session.pausedRemainingMs}
          isPaused={session.isPaused}
        />
        {session.engineType === 'team_challenge' && (
          <div className="mx-auto max-w-xl space-y-2 pt-2">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#F4F6F2]">
              {session.currentPrompt}
            </h2>
            <p className="text-sm text-[#C4CAD4]">{session.currentCategory}</p>
            <button
              onClick={() => onAction('next_prompt', { scored: false })}
              className="mt-2 min-h-[42px] px-5 rounded-xl border border-[#343B46] text-xs font-semibold text-[#F4F6F2] hover:bg-[#22262E] cursor-pointer"
            >
              Draw Next Challenge
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {(['ALPHA', 'BRAVO'] as const).map((team) => {
          const isAlpha = team === 'ALPHA';
          const roster = room.players.filter((p) => p.team === team);
          return (
            <div
              key={team}
              className="rounded-2xl border border-[#262B33] bg-[#181B20] p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-[#8A93A2]">Team {team}</p>
                  <p
                    className={`mt-1 font-mono-tabular text-5xl font-bold ${
                      isAlpha ? 'text-[#C3FF2A]' : 'text-[#38BDF8]'
                    }`}
                  >
                    {session.teamScores[team]}
                  </p>
                </div>
                <div className="flex flex-col gap-2">
                  <button
                    onClick={() => {
                      soundFX.score();
                      onAction('team_score', { team, delta: 1 });
                    }}
                    className={`min-h-[44px] px-5 rounded-xl text-sm font-semibold cursor-pointer ${
                      isAlpha
                        ? 'bg-[#C3FF2A] text-[#0B0C0E] hover:bg-[#A5E61E]'
                        : 'bg-[#38BDF8] text-[#0B0C0E] hover:bg-[#0EA5E9]'
                    }`}
                  >
                    {session.engineType === 'ctf' ? '+1 Flag' : '+1 Win'}
                  </button>
                  <button
                    onClick={() => onAction('team_score', { team, delta: -1 })}
                    className="min-h-[36px] px-4 rounded-xl border border-[#343B46] text-xs font-medium text-[#C4CAD4] hover:bg-[#22262E] cursor-pointer"
                  >
                    Undo
                  </button>
                </div>
              </div>
              {roster.length > 0 && (
                <p className="text-xs text-[#8A93A2]">
                  <Users className="w-3.5 h-3.5 inline mr-1" />
                  {roster.map((p) => p.name).join(', ')}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

const ScoreStrip: React.FC<{
  players: RoomState['players'];
  teamMode: boolean;
  teamScores: { ALPHA: number; BRAVO: number };
}> = ({ players, teamMode, teamScores }) => {
  const sorted = [...players].sort((a, b) => b.score - a.score);
  return (
    <div className="rounded-2xl border border-[#262B33] bg-[#181B20] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#262B33]">
        <h3 className="text-sm font-semibold text-[#F4F6F2]">Live Standings</h3>
        {teamMode && (
          <div className="flex items-center gap-3 text-xs font-mono-tabular">
            <span className="text-[#C3FF2A]">Alpha {teamScores.ALPHA}</span>
            <span className="text-[#343B46]" aria-hidden="true">·</span>
            <span className="text-[#38BDF8]">Bravo {teamScores.BRAVO}</span>
          </div>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
        {sorted.map((p, i) => (
          <div key={p.id} className="flex items-center gap-2 text-sm">
            <span className="font-mono-tabular text-xs text-[#8A93A2]">{i + 1}.</span>
            <span className="text-[#F4F6F2] font-medium">
              {p.avatarEmoji} {p.name}
            </span>
            <span className="font-mono-tabular text-[#C3FF2A] font-semibold">
              {p.score}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
