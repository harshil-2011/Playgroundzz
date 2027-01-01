import React, { useState } from 'react';
import type { GameDefinition } from '../shared/types';

interface GameArtworkProps {
  game: GameDefinition;
  className?: string;
  scrim?: 'subtle' | 'heavy' | 'none';
}

const TONE_ACCENT: Record<GameDefinition['accentTone'], string> = {
  lime: '#C3FF2A',
  amber: '#F59E0B',
  sky: '#38BDF8',
  rose: '#F43F5E',
  zinc: '#E2E8F0',
};

const PosterMotif: React.FC<{ game: GameDefinition }> = ({ game }) => {
  const accent = TONE_ACCENT[game.accentTone];
  const common = 'w-full h-full';

  switch (game.id) {
    case 'team-challenges':
      return (
        <svg viewBox="0 0 400 300" className={common} fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="tcBg" x1="0" y1="0" x2="400" y2="300">
              <stop offset="0%" stopColor="#14191D" />
              <stop offset="100%" stopColor="#0A0C0F" />
            </linearGradient>
          </defs>
          <rect width="400" height="300" fill="url(#tcBg)" />
          <g stroke="#232831" strokeWidth="1">
            <line x1="0" y1="75" x2="400" y2="75" />
            <line x1="0" y1="150" x2="400" y2="150" />
            <line x1="0" y1="225" x2="400" y2="225" />
            <line x1="100" y1="0" x2="100" y2="300" />
            <line x1="200" y1="0" x2="200" y2="300" />
            <line x1="300" y1="0" x2="300" y2="300" />
          </g>
          <polygon points="88,224 166,76 244,224" stroke="#F6F8F5" strokeWidth="3" strokeOpacity="0.85" />
          <polygon points="156,224 234,76 312,224" fill={accent} fillOpacity="0.14" stroke={accent} strokeWidth="3.5" />
          <circle cx="200" cy="176" r="14" fill="#08090B" stroke={accent} strokeWidth="3" />
        </svg>
      );
    case 'sardines':
      return (
        <svg viewBox="0 0 400 300" className={common} fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="saBg" x1="0" y1="0" x2="400" y2="300">
              <stop offset="0%" stopColor="#1B1610" />
              <stop offset="100%" stopColor="#0A0B0D" />
            </linearGradient>
          </defs>
          <rect width="400" height="300" fill="url(#saBg)" />
          <rect x="64" y="58" width="272" height="38" rx="19" stroke="#313844" strokeWidth="2.5" />
          <circle cx="94" cy="77" r="9" fill="#313844" />
          <rect x="64" y="112" width="272" height="38" rx="19" fill={accent} fillOpacity="0.92" />
          <circle cx="94" cy="131" r="9" fill="#08090B" />
          <circle cx="122" cy="131" r="9" fill="#08090B" />
          <circle cx="150" cy="131" r="9" fill="#08090B" />
          <rect x="64" y="166" width="272" height="38" rx="19" stroke="#313844" strokeWidth="2.5" />
          <rect x="64" y="220" width="180" height="24" rx="12" stroke="#232831" strokeWidth="2" />
        </svg>
      );
    case 'simon-says':
      return (
        <svg viewBox="0 0 400 300" className={common} fill="none" aria-hidden="true">
          <rect width="400" height="300" fill="#0D1114" />
          <rect x="92" y="42" width="98" height="98" rx="20" fill={accent} />
          <rect x="210" y="42" width="98" height="98" rx="20" fill="#171C23" stroke="#313844" strokeWidth="2.5" />
          <rect x="92" y="160" width="98" height="98" rx="20" fill="#171C23" stroke="#313844" strokeWidth="2.5" />
          <rect x="210" y="160" width="98" height="98" rx="20" fill="#1F252F" stroke="#F43F5E" strokeWidth="2.5" strokeDasharray="8 6" />
          <path d="M122 92L136 106L164 76" stroke="#08090B" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'who-am-i':
      return (
        <svg viewBox="0 0 400 300" className={common} fill="none" aria-hidden="true">
          <rect width="400" height="300" fill="#111318" />
          <rect x="108" y="34" width="184" height="232" rx="24" fill="#171A21" stroke="#313844" strokeWidth="2.5" />
          <rect x="124" y="50" width="152" height="200" rx="16" stroke="#232831" strokeWidth="1.5" />
          <path d="M168 118C168 96 182 84 200 84C220 84 234 96 234 115C234 136 204 142 200 168" stroke={accent} strokeWidth="9" strokeLinecap="round" />
          <circle cx="200" cy="202" r="7" fill="#F6F8F5" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 400 300" className={common} fill="none" aria-hidden="true">
          <rect width="400" height="300" fill="#0E1214" />
          <rect x="54" y="66" width="292" height="168" rx="22" fill="#151920" stroke="#2B313C" strokeWidth="2.5" />
          <line x1="90" y1="118" x2="246" y2="118" stroke={accent} strokeWidth="6" strokeLinecap="round" />
          <line x1="90" y1="154" x2="212" y2="154" stroke="#313844" strokeWidth="5" strokeLinecap="round" />
          <line x1="90" y1="184" x2="178" y2="184" stroke="#232831" strokeWidth="5" strokeLinecap="round" />
          <circle cx="294" cy="150" r="24" fill={accent} fillOpacity="0.16" stroke={accent} strokeWidth="3" />
          <path d="M284 150L291 157L305 142" stroke={accent} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
};

export const GameArtwork: React.FC<GameArtworkProps> = ({
  game,
  className = '',
  scrim = 'subtle',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className={`relative overflow-hidden bg-[#101216] ${className}`}>
      {game.image && !imgFailed ? (
        <>
          <img
            src={game.image}
            alt={game.name}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          />
          {scrim === 'subtle' && (
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#08090B]/80 via-[#08090B]/20 to-transparent" />
          )}
          {scrim === 'heavy' && (
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#08090B] via-[#08090B]/55 to-[#08090B]/15" />
          )}
        </>
      ) : (
        <>
          <PosterMotif game={game} />
          {scrim === 'heavy' && (
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#08090B] via-[#08090B]/30 to-transparent" />
          )}
        </>
      )}
    </div>
  );
};
