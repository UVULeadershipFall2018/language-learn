import { Link } from 'react-router-dom';
import { Say, TopBar } from '../components';
import { voiceAvailable } from '../speech';
import { useEffect, useState } from 'react';
import { api } from '../api';
import { formatMoney } from '../money';
import { useChild } from './KidLayout';

const TILES = [
  { to: 'letras', icon: '🔤', label: 'Letras e Sons', color: 'var(--c1)' },
  { to: 'escrever', icon: '✏️', label: 'Escrever', color: 'var(--c3)' },
  { to: 'silabas', icon: '🧩', label: 'Sílabas', color: 'var(--c2)' },
  { to: 'palavras', icon: '📖', label: 'Palavras', color: 'var(--c4)' },
  { to: 'soletrar', icon: '🔡', label: 'Soletrar', color: 'var(--c5)' },
  { to: 'frases', icon: '💬', label: 'Frases', color: 'var(--c6)' },
  { to: 'o-ou-a', icon: '🅾️🅰️', label: 'O ou A?', color: 'var(--c7)' },
  { to: 'chuva', icon: '☔', label: 'Chuva de Palavras', color: 'var(--c8)' },
];

export default function KidHome() {
  const child = useChild();
  const [balance, setBalance] = useState<number | null>(child.balanceCents ?? null);
  // Fresh balance each visit (a parent may have just added money on another device).
  useEffect(() => {
    api
      .money(child.id)
      .then((m) => setBalance(m.balanceCents))
      .catch(() => {});
  }, [child.id]);
  return (
    <div className="page">
      <TopBar
        back="/"
        title={`${child.avatar} ${child.name}`}
        right={
          balance !== null ? (
            <Link
              to="dinheiro"
              className={balance < 0 ? 'money-chip negative' : 'money-chip'}
              aria-label={`Meu dinheiro: ${formatMoney(balance)}`}
            >
              💰 {formatMoney(balance)}
            </Link>
          ) : undefined
        }
      />
      {!voiceAvailable() && (
        <p className="banner">
          No Portuguese voice found on this device. Install “Português (Brasil)” in the device’s speech settings.
        </p>
      )}
      <Say text={`Olá, ${child.name}! O que vamos fazer?`}>Olá, {child.name}! O que vamos fazer?</Say>
      <div className="tile-grid">
        {TILES.map((t) => (
          <Link key={t.to} to={t.to} className="tile pop-in" style={{ background: t.color }}>
            <span className="tile-icon">{t.icon}</span>
            <span className="tile-label">{t.label}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
