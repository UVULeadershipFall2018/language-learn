import { useState } from 'react';
import { record } from '../api';
import { shuffle } from '../activities/wordTiles';
import { CaseToggle, Say, SpeakButton, Stars, TopBar, caseOf } from '../components';
import { SYLLABLE_FAMILIES, type SyllableFamily } from '../content/syllables';
import { speak, syllableSpeech } from '../speech';
import { useChild } from './KidLayout';

const ROUNDS = 5;

interface Round {
  target: string;
  options: string[];
}

function makeRound(family: SyllableFamily): Round {
  const target = family.syllables[Math.floor(Math.random() * family.syllables.length)];
  const others = shuffle(family.syllables.filter((s) => s !== target), Math.random).slice(0, 2);
  return { target, options: shuffle([target, ...others], Math.random) };
}

export default function Syllables() {
  const child = useChild();
  const [lower, setLower] = useState(false);
  const [family, setFamily] = useState(SYLLABLE_FAMILIES[0]);
  const [mode, setMode] = useState<'learn' | 'quiz'>('learn');
  const [round, setRound] = useState<Round | null>(null);
  const [roundNo, setRoundNo] = useState(0);
  const [score, setScore] = useState(0);
  const [missed, setMissed] = useState(false);
  const [wrong, setWrong] = useState<string | null>(null);
  const [solved, setSolved] = useState(false);

  function startQuiz() {
    const r = makeRound(family);
    setMode('quiz');
    setRound(r);
    setRoundNo(1);
    setScore(0);
    setMissed(false);
    setSolved(false);
    speak(syllableSpeech(r.target));
  }

  function nextRound() {
    if (roundNo >= ROUNDS) {
      setRound(null);
      speak(score >= 4 ? 'Parabéns!' : 'Muito bem!');
      return;
    }
    const r = makeRound(family);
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
      if (!missed) setScore((s) => s + 1);
      record({ childId: child.id, activity: 'syllables', item: round.target, correct: !missed });
      speak('Isso!');
      setTimeout(nextRound, 1200);
    } else {
      setMissed(true);
      setWrong(option);
      speak('Tente de novo');
      setTimeout(() => setWrong(null), 500);
    }
  }

  return (
    <div className="page">
      <TopBar back={`/kid/${child.id}`} title="Sílabas" right={<CaseToggle lower={lower} onChange={setLower} />} />
      <div className="chips scroll">
        {SYLLABLE_FAMILIES.map((f) => (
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

      {mode === 'learn' && (
        <>
          <Say text="Toque e escute.">Toque e escute.</Say>
          <div className="syllable-row">
            {family.syllables.map((s) => (
              <button key={s} className="syllable-tile pop-in" onClick={() => speak(syllableSpeech(s))}>
                {caseOf(s, lower)}
              </button>
            ))}
          </div>
          <button className="btn primary big" onClick={startQuiz}>▶️ Jogar</button>
        </>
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
    </div>
  );
}
