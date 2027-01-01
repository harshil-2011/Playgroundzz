import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Play,
  ArrowRight,
  ArrowLeft,
  Eye,
  EyeOff,
  RotateCcw,
  Trash2,
  Check,
  QrCode,
} from 'lucide-react';
import { CHARADES_PROMPTS, getGameById } from '../data/games';
import { drawUniqueItem } from '../lib/deck';
import { soundFX } from '../lib/sound';
import { QRCodeCard } from './QRCodeCard';

interface LiveDemoModalProps {
  open: boolean;
  initialGameId?: string;
  onClose: () => void;
  onHostGame: (gameId: string, localOnly?: boolean) => void;
}

type DemoTab = 'hide-seek' | 'imposter' | 'charades-draw' | 'room';

const DEMO_TABS: Array<{ id: DemoTab; label: string; gameId: string }> = [
  { id: 'hide-seek', label: 'Hide & Seek', gameId: 'hide-and-seek' },
  { id: 'imposter', label: 'Secret Imposter', gameId: 'secret-imposter' },
  { id: 'charades-draw', label: 'Charades & Draw', gameId: 'charades' },
  { id: 'room', label: 'Room & QR Join', gameId: 'hide-and-seek' },
];

const INITIAL_DEMO_PLAYERS = [
  { id: 'd1', name: 'Maya', emoji: '🦊', color: '#C3FF2A', status: 'HIDING' as 'HIDING' | 'FOUND' },
  { id: 'd2', name: 'Devon', emoji: '🐺', color: '#38BDF8', status: 'HIDING' as 'HIDING' | 'FOUND' },
  { id: 'd3', name: 'Aria', emoji: '🦅', color: '#F59E0B', status: 'HIDING' as 'HIDING' | 'FOUND' },
  { id: 'd4', name: 'Liam', emoji: '🦉', color: '#A78BFA', status: 'HIDING' as 'HIDING' | 'FOUND' },
];

