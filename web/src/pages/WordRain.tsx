import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { api, type LevelState } from '../api';
import { RAIN_LEVELS, nextNoun, nounsForRainLevel, rainFallSeconds, rainLevel } from '../activities/genderNouns';
import { CaseToggle, Say, TopBar, caseOf } from '../components';
import {
  DETERMINERS,
  determiner,
  determinerLabel,
  isDeterminer,
  isException,
  withArticle,
  withDeterminer,
  type Determiner,
  type Gender as G,
  type Noun,
} from '../content/gender';
import { preloadSpeech, speak, speakSequence } from '../speech';
import { useChild } from './KidLayout';

const LIVES = 3;
type Phase = 'menu' | 'falling' | 'right' | 'wrong' | 'missed' | 'over';

const sayKey = (childId: number) => `ll-rain-say-${childId}`;

/** Best score per child, per level; levels that let the child pick O/A or UM/UMA are tracked separately. */
const detKey = (childId: number) => `ll-rain-det-${childId}`;

const bestKey = (childId: number, level: number, det: Determiner) =>
  rainLevel(level).mix
    ? `ll-rain-best-${childId}-L${level}`
    : `ll-rain-best-${childId}-L${level}-${det}`;

const LEVEL_NOTES: Record<number, string> = {
  1: 'Palavras fáceis, com figura.',
  2: 'Agora com palavras difíceis!',
  3: 'O / A e UM / UMA misturados.',
  4: 'Sem figura, com MEU, SEU e NOSSO também!',
  5: 'Tudo junto e bem rápido!',
};

