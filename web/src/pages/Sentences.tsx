import { useEffect, useMemo, useState } from 'react';
import { api, type LevelState } from '../api';
import { buildSentenceTiles, pickDistractors } from '../activities/sentenceTiles';
import { CaseToggle, Say, SpeakButton, TopBar, caseOf } from '../components';
import { ALL_WORDS, LEVELS, sentenceText, sentencesForLevel, type Sentence } from '../content/sentences';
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

const levelConfig = (level: number) => LEVELS.find((l) => l.level === level) ?? LEVELS[0];

/** All sentences of the level in random order, reshuffled whenever the level changes. */
const pickSentences = (level: number): Sentence[] => {
  const all = sentencesForLevel(level);
  const copy = [...all];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

const dots = (progress: number, toAdvance: number) => '●'.repeat(progress) + '○'.repeat(Math.max(0, toAdvance - progress));

export default function Sentences() {
  const child = useChild();
  const [lower, setLower] = useState(false);
  // On mount (before the server answers) the first level is the best guess.
  const [unlocked, setUnlocked] = useState(1);
  const [levels, setLevels] = useState<LevelState | null>(null);
  const [selected, setSelected] = useState(1);
  const [celebrated, setCelebrated] = useState<number | null>(null);
  const [list, setList] = useState<Sentence[]>(() => pickSentences(1));
  const [index, setIndex] = useState(0);
  // "Direct" skips the read step: the puzzle starts with no preview of the word order.
  const [direct, setDirect] = useState(() => localStorage.getItem(directKey(child.id)) === '1');
  const [mode, setMode] = useState<'read' | 'build'>(direct ? 'build' : 'read');
  const [placed, setPlaced] = useState<number[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [wrong, setWrong] = useState<number | null>(null);

  const config = levelConfig(selected);
  const sentence = list[index];
  const text = sentenceText(sentence);
  const tiles = useMemo(
    () => buildSentenceTiles(sentence.words, pickDistractors(sentence.words, config.distractors, ALL_WORDS)),
    [sentence, config.distractors],
  );
  const done = placed.length === sentence.words.length;

  useEffect(() => preloadSpeech([text]), [text]);

  useEffect(() => {
    api
      .levels(child.id)
      .then((l) => {
        const s = l.sentences;
        if (!s) return;
        setLevels(s);
        setUnlocked(s.level);
        setSelected(s.level);
        setList(pickSentences(s.level));
        setIndex(0);
        setPlaced([]);
        setMistakes(0);
        setMode(levelConfig(s.level).preview && !direct ? 'read' : 'build');
      })
      .catch((e) => console.warn('Could not load levels', e));
  }, [child.id]);

  function chooseLevel(level: number) {
    if (level > unlocked) return;
    setSelected(level);
    setList(pickSentences(level));
    setIndex(0);
    setPlaced([]);
    setMistakes(0);
    setCelebrated(null);
    setMode(levelConfig(level).preview && !direct ? 'read' : 'build');
  }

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
      api
        .recordAttempt({
          childId: child.id,
          activity: 'sentences',
          item: text,
          correct: mistakes === 0,
          level: selected,
        })
        .then((r) => {
          if (!r.level) return;
          setLevels(r.level);
          setUnlocked(r.level.level); // must happen before "Continuar" can select the new level
          if (r.level.leveledUp) {
            setCelebrated(r.level.level);
            speak(`Parabéns! Você passou para o nível ${r.level.level}!`);
          }
        })
        .catch((e) => console.warn('Could not record attempt', e));
    } else {
      speak(tile.text);
    }
  }

  function go(delta: number) {
    setIndex((i) => (i + delta + list.length) % list.length);
    setPlaced([]);
    setMistakes(0);
    setMode(levelConfig(selected).preview && !direct ? 'read' : 'build');
  }

  function chooseDirect(on: boolean) {
    setDirect(on);
    localStorage.setItem(directKey(child.id), on ? '1' : '0');
    setPlaced([]);
    setMistakes(0);
    setMode(on || !config.preview ? 'build' : 'read');
  }

  function startBuild() {
    setPlaced([]);
    setMistakes(0);
    setMode('build');
  }

  return (
    <div className="page">
      <TopBar back={`/kid/${child.id}`} title="Frases" right={<CaseToggle lower={lower} onChange={setLower} />} />
      <div className="level-header">
        <span className="level-badge">Nível {selected}</span>
        {selected === unlocked && levels ? (
          <span className="level-dots" aria-label={`${levels.progress} de ${levels.toAdvance}`}>
            {dots(levels.progress, levels.toAdvance)}
          </span>
        ) : (
          <span className="level-train">Treino</span>
        )}
      </div>
      <div className="chips">
        {LEVELS.map((l) => {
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
      {config.preview ? (
        <div className="chips">
          <button className={!direct ? 'chip active' : 'chip'} onClick={() => chooseDirect(false)}>👀 Ver primeiro</button>
          <button className={direct ? 'chip active' : 'chip'} onClick={() => chooseDirect(true)}>🧩 Direto</button>
        </div>
      ) : (
        <p className="level-note">🧩 Neste nível a frase começa embaralhada.</p>
      )}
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
                key={`${selected}-${index}-${t.id}`}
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

      {celebrated !== null && (
        <div className="celebrate-overlay">
          <div className="celebrate card pop-in">
            <div className="celebrate-title">🎉 Nível {celebrated}!</div>
            <button className="btn primary big" onClick={() => chooseLevel(celebrated)}>Continuar</button>
          </div>
        </div>
      )}

      <div className="row">
        <button className="btn" onClick={() => go(-1)}>⬅️</button>
        <button className={done ? 'btn primary big' : 'btn'} onClick={() => go(1)}>Próxima ➡️</button>
      </div>
    </div>
  );
}
