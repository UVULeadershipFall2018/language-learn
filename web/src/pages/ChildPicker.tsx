import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, type Child } from '../api';
import { Say } from '../components';
import { APP_NAME } from '../config';
import { formatMoney } from '../money';

export default function ChildPicker() {
  const [children, setChildren] = useState<Child[] | null>(null);

  useEffect(() => {
    api.children().then(setChildren).catch(() => setChildren([]));
  }, []);

  return (
    <div className="page">
      <header className="topbar">
        <span />
        <h1>{APP_NAME}</h1>
        <Link to="/parent" className="gear" aria-label="Parent area">⚙️</Link>
      </header>
      {children && children.length === 0 && (
        <div className="card center">
          <p>No children yet. Open the parent area (⚙️) to add them.</p>
          <Link className="btn primary" to="/parent">Parent area</Link>
        </div>
      )}
      {children && children.length > 0 && (
        <>
          <Say text="Quem vai aprender hoje?">Quem vai aprender hoje?</Say>
          <div className="avatar-grid">
            {children.map((c) => (
              <Link key={c.id} to={`/kid/${c.id}`} className="avatar-card pop-in">
                <span className="avatar">{c.avatar}</span>
                <span className="avatar-name">{c.name}</span>
                {c.balanceCents !== undefined && (
                  <span className={c.balanceCents < 0 ? 'money-chip negative' : 'money-chip'}>💰 {formatMoney(c.balanceCents)}</span>
                )}
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
