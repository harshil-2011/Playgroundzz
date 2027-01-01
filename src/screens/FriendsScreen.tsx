import React, { useState } from 'react';
import { RefreshCw, Wifi, UserPlus, Trash2, Users } from 'lucide-react';
import { AVATAR_OPTIONS, getGameById } from '../data/games';
import type { FriendRecord, RoomSummary } from '../shared/types';

interface FriendsScreenProps {
  friends: FriendRecord[];
  nearbyRooms: RoomSummary[];
  onRefreshRooms: () => void;
  onJoinRoom: (code: string) => void;
  onAddFriend: (friend: FriendRecord) => void;
  onRemoveFriend: (id: string) => void;
  onQuickStartWithFriend: (friend: FriendRecord) => void;
}

export const FriendsScreen: React.FC<FriendsScreenProps> = ({
  friends,
  nearbyRooms,
  onRefreshRooms,
  onJoinRoom,
  onAddFriend,
  onRemoveFriend,
  onQuickStartWithFriend,
}) => {
  const [name, setName] = useState('');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) return;
    const pick = AVATAR_OPTIONS[friends.length % AVATAR_OPTIONS.length];
    onAddFriend({
      id: `fr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: clean.slice(0, 24),
      avatarEmoji: pick.emoji,
      avatarColor: pick.color,
      gamesTogether: 0,
      winsAgainst: 0,
      lastPlayedAt: Date.now(),
      favoriteGameId: 'hide-and-seek',
    });
    setName('');
  };

  return (
    <div className="space-y-8 pb-8">
      <div>
        <h1 className="text-3xl font-bold text-[#F4F6F2]">Friends & Discovery</h1>
        <p className="mt-1 text-sm text-[#8A93A2]">
          Discover nearby rooms on your local Wi-Fi or keep your regular crew saved offline.
        </p>
      </div>

      {/* Nearby Local Discovery */}
      <section className="rounded-2xl border border-[#262B33] bg-[#181B20] p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Wifi className="w-5 h-5 text-[#C3FF2A]" />
            <div>
              <h2 className="text-base font-semibold text-[#F4F6F2]">
                Nearby rooms
              </h2>
              <p className="text-xs text-[#8A93A2]">
                Rooms hosted on this local network appear automatically.
              </p>
            </div>
          </div>

          <button
            onClick={onRefreshRooms}
            className="min-h-[40px] px-3.5 inline-flex items-center gap-1.5 rounded-xl border border-[#343B46] text-xs font-medium text-[#C4CAD4] hover:bg-[#22262E] hover:text-[#F4F6F2] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>

        {nearbyRooms.length === 0 ? (
          <div className="rounded-xl border border-[#262B33] bg-[#121417] p-5 text-sm text-[#8A93A2]">
            No active rooms discovered yet. Connect devices to the same Wi-Fi hotspot or start a Pass & Play lobby from the Home screen.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {nearbyRooms.map((r) => {
              const g = getGameById(r.gameId);
              return (
                <button
                  key={r.code}
                  onClick={() => onJoinRoom(r.code)}
                  className="flex items-center justify-between gap-4 rounded-xl border border-[#262B33] bg-[#121417] p-4 text-left hover:border-[#C3FF2A]/60 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#F4F6F2] truncate">
                      {r.name}
                    </p>
                    <p className="mt-0.5 text-xs text-[#8A93A2] truncate">
                      {g.name} · Host {r.hostName} · {r.code}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs font-mono-tabular text-[#C3FF2A] shrink-0">
                    <Users className="w-3.5 h-3.5" />
                    {r.playerCount}/{r.maxPlayers}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Saved Friends Crew */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h2 className="text-xl font-bold text-[#F4F6F2]">
            Saved crew ({friends.length})
          </h2>

          <form onSubmit={submit} className="flex gap-2 w-full sm:w-auto">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Friend name..."
              className="flex-1 sm:w-56 min-h-[42px] rounded-xl border border-[#262B33] bg-[#181B20] px-3.5 text-sm text-[#F4F6F2] placeholder:text-[#6B7280] focus:border-[#C3FF2A] focus:outline-none"
            />
            <button
              type="submit"
              className="min-h-[42px] px-4 inline-flex items-center gap-1.5 rounded-xl bg-[#C3FF2A] text-xs font-semibold text-[#0B0C0E] hover:bg-[#A5E61E] cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4" />
              Add Friend
            </button>
          </form>
        </div>

        {friends.length === 0 ? (
          <div className="rounded-2xl border border-[#262B33] bg-[#181B20] p-8 text-center">
            <p className="text-base font-semibold text-[#F4F6F2]">
              No saved friends yet
            </p>
            <p className="mt-1 text-sm text-[#8A93A2]">
              Add friends manually or play a match—PLAYGROUND remembers everyone locally for instant rematches.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {friends
              .slice()
              .sort((a, b) => b.lastPlayedAt - a.lastPlayedAt)
              .map((f) => {
                const fav = getGameById(f.favoriteGameId);
                return (
                  <div
                    key={f.id}
                    className="rounded-2xl border border-[#262B33] bg-[#181B20] p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-11 h-11 rounded-full flex items-center justify-center text-lg shrink-0"
                          style={{ backgroundColor: `${f.avatarColor}22` }}
                        >
                          {f.avatarEmoji}
                        </div>
                        <div className="min-w-0">
                          <p className="text-base font-semibold text-[#F4F6F2] truncate">
                            {f.name}
                          </p>
                          <p className="text-xs text-[#8A93A2] truncate">
                            {f.gamesTogether} played · {f.winsAgainst} wins against
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={() => onRemoveFriend(f.id)}
                        aria-label={`Remove ${f.name}`}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#8A93A2] hover:bg-[#22262E] hover:text-[#F43F5E] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-[#262B33]">
                      <span className="text-xs text-[#8A93A2] truncate">
                        Plays {fav.name}
                      </span>
                      <button
                        onClick={() => onQuickStartWithFriend(f)}
                        className="text-xs font-semibold text-[#C3FF2A] hover:underline whitespace-nowrap cursor-pointer"
                      >
                        Play now
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>
        )}
      </section>
    </div>
  );
};
