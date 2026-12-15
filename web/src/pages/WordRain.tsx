import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { record } from '../api';
import { fallSeconds, nextNoun, type RainSpeed } from '../activities/genderNouns';
import { CaseToggle, Say, TopBar, caseOf } from '../components';
import { definite, indefinite, isException, withArticle, type Gender as G, type Noun } from '../content/gender';
import { preloadSpeech, speak, speakSequence } from '../speech';
import { useChild } from './KidLayout';

const LIVES = 3;
type Phase = 'menu' | 'falling' | 'right' | 'wrong' | 'missed' | 'over';

const sayKey = (childId: number) => `ll-rain-say-${childId}`;

const bestKey = (childId: number, speed: RainSpeed, indef: boolean) =>
  `ll-rain-best-${childId}-${speed}-${indef ? 'um' : 'o'}`;

/** "Chuva de Palavras": pick O or A before the falling word reaches the ground. */
export default function WordRain() {
  const child = useChild();
  const [lower, setLower] = useState(false);
  const [indef, setIndef] = useState(false);
  const [speed, setSpeed] = useState<RainSpeed>('slow');
  const [phase, setPhase] = useState<Phase>('menu');
  const [noun, setNoun] = useState<Noun | null>(null);
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(LIVES);
  const [best, setBest] = useState(0);
  const [newBest, setNewBest] = useState(false);
  // For pre-readers: speak the bare word (no article, so the answer isn't given away) as it starts falling.
  const [sayWord, setSayWord] = useState(() => localStorage.getItem(sayKey(child.id)) === '1');
  const queue = useRef<Noun[]>([]);
  const timer = useRef<number>();

  const art = (g: G) => (indef ? indefinite(g) : definite(g));
  const phrase = (n: Noun) => withArticle(n.word, n.gender, indef);

  useEffect(() => {
    setBest(Number(localStorage.getItem(bestKey(child.id, speed, indef)) ?? 0));
  }, [child.id, speed, indef]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  function toggleSayWord(on: boolean) {
    setSayWord(on);
    localStorage.setItem(sayKey(child.id), on ? '1' : '0');
  }

  const drop = useCallback(
    (prev: Noun | null) => {
      const [n, rest] = nextNoun(queue.current, prev);
      queue.current = rest;
      setNoun(n);
      setRound((r) => r + 1);
      setPhase('falling');
      if (sayWord) speak(n.word);
      preloadSpeech([withArticle(n.word, n.gender, indef)]);
    },
    [indef, sayWord],
  );

  function start() {
    window.clearTimeout(timer.current);
    queue.current = [];
    setScore(0);
    setLives(LIVES);
    setNewBest(false);
    if (!sayWord) speak('Vamos lá!'); // otherwise the first word is spoken right away
    drop(null);
  }

  function finishRound(outcome: 'right' | 'wrong' | 'missed') {
    if (!noun) return;
    const n = noun;
    record({ childId: child.id, activity: 'gender', item: withArticle(n.word, n.gender), correct: outcome === 'right' });
    const nextScore = outcome === 'right' ? score + 1 : score;
    const nextLives = outcome === 'right' ? lives : lives - 1;
    setScore(nextScore);
    setLives(nextLives);
    setPhase(outcome);

    if (outcome === 'right') speak(phrase(n));
    else speakSequence([isException(n.word, n.gender) ? 'Cuidado! É' : 'É', phrase(n)]);

    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(
      () => {
        if (nextLives <= 0) {
          if (nextScore > best) {
            localStorage.setItem(bestKey(child.id, speed, indef), String(nextScore));
            setBest(nextScore);
            setNewBest(true);
            speak('Novo recorde! Parabéns!');
          } else {
            speak('Fim de jogo!');
          }
          setPhase('over');
        } else {
          drop(n);
        }
      },
      outcome === 'right' ? 900 : 1800,
    );
  }

  function choose(g: G) {
    if (phase !== 'falling' || !noun) return;
    finishRound(g === noun.gender ? 'right' : 'wrong');
  }

  // Keyboard on laptops: ← / O for masculine, → / A for feminine.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'o') choose('m');
      if (k === 'arrowright' || k === 'a') choose('f');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const duration = fallSeconds(speed, score);
  const resultClass = phase === 'right' ? ' right' : phase === 'wrong' || phase === 'missed' ? ' wrong' : '';

  return (
    <div className="page rain-page">
      <TopBar back={`/kid/${child.id}`} title="Chuva de Palavras" right={<CaseToggle lower={lower} onChange={setLower} />} />

      {phase === 'menu' && (
        <div className="card center pop-in">
          <div className="rain-hero">☔🅾️🅰️</div>
          <Say text="Escolha O ou A antes que a palavra caia no chão!">
            Escolha {indef ? 'UM ou UMA' : 'O ou A'} antes que a palavra caia no chão!
          </Say>
          <div className="chips">
            <button className={speed === 'slow' ? 'chip active' : 'chip'} onClick={() => setSpeed('slow')}>🐢 Devagar</button>
            <button className={speed === 'fast' ? 'chip active' : 'chip'} onClick={() => setSpeed('fast')}>🐇 Rápido</button>
          </div>
          <div className="chips">
            <button className={!indef ? 'chip active' : 'chip'} onClick={() => setIndef(false)}>O / A</button>
            <button className={indef ? 'chip active' : 'chip'} onClick={() => setIndef(true)}>UM / UMA</button>
          </div>
          <div className="chips">
            <button className={sayWord ? 'chip active' : 'chip'} onClick={() => toggleSayWord(!sayWord)}>
              {sayWord ? '🔊 Falar a palavra: sim' : '🔇 Falar a palavra: não'}
            </button>
          </div>
          {best > 0 && <p className="muted">🏆 Recorde: {best}</p>}
          <button className="btn primary big" onClick={start}>▶️ Jogar</button>
        </div>
      )}

      {phase !== 'menu' && phase !== 'over' && noun && (
        <>
          <div className="rain-hud">
            <span className="hearts" aria-label={`${lives} vidas`}>
              {Array.from({ length: LIVES }, (_, i) => (
                <span key={i} className={i < lives ? 'heart' : 'heart lost'}>❤️</span>
              ))}
            </span>
            <span className="rain-score">⭐ {score}</span>
          </div>
          <div className="rain-sky">
            <div
              key={round}
              className={`falling${phase === 'falling' ? '' : ' stopped'}${resultClass}`}
              style={{ '--fall-duration': `${duration}s` } as CSSProperties}
              onClick={() => phase === 'falling' && speak(noun.word)}
              onAnimationEnd={(e) => {
                if (e.animationName === 'fall' && phase === 'falling') finishRound('missed');
              }}
            >
              <span className="falling-emoji">{noun.emoji}</span>
              {sayWord && phase === 'falling' && <span className="falling-say" aria-hidden>🔊</span>}
              <span className="falling-word">
                {phase === 'falling' ? (
                  caseOf(noun.word, lower)
                ) : (
                  <>
                    <span className={`article ${noun.gender === 'm' ? 'masc' : 'fem'}`}>{caseOf(art(noun.gender), lower)}</span>{' '}
                    {caseOf(noun.word, lower)}
                  </>
                )}
              </span>
              {phase === 'right' && <span className="burst">✨</span>}
            </div>
            <div className="rain-ground" />
          </div>
          <div className="rain-buttons">
            {(['m', 'f'] as G[]).map((g) => (
              <button
                key={g}
                className={`gender-btn ${g === 'm' ? 'masc' : 'fem'}`}
                onClick={() => choose(g)}
                disabled={phase !== 'falling'}
              >
                {caseOf(art(g), lower)}
              </button>
            ))}
          </div>
        </>
      )}

      {phase === 'over' && (
        <div className="card center pop-in">
          <h2>{newBest ? '🏆 Novo recorde!' : 'Fim de jogo!'}</h2>
          <div className="rain-final">⭐ {score}</div>
          {!newBest && best > 0 && <p className="muted">🏆 Recorde: {best}</p>}
          <div className="row">
            <button className="btn primary big" onClick={start}>🔁 De novo</button>
            <button className="btn" onClick={() => setPhase('menu')}>Menu</button>
          </div>
        </div>
      )}
    </div>
  );
}
