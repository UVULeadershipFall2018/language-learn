import { useEffect, useMemo, useState } from 'react';
import { record } from '../api';
import { buildTiles } from '../activities/wordTiles';
import { Article, CaseToggle, Noun, Say, SpeakButton, TopBar, caseOf } from '../components';
import { withArticle } from '../content/gender';
import { WORDS } from '../content/words';
import { preloadSpeech, speak, syllableSpeech } from '../speech';
import { useChild } from './KidLayout';

export default function Words() {
  const child = useChild();
  const [lower, setLower] = useState(false);
  const [index, setIndex] = useState(0);
  const [placed, setPlaced] = useState<number[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [wrong, setWrong] = useState<number | null>(null);

  const word = WORDS[index];
  const tiles = useMemo(() => buildTiles(word, WORDS), [word]);
  const done = placed.length === word.syllables.length;

  useEffect(() => preloadSpeech([withArticle(word.word, word.gender)]), [word]);

  function tap(tileId: number) {
    if (done || placed.includes(tileId)) return;
    const tile = tiles.find((t) => t.id === tileId)!;
    if (tile.text === word.syllables[placed.length]) {
      const next = [...placed, tileId];
      setPlaced(next);
      if (next.length === word.syllables.length) {
        speak(withArticle(word.word, word.gender));
        record({ childId: child.id, activity: 'words', item: word.word, correct: mistakes === 0 });
      } else {
        speak(syllableSpeech(tile.text));
      }
    } else {
      setMistakes((m) => m + 1);
      setWrong(tileId);
      speak(syllableSpeech(tile.text));
      setTimeout(() => setWrong(null), 500);
    }
  }

  function go(delta: number) {
    setIndex((i) => (i + delta + WORDS.length) % WORDS.length);
    setPlaced([]);
    setMistakes(0);
  }

  return (
    <div className="page">
      <TopBar back={`/kid/${child.id}`} title="Palavras" right={<CaseToggle lower={lower} onChange={setLower} />} />
      <Say text="Monte a palavra.">Monte a palavra.</Say>
      <div className="word-picture">
        <span className={done ? 'emoji-big bounce' : 'emoji-big'}>{word.emoji}</span>
        <SpeakButton text={withArticle(word.word, word.gender)} big />
      </div>
      <div className="slots">
        <div className="slot article-slot"><Article gender={word.gender} lower={lower} /></div>
        {word.syllables.map((s, i) => (
          <div key={i} className={placed[i] !== undefined ? 'slot filled pop-in' : 'slot'}>
            {placed[i] !== undefined ? caseOf(s, lower) : ''}
          </div>
        ))}
      </div>
      {done && <div className="word-done pop-in"><Noun word={word.word} gender={word.gender} lower={lower} /> 🎉</div>}
      <div className="syllable-row">
        {tiles.map((t) => (
          <button
            key={`${word.word}-${t.id}`}
            className={`syllable-tile${wrong === t.id ? ' shake' : ''}${placed.includes(t.id) ? ' used' : ''}`}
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
