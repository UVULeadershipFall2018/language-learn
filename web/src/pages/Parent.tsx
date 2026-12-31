import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, ApiError, type Activity, type AuthStatus, type Child, type MoneyTx, type Progress } from '../api';
import { AVATARS } from '../config';
import { formatMoney, parseAmount } from '../money';
import { configureServerTts, DEVICE_VOICE, previewVoice, voiceAvailable } from '../speech';

const ACTIVITY_LABELS: Record<Activity, string> = {
  letters: 'Letters (Letras)',
  syllables: 'Syllables (Sílabas)',
  tracing: 'Writing (Escrever)',
  words: 'Build words (Palavras)',
  spelling: 'Spelling (Soletrar)',
  sentences: 'Sentences (Frases)',
  gender: 'Gender O/A (O ou A?)',
};

const pct = (n: number | null) => (n === null ? '—' : `${Math.round(n * 100)}%`);

function PinGate({ onUnlocked }: { onUnlocked: () => void }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  async function submit(e: FormEvent) {
    e.preventDefault();
    try {
      await api.verifyPin(pin);
      onUnlocked();
    } catch (err) {
      setError(err instanceof ApiError && err.status === 401 ? 'Wrong PIN.' : 'Could not verify. Try again.');
      setPin('');
    }
  }
  return (
    <form className="card form" onSubmit={submit}>
      <h2>Parent area</h2>
      <label>
        Parent PIN
        <input inputMode="numeric" type="password" value={pin} onChange={(e) => setPin(e.target.value)} autoFocus />
      </label>
      {error && <p className="error">{error}</p>}
      <button className="btn primary" type="submit">Unlock</button>
    </form>
  );
}

