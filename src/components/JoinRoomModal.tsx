import React, { useState } from 'react';
import { X, Wifi, Users } from 'lucide-react';
import { getGameById } from '../data/games';
import type { RoomSummary } from '../shared/types';

interface JoinRoomModalProps {
  open: boolean;
  onClose: () => void;
  onJoinCode: (code: string) => void;
  onCreateLocal: () => void;
  nearbyRooms: RoomSummary[];
  error: string | null;
}

export const JoinRoomModal: React.FC<JoinRoomModalProps> = ({
  open,
  onClose,
  onJoinCode,
  onCreateLocal,
  nearbyRooms,
  error,
}) => {
  const [code, setCode] = useState('');

  if (!open) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (code.trim().length >= 4) {
      onJoinCode(code.trim().toUpperCase());
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl border border-[#262B33] bg-[#181B20] p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-[#F4F6F2]">Join a Room</h2>
            <p className="mt-1 text-sm text-[#8A93A2]">
              Enter a 5-letter room code or pick a nearby host.
            </p>
          </div>
          <button
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] -mt-1 -mr-1 flex items-center justify-center rounded-xl text-[#8A93A2] hover:bg-[#22262E] hover:text-[#F4F6F2] cursor-pointer"
            aria-label="Close join dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={submit} className="mt-5 flex gap-2.5">
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 5))}
            placeholder="K7M4P"
            autoFocus
            className="flex-1 min-h-[48px] rounded-xl border border-[#343B46] bg-[#121417] px-4 font-mono-tabular text-lg font-semibold tracking-[0.2em] text-[#F4F6F2] placeholder:text-[#525A68] focus:border-[#C3FF2A] focus:outline-none"
          />
          <button
            type="submit"
            disabled={code.trim().length < 4}
            className="min-h-[48px] rounded-xl bg-[#C3FF2A] px-6 text-sm font-semibold text-[#0B0C0E] hover:bg-[#A5E61E] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Join
          </button>
        </form>

        {error && (
          <p className="mt-3 text-xs font-medium text-[#F43F5E]">{error}</p>
        )}

        <div className="mt-6">
          <div className="flex items-center gap-2 text-xs font-medium text-[#8A93A2]">
            <Wifi className="w-3.5 h-3.5" />
            <span>Nearby local rooms ({nearbyRooms.length})</span>
          </div>

          {nearbyRooms.length === 0 ? (
            <div className="mt-3 rounded-xl border border-[#262B33] bg-[#121417] p-4 text-sm text-[#8A93A2]">
              No active rooms detected on this network yet. Host a room or start a Pass & Play session.
            </div>
          ) : (
            <div className="mt-3 space-y-2 max-h-48 overflow-y-auto">
              {nearbyRooms.map((r) => {
                const g = getGameById(r.gameId);
                return (
                  <button
                    key={r.code}
                    onClick={() => onJoinCode(r.code)}
                    className="w-full flex items-center justify-between gap-3 rounded-xl border border-[#262B33] bg-[#121417] px-4 py-3 text-left hover:border-[#C3FF2A]/60 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#F4F6F2] truncate">
                        {r.name}
                      </p>
                      <p className="text-xs text-[#8A93A2] truncate">
                        {g.name} · Code {r.code}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs font-mono-tabular text-[#C4CAD4] shrink-0">
                      <Users className="w-3.5 h-3.5" />
                      {r.playerCount}/{r.maxPlayers}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <button
          onClick={() => {
            onClose();
            onCreateLocal();
          }}
          className="mt-5 w-full min-h-[44px] rounded-xl border border-[#343B46] text-sm font-medium text-[#C4CAD4] hover:bg-[#22262E] hover:text-[#F4F6F2] transition-colors cursor-pointer"
        >
          Start offline Pass & Play instead
        </button>
      </div>
    </div>
  );
};
