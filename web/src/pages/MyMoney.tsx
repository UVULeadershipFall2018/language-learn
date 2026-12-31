import { useEffect, useState } from 'react';
import { api, type MoneyTx } from '../api';
import { Say, TopBar } from '../components';
import { formatMoney, signedMoney } from '../money';
import { useChild } from './KidLayout';

/** Read-only money history for the child ("Meu dinheiro"). Changes happen only in the parent area. */
export default function MyMoney() {
  const child = useChild();
  const [data, setData] = useState<{ balanceCents: number; transactions: MoneyTx[] } | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    api
      .money(child.id)
      .then(setData)
      .catch(() => setError(true));
  }, [child.id]);

  const total = data ? formatMoney(data.balanceCents) : '';

  return (
    <div className="page">
      <TopBar back={`/kid/${child.id}`} title="💰 Meu dinheiro" />
      {error && <p className="banner">Não foi possível carregar o dinheiro.</p>}
      {data && (
        <>
          <div className={data.balanceCents < 0 ? 'my-money-total is-negative' : 'my-money-total'}>
            <Say text={`Você tem ${total}.`}>Você tem</Say>
            <span className="my-money-amount">{total}</span>
          </div>
          {data.transactions.length === 0 ? (
            <p className="muted center">Ainda não tem nada aqui.</p>
          ) : (
            <ul className="my-money-list">
              {data.transactions.map((t) => (
                <li key={t.id} className="my-money-row">
                  <span className="my-money-date">{new Date(t.createdAt).toLocaleDateString('pt-BR')}</span>
                  <span className="my-money-note">{t.note}</span>
                  <span className={t.amountCents < 0 ? 'my-money-value negative' : 'my-money-value positive'}>
                    {signedMoney(t.amountCents)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
