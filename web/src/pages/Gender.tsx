import { useEffect, useState } from 'react';
import { record } from '../api';
import { makeGenderRound } from '../activities/genderNouns';
import { CaseToggle, Say, Stars, TopBar, caseOf } from '../components';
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
  type Noun as NounT,
} from '../content/gender';
import { preloadSpeech, speak, speakSequence } from '../speech';
import { useChild } from './KidLayout';

const ROUNDS = 8;
const makeGame = () => makeGenderRound(ROUNDS);
const detKey = (childId: number) => `ll-gender-det-${childId}`;

/** A single solid blank line where the article/possessive goes. */
const Blank = () => (
  <span
    aria-hidden
    style={{
      display: 'inline-block',
      width: '1.6em',
      height: '0.9em',
      borderBottom: '0.12em solid currentColor',
      marginRight: '0.35em',
      verticalAlign: 'baseline',
    }}
  />
);

/** "O ou A?" — choose the right article for each picture. */
export default function Gender() {
  const child = useChild();
  const [lower, setLower] = useState(false);
  const [det, setDetState] = useState<Determiner>(() => {
    const saved = localStorage.getItem(detKey(child.id));
    return isDeterminer(saved) ? saved : 'o';
  });
  const setDet = (d: Determiner) => {
    setDetState(d);
    localStorage.setItem(detKey(child.id), d);
  };
  const [game, setGame] = useState<NounT[]>(makeGame);
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [missed, setMissed] = useState(false);
  const [answered, setAnswered] = useState<G | null>(null);
  const [wrong, setWrong] = useState<G | null>(null);

  const finished = round >= game.length;
  const noun = game[Math.min(round, game.length - 1)];
  const art = (g: G) => determiner(g, det);
  const pair = `${determiner('m', det)} ou ${determiner('f', det)}`;
  const successPhrase = (n: NounT) => [
    'Isso!',
    withDeterminer(n.word, n.gender, det),
    ...(isException(n.word, n.gender) ? ['Cuidado! Essa é diferente.'] : []),
  ];

  useEffect(() => {
    if (noun) preloadSpeech(successPhrase(noun));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noun, det]);

  function choose(g: G) {
    if (answered) return;
    if (g === noun.gender) {
      setAnswered(g);
      if (!missed) setScore((s) => s + 1);
      record({ childId: child.id, activity: 'gender', item: withArticle(noun.word, noun.gender), correct: !missed });
      speakSequence(successPhrase(noun));
    } else {
      setMissed(true);
      setWrong(g);
      speak('Tente de novo');
      setTimeout(() => setWrong(null), 500);
    }
  }

  function next() {
    setRound((r) => r + 1);
    setMissed(false);
    setAnswered(null);
  }

  function restart() {
    setGame(makeGame());
    setRound(0);
    setScore(0);
    setMissed(false);
    setAnswered(null);
  }

  return (
    <div className="page">
      <TopBar back={`/kid/${child.id}`} title={`${pair}?`} right={<CaseToggle lower={lower} onChange={setLower} />} />
      <div className="chips">
        {DETERMINERS.map((d) => (
          <button key={d.key} className={det === d.key ? 'chip active' : 'chip'} onClick={() => setDet(d.key)}>
            {determinerLabel(d.key)}
          </button>
        ))}
      </div>

      {!finished && (
        <>
          <Say text={`Escolha ${pair}.`}>Escolha {pair}.</Say>
          <div className="word-picture">
            <span className={answered ? 'emoji-big bounce' : 'emoji-big'}>{noun.emoji}</span>
          </div>
          <div className="gender-word">
            {answered ? (
              <span className="noun">
                <span className={`article ${noun.gender === 'm' ? 'masc' : 'fem'}`}>{caseOf(art(noun.gender), lower)}</span>{' '}
                {caseOf(noun.word, lower)}
              </span>
            ) : (
              <span>
                <Blank />
                {caseOf(noun.word, lower)}
              </span>
            )}
          </div>
          {answered && isException(noun.word, noun.gender) && (
            <p className="tip pop-in">
              ⚠️ {caseOf(noun.word, lower)} termina com {noun.word.slice(-1)}, mas é {caseOf(art(noun.gender), lower)} {caseOf(noun.word, lower)}!
            </p>
          )}
          {!answered && (
            <div className="row gender-choices">
              {(['m', 'f'] as G[]).map((g) => (
                <button
                  key={g}
                  className={`gender-btn ${g === 'm' ? 'masc' : 'fem'}${wrong === g ? ' shake' : ''}`}
                  onClick={() => choose(g)}
                  style={art(g).length > 2 ? { fontSize: 'clamp(1.8rem, 5vw, 2.6rem)', width: 'auto', minWidth: 150, padding: '0 22px' } : undefined}
                >
                  {caseOf(art(g), lower)}
                </button>
              ))}
            </div>
          )}
          {answered && <button className="btn primary big" onClick={next}>Próxima ➡️</button>}
          <p className="muted center">{round + 1} / {game.length}</p>
        </>
      )}

      {finished && (
        <div className="card center pop-in">
          <h2>{score >= ROUNDS - 1 ? 'Parabéns!' : 'Muito bem!'}</h2>
          <Stars count={score} max={ROUNDS} />
          <button className="btn primary" onClick={restart}>🔁 De novo</button>
        </div>
      )}
    </div>
  );
}
