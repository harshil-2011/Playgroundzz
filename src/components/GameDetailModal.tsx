import React, { useEffect, useState } from 'react';
import {
  X,
  Play,
  Clock,
  Users,
  MapPin,
  MonitorPlay,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import type { GameDefinition } from '../shared/types';
import { GameArtwork } from './GameArtwork';

interface GameDetailModalProps {
  game: GameDefinition | null;
  onClose: () => void;
  onHostGame: (gameId: string, localOnly?: boolean) => void;
  onOpenDemo: (gameId: string) => void;
}

export const GameDetailModal: React.FC<GameDetailModalProps> = ({
  game,
  onClose,
  onHostGame,
  onOpenDemo,
}) => {
  const [step, setStep] = useState(0);

  useEffect(() => {
    setStep(0);
  }, [game?.id]);

  if (!game) return null;

  const envLabel =
    game.environment === 'both'
      ? 'Indoor or Outdoor'
      : game.environment === 'outdoor'
        ? 'Outdoor'
        : 'Indoor';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-0 sm:p-4">
      <div className="animate-panel w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-[#232831] bg-[#15181E]">
        <div className="relative">
          <GameArtwork game={game} className="w-full h-56 sm:h-64" scrim="heavy" />
          <button
            onClick={onClose}
            className="absolute top-4 right-4 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-[#08090B]/80 text-[#F6F8F5] hover:bg-[#08090B] cursor-pointer"
            aria-label="Close game details"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="absolute bottom-4 left-6 right-6">
            <p className="text-xs font-medium text-[#C3FF2A]">{game.shortTag}</p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-bold text-[#F6F8F5]">
              {game.name}
            </h2>
          </div>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-[#C7CDD6]">
            <span className="inline-flex items-center gap-1.5">
              <Users className="w-4 h-4 text-[#8B94A3]" />
              <span className="tabular-nums">
                {game.minPlayers}–{game.maxPlayers} players
              </span>
            </span>
            <span className="text-[#313844]" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-[#8B94A3]" />
              <span className="tabular-nums">~{game.estimatedMinutes} min</span>
            </span>
            <span className="text-[#313844]" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[#8B94A3]" />
              {envLabel}
            </span>
          </div>

          <p className="text-sm sm:text-base leading-relaxed text-[#C7CDD6]">
            {game.description}
          </p>

          {/* Interactive Step-by-Step Walkthrough */}
          <div className="rounded-2xl border border-[#232831] bg-[#101216] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold font-mono-tabular text-[#C3FF2A]">
                Quick Tutorial · Step {step + 1}/{game.rules.length}
              </span>
              <div className="flex gap-1.5">
                <button
                  disabled={step === 0}
                  onClick={() => setStep((s) => Math.max(0, s - 1))}
                  className="w-8 h-8 rounded-lg border border-[#232831] flex items-center justify-center text-[#C7CDD6] hover:bg-[#1D2129] disabled:opacity-35 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  disabled={step >= game.rules.length - 1}
                  onClick={() => setStep((s) => Math.min(game.rules.length - 1, s + 1))}
                  className="w-8 h-8 rounded-lg border border-[#232831] flex items-center justify-center text-[#C7CDD6] hover:bg-[#1D2129] disabled:opacity-35 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
            <p className="text-sm sm:text-base text-[#F6F8F5] leading-relaxed min-h-[48px]">
              {game.rules[step]}
            </p>
            <div className="flex gap-1.5 pt-1">
              {game.rules.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setStep(i)}
                  className={`h-1.5 flex-1 rounded-full transition-colors cursor-pointer ${
                    i <= step ? 'bg-[#C3FF2A]' : 'bg-[#232831]'
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#232831] bg-[#101216] p-4">
            <p className="text-xs font-medium text-[#8B94A3]">Scoring</p>
            <p className="mt-1 text-sm text-[#F6F8F5] leading-relaxed">
              {game.scoringRules}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <button
              onClick={() => {
                onHostGame(game.id, false);
                onClose();
              }}
              className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#C3FF2A] px-6 text-sm font-semibold text-[#08090B] hover:bg-[#B2F018] transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              Host Room
            </button>
            <button
              onClick={() => {
                const gid = game.id;
                onClose();
                onOpenDemo(gid);
              }}
              className="min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#313844] px-5 text-sm font-semibold text-[#F6F8F5] hover:bg-[#1D2129] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MonitorPlay className="w-4 h-4 text-[#C3FF2A]" />
              Live Demo
            </button>
            <button
              onClick={() => {
                onHostGame(game.id, true);
                onClose();
              }}
              className="min-h-[48px] rounded-xl border border-[#313844] px-5 text-sm font-medium text-[#C7CDD6] hover:bg-[#1D2129] hover:text-[#F6F8F5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Pass & Play
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