/** "Chuva de Palavras": pick O or A before the falling word reaches the ground. */
export default function WordRain() {
  const child = useChild();
  const [lower, setLower] = useState(false);
  // Article mode only matters on levels without mixed articles; level 3+ picks it per word.
  const [det, setDetState] = useState<Determiner>(() => {
    const saved = localStorage.getItem(detKey(child.id));
    return isDeterminer(saved) ? saved : 'o';
  });
  const setDet = (d: Determiner) => {
    setDetState(d);
    localStorage.setItem(detKey(child.id), d);
  };
  // On mount (before the server answers) the first level is the best guess.
  const [unlocked, setUnlocked] = useState(1);
  const [levels, setLevels] = useState<LevelState | null>(null);
  const [selected, setSelected] = useState(1);
  const [banner, setBanner] = useState<number | null>(null);
  const [leveledUp, setLeveledUp] = useState<number | null>(null);
  const [phase, setPhase] = useState<Phase>('menu');
  const [noun, setNoun] = useState<Noun | null>(null);
  // Article type of the word currently falling (fixed per word so the buttons match it).
  const [wordDet, setWordDet] = useState<Determiner>('o');
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(LIVES);
  const [best, setBest] = useState(0);
  const [newBest, setNewBest] = useState(false);
  // For pre-readers: speak the bare word (no article, so the answer isn't given away) as it starts falling.
  const [sayWord, setSayWord] = useState(() => localStorage.getItem(sayKey(child.id)) === '1');
  const queue = useRef<Noun[]>([]);
  const timer = useRef<number>();
  const bannerTimer = useRef<number>();

  const config = rainLevel(selected);
  const art = (g: G) => determiner(g, wordDet);
  const phrase = (n: Noun, d: Determiner) => withDeterminer(n.word, n.gender, d);
  const pair = `${determiner('m', det)} ou ${determiner('f', det)}`;

  useEffect(() => {
    setBest(Number(localStorage.getItem(bestKey(child.id, selected, det)) ?? 0));
    setNewBest(false);
  }, [child.id, selected, det]);

  // The server owns level progress; on error the child still plays level 1.
  useEffect(() => {
    api
      .levels(child.id)
      .then((l) => {
        const g = l.gender;
        if (!g) return;
        setLevels(g);
        setUnlocked(g.level);
        setSelected(g.level);
      })
      .catch((e) => console.warn('Could not load levels', e));
  }, [child.id]);

  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      window.clearTimeout(bannerTimer.current);
    },
    [],
  );

  function toggleSayWord(on: boolean) {
    setSayWord(on);
    localStorage.setItem(sayKey(child.id), on ? '1' : '0');
  }

  function chooseLevel(level: number) {
    if (level > unlocked) return;
    setSelected(level);
    setLeveledUp(null);
    setNewBest(false);
  }

  const drop = useCallback(
    (prev: Noun | null, level: number) => {
      const [n, rest] = nextNoun(queue.current, prev, nounsForRainLevel(level));
      queue.current = rest;
      // Mixed levels pick a random determiner per word; otherwise the child's choice in the menu.
      const mix = rainLevel(level).mix;
      const d = mix ? mix[Math.floor(Math.random() * mix.length)] : det;
      setNoun(n);
      setWordDet(d);
      setRound((r) => r + 1);
      setPhase('falling');
      if (sayWord) speak(n.word);
      preloadSpeech([withDeterminer(n.word, n.gender, d)]);
    },
    [det, sayWord],
  );

  function start(level: number = selected) {
    window.clearTimeout(timer.current);
    queue.current = [];
    setLeveledUp(null);
    setScore(0);
    setLives(LIVES);
    setNewBest(false);
    if (!sayWord) speak('Vamos lá!'); // otherwise the first word is spoken right away
    drop(null, level);
  }

  function playLevel(level: number) {
    setSelected(level);
    start(level);
  }

  function finishRound(outcome: 'right' | 'wrong' | 'missed') {
    if (!noun) return;
    const n = noun;
    const level = selected;
    api
      .recordAttempt({
        childId: child.id,
        activity: 'gender',
        item: withArticle(n.word, n.gender), // definite form, as the gender activity always recorded
        correct: outcome === 'right',
        level,
      })
      .then((r) => {
        if (!r.level) return;
        setLevels(r.level);
        setUnlocked(r.level.level); // must happen first so the new level chip is playable
        if (!r.level.leveledUp) return;
        setLeveledUp(r.level.level);
        setBanner(r.level.level);
        window.clearTimeout(bannerTimer.current);
        bannerTimer.current = window.setTimeout(() => setBanner(null), 2500);
      })
      .catch((e) => console.warn('Could not record attempt', e));

    const nextScore = outcome === 'right' ? score + 1 : score;
    const nextLives = outcome === 'right' ? lives : lives - 1;
    setScore(nextScore);
    setLives(nextLives);
    setPhase(outcome);

    if (outcome === 'right') speak(phrase(n, wordDet));
    else speakSequence([isException(n.word, n.gender) ? 'Cuidado! É' : 'É', phrase(n, wordDet)]);

    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(
      () => {
        if (nextLives <= 0) {
          if (nextScore > best) {
            localStorage.setItem(bestKey(child.id, level, det), String(nextScore));
            setBest(nextScore);
            setNewBest(true);
            speak('Novo recorde! Parabéns!');
          } else {
            speak('Fim de jogo!');
          }
          setPhase('over');
        } else {
          drop(n, level);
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

  const duration = rainFallSeconds(selected, score);
  const resultClass = phase === 'right' ? ' right' : phase === 'wrong' || phase === 'missed' ? ' wrong' : '';

  return (
    <div className="page rain-page">
      <TopBar back={`/kid/${child.id}`} title="Chuva de Palavras" right={<CaseToggle lower={lower} onChange={setLower} />} />

      {phase === 'menu' && (
        <div className="card center pop-in">
          <div className="rain-hero">☔🅾️🅰️</div>
          <Say text={`Escolha ${config.mix ? 'a palavra certa' : pair} antes que a palavra caia no chão!`}>
            Escolha {config.mix ? 'a palavra certa' : pair} antes que a palavra caia no chão!
          </Say>
          <div className="chips">
            {RAIN_LEVELS.map((l) => {
              const locked = l.level > unlocked;
              return (
                <button
                  key={l.level}
                  className={l.level === selected ? 'chip active' : 'chip'}
                  disabled={locked}
                  onClick={() => chooseLevel(l.level)}
                >
                  {locked ? `🔒 Nível ${l.level}` : `Nível ${l.level}`}
                </button>
              );
            })}
          </div>
          <div className="level-header">
            <span className="level-badge">Nível {selected}</span>
            {selected === unlocked && levels ? (
              <span className="level-dots" aria-label={`${levels.progress} de ${levels.toAdvance}`}>
                ⭐ {levels.progress} / {levels.toAdvance}
              </span>
            ) : (
              <span className="level-train">Treino</span>
            )}
          </div>
          <p className="level-note">{LEVEL_NOTES[selected]}</p>
          {!config.mix && (
            <div className="chips">
              {DETERMINERS.map((d) => (
                <button key={d.key} className={det === d.key ? 'chip active' : 'chip'} onClick={() => setDet(d.key)}>
                  {determinerLabel(d.key)}
                </button>
              ))}
            </div>
          )}
          <div className="chips">
            <button className={sayWord ? 'chip active' : 'chip'} onClick={() => toggleSayWord(!sayWord)}>
              {sayWord ? '🔊 Falar a palavra: sim' : '🔇 Falar a palavra: não'}
            </button>
          </div>
          {best > 0 && <p className="muted">🏆 Recorde: {best}</p>}
          <button className="btn primary big" onClick={() => start()}>▶️ Jogar</button>
        </div>
      )}

      {phase !== 'menu' && phase !== 'over' && noun && (
        <>
          <div className="rain-hud">
            <div className="rain-hud-left">
              <span className="hearts" aria-label={`${lives} vidas`}>
                {Array.from({ length: LIVES }, (_, i) => (
                  <span key={i} className={i < lives ? 'heart' : 'heart lost'}>❤️</span>
                ))}
              </span>
              <span className="rain-level-badge">Nível {selected}</span>
            </div>
            <span className="rain-score">⭐ {score}</span>
          </div>
          <div className="rain-sky">
            {banner !== null && (
              <div className="rain-banner" aria-live="polite">🎉 Nível {banner} desbloqueado!</div>
            )}
            <div
              key={round}
              className={`falling${phase === 'falling' ? '' : ' stopped'}${resultClass}`}
              style={{ '--fall-duration': `${duration}s` } as CSSProperties}
              onClick={() => phase === 'falling' && speak(noun.word)}
              onAnimationEnd={(e) => {
                if (e.animationName === 'fall' && phase === 'falling') finishRound('missed');
              }}
            >
              {config.picture && <span className="falling-emoji">{noun.emoji}</span>}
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
                style={art(g).length > 3 ? { fontSize: 'clamp(2rem, 6vw, 3rem)' } : undefined}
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
          {leveledUp !== null && <p className="celebrate-title">🎉 Novo nível: {leveledUp}!</p>}
          <div className="row">
            {leveledUp !== null && (
              <button className="btn primary big" onClick={() => playLevel(leveledUp)}>▶️ Jogar Nível {leveledUp}</button>
            )}
            <button className={leveledUp !== null ? 'btn' : 'btn primary big'} onClick={() => start()}>🔁 De novo</button>
            <button className="btn" onClick={() => setPhase('menu')}>Menu</button>
          </div>
        </div>
      )}
    </div>
  );
}
