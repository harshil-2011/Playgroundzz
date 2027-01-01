import React, { useEffect, useRef, useState } from 'react';
import { soundFX } from '../../lib/sound';

interface SharedTimerProps {
  endsAt: number | null;
  pausedRemainingMs: number | null;
  isPaused: boolean;
  onExpire?: () => void;
  size?: 'md' | 'lg';
  tone?: 'lime' | 'amber' | 'rose';
}

export const SharedTimer: React.FC<SharedTimerProps> = ({
  endsAt,
  pausedRemainingMs,
  isPaused,
  onExpire,
  size = 'lg',
  tone = 'lime',
}) => {
  const [remainingMs, setRemainingMs] = useState<number>(() => {
    if (isPaused && pausedRemainingMs != null) return pausedRemainingMs;
    if (endsAt == null) return 0;
    return Math.max(0, endsAt - Date.now());
  });
  const firedRef = useRef(false);
  const lastSecRef = useRef(-1);

  useEffect(() => {
    firedRef.current = false;
    lastSecRef.current = -1;
  }, [endsAt]);

  useEffect(() => {
    if (isPaused) {
      setRemainingMs(pausedRemainingMs ?? 0);
      return;
    }
    if (endsAt == null) {
      setRemainingMs(0);
      return;
    }
    const tick = () => {
      const ms = Math.max(0, endsAt - Date.now());
      setRemainingMs(ms);
      const sec = Math.ceil(ms / 1000);
      if (sec <= 5 && sec > 0 && sec !== lastSecRef.current) {
        lastSecRef.current = sec;
        soundFX.tick();
      }
      if (ms === 0 && !firedRef.current) {
        firedRef.current = true;
        soundFX.whistle();
        onExpire?.();
      }
    };
    tick();
    const id = window.setInterval(tick, 200);
    return () => window.clearInterval(id);
  }, [endsAt, isPaused, pausedRemainingMs, onExpire]);

  if (endsAt == null && !isPaused) return null;

  const totalSec = Math.ceil(remainingMs / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  const colorClass =
    totalSec <= 10 && totalSec > 0
      ? 'text-[#F43F5E]'
      : tone === 'amber'
        ? 'text-[#F59E0B]'
        : tone === 'rose'
          ? 'text-[#F43F5E]'
          : 'text-[#C3FF2A]';

  return (
    <span
      className={`font-mono-tabular font-bold tracking-tight ${colorClass} ${
        size === 'lg' ? 'text-5xl sm:text-6xl' : 'text-2xl sm:text-3xl'
      }`}
    >
      {formatted}
    </span>
  );
};
