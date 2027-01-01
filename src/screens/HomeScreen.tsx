import React, { useState } from 'react';
import {
  Play,
  ArrowRight,
  Users,
  Clock,
  MapPin,
  MonitorPlay,
  WifiOff,
} from 'lucide-react';
import { GAMES, getGameById } from '../data/games';
import { soundFX } from '../lib/sound';
import type {
  FriendRecord,
  GameCategory,
  MatchRecord,
  PlayerProfile,
} from '../shared/types';
import { GameArtwork } from '../components/GameArtwork';

interface HomeScreenProps {
  profile: PlayerProfile;
  history: MatchRecord[];
  friends: FriendRecord[];
  onJoinRoom: () => void;
  onOpenGame: (gameId: string) => void;
  onQuickHost: (gameId: string) => void;
  onOpenDemo: (gameId?: string) => void;
  onBrowseCategory: (category: GameCategory | 'All') => void;
  onOpenFriends: () => void;
}

const SPOTLIGHT_IDS = [
  'hide-and-seek',
  'secret-imposter',
  'manhunt',
  'charades',
  'capture-the-flag',
  'drawing-battle',
];

const CATEGORIES: Array<{ id: GameCategory; label: string; count: string }> = [
  { id: 'Stealth', label: 'Stealth', count: '3 games' },
  { id: 'Social', label: 'Social', count: '4 games' },
  { id: 'Team', label: 'Team', count: '3 games' },
  { id: 'Physical', label: 'Physical', count: '2 games' },
  { id: 'Quick', label: 'Quick', count: '2 games' },
  { id: 'Word', label: 'Word', count: '1 game' },
];

