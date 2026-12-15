import { useEffect, useMemo, useState } from 'react';
import { record } from '../api';
import { buildSentenceTiles } from '../activities/sentenceTiles';
import { CaseToggle, Say, SpeakButton, TopBar, caseOf } from '../components';
import { SENTENCES, sentenceText } from '../content/sentences';
import { preloadSpeech, speak } from '../speech';
import { useChild } from './KidLayout';

/** Article words get the gender colour so agreement is visible in sentences too. */
/** In lowercase mode, keep the sentence's first letter capitalised: "O sapo pula." */
const wordCase = (w: string, i: number, lower: boolean) => {
  if (!lower) return w;
  const l = caseOf(w, true);
  return i === 0 ? l.charAt(0).toLocaleUpperCase('pt-BR') + l.slice(1) : l;
};

const articleClass = (w: string) => (w === 'O' || w === 'UM' ? ' masc' : w === 'A' || w === 'UMA' ? ' fem' : '');

const directKey = (childId: number) => `ll-frases-direct-${childId}`;

export default function Sentences() {
  const child = useChild();
  const [lower, setLower] = useState(false);
  const [index, setIndex] = useState(0);
  // "Direct" skips the read step: the puzzle starts with no preview of the word order.
  const [direct, setDirect] = useState(() => localStorage.getItem(directKey(child.id)) === '1');
  const [mode, setMode] = useState<'read' | 'build'>(direct ? 'build' : 'read');
  const [placed, setPlaced] = useState<number[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [wrong, setWrong] = useState<number | null>(null);

  const sentence = SENTENCES[index];
  const text = sentenceText(sentence);
  const tiles = useMemo(() => buildSentenceTiles(sentence.words), [sentence]);
  const done = placed.length === sentence.words.length;

  useEffect(() => preloadSpeech([text]), [text]);

  function tap(tileId: number) {
    if (done || placed.includes(tileId)) return;
    const tile = tiles.find((t) => t.id === tileId)!;
    if (tile.text !== sentence.words[placed.length]) {
      setMistakes((m) => m + 1);
      setWrong(tileId);
      speak(tile.text);
      setTimeout(() => setWrong(null), 500);
      return;
    }
    const next = [...placed, tileId];
    setPlaced(next);
    if (next.length === sentence.words.length) {
      speak(text);
      record({ childId: child.id, activity: 'sentences', item: text, correct: mistakes === 0 });
    } else {
      speak(tile.text);
    }
  }

  function go(delta: number) {
    setIndex((i) => (i + delta + SENTENCES.length) % SENTENCES.length);
    setPlaced([]);
    setMistakes(0);
    setMode(direct ? 'build' : 'read');
  }

  function chooseDirect(on: boolean) {
    setDirect(on);
    localStorage.setItem(directKey(child.id), on ? '1' : '0');
    setPlaced([]);
    setMistakes(0);
    setMode(on ? 'build' : 'read');
  }

  function startBuild() {
    setPlaced([]);
    setMistakes(0);
    setMode('build');
  }

  return (
    <div className="page">
      <TopBar back={`/kid/${child.id}`} title="Frases" right={<CaseToggle lower={lower} onChange={setLower} />} />
      <div className="chips">
        <button className={!direct ? 'chip active' : 'chip'} onClick={() => chooseDirect(false)}>👀 Ver primeiro</button>
        <button className={direct ? 'chip active' : 'chip'} onClick={() => chooseDirect(true)}>🧩 Direto</button>
      </div>
      <div className="word-picture">
        <span className={done ? 'emoji-big bounce' : 'emoji-big'}>{sentence.emoji}</span>
        <SpeakButton text={text} big />
      </div>

      {mode === 'read' && (
        <>
          <Say text="Leia a frase. Toque numa palavra para ouvir.">Leia a frase. Toque numa palavra para ouvir.</Say>
          <div className="sentence">
            {sentence.words.map((w, i) => (
              <button key={i} className={`sentence-word${articleClass(w)}`} onClick={() => speak(w)}>
                {wordCase(w, i, lower)}
                {i === sentence.words.length - 1 ? sentence.end : ''}
              </button>
            ))}
          </div>
          <button className="btn primary big" onClick={startBuild}>🧩 Montar a frase</button>
        </>
      )}

      {mode === 'build' && (
        <>
          <Say text={direct ? 'Escute e monte a frase.' : 'Monte a frase.'}>
            {direct ? 'Escute e monte a frase.' : 'Monte a frase.'}
          </Say>
          <div className="sentence slots-sentence">
            {sentence.words.map((w, i) => (
              <div key={i} className={i < placed.length ? `sentence-slot filled pop-in${articleClass(w)}` : 'sentence-slot'}>
                {i < placed.length ? wordCase(w, i, lower) : ''}
                {done && i === sentence.words.length - 1 ? sentence.end : ''}
              </div>
            ))}
          </div>
          <div className="syllable-row">
            {tiles.map((t) => (
              <button
                key={`${index}-${t.id}`}
                className={`sentence-word${wrong === t.id ? ' shake' : ''}${placed.includes(t.id) ? ' used' : ''}`}
                onClick={() => tap(t.id)}
                disabled={placed.includes(t.id)}
              >
                {wordCase(t.text, t.id, lower)}
              </button>
            ))}
          </div>
          {done && <div className="word-done pop-in">🎉</div>}
        </>
      )}

      <div className="row">
        <button className="btn" onClick={() => go(-1)}>⬅️</button>
        <button className={done ? 'btn primary big' : 'btn'} onClick={() => go(1)}>Próxima ➡️</button>
      </div>
    </div>
  );
}
