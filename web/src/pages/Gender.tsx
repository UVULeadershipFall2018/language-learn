import { useEffect, useState } from 'react';
import { record } from '../api';
import { shuffle } from '../activities/wordTiles';
import { CaseToggle, Noun, Say, Stars, TopBar, caseOf } from '../components';
import { ALPHABET } from '../content/alphabet';
import { EXTRA_NOUNS, definite, indefinite, isException, withArticle, type Gender as G, type Noun as NounT } from '../content/gender';
import { WORDS } from '../content/words';
import { preloadSpeech, speak, speakSequence } from '../speech';
import { useChild } from './KidLayout';

const ROUNDS = 8;

function allNouns(): NounT[] {
  const map = new Map<string, NounT>();
  for (const n of [...WORDS, ...ALPHABET.filter((l) => !['K', 'W', 'Y'].includes(l.letter)), ...EXTRA_NOUNS]) {
    map.set(n.word, { word: n.word, gender: n.gender, emoji: n.emoji });
  }
  return [...map.values()];
}

/** Mix regular words with at least two "tricky" exceptions per game. */
function makeGame(): NounT[] {
  const nouns = allNouns();
  const tricky = shuffle(nouns.filter((n) => isException(n.word, n.gender) || !/[AO]$/.test(n.word)), Math.random).slice(0, 3);
  const rest = shuffle(nouns.filter((n) => !tricky.includes(n)), Math.random).slice(0, ROUNDS - tricky.length);
  return shuffle([...tricky, ...rest], Math.random);
}

/** "O ou A?" — choose the right article for each picture. */
export default function Gender() {
  const child = useChild();
  const [lower, setLower] = useState(false);
  const [indef, setIndef] = useState(false);
  const [game, setGame] = useState<NounT[]>(makeGame);
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [missed, setMissed] = useState(false);
  const [answered, setAnswered] = useState<G | null>(null);
  const [wrong, setWrong] = useState<G | null>(null);

  const finished = round >= game.length;
  const noun = game[Math.min(round, game.length - 1)];
  const art = (g: G) => (indef ? indefinite(g) : definite(g));
  const successPhrase = (n: NounT) => [
    'Isso!',
    withArticle(n.word, n.gender, indef),
    ...(isException(n.word, n.gender) ? ['Cuidado! Essa é diferente.'] : []),
  ];

  useEffect(() => {
    if (noun) preloadSpeech(successPhrase(noun));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noun, indef]);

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
      <TopBar back={`/kid/${child.id}`} title={indef ? 'Um ou Uma?' : 'O ou A?'} right={<CaseToggle lower={lower} onChange={setLower} />} />
      <div className="chips">
        <button className={!indef ? 'chip active' : 'chip'} onClick={() => setIndef(false)}>O / A</button>
        <button className={indef ? 'chip active' : 'chip'} onClick={() => setIndef(true)}>UM / UMA</button>
      </div>

      {!finished && (
        <>
          <Say text="Escolha a palavra certa.">Escolha a palavra certa.</Say>
          <div className="word-picture">
            <span className={answered ? 'emoji-big bounce' : 'emoji-big'}>{noun.emoji}</span>
          </div>
          <div className="gender-word">
            {answered ? <Noun word={noun.word} gender={noun.gender} lower={lower} /> : <span>___ {caseOf(noun.word, lower)}</span>}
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
