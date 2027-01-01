import React from 'react';
import { X, FolderTree, Layers, Wifi } from 'lucide-react';

interface AndroidBlueprintModalProps {
  open: boolean;
  onClose: () => void;
}

export const AndroidBlueprintModal: React.FC<AndroidBlueprintModalProps> = ({
  open,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-3xl max-h-[88dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-[#262B33] bg-[#181B20] p-6 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-[#F4F6F2]">
              Android Architecture Blueprint
            </h2>
            <p className="mt-1 text-sm text-[#8A93A2]">
              Production Kotlin, Jetpack Compose, Room DB, and local hotspot networking reference matching this hub.
            </p>
          </div>
          <button
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#8A93A2] hover:bg-[#22262E] hover:text-[#F4F6F2] cursor-pointer"
            aria-label="Close blueprint"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <section className="space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#C3FF2A]">
            <FolderTree className="w-4 h-4" />
            <span>Multi-Module Project Directory Structure</span>
          </div>
          <pre className="rounded-xl border border-[#262B33] bg-[#0B0C0E] p-4 text-xs leading-relaxed font-mono text-[#C4CAD4] overflow-x-auto">
{`playground-android/
├── app/                     # Compose entry, MainActivity, NavHost, DI graph
├── core/
│   ├── designsystem/        # Charcoal/Lime Material 3 tokens, typography, cards
│   ├── database/            # Room entities (Profile, MatchRecord, Achievement, Clue)
│   ├── model/               # RoomState, Player, GameDefinition, GameSession
│   └── network/             # Host TCP/WebSocket server, NSD/mDNS, Wi-Fi Direct, QR payload
├── feature/
│   ├── home/                # Featured games, recent sessions, quick launch
│   ├── library/             # Search + filters for all 15 modular games
│   ├── lobby/               # Room code, QR invite, ready checks, host rules
│   ├── friends/             # Local peer discovery & offline crew stats
│   └── profile/             # XP, levels, daily challenges, achievements
└── games/
    ├── engine/              # PlaygroundGameEngine interface + lifecycle registry
    ├── hideandseek/         # Flagship GPS-free stealth & round timer
    ├── imposter/            # Role reveal, word pairs, voting
    ├── charades/            # Prompt decks & turn rotation
    └── ...                  # Plug-in modules for remaining 12 games`}
          </pre>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-[#262B33] bg-[#121417] p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#F4F6F2]">
              <Wifi className="w-4 h-4 text-[#C3FF2A]" />
              <span>Offline Multiplayer Strategy</span>
            </div>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[#C4CAD4]">
              <li>1. Host opens an embedded Ktor WebSocket server on port 8989 over local Wi-Fi or hotspot (no internet required).</li>
              <li>2. Broadcast room summary via Android NSD (mDNS) for instant nearby discovery and encode host IP + 5-char code in a QR payload.</li>
              <li>3. Host remains authoritative over phase timers, role assignment, scores, and eliminations.</li>
              <li>4. Clients reconnect idempotently using persistent UUIDs, requesting full state snapshot on resume.</li>
              <li>5. If host disconnects, remaining connected clients elect the lowest joined-timestamp peer.</li>
            </ul>
          </div>

          <div className="rounded-xl border border-[#262B33] bg-[#121417] p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#F4F6F2]">
              <Layers className="w-4 h-4 text-[#C3FF2A]" />
              <span>MVP Stage Sequence</span>
            </div>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[#C4CAD4]">
              <li>Stage 1: Design tokens, Room schema, offline profile & achievement engine.</li>
              <li>Stage 2: Core navigation (Home, Library, Lobby, Friends, Profile) + modular game interface.</li>
              <li>Stage 3: Local WebSocket server, NSD discovery, QR invite & reconnection protocol.</li>
              <li>Stage 4: Ship MVP trio (Classic Hide & Seek, Secret Imposter, Charades).</li>
              <li>Stage 5: Add remaining 12 game plugin modules, audio cues, and APK release signing.</li>
            </ul>
          </div>
        </section>

        <button
          onClick={onClose}
          className="w-full min-h-[44px] rounded-xl bg-[#C3FF2A] text-sm font-semibold text-[#0B0C0E] hover:bg-[#A5E61E] transition-colors cursor-pointer"
        >
          Close Reference
        </button>
      </div>
    </div>
  );
};
