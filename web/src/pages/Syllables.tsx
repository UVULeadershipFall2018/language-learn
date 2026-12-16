import { useEffect, useRef, useState } from 'react';
import { api, type LevelState } from '../api';
import { buildSyllableRound, type SyllableRound } from '../activities/syllableQuiz';
import { CaseToggle, Say, SpeakButton, Stars, TopBar, caseOf } from '../components';
import { SYLLABLE_LEVELS, familiesForLevel, type SyllableFamily } from '../content/syllables';
import { speak, speakSequence, syllableSpeech } from '../speech';
import { useChild } from './KidLayout';

const ROUNDS = 5;
const MAX_LEVEL = SYLLABLE_LEVELS.length;
const DESAFIO = MAX_LEVEL;

/** Example word with the syllable highlighted, e.g. BRA in BRASIL. */
function ExampleWord({ word, syllable, lower }: { word: string; syllable: string; lower: boolean }) {
  const i = word.indexOf(syllable);
  if (i < 0) return <>{caseOf(word, lower)}</>;
  return (
    <>
      {caseOf(word.slice(0, i), lower)}
      <mark>{caseOf(syllable, lower)}</mark>
      {caseOf(word.slice(i + syllable.length), lower)}
    </>
  );
}

export default function Syllables() {
  const child = useChild();
  const [lower, setLower] = useState(false);
  const [unlocked, setUnlocked] = useState(1);
  const [levelState, setLevelState] = useState<LevelState | null>(null);
  const [selected, setSelected] = useState(1);
  const [celebrated, setCelebrated] = useState<number | null>(null);
  const [family, setFamily] = useState<SyllableFamily>(familiesForLevel(1)[0]);
  const [mode, setMode] = useState<'learn' | 'quiz'>('learn');
  const [round, setRound] = useState<SyllableRound | null>(null);
  const [roundNo, setRoundNo] = useState(0);
  const [score, setScore] = useState(0);
  const scoreRef = useRef(0);
  const [missed, setMissed] = useState(false);
  const [wrong, setWrong] = useState<string | null>(null);
  const [solved, setSolved] = useState(false);

  const families = familiesForLevel(selected);
  const title = SYLLABLE_LEVELS.find((l) => l.level === selected)?.title ?? '';

  // The server owns level progress; on error the child still plays level 1.
  useEffect(() => {
    api
      .levels(child.id)
      .then((l) => {
        const s = l.syllables;
        if (!s) return;
        setLevelState(s);
        setUnlocked(s.level);
        selectLevel(s.level);
      })
      .catch((e) => console.warn('Could not load levels', e));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [child.id]);

  function selectLevel(level: number) {
    setSelected(level);
    setFamily(familiesForLevel(level)[0]);
    setMode('learn');
    setRound(null);
    setCelebrated(null);
  }

  function chooseLevel(level: number) {
    if (level <= unlocked) selectLevel(level);
  }

  const newRound = () => buildSyllableRound(selected, selected === DESAFIO ? null : family);

  function startQuiz() {
    const r = newRound();
    setMode('quiz');
    setRound(r);
    setRoundNo(1);
    setScore(0);
    scoreRef.current = 0;
    setMissed(false);
    setSolved(false);
    speak(syllableSpeech(r.target));
  }

  function nextRound() {
    if (roundNo >= ROUNDS) {
      setRound(null);
      speak(scoreRef.current >= 4 ? 'Parabéns!' : 'Muito bem!');
      return;
    }
    const r = newRound();
    setRound(r);
    setRoundNo((n) => n + 1);
    setMissed(false);
    setSolved(false);
    speak(syllableSpeech(r.target));
  }

  function answer(option: string) {
    if (!round || solved) return;
    if (option === round.target) {
      setSolved(true);
      if (!missed) {
        scoreRef.current += 1;
        setScore(scoreRef.current);
      }
      api
        .recordAttempt({ childId: child.id, activity: 'syllables', item: round.target, correct: !missed, level: selected })
        .then((res) => {
          if (!res.level) return;
          setLevelState(res.level);
          setUnlocked(res.level.level); // before the overlay, so "Continuar" can select it
          if (res.level.leveledUp) {
            setCelebrated(res.level.level);
            speak(`Parabéns! Você passou para o nível ${res.level.level}!`);
          }
        })
        .catch((e) => console.warn('Could not record attempt', e));
      speak('Isso!');
      setTimeout(nextRound, 1200);
    } else {
      setMissed(true);
      setWrong(option);
      speak('Tente de novo');
      setTimeout(() => setWrong(null), 500);
    }
  }

  function hear(s: string) {
    const ex = family.examples?.[s];
    if (ex) speakSequence([syllableSpeech(s), ex.word]);
    else speak(syllableSpeech(s));
  }

  return (
    <div className="page">
      <TopBar back={`/kid/${child.id}`} title="Sílabas" right={<CaseToggle lower={lower} onChange={setLower} />} />

      <div className="level-header">
        <span className="level-badge">Nível {selected}</span>
        {selected === unlocked && levelState ? (
          <span className="level-dots" aria-label={`${levelState.progress} de ${levelState.toAdvance}`}>
            ⭐ {levelState.progress} / {levelState.toAdvance}
          </span>
        ) : (
          <span className="level-train">Treino</span>
        )}
      </div>
      <div className="chips">
        {SYLLABLE_LEVELS.map((l) => {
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
      <p className="level-note">{title}</p>

      {selected !== DESAFIO && (
        <div className="chips scroll">
          {families.map((f) => (
            <button
              key={f.key}
              className={f.key === family.key ? 'chip active' : 'chip'}
              onClick={() => {
                setFamily(f);
                setMode('learn');
              }}
            >
              {f.key === 'VOGAIS' ? f.label : caseOf(f.label, lower)}
            </button>
          ))}
        </div>
      )}

      {mode === 'learn' && selected !== DESAFIO && (
        <>
          <Say text="Toque e escute.">Toque e escute.</Say>
          <div className="syllable-row">
            {family.syllables.map((s) => {
              const ex = family.examples?.[s];
              return (
                <button key={s} className="syllable-tile with-example pop-in" onClick={() => hear(s)}>
                  <span>{caseOf(s, lower)}</span>
                  {ex && (
                    <span className="syllable-example">
                      {ex.emoji && <span className="syllable-example-emoji">{ex.emoji}</span>}
                      <span>
                        <ExampleWord word={ex.word} syllable={s} lower={lower} />
                      </span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <button className="btn primary big" onClick={startQuiz}>▶️ Jogar</button>
        </>
      )}

      {mode === 'learn' && selected === DESAFIO && (
        <div className="card center pop-in">
          <Say text="Desafio: sílabas misturadas!">Desafio: sílabas misturadas!</Say>
          <button className="btn primary big" onClick={startQuiz}>▶️ Jogar</button>
        </div>
      )}

      {mode === 'quiz' && round && (
        <>
          <Say text="Qual sílaba você ouviu?">Qual sílaba você ouviu?</Say>
          <div className="quiz-head">
            <SpeakButton text={syllableSpeech(round.target)} big />
            <span className="muted">{roundNo} / {ROUNDS}</span>
          </div>
          <div className="syllable-row">
            {round.options.map((o) => (
              <button
                key={o}
                className={`syllable-tile${wrong === o ? ' shake' : ''}${solved && o === round.target ? ' correct' : ''}`}
                onClick={() => answer(o)}
              >
                {caseOf(o, lower)}
              </button>
            ))}
          </div>
        </>
      )}

      {mode === 'quiz' && !round && (
        <div className="card center pop-in">
          <h2>{score >= 4 ? 'Parabéns!' : 'Muito bem!'}</h2>
          <Stars count={score} max={ROUNDS} />
          <div className="row">
            <button className="btn primary" onClick={startQuiz}>🔁 De novo</button>
            <button className="btn" onClick={() => setMode('learn')}>Voltar</button>
          </div>
        </div>
      )}

      {celebrated !== null && (
        <div className="celebrate-overlay">
          <div className="celebrate card pop-in">
            <div className="celebrate-title">🎉 Nível {celebrated}!</div>
            <button className="btn primary big" onClick={() => selectLevel(celebrated)}>Continuar</button>
          </div>
        </div>
      )}
    </div>
  );
}