export const HomeScreen: React.FC<HomeScreenProps> = ({
  profile,
  history,
  friends,
  onJoinRoom,
  onOpenGame,
  onQuickHost,
  onOpenDemo,
  onBrowseCategory,
  onOpenFriends,
}) => {
  const [spotlightId, setSpotlightId] = useState<string>(SPOTLIGHT_IDS[0]);
  const spotlightGame = getGameById(spotlightId);
  const spotlightList = SPOTLIGHT_IDS.map((id) => getGameById(id));
  const showcaseShelf = GAMES.filter(
    (g) => g.image && !SPOTLIGHT_IDS.includes(g.id)
  );
  const extraShelf = [
    ...showcaseShelf,
    getGameById('manhunt'),
    getGameById('charades'),
  ].slice(0, 6);

  const recentGames = Array.from(new Set(history.map((h) => h.gameId)))
    .slice(0, 3)
    .map((id) => getGameById(id));

  const envLabel =
    spotlightGame.environment === 'both'
      ? 'Indoor or Outdoor'
      : spotlightGame.environment === 'outdoor'
        ? 'Outdoor'
        : 'Indoor';

  return (
    <div className="space-y-12 pb-8 animate-panel">
      {/* Interactive Full-Bleed Spotlight Stage */}
      <section className="space-y-4">
        <div className="relative min-h-[400px] sm:min-h-[460px] rounded-3xl overflow-hidden border border-[#232831] bg-[#101216] flex flex-col justify-end">
          <div className="absolute inset-0">
            <GameArtwork
              key={spotlightGame.id}
              game={spotlightGame}
              className="w-full h-full"
              scrim="heavy"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#08090B]/95 via-[#08090B]/60 to-transparent" />
          </div>

          <div className="relative z-10 p-6 sm:p-10 lg:p-12 max-w-2xl space-y-5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-[#C3FF2A]">
              <span>{spotlightGame.shortTag}</span>
              <span className="text-[#313844]" aria-hidden="true">·</span>
              <span className="text-[#C7CDD6]">
                {spotlightGame.minPlayers}–{spotlightGame.maxPlayers} players
              </span>
              <span className="text-[#313844]" aria-hidden="true">·</span>
              <span className="text-[#C7CDD6]">
                ~{spotlightGame.estimatedMinutes} min
              </span>
              <span className="text-[#313844]" aria-hidden="true">·</span>
              <span className="text-[#C7CDD6]">{envLabel}</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.75rem] font-bold tracking-tight text-[#F6F8F5] leading-[1.04]">
              {spotlightGame.name}
            </h1>

            <p className="text-sm sm:text-base leading-relaxed text-[#C7CDD6] max-w-xl">
              {spotlightGame.description}
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                onClick={() => {
                  soundFX.whistle();
                  onQuickHost(spotlightGame.id);
                }}
                className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#C3FF2A] px-7 text-sm font-semibold text-[#08090B] hover:bg-[#B2F018] active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                Host Game
              </button>

              <button
                onClick={() => {
                  soundFX.tap();
                  onOpenDemo(spotlightGame.id);
                }}
                className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#313844] bg-[#101216]/85 backdrop-blur-sm px-5 text-sm font-medium text-[#F6F8F5] hover:bg-[#1D2129] transition-colors whitespace-nowrap cursor-pointer"
              >
                <MonitorPlay className="w-4 h-4 text-[#C3FF2A]" />
                Live Demo
              </button>

              <button
                onClick={onJoinRoom}
                className="min-h-[48px] inline-flex items-center justify-center rounded-xl px-4 text-sm font-medium text-[#C7CDD6] hover:text-[#F6F8F5] transition-colors whitespace-nowrap cursor-pointer"
              >
                Join Room
              </button>
            </div>
          </div>
        </div>

        {/* Interactive Thumbnail Selector Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {spotlightList.map((g) => {
            const selected = g.id === spotlightGame.id;
            return (
              <button
                key={g.id}
                onClick={() => {
                  soundFX.tap();
                  setSpotlightId(g.id);
                }}
                className={`group relative rounded-2xl overflow-hidden text-left border transition-all cursor-pointer ${
                  selected
                    ? 'border-[#C3FF2A] ring-1 ring-[#C3FF2A]/50'
                    : 'border-[#232831] hover:border-[#313844] opacity-80 hover:opacity-100'
                }`}
              >
                <GameArtwork game={g} className="w-full aspect-[16/10]" />
                <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-[#08090B] via-[#08090B]/70 to-transparent">
                  <p className="text-xs font-semibold text-[#F6F8F5] truncate">
                    {g.name.replace('Classic ', '')}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Quiet Key Facts Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-5 border-y border-[#232831] py-6">
        <div>
          <p className="font-mono-tabular text-2xl sm:text-3xl font-bold text-[#F6F8F5]">
            15
          </p>
          <p className="mt-1 text-xs text-[#8B94A3]">Offline-ready games</p>
        </div>
        <div>
          <p className="font-mono-tabular text-2xl sm:text-3xl font-bold text-[#F6F8F5] inline-flex items-center gap-2">
            <Users className="w-5 h-5 text-[#C3FF2A]" />
            2–24+
          </p>
          <p className="mt-1 text-xs text-[#8B94A3]">Friends per local room</p>
        </div>
        <div>
          <p className="font-mono-tabular text-2xl sm:text-3xl font-bold text-[#C3FF2A]">
            Lv. {profile.level}
          </p>
          <p className="mt-1 text-xs text-[#8B94A3]">
            {profile.gamesPlayed} saved matches
          </p>
        </div>
        <div>
          <p className="font-mono-tabular text-2xl sm:text-3xl font-bold text-[#F6F8F5] inline-flex items-center gap-2">
            <WifiOff className="w-5 h-5 text-[#C3FF2A]" />
            Offline
          </p>
          <p className="mt-1 text-xs text-[#8B94A3]">No ads, accounts, or data</p>
        </div>
      </section>

      {/* More Games Photo Showcase */}
      <section className="space-y-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#F6F8F5]">
              Pick your next round
            </h2>
            <p className="mt-1 text-sm text-[#8B94A3]">
              Tap any game to preview artwork, walkthrough rules, or launch instantly.
            </p>
          </div>
          <button
            onClick={() => onBrowseCategory('All')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#C3FF2A] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            All 15 games
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {extraShelf.map((game) => (
            <div
              key={game.id}
              onClick={() => onOpenGame(game.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') onOpenGame(game.id);
              }}
              className="group relative rounded-2xl border border-[#232831] bg-[#15181E] overflow-hidden hover:border-[#C3FF2A]/50 transition-colors cursor-pointer"
            >
              <GameArtwork game={game} className="w-full aspect-[4/3]" scrim="heavy" />
              <div className="absolute inset-x-0 bottom-0 p-5 flex items-end justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-xs text-[#C7CDD6]">
                    {game.category}
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {game.minPlayers}–{game.maxPlayers}
                    </span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span className="tabular-nums">{game.estimatedMinutes} min</span>
                  </p>
                  <h3 className="mt-1 text-xl font-bold text-[#F6F8F5] truncate">
                    {game.name}
                  </h3>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    soundFX.tap();
                    onQuickHost(game.id);
                  }}
                  aria-label={`Host ${game.name}`}
                  className="w-10 h-10 rounded-xl bg-[#C3FF2A] text-[#08090B] flex items-center justify-center shrink-0 hover:bg-[#B2F018] transition-colors cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Interactive Tutorial Callout Banner */}
      <section className="rounded-3xl border border-[#232831] bg-[#15181E] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-medium text-[#C3FF2A]">
            Interactive in-app tutorial
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold text-[#F6F8F5]">
            New here? Run a live practice round.
          </h2>
          <p className="text-sm leading-relaxed text-[#C7CDD6]">
            Test the Hide & Seek countdown, peek at Secret Imposter role cards, flip Charades prompts, sketch on the live canvas, and preview QR room joining—completely inside the app.
          </p>
        </div>
        <button
          onClick={() => onOpenDemo('hide-and-seek')}
          className="min-h-[48px] px-7 inline-flex items-center justify-center gap-2 rounded-xl bg-[#C3FF2A] text-sm font-semibold text-[#08090B] hover:bg-[#B2F018] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <MonitorPlay className="w-4 h-4" />
          Open Live Demo
        </button>
      </section>

      {/* Recently Played + Friends + Categories */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-4">
          <h2 className="text-xl font-bold text-[#F6F8F5]">Recently played</h2>
          {recentGames.length === 0 ? (
            <div className="rounded-2xl border border-[#232831] bg-[#15181E] p-5 text-sm text-[#C7CDD6] leading-relaxed">
              Your finished matches appear here with winners and quick rematch shortcuts. All records stay offline on your device.
            </div>
          ) : (
            <div className="divide-y divide-[#232831] rounded-2xl border border-[#232831] bg-[#15181E] overflow-hidden">
              {recentGames.map((g) => {
                const last = history.find((h) => h.gameId === g.id);
                return (
                  <button
                    key={g.id}
                    onClick={() => onQuickHost(g.id)}
                    className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-[#1D2129] transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#F6F8F5] truncate">
                        {g.name}
                      </p>
                      <p className="mt-0.5 text-xs text-[#8B94A3] flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" />
                        Winner: {last?.winnerName ?? '—'}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-[#C3FF2A] shrink-0">
                      Rematch
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-3 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-[#F6F8F5]">Crew</h2>
            <button
              onClick={onOpenFriends}
              className="text-xs font-medium text-[#C3FF2A] hover:underline cursor-pointer"
            >
              Manage
            </button>
          </div>
          {friends.length === 0 ? (
            <div className="rounded-2xl border border-[#232831] bg-[#15181E] p-5 text-sm text-[#C7CDD6]">
              Save friends locally for one-tap Pass & Play lobbies.
            </div>
          ) : (
            <div className="divide-y divide-[#232831] rounded-2xl border border-[#232831] bg-[#15181E] overflow-hidden">
              {friends.slice(0, 4).map((f) => (
                <div
                  key={f.id}
                  className="flex items-center justify-between gap-2 px-4 py-3"
                >
                  <span className="text-sm font-medium text-[#F6F8F5] truncate">
                    {f.avatarEmoji} {f.name}
                  </span>
                  <span className="text-xs font-mono-tabular text-[#8B94A3]">
                    {f.gamesTogether}G
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-4 space-y-4">
          <h2 className="text-xl font-bold text-[#F6F8F5]">Categories</h2>
          <div className="grid grid-cols-2 gap-2.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                onClick={() => onBrowseCategory(cat.id)}
                className="rounded-xl border border-[#232831] bg-[#15181E] px-4 py-3 text-left hover:border-[#C3FF2A]/50 transition-colors cursor-pointer"
              >
                <p className="text-sm font-semibold text-[#F6F8F5]">{cat.label}</p>
                <p className="text-xs text-[#8B94A3]">{cat.count}</p>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Quiet Footer Note */}
      <footer className="pt-4 border-t border-[#232831] flex flex-wrap items-center justify-between gap-2 text-xs text-[#8B94A3]">
        <span className="inline-flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5" />
          Built for parks, homes, campuses, and road trips—zero internet required.
        </span>
        <button
          onClick={() => onOpenDemo('room')}
          className="text-[#C7CDD6] hover:text-[#C3FF2A] cursor-pointer"
        >
          How local rooms work
        </button>
      </footer>
    </div>
  );
};
