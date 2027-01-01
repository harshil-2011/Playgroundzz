import React, { useEffect, useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { DrawStroke } from '../../shared/types';

interface DrawingCanvasProps {
  initialStrokes: DrawStroke[];
  incomingStroke: { stroke: DrawStroke; nonce: number } | null;
  clearNonce: number;
  onEmitStroke: (stroke: DrawStroke) => void;
  onClear: () => void;
  canDraw?: boolean;
}

const COLORS = ['#F4F6F2', '#C3FF2A', '#38BDF8', '#F59E0B', '#F43F5E'];

export const DrawingCanvas: React.FC<DrawingCanvasProps> = ({
  initialStrokes,
  incomingStroke,
  clearNonce,
  onEmitStroke,
  onClear,
  canDraw = true,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const currentPointsRef = useRef<Array<{ x: number; y: number }>>([]);
  const [color, setColor] = useState('#C3FF2A');
  const [size, setSize] = useState(5);

  const drawStroke = (ctx: CanvasRenderingContext2D, stroke: DrawStroke) => {
    if (stroke.points.length < 2) return;
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = stroke.size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
    for (let i = 1; i < stroke.points.length; i++) {
      ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
    }
    ctx.stroke();
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#0F1115';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    initialStrokes.forEach((st) => drawStroke(ctx, st));
  }, [initialStrokes]);

  useEffect(() => {
    if (!incomingStroke) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;
    drawStroke(ctx, incomingStroke.stroke);
  }, [incomingStroke]);

  useEffect(() => {
    if (clearNonce === 0) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.fillStyle = '#0F1115';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }, [clearNonce]);

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handleDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canDraw) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    currentPointsRef.current = [getCoords(e)];
  };

  const handleMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !canDraw) return;
    const pt = getCoords(e);
    const prev = currentPointsRef.current[currentPointsRef.current.length - 1];
    currentPointsRef.current.push(pt);
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx && prev) {
      drawStroke(ctx, {
        id: 'live',
        color,
        size,
        points: [prev, pt],
      });
    }
  };

  const handleUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    if (currentPointsRef.current.length >= 2) {
      onEmitStroke({
        id: `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        color,
        size,
        points: [...currentPointsRef.current],
      });
    }
    currentPointsRef.current = [];
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      ctx.fillStyle = '#0F1115';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    onClear();
  };

  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-[#262B33] overflow-hidden bg-[#0F1115] touch-none">
        <canvas
          ref={canvasRef}
          width={800}
          height={480}
          onPointerDown={handleDown}
          onPointerMove={handleMove}
          onPointerUp={handleUp}
          onPointerCancel={handleUp}
          className="w-full h-auto block cursor-crosshair"
        />
      </div>

      {canDraw && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {COLORS.map((c) => (
              <button
                key={c}
                onClick={() => setColor(c)}
                aria-label={`Color ${c}`}
                className={`w-9 h-9 rounded-full border-2 transition-transform cursor-pointer ${
                  color === c ? 'border-[#C3FF2A] scale-110' : 'border-[#262B33]'
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            {[3, 6, 11].map((s) => (
              <button
                key={s}
                onClick={() => setSize(s)}
                className={`min-h-[38px] px-3 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  size === s
                    ? 'bg-[#C3FF2A] text-[#0B0C0E]'
                    : 'bg-[#22262E] text-[#C4CAD4] hover:text-[#F4F6F2]'
                }`}
              >
                {s === 3 ? 'Fine' : s === 6 ? 'Mid' : 'Bold'}
              </button>
            ))}
            <button
              onClick={handleClear}
              className="min-h-[38px] px-3 inline-flex items-center gap-1.5 rounded-lg border border-[#343B46] text-xs font-medium text-[#C4CAD4] hover:bg-[#22262E] hover:text-[#F4F6F2] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
