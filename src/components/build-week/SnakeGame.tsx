import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * NEON SNAKE — the third cabinet in the Build Week arcade (Step 6).
 * Pac-Man and Moon Lander are the platform's own Artemis games, reused
 * as-is; no Snake existed anywhere in the codebase, so this one is
 * written to sit beside them: same 340×400 canvas, same menu/overlay
 * shell, same optional onGameOver score report. Cyberpunk skin: square
 * cells, neon green body, cyan head, magenta food, grid ghost lines.
 *
 * Controls: arrow keys / WASD on a keyboard, swipe on the canvas, or
 * the on-screen D-pad — phones play without a keyboard.
 */

const W = 340;
const H = 400;
const CELL = 20;
const COLS = Math.floor(W / CELL); // 17
const ROWS = Math.floor(H / CELL); // 20

type Pt = { x: number; y: number };

export default function SnakeGame({
  onGameOver,
}: {
  /** Optional: the final score of each finished run, reported once —
   *  the arcade section posts it to the event scoreboard. */
  onGameOver?: (score: number) => void;
} = {}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<'menu' | 'playing' | 'over'>('menu');
  const [score, setScore] = useState(0);
  const onGameOverRef = useRef(onGameOver);
  onGameOverRef.current = onGameOver;
  const reportedRef = useRef(false);

  const gRef = useRef({
    snake: [] as Pt[],
    dir: { x: 1, y: 0 } as Pt,
    nextDir: { x: 1, y: 0 } as Pt,
    food: { x: 12, y: 10 } as Pt,
    eaten: 0,
  });
  const touchRef = useRef<{ x: number; y: number } | null>(null);

  const placeFood = useCallback(() => {
    const g = gRef.current;
    for (;;) {
      const f = {
        x: Math.floor(Math.random() * COLS),
        y: Math.floor(Math.random() * ROWS),
      };
      if (!g.snake.some((s) => s.x === f.x && s.y === f.y)) {
        g.food = f;
        return;
      }
    }
  }, []);

  const start = useCallback(() => {
    const g = gRef.current;
    g.snake = [
      { x: 8, y: 10 },
      { x: 7, y: 10 },
      { x: 6, y: 10 },
    ];
    g.dir = { x: 1, y: 0 };
    g.nextDir = { x: 1, y: 0 };
    g.eaten = 0;
    placeFood();
    reportedRef.current = false;
    setScore(0);
    setState('playing');
  }, [placeFood]);

  const setDir = useCallback((x: number, y: number) => {
    const g = gRef.current;
    // Never reverse into your own neck.
    if (g.dir.x === -x && g.dir.y === -y) return;
    g.nextDir = { x, y };
  }, []);

  // Report a finished run's score to the host section, once per run.
  useEffect(() => {
    if (state === 'over' && !reportedRef.current) {
      reportedRef.current = true;
      onGameOverRef.current?.(score);
    }
  }, [state, score]);

  // Keyboard — arrows / WASD, live only while a run is on.
  useEffect(() => {
    if (state !== 'playing') return;
    const kd = (e: KeyboardEvent) => {
      const k = e.key;
      if (k === 'ArrowUp' || k === 'w' || k === 'W') setDir(0, -1);
      else if (k === 'ArrowDown' || k === 's' || k === 'S') setDir(0, 1);
      else if (k === 'ArrowLeft' || k === 'a' || k === 'A') setDir(-1, 0);
      else if (k === 'ArrowRight' || k === 'd' || k === 'D') setDir(1, 0);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', kd);
    return () => window.removeEventListener('keydown', kd);
  }, [state, setDir]);

  // The run itself — a tick loop whose pace tightens as you eat.
  useEffect(() => {
    if (state !== 'playing') return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    let timer: ReturnType<typeof setTimeout>;
    let alive = true;

    const draw = () => {
      const g = gRef.current;
      ctx.fillStyle = '#050b12';
      ctx.fillRect(0, 0, W, H);
      // Ghost grid
      ctx.strokeStyle = 'rgba(45,212,191,0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 1; x < COLS; x++) {
        ctx.moveTo(x * CELL + 0.5, 0);
        ctx.lineTo(x * CELL + 0.5, H);
      }
      for (let y = 1; y < ROWS; y++) {
        ctx.moveTo(0, y * CELL + 0.5);
        ctx.lineTo(W, y * CELL + 0.5);
      }
      ctx.stroke();
      // Food — magenta square, pulsing rim
      const f = g.food;
      ctx.fillStyle = '#f0f';
      ctx.fillRect(f.x * CELL + 3, f.y * CELL + 3, CELL - 6, CELL - 6);
      ctx.strokeStyle = 'rgba(255,0,255,0.45)';
      ctx.strokeRect(f.x * CELL + 1.5, f.y * CELL + 1.5, CELL - 3, CELL - 3);
      // Snake — neon body, cyan head
      g.snake.forEach((s, i) => {
        ctx.fillStyle = i === 0 ? '#22d3ee' : '#00ff88';
        ctx.fillRect(s.x * CELL + 1, s.y * CELL + 1, CELL - 2, CELL - 2);
      });
      // HUD
      ctx.fillStyle = '#00ff88';
      ctx.font = '10px monospace';
      ctx.fillText(`SCORE: ${g.eaten * 10}`, 8, H - 8);
    };

    const tick = () => {
      if (!alive) return;
      const g = gRef.current;
      g.dir = g.nextDir;
      const head = { x: g.snake[0].x + g.dir.x, y: g.snake[0].y + g.dir.y };
      const hitWall = head.x < 0 || head.y < 0 || head.x >= COLS || head.y >= ROWS;
      const hitSelf = g.snake.some((s) => s.x === head.x && s.y === head.y);
      if (hitWall || hitSelf) {
        setState('over');
        return;
      }
      g.snake.unshift(head);
      if (head.x === g.food.x && head.y === g.food.y) {
        g.eaten += 1;
        setScore(g.eaten * 10);
        placeFood();
      } else {
        g.snake.pop();
      }
      draw();
      timer = setTimeout(tick, Math.max(70, 140 - g.eaten * 3));
    };
    draw();
    timer = setTimeout(tick, 140);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [state, placeFood]);

  // Swipe on the canvas steers too.
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    touchRef.current = { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const from = touchRef.current;
    touchRef.current = null;
    if (!from || state !== 'playing') return;
    const t = e.changedTouches[0];
    const dx = t.clientX - from.x;
    const dy = t.clientY - from.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    if (Math.abs(dx) > Math.abs(dy)) setDir(dx > 0 ? 1 : -1, 0);
    else setDir(0, dy > 0 ? 1 : -1);
  };

  const padBtn =
    'flex h-11 w-11 items-center justify-center rounded-[2px] border border-cyan-300/30 bg-white/[0.06] font-mono text-base text-cyan-200 active:bg-cyan-400/25 touch-none select-none';

  return (
    <div className="flex flex-col items-center">
      <div className="relative">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          className="rounded-[2px] border border-primary/20"
          style={{ imageRendering: 'pixelated', touchAction: 'none' }}
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        />
        {state !== 'playing' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-background/80 rounded-[2px] backdrop-blur-sm">
            <span className="text-primary font-futuristic text-sm font-bold tracking-wider mb-1">
              {state === 'over' ? 'SIGNAL LOST' : 'NEON SNAKE'}
            </span>
            {state !== 'menu' && (
              <span className="text-muted-foreground text-xs font-mono mb-3">
                SCORE: {score}
              </span>
            )}
            <button
              onClick={start}
              className="glass-morphism border border-primary/40 text-primary hover:bg-primary/20 px-4 py-1.5 rounded-[2px] text-xs font-futuristic tracking-wider transition-all"
            >
              {state === 'menu' ? 'START RUN' : 'RETRY'}
            </button>
            <span className="text-muted-foreground/40 text-[9px] font-mono mt-2">
              ← → ↑ ↓ / WASD / SWIPE — DON&apos;T EAT YOURSELF
            </span>
          </div>
        )}
      </div>
      {/* Touch D-pad — phones steer here or by swiping the board. */}
      {state === 'playing' && (
        <div className="mt-2 grid grid-cols-3 gap-1 sm:hidden" aria-label="Snake controls">
          <span />
          <button type="button" className={padBtn} onPointerDown={() => setDir(0, -1)} aria-label="Up">▲</button>
          <span />
          <button type="button" className={padBtn} onPointerDown={() => setDir(-1, 0)} aria-label="Left">◀</button>
          <button type="button" className={padBtn} onPointerDown={() => setDir(0, 1)} aria-label="Down">▼</button>
          <button type="button" className={padBtn} onPointerDown={() => setDir(1, 0)} aria-label="Right">▶</button>
        </div>
      )}
    </div>
  );
}
