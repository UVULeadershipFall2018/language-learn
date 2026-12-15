import { useState } from 'react';
import { record } from '../api';
import { Article, CaseToggle, Say, TopBar, caseOf } from '../components';
import { ALPHABET, type LetterInfo } from '../content/alphabet';
import { speak, speakSequence, syllableSpeech } from '../speech';
import { withArticle } from '../content/gender';
import { useChild } from './KidLayout';

export default function Letters() {
  const child = useChild();
  const [lower, setLower] = useState(false);
  const [vowelsOnly, setVowelsOnly] = useState(false);
  const [selected, setSelected] = useState<LetterInfo | null>(null);

  const letters = vowelsOnly ? ALPHABET.filter((l) => l.isVowel) : ALPHABET;

  const sayLetter = (l: LetterInfo) =>
    speakSequence([l.name, ...(l.note ? [l.note] : []), ...(l.sounds.length ? [l.sounds.map(syllableSpeech).join(', ')] : []), withArticle(l.word, l.gender)]);

  function choose(l: LetterInfo) {
    setSelected(l);
    sayLetter(l);
    record({ childId: child.id, activity: 'letters', item: l.letter, correct: null });
  }

  return (
    <div className="page">
      <TopBar back={`/kid/${child.id}`} title="Letras" right={<CaseToggle lower={lower} onChange={setLower} />} />
      <div className="chips">
        <button className={vowelsOnly ? 'chip active' : 'chip'} onClick={() => setVowelsOnly(true)}>Vogais</button>
        <button className={!vowelsOnly ? 'chip active' : 'chip'} onClick={() => setVowelsOnly(false)}>Todas</button>
      </div>
      <Say text="Toque numa letra.">Toque numa letra.</Say>

      {selected && (
        <div className="letter-detail pop-in" key={selected.letter} onClick={() => sayLetter(selected)}>
          <div className="letter-pair">
            <span>{selected.letter}</span>
            <span>{selected.letter.toLocaleLowerCase('pt-BR')}</span>
          </div>
          <div className="letter-emoji">{selected.emoji}</div>
          <div className="letter-word" onClick={(e) => { e.stopPropagation(); speak(withArticle(selected.word, selected.gender)); }}>
            <Article gender={selected.gender} lower={lower} />{' '}
            <mark>{caseOf(selected.word[0], lower)}</mark>
            {caseOf(selected.word.slice(1), lower)}
          </div>
          {selected.sounds.length > 0 && (
            <div className="sound-row">
              {selected.sounds.map((snd) => (
                <button key={snd} className="chip" onClick={(e) => { e.stopPropagation(); speak(syllableSpeech(snd)); }}>
                  {caseOf(snd, lower)}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="letter-grid">
        {letters.map((l) => (
          <button
            key={l.letter}
            className={`letter-card${l.isVowel ? ' vowel' : ''}${selected?.letter === l.letter ? ' active' : ''}`}
            onClick={() => choose(l)}
          >
            {caseOf(l.letter, lower)}
          </button>
        ))}
      </div>
    </div>
  );
}
