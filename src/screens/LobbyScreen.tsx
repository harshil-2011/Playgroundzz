import React, { useState } from 'react';
import {
  Copy,
  Check,
  Crown,
  Play,
  UserPlus,
  X,
  LogOut,
  Wifi,
  Smartphone,
} from 'lucide-react';
import { AVATAR_OPTIONS, GAMES, getGameById } from '../data/games';
import { soundFX } from '../lib/sound';
import type {
  FriendRecord,
  GameSettings,
  PlayerProfile,
  RoomState,
  TeamId,
} from '../shared/types';
import { QRCodeCard } from '../components/QRCodeCard';
import { GameArtwork } from '../components/GameArtwork';

interface LobbyScreenProps {
  room: RoomState;
  profile: PlayerProfile;
  friends: FriendRecord[];
  onLeave: () => void;
  onSelectGame: (gameId: string) => void;
  onUpdateConfig: (patch: Partial<GameSettings>) => void;
  onUpdatePlayer: (targetId: string, patch: { isReady?: boolean; team?: TeamId }) => void;
  onAddLocalPlayer: (name: string, emoji: string, color: string) => void;
  onKickPlayer: (targetId: string) => void;
  onStartGame: () => void;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  room,
  profile,
  friends,
  onLeave,
  onSelectGame,
  onUpdateConfig,
  onUpdatePlayer,
  onAddLocalPlayer,
  onKickPlayer,
  onStartGame,
}) => {
  const [copied, setCopied] = useState(false);
  const [localName, setLocalName] = useState('');

  const game = getGameById(room.selectedGameId);
  const isHost = room.hostId === profile.id;
  const me = room.players.find((p) => p.id === profile.id);
  const invitePayload = `${window.location.origin}/?join=${room.code}`;

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      soundFX.tap();
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const addFriend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!localName.trim()) return;
    const pick = AVATAR_OPTIONS[room.players.length % AVATAR_OPTIONS.length];
    onAddLocalPlayer(localName.trim(), pick.emoji, pick.color);
    setLocalName('');
    soundFX.tap();
  };

  const readyCount = room.players.filter((p) => p.isReady || p.isHost).length;

  return (
    <div className="space-y-6 pb-8 animate-panel">
      {/* Top Visual Game Banner inside Lobby */}
      <div className="relative rounded-3xl overflow-hidden border border-[#232831] bg-[#15181E] min-h-[200px] sm:min-h-[230px] flex flex-col justify-end">
        <div className="absolute inset-0">
          <GameArtwork key={game.id} game={game} className="w-full h-full" scrim="heavy" />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#08090B]/95 via-[#08090B]/60 to-transparent" />
        </div>

        <div className="relative z-10 p-6 sm:p-8 flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-[#C3FF2A] inline-flex items-center gap-1.5">
              {room.connectionMode === 'lan' ? (
                <>
                  <Wifi className="w-3.5 h-3.5" />
                  Local Wi-Fi room · {room.code}
                </>
              ) : (
                <>
                  <Smartphone className="w-3.5 h-3.5" />
                  Pass & Play room · {room.code}
                </>
              )}
            </p>
            <h1 className="text-2xl sm:text-4xl font-bold text-[#F6F8F5]">
              {game.name}
            </h1>
            <p className="text-xs sm:text-sm text-[#C7CDD6]">
              {room.name} · {room.players.length}/{game.maxPlayers} players · {readyCount} ready
            </p>
          </div>

          <button
            onClick={onLeave}
            className="min-h-[42px] px-4 inline-flex items-center gap-2 rounded-xl border border-[#313844] bg-[#08090B]/70 backdrop-blur-sm text-xs font-medium text-[#C7CDD6] hover:bg-[#1D2129] hover:text-[#F6F8F5] cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Leave Room
          </button>
        </div>
      </div>

      {/* Host Visual Game Switcher Strip */}
      {isHost && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-[#8B94A3]">
            Quick switch game
          </p>
          <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
            {GAMES.map((g) => {
              const selected = g.id === room.selectedGameId;
              return (
                <button
                  key={g.id}
                  onClick={() => {
                    soundFX.tap();
                    onSelectGame(g.id);
                  }}
                  className={`group relative w-36 shrink-0 rounded-2xl overflow-hidden border text-left transition-all cursor-pointer ${
                    selected
                      ? 'border-[#C3FF2A] ring-1 ring-[#C3FF2A]/50'
                      : 'border-[#232831] opacity-75 hover:opacity-100'
                  }`}
                >
                  <GameArtwork game={g} className="w-full h-20" scrim="heavy" />
                  <div className="absolute inset-x-0 bottom-0 p-2">
                    <p className="text-[11px] font-semibold text-[#F6F8F5] truncate">
                      {g.name.replace('Classic ', '')}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Room Code + QR + Players */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-2xl border border-[#232831] bg-[#15181E] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="space-y-3">
              <p className="text-xs font-medium text-[#8B94A3]">
                Room invite code
              </p>
              <div className="flex items-center gap-3">
                <span className="font-mono-tabular text-4xl font-bold tracking-[0.18em] text-[#C3FF2A]">
                  {room.code}
                </span>
                <button
                  onClick={() => void copyCode()}
                  className="min-h-[42px] px-3.5 inline-flex items-center gap-1.5 rounded-xl border border-[#313844] bg-[#101216] text-xs font-medium text-[#F6F8F5] hover:bg-[#1D2129] cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#C3FF2A]" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy
                    </>
                  )}
                </button>
              </div>
              <p className="text-xs text-[#8B94A3] max-w-xs leading-relaxed">
                Friends on your local Wi-Fi or hotspot can scan this QR or enter the code. For single-device play, add names below.
              </p>
            </div>

            <div className="shrink-0 self-start sm:self-center">
              <QRCodeCard value={invitePayload} size={136} />
            </div>
          </div>

          <div className="rounded-2xl border border-[#232831] bg-[#15181E] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#232831] flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#F6F8F5]">
                Players ({room.players.length}/{game.maxPlayers})
              </h2>
              <span className="text-xs text-[#8B94A3] tabular-nums">
                {readyCount} ready
              </span>
            </div>

            <div className="divide-y divide-[#232831]">
              {room.players.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-full flex items-center justify-center text-lg shrink-0"
                      style={{ backgroundColor: `${p.avatarColor}22` }}
                    >
                      {p.avatarEmoji}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#F6F8F5] flex items-center gap-1.5 truncate">
                        {p.name}
                        {p.isHost && (
                          <Crown className="w-3.5 h-3.5 text-[#C3FF2A] shrink-0" />
                        )}
                      </p>
                      <p className="text-xs text-[#8B94A3]">
                        {p.isHost
                          ? 'Host'
                          : p.isLocalGhost
                            ? 'Same device'
                            : p.isConnected
                              ? 'Connected'
                              : 'Reconnecting'}
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span
                          className={
                            p.isReady || p.isHost ? 'text-[#C3FF2A]' : 'text-[#8B94A3]'
                          }
                        >
                          {p.isReady || p.isHost ? 'Ready' : 'Not ready'}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {room.settings.teamMode && (isHost || p.id === profile.id) && (
                      <div className="flex rounded-lg border border-[#232831] overflow-hidden">
                        {(['ALPHA', 'BRAVO'] as const).map((t) => (
                          <button
                            key={t}
                            onClick={() => onUpdatePlayer(p.id, { team: t })}
                            className={`min-h-[34px] px-2.5 text-[11px] font-semibold cursor-pointer transition-colors ${
                              p.team === t
                                ? t === 'ALPHA'
                                  ? 'bg-[#C3FF2A] text-[#08090B]'
                                  : 'bg-[#38BDF8] text-[#08090B]'
                                : 'bg-[#101216] text-[#8B94A3] hover:text-[#F6F8F5]'
                            }`}
                          >
                            {t === 'ALPHA' ? 'A' : 'B'}
                          </button>
                        ))}
                      </div>
                    )}

                    {isHost && !p.isHost && (
                      <button
                        onClick={() => onKickPlayer(p.id)}
                        aria-label={`Remove ${p.name}`}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#8B94A3] hover:bg-[#1D2129] hover:text-[#F43F5E] cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {isHost && (
              <div className="p-4 border-t border-[#232831] bg-[#101216] space-y-3">
                <form onSubmit={addFriend} className="flex gap-2">
                  <input
                    type="text"
                    value={localName}
                    onChange={(e) => setLocalName(e.target.value)}
                    placeholder="Add friend on this phone..."
                    className="flex-1 min-h-[42px] rounded-xl border border-[#232831] bg-[#15181E] px-3.5 text-sm text-[#F6F8F5] placeholder:text-[#6B7280] focus:border-[#C3FF2A] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="min-h-[42px] px-4 inline-flex items-center gap-1.5 rounded-xl bg-[#1D2129] text-xs font-semibold text-[#F6F8F5] hover:bg-[#272D38] cursor-pointer whitespace-nowrap"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </form>

                {friends.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {friends
                      .filter(
                        (f) => !room.players.some((p) => p.name.toLowerCase() === f.name.toLowerCase())
                      )
                      .slice(0, 5)
                      .map((f) => (
                        <button
                          key={f.id}
                          onClick={() => onAddLocalPlayer(f.name, f.avatarEmoji, f.avatarColor)}
                          className="min-h-[34px] px-3 rounded-lg border border-[#232831] bg-[#15181E] text-xs text-[#C7CDD6] hover:border-[#C3FF2A]/60 hover:text-[#F6F8F5] cursor-pointer"
                        >
                          + {f.avatarEmoji} {f.name}
                        </button>
                      ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right: Host Match Settings */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-[#232831] bg-[#15181E] p-6 space-y-5">
            <div>
              <h3 className="text-base font-semibold text-[#F6F8F5]">
                Match settings
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#8B94A3]">
                {game.description}
              </p>
            </div>

            <div className="space-y-4 pt-3 border-t border-[#232831]">
              <SettingRow
                label="Duration (minutes)"
                value={room.settings.durationMinutes}
                min={2}
                max={45}
                disabled={!isHost}
                onChange={(v) => onUpdateConfig({ durationMinutes: v })}
              />

              <SettingRow
                label="Rounds"
                value={room.settings.rounds}
                min={1}
                max={10}
                disabled={!isHost}
                onChange={(v) => onUpdateConfig({ rounds: v })}
              />

              {(game.engineType === 'hide_seek' || game.engineType === 'tag_referee') && (
                <>
                  <SettingRow
                    label="Hiding countdown (sec)"
                    value={room.settings.hidingSeconds}
                    min={0}
                    max={120}
                    step={15}
                    disabled={!isHost}
                    onChange={(v) => onUpdateConfig({ hidingSeconds: v })}
                  />
                  <SettingRow
                    label={game.id === 'manhunt' ? 'Hunters' : 'Seekers'}
                    value={room.settings.seekerCount}
                    min={1}
                    max={Math.max(1, Math.min(5, room.players.length - 1))}
                    disabled={!isHost}
                    onChange={(v) => onUpdateConfig({ seekerCount: v })}
                  />
                  <ToggleRow
                    label="Random seeker selection"
                    checked={room.settings.randomSeeker}
                    disabled={!isHost}
                    onChange={(val) => onUpdateConfig({ randomSeeker: val })}
                  />
                </>
              )}

              {game.engineType === 'imposter' && (
                <SettingRow
                  label="Imposter count"
                  value={room.settings.imposterCount}
                  min={1}
                  max={Math.max(1, Math.min(3, Math.floor(room.players.length / 2)))}
                  disabled={!isHost}
                  onChange={(v) => onUpdateConfig({ imposterCount: v })}
                />
              )}

              {(game.engineType === 'charades' ||
                game.engineType === 'drawing' ||
                game.engineType === 'word_battle' ||
                game.engineType === 'quiz' ||
                game.engineType === 'who_am_i') && (
                <SettingRow
                  label="Turn timer (sec)"
                  value={room.settings.turnSeconds}
                  min={10}
                  max={120}
                  step={5}
                  disabled={!isHost}
                  onChange={(v) => onUpdateConfig({ turnSeconds: v })}
                />
              )}

              <ToggleRow
                label="Team mode (Alpha vs Bravo)"
                checked={room.settings.teamMode}
                disabled={!isHost}
                onChange={(val) => onUpdateConfig({ teamMode: val })}
              />
            </div>

            {isHost ? (
              <div className="pt-2 space-y-2">
                <button
                  onClick={() => {
                    soundFX.whistle();
                    onStartGame();
                  }}
                  className="w-full min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#C3FF2A] text-sm font-semibold text-[#08090B] hover:bg-[#B2F018] active:scale-[0.98] transition-all cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Start {game.name}
                </button>
                {room.players.length < game.minPlayers && (
                  <p className="text-xs text-center text-[#F59E0B]">
                    Recommended {game.minPlayers}+ players — add a friend or test solo.
                  </p>
                )}
              </div>
            ) : (
              <button
                onClick={() => {
                  soundFX.tap();
                  onUpdatePlayer(profile.id, { isReady: !me?.isReady });
                }}
                className={`w-full min-h-[52px] rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                  me?.isReady
                    ? 'border border-[#C3FF2A] bg-[#C3FF2A]/15 text-[#C3FF2A]'
                    : 'bg-[#C3FF2A] text-[#08090B] hover:bg-[#B2F018]'
                }`}
              >
                {me?.isReady ? 'Ready — Waiting for Host' : 'Mark Ready'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const SettingRow: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  disabled?: boolean;
  onChange: (value: number) => void;
}> = ({ label, value, min, max, step = 1, disabled, onChange }) => (
  <div className="flex items-center justify-between gap-4">
    <span className="text-sm text-[#C7CDD6]">{label}</span>
    <div className="flex items-center gap-2">
      <button
        disabled={disabled || value <= min}
        onClick={() => onChange(Math.max(min, value - step))}
        className="w-8 h-8 rounded-lg border border-[#313844] bg-[#101216] text-sm font-semibold text-[#F6F8F5] disabled:opacity-35 cursor-pointer"
      >
        −
      </button>
      <span className="font-mono-tabular text-sm font-semibold text-[#F6F8F5] w-8 text-center">
        {value}
      </span>
      <button
        disabled={disabled || value >= max}
        onClick={() => onChange(Math.min(max, value + step))}
        className="w-8 h-8 rounded-lg border border-[#313844] bg-[#101216] text-sm font-semibold text-[#F6F8F5] disabled:opacity-35 cursor-pointer"
      >
        +
      </button>
    </div>
  </div>
);

const ToggleRow: React.FC<{
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}> = ({ label, checked, disabled, onChange }) => (
  <div className="flex items-center justify-between gap-4">
    <span className="text-sm text-[#C7CDD6]">{label}</span>
    <button
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer disabled:opacity-50 ${
        checked ? 'bg-[#C3FF2A]' : 'bg-[#232831]'
      }`}
    >
      <span
        className={`block w-5 h-5 rounded-full bg-[#08090B] transition-transform ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  </div>
);