export const LiveDemoModal: React.FC<LiveDemoModalProps> = ({
  open,
  initialGameId,
  onClose,
  onHostGame,
}) => {
  const resolveTab = (gid?: string): DemoTab => {
    if (gid === 'secret-imposter') return 'imposter';
    if (gid === 'charades' || gid === 'drawing-battle' || gid === 'who-am-i') {
      return 'charades-draw';
    }
    return 'hide-seek';
  };

  const [tab, setTab] = useState<DemoTab>(() => resolveTab(initialGameId));
  const [countdown, setCountdown] = useState<number | null>(null);
  const [phase, setPhase] = useState<'ready' | 'hiding' | 'seeking'>('ready');
  const [demoPlayers, setDemoPlayers] = useState(INITIAL_DEMO_PLAYERS);

  // Imposter demo state
  const [peekIdx, setPeekIdx] = useState<number | null>(null);
  const [votedIdx, setVotedIdx] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);

  // Charades & Drawing demo state
  const [demoPrompt, setDemoPrompt] = useState(
    () => drawUniqueItem('demo_charades', CHARADES_PROMPTS, (p) => p.text).item
  );
  const [demoScore, setDemoScore] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (open) {
      setTab(resolveTab(initialGameId));
    }
  }, [open, initialGameId]);

  useEffect(() => {
    if (countdown === null) return;
    if (countdown === 0) {
      soundFX.whistle();
      setPhase('seeking');
      setCountdown(null);
      return;
    }
    const id = window.setTimeout(() => {
      soundFX.tick();
      setCountdown((c) => (c !== null ? c - 1 : null));
    }, 1000);
    return () => window.clearTimeout(id);
  }, [countdown]);

  if (!open) return null;

  const currentTabIndex = DEMO_TABS.findIndex((t) => t.id === tab);
  const activeTabDef = DEMO_TABS[currentTabIndex];
  const heroGame = getGameById(activeTabDef.gameId);

  const resetHideSeek = () => {
    setCountdown(null);
    setPhase('ready');
    setDemoPlayers(INITIAL_DEMO_PLAYERS);
  };

  const toggleFound = (id: string) => {
    soundFX.caught();
    setDemoPlayers((prev) =>
      prev.map((p) =>
        p.id === id ? { ...p, status: p.status === 'FOUND' ? 'HIDING' : 'FOUND' } : p
      )
    );
  };

  const hiddenLeft = demoPlayers.filter((p) => p.status === 'HIDING').length;

  const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current;
    if (!c) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = c.getBoundingClientRect();
    drawingRef.current = true;
    lastPtRef.current = {
      x: ((e.clientX - rect.left) / rect.width) * c.width,
      y: ((e.clientY - rect.top) / rect.height) * c.height,
    };
  };

  const moveDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !lastPtRef.current) return;
    const c = canvasRef.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const rect = c.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * c.width;
    const y = ((e.clientY - rect.top) / rect.height) * c.height;
    ctx.strokeStyle = '#C3FF2A';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(lastPtRef.current.x, lastPtRef.current.y);
    ctx.lineTo(x, y);
    ctx.stroke();
    lastPtRef.current = { x, y };
  };

  const endDraw = () => {
    drawingRef.current = false;
    lastPtRef.current = null;
  };

  const clearDemoCanvas = () => {
    const c = canvasRef.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-0 sm:p-4">
      <div className="animate-panel w-full max-w-4xl max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-[#232831] bg-[#101216]">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-[#232831] bg-[#101216]/95 backdrop-blur-md px-6 py-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#C3FF2A]">
              Interactive in-app demo
            </p>
            <h2 className="text-lg sm:text-xl font-bold text-[#F6F8F5] truncate">
              Try PLAYGROUND before you host
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close live demo"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#8B94A3] hover:bg-[#1D2129] hover:text-[#F6F8F5] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step Navigation */}
        <div className="px-6 pt-4 flex items-center gap-2 overflow-x-auto no-scrollbar">
          {DEMO_TABS.map((t, idx) => (
            <button
              key={t.id}
              onClick={() => {
                soundFX.tap();
                setTab(t.id);
              }}
              className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                tab === t.id
                  ? 'bg-[#C3FF2A] text-[#08090B]'
                  : 'bg-[#15181E] text-[#C7CDD6] hover:bg-[#1D2129] hover:text-[#F6F8F5]'
              }`}
            >
              {idx + 1}. {t.label}
            </button>
          ))}
        </div>

        {/* Demo Body */}
        <div className="p-6 space-y-6">
          {tab === 'hide-seek' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-5 rounded-2xl overflow-hidden border border-[#232831] bg-[#15181E] relative min-h-[220px]">
                {heroGame.image && (
                  <img
                    src={heroGame.image}
                    alt="Classic Hide & Seek preview"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#08090B] via-[#08090B]/40 to-transparent" />
                <div className="absolute bottom-5 left-5 right-5">
                  <p className="text-xs font-medium text-[#C3FF2A]">
                    Step 1 · No GPS needed
                  </p>
                  <p className="mt-1 text-lg font-bold text-[#F6F8F5]">
                    {phase === 'ready'
                      ? 'Press Start Countdown'
                      : phase === 'hiding'
                        ? `Hiders scatter (${countdown}s)`
                        : `${hiddenLeft} still hidden`}
                  </p>
                </div>
              </div>

              <div className="lg:col-span-7 flex flex-col justify-between gap-4">
                <div className="rounded-2xl border border-[#232831] bg-[#15181E] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs text-[#8B94A3]">Live mini-round</p>
                      <p className="mt-0.5 font-mono-tabular text-3xl font-bold text-[#C3FF2A]">
                        {phase === 'hiding'
                          ? `00:0${countdown ?? 0}`
                          : phase === 'seeking'
                            ? 'SEEKING'
                            : '00:05'}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      {phase === 'ready' ? (
                        <button
                          onClick={() => {
                            soundFX.tap();
                            setPhase('hiding');
                            setCountdown(5);
                          }}
                          className="min-h-[42px] px-5 inline-flex items-center gap-2 rounded-xl bg-[#C3FF2A] text-xs font-semibold text-[#08090B] hover:bg-[#B2F018] cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          Start 5s Countdown
                        </button>
                      ) : (
                        <button
                          onClick={resetHideSeek}
                          className="min-h-[42px] px-4 inline-flex items-center gap-1.5 rounded-xl border border-[#313844] text-xs font-medium text-[#C7CDD6] hover:bg-[#1D2129] cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Reset
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-[#C7CDD6]">
                    Tap any player below to simulate spotting them during a real Hide & Seek round:
                  </p>

                  <div className="grid grid-cols-2 gap-2.5">
                    {demoPlayers.map((p) => {
                      const found = p.status === 'FOUND';
                      return (
                        <button
                          key={p.id}
                          onClick={() => toggleFound(p.id)}
                          className={`min-h-[54px] px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                            found
                              ? 'border-[#F43F5E]/50 bg-[#F43F5E]/10'
                              : 'border-[#232831] bg-[#101216] hover:border-[#C3FF2A]/50'
                          }`}
                        >
                          <span className="text-sm font-semibold text-[#F6F8F5] truncate">
                            {p.emoji} {p.name}
                          </span>
                          <span
                            className={`text-xs font-semibold ${
                              found ? 'text-[#F43F5E]' : 'text-[#C3FF2A]'
                            }`}
                          >
                            {found ? 'Found' : 'Hidden'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'imposter' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-5 rounded-2xl overflow-hidden border border-[#232831] bg-[#15181E] relative min-h-[220px]">
                {heroGame.image && (
                  <img
                    src={heroGame.image}
                    alt="Secret Imposter preview"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#08090B] via-[#08090B]/40 to-transparent" />
                <div className="absolute bottom-5 left-5 right-5">
                  <p className="text-xs font-medium text-[#C3FF2A]">
                    Step 2 · Social Deduction
                  </p>
                  <p className="mt-1 text-lg font-bold text-[#F6F8F5]">
                    Tap cards to peek privately
                  </p>
                </div>
              </div>

              <div className="lg:col-span-7 rounded-2xl border border-[#232831] bg-[#15181E] p-5 space-y-4">
                <p className="text-xs text-[#C7CDD6]">
                  Three friends see the secret word <strong className="text-[#F6F8F5]">Bonfire</strong>. One sees only a vague hint. Try peeking and voting:
                </p>

                <div className="grid grid-cols-2 gap-2.5">
                  {['Maya', 'Devon', 'Aria', 'Liam'].map((name, i) => {
                    const isImp = i === 2;
                    const openCard = peekIdx === i;
                    const voted = votedIdx === i;
                    return (
                      <div
                        key={name}
                        className={`rounded-xl border p-3.5 space-y-2.5 transition-colors ${
                          revealed && isImp
                            ? 'border-[#F43F5E] bg-[#F43F5E]/15'
                            : openCard
                              ? isImp
                                ? 'border-[#F43F5E]/70 bg-[#F43F5E]/10'
                                : 'border-[#C3FF2A]/70 bg-[#C3FF2A]/10'
                              : 'border-[#232831] bg-[#101216]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-[#F6F8F5]">
                            {name}
                          </span>
                          <button
                            onClick={() => {
                              soundFX.tap();
                              setPeekIdx(openCard ? null : i);
                            }}
                            className="inline-flex items-center gap-1 text-xs text-[#C7CDD6] hover:text-[#F6F8F5] cursor-pointer"
                          >
                            {openCard ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            {openCard ? 'Hide' : 'Peek'}
                          </button>
                        </div>
                        <p className="text-xs min-h-[18px] font-medium">
                          {openCard || revealed ? (
                            isImp ? (
                              <span className="text-[#F43F5E]">IMPOSTER · Hint: Warmth</span>
                            ) : (
                              <span className="text-[#C3FF2A]">Word: Bonfire</span>
                            )
                          ) : (
                            <span className="text-[#8B94A3]">Hidden role card</span>
                          )}
                        </p>
                        <button
                          onClick={() => {
                            soundFX.tap();
                            setVotedIdx(i);
                          }}
                          className={`w-full min-h-[34px] rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                            voted
                              ? 'bg-[#F43F5E] text-white'
                              : 'bg-[#1D2129] text-[#C7CDD6] hover:text-[#F6F8F5]'
                          }`}
                        >
                          {voted ? 'Voted Suspect' : 'Vote Suspect'}
                        </button>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    onClick={() => {
                      soundFX.victory();
                      setRevealed(true);
                    }}
                    className="min-h-[42px] px-5 rounded-xl bg-[#C3FF2A] text-xs font-semibold text-[#08090B] hover:bg-[#B2F018] cursor-pointer"
                  >
                    Reveal Who Was Imposter
                  </button>
                  <button
                    onClick={() => {
                      setRevealed(false);
                      setPeekIdx(null);
                      setVotedIdx(null);
                    }}
                    className="text-xs font-medium text-[#8B94A3] hover:text-[#F6F8F5] cursor-pointer"
                  >
                    Reset Demo
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'charades-draw' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 rounded-2xl border border-[#232831] bg-[#15181E] p-5 flex flex-col justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-[#C3FF2A]">
                    Charades Deck · {demoPrompt.category}
                  </p>
                  <p className="mt-3 font-display text-2xl sm:text-3xl font-bold text-[#F6F8F5] leading-tight">
                    {demoPrompt.text}
                  </p>
                  <p className="mt-3 text-xs text-[#8B94A3] font-mono-tabular">
                    Demo score: {demoScore} pts
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      soundFX.tap();
                      setDemoPrompt(drawUniqueItem('demo_charades', CHARADES_PROMPTS, (p) => p.text).item);
                    }}
                    className="flex-1 min-h-[42px] rounded-xl border border-[#313844] text-xs font-semibold text-[#F6F8F5] hover:bg-[#1D2129] cursor-pointer"
                  >
                    Next Prompt
                  </button>
                  <button
                    onClick={() => {
                      soundFX.score();
                      setDemoScore((s) => s + 25);
                      setDemoPrompt(drawUniqueItem('demo_charades', CHARADES_PROMPTS, (p) => p.text).item);
                    }}
                    className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#C3FF2A] text-xs font-semibold text-[#08090B] hover:bg-[#B2F018] cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Got It (+25)
                  </button>
                </div>
              </div>

              <div className="lg:col-span-7 rounded-2xl border border-[#232831] bg-[#15181E] p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-[#C3FF2A]">
                      Drawing Battle Live Pad
                    </p>
                    <p className="text-xs text-[#8B94A3]">
                      Sketch with finger or mouse—strokes sync live in real rooms.
                    </p>
                  </div>
                  <button
                    onClick={clearDemoCanvas}
                    className="min-h-[36px] px-3 inline-flex items-center gap-1.5 rounded-lg border border-[#313844] text-xs font-medium text-[#C7CDD6] hover:bg-[#1D2129] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Clear
                  </button>
                </div>
                <canvas
                  ref={canvasRef}
                  width={600}
                  height={250}
                  onPointerDown={startDraw}
                  onPointerMove={moveDraw}
                  onPointerUp={endDraw}
                  onPointerCancel={endDraw}
                  className="w-full h-[190px] rounded-xl border border-[#232831] bg-[#08090B] touch-none cursor-crosshair block"
                />
              </div>
            </div>
          )}

          {tab === 'room' && (
            <div className="rounded-2xl border border-[#232831] bg-[#15181E] p-6 flex flex-col sm:flex-row items-center justify-between gap-8">
              <div className="space-y-3 max-w-md">
                <p className="text-xs font-medium text-[#C3FF2A] inline-flex items-center gap-1.5">
                  <QrCode className="w-3.5 h-3.5" />
                  Zero-internet room flow
                </p>
                <h3 className="text-2xl font-bold text-[#F6F8F5]">
                  Open app → Create room → Scan & play
                </h3>
                <ol className="space-y-2 text-sm text-[#C7CDD6]">
                  <li>01. One friend taps Host Room and gets a 5-letter code.</li>
                  <li>02. Others join by entering the code or scanning the offline QR card over local Wi-Fi or hotspot.</li>
                  <li>03. Only one phone? Tap Add Friend in the Lobby for instant Pass & Play.</li>
                </ol>
                <p className="pt-1 font-mono-tabular text-xs text-[#8B94A3]">
                  Sample Room Code: <strong className="text-[#C3FF2A]">P7K2M</strong>
                </p>
              </div>
              <div className="shrink-0">
                <QRCodeCard value="https://playground.local/?join=P7K2M" size={148} />
              </div>
            </div>
          )}

          {/* Footer Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#232831]">
            <div className="flex items-center gap-2">
              <button
                disabled={currentTabIndex === 0}
                onClick={() => setTab(DEMO_TABS[currentTabIndex - 1].id)}
                className="min-h-[42px] px-4 inline-flex items-center gap-1.5 rounded-xl border border-[#313844] text-xs font-medium text-[#C7CDD6] hover:bg-[#1D2129] disabled:opacity-35 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
              {currentTabIndex < DEMO_TABS.length - 1 && (
                <button
                  onClick={() => setTab(DEMO_TABS[currentTabIndex + 1].id)}
                  className="min-h-[42px] px-4 inline-flex items-center gap-1.5 rounded-xl border border-[#313844] text-xs font-medium text-[#F6F8F5] hover:bg-[#1D2129] cursor-pointer"
                >
                  Next Demo
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              onClick={() => {
                onClose();
                onHostGame(activeTabDef.gameId, false);
              }}
              className="min-h-[44px] px-6 inline-flex items-center gap-2 rounded-xl bg-[#C3FF2A] text-sm font-semibold text-[#08090B] hover:bg-[#B2F018] cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              Host Real {heroGame.name}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
