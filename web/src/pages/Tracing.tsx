import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { record } from '../api';
import { CaseToggle, Say, SpeakButton, Stars, TopBar } from '../components';
import { ALPHABET } from '../content/alphabet';
import { speak } from '../speech';
import { GRID, maskFromImageData, scoreTracing } from '../tracing/score';
import { useChild } from './KidLayout';

const FONT = (px: number) => `700 ${px}px Andika, sans-serif`;
const COLORS = ['#e63946', '#2a9d8f', '#8338ec', '#fb8500', '#3a86ff'];
const MASK_SIZE = 256;

function drawLetter(ctx: CanvasRenderingContext2D, letter: string, size: number, fill: string) {
  ctx.clearRect(0, 0, size, size);
  ctx.font = FONT(size * 0.72);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const m = ctx.measureText(letter);
  const y = size / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
  ctx.fillStyle = fill;
  ctx.fillText(letter, size / 2, y);
}

function maskOf(source: HTMLCanvasElement | null, letter?: string): Uint8Array {
  const c = document.createElement('canvas');
  c.width = c.height = MASK_SIZE;
  const ctx = c.getContext('2d')!;
  if (letter) drawLetter(ctx, letter, MASK_SIZE, '#000');
  else if (source) ctx.drawImage(source, 0, 0, MASK_SIZE, MASK_SIZE);
  return maskFromImageData(ctx.getImageData(0, 0, MASK_SIZE, MASK_SIZE).data, MASK_SIZE, MASK_SIZE);
}

export default function Tracing() {
  const child = useChild();
  const [lower, setLower] = useState(false);
  const [index, setIndex] = useState(0);
  const [stars, setStars] = useState<number | null>(null);
  const [size, setSize] = useState(300);
  const wrapRef = useRef<HTMLDivElement>(null);
  const guideRef = useRef<HTMLCanvasElement>(null);
  const drawRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const hasInk = useRef(false);

  const info = ALPHABET[index];
  const letter = lower ? info.letter.toLocaleLowerCase('pt-BR') : info.letter;
  const color = COLORS[index % COLORS.length];

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const w = entry.contentRect.width;
      setSize(Math.max(200, Math.min(w, window.innerHeight * 0.6)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const clear = useCallback(() => {
    const c = drawRef.current;
    if (c) c.getContext('2d')!.clearRect(0, 0, c.width, c.height);
    hasInk.current = false;
    setStars(null);
  }, []);

  useEffect(() => {
    const dpr = window.devicePixelRatio || 1;
    let cancelled = false;
    for (const c of [guideRef.current, drawRef.current]) {
      if (!c) continue;
      c.width = c.height = Math.round(size * dpr);
      c.style.width = c.style.height = `${size}px`;
    }
    clear();
    document.fonts.load(FONT(100)).finally(() => {
      if (cancelled || !guideRef.current) return;
      const ctx = guideRef.current.getContext('2d')!;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawLetter(ctx, letter, size, 'rgba(0, 0, 0, 0.13)');
    });
    return () => {
      cancelled = true;
    };
  }, [letter, size, clear]);

  function point(e: PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const scale = e.currentTarget.width / r.width;
    return { x: (e.clientX - r.left) * scale, y: (e.clientY - r.top) * scale };
  }

  function line(from: { x: number; y: number }, to: { x: number; y: number }) {
    const c = drawRef.current!;
    const ctx = c.getContext('2d')!;
    ctx.strokeStyle = color;
    ctx.lineWidth = c.width * 0.07;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    hasInk.current = true;
  }

  function down(e: PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = true;
    const p = point(e);
    last.current = p;
    line(p, p);
  }
  function move(e: PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current || !last.current) return;
    const p = point(e);
    line(last.current, p);
    last.current = p;
  }
  function up() {
    drawing.current = false;
    last.current = null;
  }

  function finish() {
    if (!hasInk.current) {
      speak('Escreva a letra primeiro.');
      return;
    }
    const result = scoreTracing(maskOf(null, letter), maskOf(drawRef.current), GRID, GRID);
    setStars(result.stars);
    speak(result.stars >= 2 ? 'Muito bem!' : 'Vamos tentar de novo?');
    record({ childId: child.id, activity: 'tracing', item: letter, score: Math.round(result.score * 100) / 100 });
  }

  function go(delta: number) {
    setIndex((i) => (i + delta + ALPHABET.length) % ALPHABET.length);
  }

  return (
    <div className="page">
      <TopBar back={`/kid/${child.id}`} title="Escrever" right={<CaseToggle lower={lower} onChange={setLower} />} />
      <Say text={`Escreva a letra ${info.name}.`}>Escreva a letra {letter}.</Say>
      <div className="tracing-wrap" ref={wrapRef}>
        <div className="tracing-stack" style={{ width: size, height: size }}>
          <canvas ref={guideRef} className="guide" />
          <canvas
            ref={drawRef}
            className="ink"
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
          />
          {stars !== null && (
            <div className="tracing-result pop-in" onClick={clear}>
              <Stars count={stars} />
            </div>
          )}
        </div>
      </div>
      <div className="row">
        <button className="btn" onClick={() => go(-1)} aria-label="Letra anterior">⬅️</button>
        <SpeakButton text={info.name} />
        <button className="btn" onClick={clear}>🧽 Limpar</button>
        <button className="btn primary" onClick={finish}>✅ Pronto</button>
        <button className="btn" onClick={() => go(1)} aria-label="Próxima letra">➡️</button>
      </div>
    </div>
  );
}
