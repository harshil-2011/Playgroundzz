import React, { useMemo, useState } from 'react';
import {
  Search,
  Play,
  MonitorPlay,
  Users,
  Clock,
  MapPin,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';
import { GAMES } from '../data/games';
import { soundFX } from '../lib/sound';
import type { GameCategory, GameDefinition, GameEnvironment } from '../shared/types';
import { GameArtwork } from '../components/GameArtwork';

interface LibraryScreenProps {
  initialCategory?: GameCategory | 'All';
  onOpenGame: (game: GameDefinition) => void;
  onQuickHost: (gameId: string, localOnly?: boolean) => void;
  onOpenDemo: (gameId: string) => void;
}

const CAT_FILTERS: Array<GameCategory | 'All'> = [
  'All',
  'Stealth',
  'Social',
  'Team',
  'Physical',
  'Word',
  'Quick',
];

export const LibraryScreen: React.FC<LibraryScreenProps> = ({
  initialCategory = 'All',
  onOpenGame,
  onQuickHost,
  onOpenDemo,
}) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<GameCategory | 'All'>(initialCategory);
  const [env, setEnv] = useState<'all' | GameEnvironment>('all');
  const [groupSize, setGroupSize] = useState<'any' | 'small' | 'medium' | 'large'>('any');
  const [selectedId, setSelectedId] = useState<string>(GAMES[0].id);
  const [ruleStep, setRuleStep] = useState(0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GAMES.filter((g) => {
      if (category !== 'All' && g.category !== category) return false;
      if (env !== 'all' && g.environment !== 'both' && g.environment !== env) return false;
      if (groupSize === 'small' && g.minPlayers > 4) return false;
      if (groupSize === 'medium' && (g.maxPlayers < 5 || g.minPlayers > 8)) return false;
      if (groupSize === 'large' && g.maxPlayers < 10) return false;
      if (
        q &&
        !g.name.toLowerCase().includes(q) &&
        !g.description.toLowerCase().includes(q) &&
        !g.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [query, category, env, groupSize]);

  const activeGame =
    filtered.find((g) => g.id === selectedId) ?? filtered[0] ?? GAMES[0];

  const handleSelectCard = (game: GameDefinition) => {
    soundFX.tap();
    setSelectedId(game.id);
    setRuleStep(0);
    // On narrow mobile viewports, open the full sheet preview with images + tutorial
    if (window.innerWidth < 1024) {
      onOpenGame(game);
    }
  };

  return (
    <div className="space-y-6 pb-8 animate-panel">
      {/* Header & Search */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#F6F8F5]">
            Game Library
          </h1>
          <p className="mt-1 text-sm text-[#8B94A3] tabular-nums">
            Select any game to inspect its imagery, step-by-step rules, and live demo ({filtered.length}/{GAMES.length}).
          </p>
        </div>

        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8B94A3]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search games..."
            className="w-full min-h-[44px] rounded-xl border border-[#232831] bg-[#15181E] pl-10 pr-4 text-sm text-[#F6F8F5] placeholder:text-[#6B7280] focus:border-[#C3FF2A] focus:outline-none"
          />
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-[#232831]">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {CAT_FILTERS.map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                category === c
                  ? 'bg-[#C3FF2A] text-[#08090B] font-semibold'
                  : 'bg-[#15181E] text-[#C7CDD6] hover:bg-[#1D2129] hover:text-[#F6F8F5]'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#15181E] border border-[#232831]">
            {(
              [
                { id: 'all', label: 'Any Place' },
                { id: 'outdoor', label: 'Outdoor' },
                { id: 'indoor', label: 'Indoor' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                onClick={() => setEnv(item.id)}
                className={`min-h-[32px] px-3 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  env === item.id
                    ? 'bg-[#232831] text-[#F6F8F5]'
                    : 'text-[#8B94A3] hover:text-[#F6F8F5]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by player count"
            value={groupSize}
            onChange={(e) => setGroupSize(e.target.value as typeof groupSize)}
            className="min-h-[40px] rounded-lg border border-[#232831] bg-[#15181E] px-3 text-xs font-medium text-[#C7CDD6] focus:border-[#C3FF2A] focus:outline-none cursor-pointer"
          >
            <option value="any">Any group size</option>
            <option value="small">2–4 players</option>
            <option value="medium">5–8 players</option>
            <option value="large">10+ players</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#232831] bg-[#15181E] p-10 text-center">
          <p className="text-base font-semibold text-[#F6F8F5]">
            No games match those filters
          </p>
          <p className="mt-1 text-sm text-[#8B94A3]">
            Clear your search or try a different category.
          </p>
          <button
            onClick={() => {
              setQuery('');
              setCategory('All');
              setEnv('all');
              setGroupSize('any');
            }}
            className="mt-5 min-h-[42px] px-5 rounded-xl bg-[#C3FF2A] text-sm font-semibold text-[#08090B] hover:bg-[#B2F018] cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Engaging Image Grid */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {filtered.map((game) => {
              const selected = activeGame.id === game.id;
              return (
                <button
                  key={game.id}
                  onClick={() => handleSelectCard(game)}
                  className={`group relative rounded-2xl border overflow-hidden text-left transition-all cursor-pointer ${
                    selected
                      ? 'border-[#C3FF2A] ring-1 ring-[#C3FF2A]/50 bg-[#15181E]'
                      : 'border-[#232831] bg-[#15181E] hover:border-[#313844]'
                  }`}
                >
                  <GameArtwork game={game} className="w-full aspect-[4/3]" scrim="heavy" />
                  <div className="absolute inset-x-0 bottom-0 p-4">
                    <p className="text-[11px] font-medium text-[#C7CDD6]">
                      {game.category}
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {game.minPlayers}–{game.maxPlayers}
                      </span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span className="tabular-nums">{game.estimatedMinutes}m</span>
                    </p>
                    <h2 className="mt-0.5 text-lg font-bold text-[#F6F8F5] truncate">
                      {game.name}
                    </h2>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Sticky Live Selected Game Preview & Tutorial */}
          <aside className="hidden lg:block lg:col-span-5 sticky top-24">
            <div
              key={activeGame.id}
              className="animate-panel rounded-3xl border border-[#232831] bg-[#15181E] overflow-hidden"
            >
              <div className="relative">
                <GameArtwork
                  game={activeGame}
                  className="w-full aspect-[16/10]"
                  scrim="heavy"
                />
                <div className="absolute bottom-4 left-6 right-6">
                  <p className="text-xs font-medium text-[#C3FF2A]">
                    {activeGame.shortTag}
                  </p>
                  <h2 className="mt-1 text-2xl font-bold text-[#F6F8F5]">
                    {activeGame.name}
                  </h2>
                </div>
              </div>

              <div className="p-6 space-y-5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#C7CDD6]">
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#8B94A3]" />
                    {activeGame.minPlayers}–{activeGame.maxPlayers} players
                  </span>
                  <span className="text-[#313844]" aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#8B94A3]" />
                    ~{activeGame.estimatedMinutes} min
                  </span>
                  <span className="text-[#313844]" aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#8B94A3]" />
                    {activeGame.environment === 'both'
                      ? 'Indoor / Outdoor'
                      : activeGame.environment === 'outdoor'
                        ? 'Outdoor'
                        : 'Indoor'}
                  </span>
                </div>

                <p className="text-sm leading-relaxed text-[#C7CDD6]">
                  {activeGame.description}
                </p>

                {/* Interactive Quick Tutorial Stepper */}
                <div className="rounded-2xl border border-[#232831] bg-[#101216] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#C3FF2A] font-mono-tabular">
                      Tutorial Step {ruleStep + 1} of {activeGame.rules.length}
                    </span>
                    <div className="flex gap-1">
                      <button
                        disabled={ruleStep === 0}
                        onClick={() => setRuleStep((s) => Math.max(0, s - 1))}
                        aria-label="Previous rule step"
                        className="w-7 h-7 rounded-md border border-[#232831] flex items-center justify-center text-[#C7CDD6] hover:bg-[#1D2129] disabled:opacity-30 cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        disabled={ruleStep >= activeGame.rules.length - 1}
                        onClick={() =>
                          setRuleStep((s) =>
                            Math.min(activeGame.rules.length - 1, s + 1)
                          )
                        }
                        aria-label="Next rule step"
                        className="w-7 h-7 rounded-md border border-[#232831] flex items-center justify-center text-[#C7CDD6] hover:bg-[#1D2129] disabled:opacity-30 cursor-pointer"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-sm text-[#F6F8F5] min-h-[44px] leading-relaxed">
                    {activeGame.rules[ruleStep]}
                  </p>
                  <div className="flex gap-1">
                    {activeGame.rules.map((_, i) => (
                      <button
                        key={i}
                        onClick={() => setRuleStep(i)}
                        aria-label={`Go to step ${i + 1}`}
                        className={`h-1.5 flex-1 rounded-full transition-colors cursor-pointer ${
                          i <= ruleStep ? 'bg-[#C3FF2A]' : 'bg-[#232831]'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <div className="space-y-2.5 pt-1">
                  <button
                    onClick={() => {
                      soundFX.whistle();
                      onQuickHost(activeGame.id, false);
                    }}
                    className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#C3FF2A] text-sm font-semibold text-[#08090B] hover:bg-[#B2F018] transition-colors cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    Host {activeGame.name}
                  </button>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      onClick={() => onOpenDemo(activeGame.id)}
                      className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#313844] text-xs font-semibold text-[#F6F8F5] hover:bg-[#1D2129] cursor-pointer"
                    >
                      <MonitorPlay className="w-3.5 h-3.5 text-[#C3FF2A]" />
                      Live Demo
                    </button>
                    <button
                      onClick={() => onQuickHost(activeGame.id, true)}
                      className="min-h-[42px] rounded-xl border border-[#313844] text-xs font-semibold text-[#C7CDD6] hover:bg-[#1D2129] hover:text-[#F6F8F5] cursor-pointer"
                    >
                      Pass & Play
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
