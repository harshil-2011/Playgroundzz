import React, { useState } from 'react';
import {
  Check,
  Download,
  RotateCcw,
  Trophy,
  Flame,
  Code2,
} from 'lucide-react';
import { ACHIEVEMENTS, AVATAR_OPTIONS, getGameById } from '../data/games';
import {
  exportAllOfflineData,
  getDailyChallenges,
  getLevelFromXp,
} from '../lib/storage';
import type { MatchRecord, PlayerProfile } from '../shared/types';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { AndroidBlueprintModal } from '../components/AndroidBlueprintModal';

interface ProfileScreenProps {
  profile: PlayerProfile;
  history: MatchRecord[];
  onUpdateProfile: (patch: Partial<PlayerProfile>) => void;
  onResetData: () => void;
  onQuickHost: (gameId: string) => void;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  profile,
  history,
  onUpdateProfile,
  onResetData,
  onQuickHost,
}) => {
  const [editingName, setEditingName] = useState(profile.username);
  const [savedNotice, setSavedNotice] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [showBlueprint, setShowBlueprint] = useState(false);

  const lvl = getLevelFromXp(profile.xp);
  const dailies = getDailyChallenges();
  const winRate =
    profile.gamesPlayed > 0
      ? Math.round((profile.gamesWon / profile.gamesPlayed) * 100)
      : 0;
  const favGame = profile.favoriteGameId ? getGameById(profile.favoriteGameId) : null;

  const saveName = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = editingName.trim();
    if (!clean) return;
    onUpdateProfile({ username: clean.slice(0, 24) });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleExport = () => {
    const json = exportAllOfflineData();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `playground-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8 pb-8">
      {/* Header Identity Card */}
      <section className="rounded-3xl border border-[#262B33] bg-[#181B20] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <div
            className="w-20 h-20 rounded-2xl flex items-center justify-center text-4xl shrink-0"
            style={{ backgroundColor: `${profile.avatarColor}22` }}
          >
            {profile.avatarEmoji}
          </div>

          <div className="space-y-2">
            <form onSubmit={saveName} className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={editingName}
                onChange={(e) => setEditingName(e.target.value)}
                aria-label="Username"
                className="min-h-[42px] rounded-xl border border-[#262B33] bg-[#121417] px-3.5 text-lg font-bold text-[#F4F6F2] focus:border-[#C3FF2A] focus:outline-none w-52"
              />
              <button
                type="submit"
                className="min-h-[42px] px-4 rounded-xl bg-[#22262E] text-xs font-semibold text-[#F4F6F2] hover:bg-[#2C323D] cursor-pointer"
              >
                {savedNotice ? 'Saved' : 'Save Name'}
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-2">
              {AVATAR_OPTIONS.map((av) => (
                <button
                  key={av.emoji}
                  onClick={() =>
                    onUpdateProfile({
                      avatarEmoji: av.emoji,
                      avatarColor: av.color,
                    })
                  }
                  aria-label={`Select avatar ${av.emoji}`}
                  className={`w-9 h-9 rounded-lg flex items-center justify-center text-base border transition-colors cursor-pointer ${
                    profile.avatarEmoji === av.emoji
                      ? 'border-[#C3FF2A] bg-[#C3FF2A]/15'
                      : 'border-[#262B33] bg-[#121417] hover:border-[#343B46]'
                  }`}
                >
                  {av.emoji}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="w-full lg:w-72 space-y-2">
          <div className="flex items-baseline justify-between">
            <span className="font-display text-2xl font-bold text-[#C3FF2A]">
              Level {lvl.level}
            </span>
            <span className="font-mono-tabular text-xs text-[#C4CAD4]">
              {lvl.currentLevelXp} / {lvl.nextLevelXp} XP
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-[#121417] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#C3FF2A] transition-transform duration-300 origin-left"
              style={{ width: `${lvl.progressPct}%` }}
            />
          </div>
          <p className="text-xs text-[#8A93A2]">
            {profile.xp} total XP saved offline on this device
          </p>
        </div>
      </section>

      {/* Stats Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Matches played" value={String(profile.gamesPlayed)} />
        <StatCard label="Win rate" value={`${winRate}%`} sub={`${profile.gamesWon} wins`} />
        <StatCard
          label="Current streak"
          value={String(profile.currentStreak)}
          sub={`Best ${profile.bestStreak}`}
          highlight={profile.currentStreak >= 2}
        />
        <StatCard
          label="Most played"
          value={favGame ? favGame.name : '—'}
          smallValue
          sub={`${profile.minutesPlayed} min logged`}
        />
      </section>

      {/* Daily Challenges + Achievements */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-4">
          <div className="flex items-center gap-2">
            <Flame className="w-5 h-5 text-[#C3FF2A]" />
            <h2 className="text-xl font-bold text-[#F4F6F2]">Daily challenges</h2>
          </div>
          <div className="space-y-3">
            {dailies.map((dc) => {
              const done = profile.dailyCompletedIds.includes(dc.id);
              return (
                <div
                  key={dc.id}
                  className="rounded-2xl border border-[#262B33] bg-[#181B20] p-4 flex items-start justify-between gap-3"
                >
                  <div>
                    <p
                      className={`text-sm font-semibold ${
                        done ? 'text-[#C3FF2A]' : 'text-[#F4F6F2]'
                      }`}
                    >
                      {dc.title}
                    </p>
                    <p className="mt-1 text-xs text-[#8A93A2] leading-relaxed">
                      {dc.description}
                    </p>
                    <p className="mt-2 font-mono-tabular text-xs text-[#C4CAD4]">
                      +{dc.xpReward} XP
                    </p>
                  </div>
                  {done ? (
                    <div className="w-8 h-8 rounded-lg bg-[#C3FF2A] text-[#0B0C0E] flex items-center justify-center shrink-0">
                      <Check className="w-4 h-4" />
                    </div>
                  ) : (
                    dc.targetGameId && (
                      <button
                        onClick={() => onQuickHost(dc.targetGameId!)}
                        className="min-h-[34px] px-3 rounded-lg bg-[#22262E] text-xs font-semibold text-[#F4F6F2] hover:bg-[#2C323D] shrink-0 cursor-pointer"
                      >
                        Play
                      </button>
                    )
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-[#C3FF2A]" />
              <h2 className="text-xl font-bold text-[#F4F6F2]">Achievements</h2>
            </div>
            <span className="text-xs font-mono-tabular text-[#8A93A2]">
              {profile.unlockedAchievements.length}/{ACHIEVEMENTS.length}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {ACHIEVEMENTS.map((ach) => {
              const unlocked = profile.unlockedAchievements.includes(ach.id);
              return (
                <div
                  key={ach.id}
                  className={`rounded-2xl border p-4 ${
                    unlocked
                      ? 'border-[#C3FF2A]/50 bg-[#C3FF2A]/5'
                      : 'border-[#262B33] bg-[#181B20] opacity-70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[#F4F6F2]">
                      {ach.title}
                    </p>
                    <span className="font-mono-tabular text-xs text-[#C3FF2A]">
                      +{ach.xpReward}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#8A93A2] leading-relaxed">
                    {ach.description}
                  </p>
                  <p className="mt-2 text-[11px] font-medium text-[#C4CAD4]">
                    {unlocked ? 'Unlocked' : ach.requirementText}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Match History */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-[#F4F6F2]">Match history</h2>
        {history.length === 0 ? (
          <div className="rounded-2xl border border-[#262B33] bg-[#181B20] p-6 text-sm text-[#8A93A2]">
            Completed matches and winners appear here offline.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-[#262B33] bg-[#181B20]">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#262B33] text-xs font-medium text-[#8A93A2]">
                  <th className="py-3 px-4">Game</th>
                  <th className="py-3 px-4">Winner</th>
                  <th className="py-3 px-4">Players</th>
                  <th className="py-3 px-4">Duration</th>
                  <th className="py-3 px-4 text-right">XP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#262B33]">
                {history.slice(0, 15).map((m) => (
                  <tr key={m.id}>
                    <td className="py-3 px-4 font-semibold text-[#F4F6F2] whitespace-nowrap">
                      {m.gameName}
                    </td>
                    <td className="py-3 px-4 text-[#C4CAD4] whitespace-nowrap">
                      {m.winnerName}
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-[#C4CAD4]">
                      {m.playerCount}
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-[#C4CAD4]">
                      {m.durationMinutes}m
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-[#C3FF2A]">
                      +{m.xpEarned}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Offline Storage & Blueprint */}
      <section className="rounded-2xl border border-[#262B33] bg-[#181B20] p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-[#F4F6F2]">
            Offline Data & App
          </h2>
          <p className="text-xs text-[#8A93A2]">
            All profiles, stats, and achievements live purely on this device.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <PWAInstallButton compact />
          <button
            onClick={() => setShowBlueprint(true)}
            className="min-h-[40px] px-3.5 inline-flex items-center gap-1.5 rounded-xl border border-[#343B46] text-xs font-medium text-[#C4CAD4] hover:bg-[#22262E] hover:text-[#F4F6F2] cursor-pointer"
          >
            <Code2 className="w-4 h-4" />
            Android Blueprint
          </button>
          <button
            onClick={handleExport}
            className="min-h-[40px] px-3.5 inline-flex items-center gap-1.5 rounded-xl border border-[#343B46] text-xs font-medium text-[#C4CAD4] hover:bg-[#22262E] hover:text-[#F4F6F2] cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Export JSON
          </button>
          {confirmReset ? (
            <button
              onClick={() => {
                onResetData();
                setConfirmReset(false);
              }}
              className="min-h-[40px] px-3.5 rounded-xl bg-[#F43F5E] text-xs font-semibold text-white cursor-pointer"
            >
              Confirm Reset
            </button>
          ) : (
            <button
              onClick={() => setConfirmReset(true)}
              className="min-h-[40px] px-3.5 inline-flex items-center gap-1.5 rounded-xl border border-[#343B46] text-xs font-medium text-[#F43F5E] hover:bg-[#F43F5E]/10 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Data
            </button>
          )}
        </div>
      </section>

      <AndroidBlueprintModal
        open={showBlueprint}
        onClose={() => setShowBlueprint(false)}
      />
    </div>
  );
};

const StatCard: React.FC<{
  label: string;
  value: string;
  sub?: string;
  highlight?: boolean;
  smallValue?: boolean;
}> = ({ label, value, sub, highlight, smallValue }) => (
  <div className="rounded-2xl border border-[#262B33] bg-[#181B20] p-5">
    <p className="text-xs text-[#8A93A2]">{label}</p>
    <p
      className={`mt-1.5 font-mono-tabular font-bold truncate ${
        smallValue ? 'text-lg sm:text-xl' : 'text-2xl sm:text-3xl'
      } ${highlight ? 'text-[#C3FF2A]' : 'text-[#F4F6F2]'}`}
    >
      {value}
    </p>
    {sub && <p className="mt-1 text-xs text-[#8A93A2]">{sub}</p>}
  </div>
);