function ChildEditor({ initial, onSave, onCancel }: {
  initial?: Child;
  onSave: (name: string, avatar: string) => Promise<void>;
  onCancel?: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [avatar, setAvatar] = useState(initial?.avatar ?? AVATARS[0]);
  const [error, setError] = useState('');
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError('Enter a name.');
    try {
      await onSave(name.trim(), avatar);
      if (!initial) setName('');
      setError('');
    } catch {
      setError('Could not save.');
    }
  }
  return (
    <form className="child-editor" onSubmit={submit}>
      <input placeholder="Name" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
      <div className="avatar-picker">
        {AVATARS.map((a) => (
          <button type="button" key={a} className={a === avatar ? 'chip active' : 'chip'} onClick={() => setAvatar(a)}>
            {a}
          </button>
        ))}
      </div>
      {error && <p className="error">{error}</p>}
      <div className="row">
        <button className="btn primary" type="submit">{initial ? 'Save' : 'Add child'}</button>
        {onCancel && <button className="btn" type="button" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

function VoicePicker({ status, onChanged }: { status: AuthStatus; onChanged: (voice: string) => Promise<void> }) {
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState('');
  const options = [
    ...status.voices.map((v) => ({ id: v.id, label: v.label, note: v.gender === 'female' ? 'female' : 'male' })),
    { id: DEVICE_VOICE, label: 'Device voice', note: 'built into this iPad/computer' },
  ];
  async function choose(id: string) {
    previewVoice(id); // play straight from the tap (iOS blocks audio started after an await)
    setSaving(id);
    setError('');
    try {
      await onChanged(id);
    } catch {
      setError('Could not save the voice.');
    } finally {
      setSaving(null);
    }
  }
  return (
    <section className="card">
      <h2>Voice</h2>
      <p className="muted">
        The voice the girls hear. Tap ▶️ to listen and <strong>Use</strong> to pick it; it applies on every device.
      </p>
      {!status.tts && <p className="muted">Natural voices are not configured on the server; using the device voice.</p>}
      <div className="voice-list">
        {options.map((o) => {
          const active = status.voice === o.id;
          return (
            <div key={o.id} className={active ? 'voice-option active' : 'voice-option'}>
              <button type="button" className="speak" aria-label={`Preview ${o.label}`} onClick={() => previewVoice(o.id)}>
                ▶️
              </button>
              <div className="voice-name">
                <strong>{o.label}</strong>
                <span className="muted">{o.note}</span>
              </div>
              {active ? (
                <span className="voice-current">✓ In use</span>
              ) : (
                <button type="button" className="btn small" disabled={saving !== null} onClick={() => choose(o.id)}>
                  {saving === o.id ? 'Saving…' : 'Use'}
                </button>
              )}
            </div>
          );
        })}
      </div>
      {error && <p className="error">{error}</p>}
    </section>
  );
}

/** Levelled activities shown to the parent, with what counts as progress toward the next level. */
const LEVELED: { activity: Activity; heading: string; unit: string; correct: string }[] = [
  { activity: 'syllables', heading: 'Syllable level (Sílabas)', unit: 'first-try correct answers', correct: 'Correct' },
  { activity: 'sentences', heading: 'Sentence level (Frases)', unit: 'perfect sentences', correct: 'Perfect' },
  { activity: 'gender', heading: 'Word rain level (Chuva de Palavras)', unit: 'correct answers', correct: 'Correct' },
];

function MoneyPanel({ childId, onChanged }: { childId: number; onChanged: () => void }) {
  const [data, setData] = useState<{ balanceCents: number; transactions: MoneyTx[] } | null>(null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api.money(childId).then(setData).catch(() => setError('Could not load money.'));
  }, [childId]);
  useEffect(load, [load]);

  const fail = (err: unknown, fallback: string) =>
    setError(err instanceof ApiError && err.status === 403 ? 'Unlock the parent area again.' : fallback);

  async function submit(sign: 1 | -1) {
    const cents = parseAmount(amount);
    if (cents === null) return setError('Enter an amount like 5 or 2.50.');
    if (!note.trim()) return setError('Add a note (what is it for?).');
    setBusy(true);
    setError('');
    try {
      await api.addMoney(childId, sign * cents, note.trim());
      setAmount('');
      setNote('');
      load();
      onChanged();
    } catch (err) {
      fail(err, 'Could not save.');
    } finally {
      setBusy(false);
    }
  }

  async function remove(tx: MoneyTx) {
    if (!confirm(`Delete "${tx.note}" (${formatMoney(tx.amountCents)})?`)) return;
    try {
      await api.deleteMoney(childId, tx.id);
      load();
      onChanged();
    } catch (err) {
      fail(err, 'Could not delete.');
    }
  }

  return (
    <div className="money-panel">
      <div className="money-balance">
        Balance:{' '}
        <strong className={data && data.balanceCents < 0 ? 'negative' : undefined}>
          {data ? formatMoney(data.balanceCents) : '…'}
        </strong>
      </div>
      <form
        className="money-form"
        onSubmit={(e) => {
          e.preventDefault();
          submit(1);
        }}
      >
        <input inputMode="decimal" placeholder="Amount (e.g. 5 or 2.50)" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <input placeholder="Note (e.g. Chores, Birthday, Ice cream)" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
        <div className="row">
          <button type="submit" className="btn small money-add" disabled={busy}>＋ Add</button>
          <button type="button" className="btn small money-deduct" disabled={busy} onClick={() => submit(-1)}>− Deduct</button>
        </div>
      </form>
      {error && <p className="error">{error}</p>}
      {data && data.transactions.length === 0 && <p className="muted">No entries yet.</p>}
      {data && data.transactions.length > 0 && (
        <div className="table-scroll">
          <table className="money-table">
            <thead>
              <tr><th>Date</th><th>Note</th><th className="num">Amount</th><th /></tr>
            </thead>
            <tbody>
              {data.transactions.map((t) => (
                <tr key={t.id}>
                  <td>{new Date(t.createdAt).toLocaleDateString()}</td>
                  <td>{t.note}</td>
                  <td className={t.amountCents < 0 ? 'num negative' : 'num positive'}>
                    {t.amountCents > 0 ? '+' : ''}
                    {formatMoney(t.amountCents)}
                  </td>
                  <td>
                    <button className="link-btn" aria-label={`Delete ${t.note}`} onClick={() => remove(t)}>🗑️</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function ProgressView({ childId }: { childId: number }) {
  const [p, setP] = useState<Progress | null>(null);
  const [levelError, setLevelError] = useState('');
  const load = useCallback(() => {
    api.progress(childId).then(setP).catch(() => setP(null));
  }, [childId]);
  useEffect(load, [load]);
  if (!p) return <p className="muted">Loading progress…</p>;
  const weak = p.items.filter((i) => i.correctRate !== null && i.correctRate < 1).slice(0, 10);
  const setLevel = async (activity: Activity, next: number) => {
    setLevelError('');
    try {
      await api.setLevel(childId, activity, next);
      load();
    } catch (err) {
      setLevelError(err instanceof ApiError && err.status === 403 ? 'Unlock the parent area again.' : 'Could not save the level.');
    }
  };
  const rowsFor = (activity: Activity) =>
    (p.byLevel ?? []).filter((r) => r.activity === activity).sort((a, b) => a.level - b.level);
  return (
    <div className="progress">
      {LEVELED.map(({ activity, heading, unit, correct }) => {
        // Older servers may not know this activity's level yet: skip the block.
        const level = p.levels?.[activity];
        if (!level) return null;
        const rows = rowsFor(activity);
        return (
          <div key={activity}>
            <h4>{heading}</h4>
            <p>
              Level {level.level} of {level.max} — {level.progress}/{level.toAdvance} {unit} toward next level
            </p>
            <div className="row">
              <button className="btn small" disabled={level.level <= 1} onClick={() => setLevel(activity, level.level - 1)}>−</button>
              <button className="btn small" disabled={level.level >= level.max} onClick={() => setLevel(activity, level.level + 1)}>+</button>
            </div>
            <table>
              <thead>
                <tr><th>Level</th><th>Attempts</th><th>{correct}</th></tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr><td colSpan={3} className="muted">Nothing yet.</td></tr>
                ) : (
                  rows.map((r) => (
                    <tr key={r.level}>
                      <td>{r.level}</td>
                      <td>{r.attempts}</td>
                      <td>{r.correct}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        );
      })}
      {levelError && <p className="error">{levelError}</p>}
      {!p.levels?.sentences && !p.levels?.gender && <p className="muted">No levels yet.</p>}
      <table>
        <thead>
          <tr><th>Activity</th><th>Attempts</th><th>Correct</th><th>Avg writing score</th></tr>
        </thead>
        <tbody>
          {(Object.keys(ACTIVITY_LABELS) as Activity[]).map((a) => {
            const t = p.totals[a];
            return (
              <tr key={a}>
                <td>{ACTIVITY_LABELS[a]}</td>
                <td>{t.attempts}</td>
                <td>{a === 'letters' || a === 'tracing' ? '—' : t.correct}</td>
                <td>{a === 'tracing' ? pct(t.avgScore) : '—'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <h4>Needs practice</h4>
      {weak.length === 0 ? (
        <p className="muted">Nothing yet.</p>
      ) : (
        <ul className="pill-list">
          {weak.map((i) => (
            <li key={`${i.activity}-${i.item}`}>
              {i.item} <span className="muted">({i.activity}, {pct(i.correctRate)} of {i.attempts})</span>
            </li>
          ))}
        </ul>
      )}
      <h4>Recent activity</h4>
      {p.recent.length === 0 ? (
        <p className="muted">No activity yet.</p>
      ) : (
        <ul className="recent">
          {p.recent.map((r, i) => (
            <li key={i}>
              <span>{new Date(r.createdAt).toLocaleString()}</span> · {r.activity} · <strong>{r.item}</strong>
              {r.correct !== null && (r.correct ? ' ✅' : ' ❌')}
              {r.score !== null && ` ${pct(r.score)}`}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function Parent({ onLoggedOut }: { onLoggedOut: () => Promise<void> }) {
  const [unlocked, setUnlocked] = useState<boolean | null>(null);
  const [children, setChildren] = useState<Child[]>([]);
  const [editing, setEditing] = useState<number | null>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const [moneyOpen, setMoneyOpen] = useState<number | null>(null);
  const [status, setStatus] = useState<AuthStatus | null>(null);
  const navigate = useNavigate();

  const load = useCallback(async () => {
    const s = await api.status();
    setStatus(s);
    configureServerTts(s.tts, s.voice);
    setUnlocked(s.parentUnlocked);
    if (s.parentUnlocked) setChildren(await api.children());
  }, []);

  useEffect(() => {
    load().catch(() => setUnlocked(false));
  }, [load]);

  // Parent unlock expires server-side; on 403 re-show the PIN gate.
  const guard = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) setUnlocked(false);
      throw err;
    }
    await load();
  };

  return (
    <div className="page parent">
      <header className="topbar">
        <Link to="/" className="back" aria-label="Back">⬅️</Link>
        <h1>Parent area</h1>
        <div className="topbar-right" />
      </header>
      <Link to="/parent/guide" className="btn guide-link">📘 How it works — guide for each activity</Link>
      {unlocked === false && <PinGate onUnlocked={load} />}
      {unlocked && (
        <>
          {!voiceAvailable() && (
            <p className="banner">
              No Portuguese voice found on this device. On iPad: Settings → Accessibility → Spoken Content → Voices →
              Portuguese (Brazil).
            </p>
          )}
          <section className="card">
            <h2>Children</h2>
            {children.map((c) => (
              <div key={c.id} className="child-row">
                {editing === c.id ? (
                  <ChildEditor
                    initial={c}
                    onSave={(name, avatar) => guard(() => api.updateChild(c.id, { name, avatar })).then(() => setEditing(null))}
                    onCancel={() => setEditing(null)}
                  />
                ) : (
                  <>
                    <span className="child-name">
                      {c.avatar} {c.name}
                      {c.balanceCents !== undefined && (
                        <span className={c.balanceCents < 0 ? 'money-chip negative' : 'money-chip'}>{formatMoney(c.balanceCents)}</span>
                      )}
                    </span>
                    <div className="row">
                      <button className="btn small" onClick={() => setMoneyOpen(moneyOpen === c.id ? null : c.id)}>
                        {moneyOpen === c.id ? 'Hide money' : '💰 Money'}
                      </button>
                      <button className="btn small" onClick={() => setViewing(viewing === c.id ? null : c.id)}>
                        {viewing === c.id ? 'Hide progress' : 'Progress'}
                      </button>
                      <button className="btn small" onClick={() => setEditing(c.id)}>Edit</button>
                      <button
                        className="btn small danger"
                        onClick={() => {
                          if (confirm(`Delete ${c.name} and all of their progress?`)) guard(() => api.deleteChild(c.id));
                        }}
                      >
                        Delete
                      </button>
                    </div>
                    {moneyOpen === c.id && <MoneyPanel childId={c.id} onChanged={() => load().catch(() => {})} />}
                    {viewing === c.id && <ProgressView childId={c.id} />}
                  </>
                )}
              </div>
            ))}
            <h3>Add a child</h3>
            <ChildEditor onSave={(name, avatar) => guard(() => api.addChild(name, avatar))} />
          </section>
          {status && <VoicePicker status={status} onChanged={(voice) => guard(() => api.setVoice(voice))} />}
          <div className="row">
            <button className="btn" onClick={() => api.lock().then(() => navigate('/'))}>🔒 Lock & back to kids</button>
            <button
              className="btn danger"
              onClick={() => api.logout().then(onLoggedOut).then(() => navigate('/login'))}
            >
              Sign out of this device
            </button>
          </div>
        </>
      )}
    </div>
  );
}
