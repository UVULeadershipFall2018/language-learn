import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { speak } from './speech';
import { definite, indefinite, type Gender } from './content/gender';

export function SpeakButton({ text, label = '🔊', big }: { text: string; label?: string; big?: boolean }) {
  return (
    <button
      type="button"
      className={big ? 'speak speak-big' : 'speak'}
      aria-label={`Ouvir: ${text}`}
      onClick={() => speak(text)}
    >
      {label}
    </button>
  );
}

/** Instruction line in Portuguese with a button that reads it aloud. */
export function Say({ children, text }: { children: ReactNode; text: string }) {
  return (
    <div className="say">
      <SpeakButton text={text} />
      <span>{children}</span>
    </div>
  );
}

export function Stars({ count, max = 3 }: { count: number; max?: number }) {
  return (
    <div className="stars" aria-label={`${count} estrelas`}>
      {Array.from({ length: max }, (_, i) => (
        <span key={i} className={i < count ? 'star on' : 'star'} style={{ animationDelay: `${i * 120}ms` }}>
          ★
        </span>
      ))}
    </div>
  );
}

export function CaseToggle({ lower, onChange }: { lower: boolean; onChange: (lower: boolean) => void }) {
  return (
    <div className="toggle" role="group" aria-label="Maiúsculas ou minúsculas">
      <button type="button" className={!lower ? 'chip active' : 'chip'} onClick={() => onChange(false)}>
        ABC
      </button>
      <button type="button" className={lower ? 'chip active' : 'chip'} onClick={() => onChange(true)}>
        abc
      </button>
    </div>
  );
}

export function TopBar({ back, title, right }: { back: string; title: string; right?: ReactNode }) {
  return (
    <header className="topbar">
      <Link to={back} className="back" aria-label="Voltar">
        ⬅️
      </Link>
      <h1>{title}</h1>
      <div className="topbar-right">{right}</div>
    </header>
  );
}

export const caseOf = (text: string, lower: boolean) => (lower ? text.toLocaleLowerCase('pt-BR') : text);

/** Colour-coded article: blue for masculine (O/UM), red for feminine (A/UMA). */
export function Article({ gender, lower, indef }: { gender: Gender; lower?: boolean; indef?: boolean }) {
  const text = indef ? indefinite(gender) : definite(gender);
  return <span className={`article ${gender === 'm' ? 'masc' : 'fem'}`}>{caseOf(text, !!lower)}</span>;
}

/** A noun shown with its article, e.g. "A BOLA". */
export function Noun({ word, gender, lower }: { word: string; gender: Gender; lower?: boolean }) {
  return (
    <span className="noun">
      <Article gender={gender} lower={lower} /> {caseOf(word, !!lower)}
    </span>
  );
}
