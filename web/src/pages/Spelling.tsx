import { useEffect, useMemo, useState } from 'react';
import { record } from '../api';
import { buildLetterTiles, completedSyllable } from '../activities/spellTiles';
import { Article, CaseToggle, Noun, Say, SpeakButton, TopBar, caseOf } from '../components';
import { withArticle } from '../content/gender';
import { WORDS } from '../content/words';
import { preloadSpeech, speak, speakSequence, syllableSpeech } from '../speech';
import { useChild } from './KidLayout';

/** Sound out a word and spell it letter by letter. */
export default function Spelling() {
  const child = useChild();
  const [lower, setLower] = useState(false);
  const [index, setIndex] = useState(0);
  const [placed, setPlaced] = useState<number[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [wrong, setWrong] = useState<number | null>(null);

  const word = WORDS[index];
  const letters = word.word.split('');
  const tiles = useMemo(() => buildLetterTiles(word.word), [word]);
  const done = placed.length === letters.length;

  const soundOut = () => speakSequence([...word.syllables.map(syllableSpeech), word.word], { rate: 0.6 });

  useEffect(() => {
    preloadSpeech([withArticle(word.word, word.gender)]);
    preloadSpeech([...word.syllables.map(syllableSpeech), word.word], true);
    preloadSpeech([word.syllables.map(syllableSpeech).join(', '), withArticle(word.word, word.gender)]);
  }, [word]);

  function tap(tileId: number) {
    if (done || placed.includes(tileId)) return;
    const tile = tiles.find((t) => t.id === tileId)!;
    if (tile.text !== letters[placed.length]) {
      setMistakes((m) => m + 1);
      setWrong(tileId);
      speak('Tente de novo');
      setTimeout(() => setWrong(null), 500);
      return;
    }
    const next = [...placed, tileId];
    setPlaced(next);
    if (next.length === letters.length) {
      speakSequence([word.syllables.map(syllableSpeech).join(', '), withArticle(word.word, word.gender)]);
      record({ childId: child.id, activity: 'spelling', item: word.word, correct: mistakes === 0 });
      return;
    }
    const syl = completedSyllable(word.syllables, next.length);
    if (syl >= 0) speak(syllableSpeech(word.syllables[syl]));
  }

  function go(delta: number) {
    setIndex((i) => (i + delta + WORDS.length) % WORDS.length);
    setPlaced([]);
    setMistakes(0);
  }

  // Group letter slots by syllable so the child sees the word's chunks.
  let offset = 0;
  const groups = word.syllables.map((s) => {
    const start = offset;
    offset += s.length;
    return { start, length: s.length };
  });

  return (
    <div className="page">
      <TopBar back={`/kid/${child.id}`} title="Soletrar" right={<CaseToggle lower={lower} onChange={setLower} />} />
      <Say text="Escute e escreva a palavra.">Escute e escreva a palavra.</Say>
      <div className="word-picture">
        <span className={done ? 'emoji-big bounce' : 'emoji-big'}>{word.emoji}</span>
        <div className="col">
          <SpeakButton text={withArticle(word.word, word.gender)} big />
          <button className="btn small" onClick={soundOut}>🐢 Devagar</button>
        </div>
      </div>
      <div className="slots">
        <div className="slot article-slot small-slot"><Article gender={word.gender} lower={lower} /></div>
        {groups.map((g, gi) => (
          <div key={gi} className="slot-group">
            {Array.from({ length: g.length }, (_, k) => {
              const i = g.start + k;
              return (
                <div key={i} className={i < placed.length ? 'slot small-slot filled pop-in' : 'slot small-slot'}>
                  {i < placed.length ? caseOf(letters[i], lower) : ''}
                </div>
              );
            })}
          </div>
        ))}
      </div>
      {done && <div className="word-done pop-in"><Noun word={word.word} gender={word.gender} lower={lower} /> 🎉</div>}
      <div className="letter-tiles">
        {tiles.map((t) => (
          <button
            key={`${word.word}-${t.id}`}
            className={`letter-card${wrong === t.id ? ' shake' : ''}${placed.includes(t.id) ? ' used' : ''}`}
            onClick={() => tap(t.id)}
            disabled={placed.includes(t.id)}
          >
            {caseOf(t.text, lower)}
          </button>
        ))}
      </div>
      <div className="row">
        <button className="btn" onClick={() => go(-1)}>⬅️</button>
        <button className={done ? 'btn primary big' : 'btn'} onClick={() => go(1)}>Próxima ➡️</button>
      </div>
    </div>
  );
}
