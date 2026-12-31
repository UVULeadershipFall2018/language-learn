import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { api, ApiError, voiceCommand, type Device } from '../api';

function Copy({ value, label }: { value: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <span className="copy-field">
      <code>{value}</code>
      <button
        type="button"
        className="btn small"
        onClick={() =>
          navigator.clipboard?.writeText(value).then(
            () => {
              setDone(true);
              setTimeout(() => setDone(false), 1500);
            },
            () => {},
          )
        }
      >
        {done ? '✓ Copied' : `Copy ${label}`}
      </button>
    </span>
  );
}

function Steps({ children }: { children: ReactNode }) {
  return <ol className="setup-steps">{children}</ol>;
}

/** Setup guide shown once, right after a key is created (the key is never shown again). */
function SetupGuide({ device }: { device: Device & { key: string } }) {
  const [tab, setTab] = useState<'iphone' | 'android'>('iphone');
  const [text, setText] = useState('How much does everyone have');
  const [answer, setAnswer] = useState('');
  const url = `${window.location.origin}/api/voice`;
  const auth = `Bearer ${device.key}`;

  async function test(e: FormEvent) {
    e.preventDefault();
    setAnswer('…');
    setAnswer((await voiceCommand(device.key, text)).speech);
  }

  return (
    <div className="setup-guide">
      <p className="warning">
        🔑 Key for <strong>{device.name}</strong> — set up the phone now: this key is shown <strong>only once</strong>.
        If you lose it, just revoke it and create a new one.
      </p>
      <div className="setup-values">
        <div>Address (URL): <Copy value={url} label="URL" /></div>
        <div>Authorization header: <Copy value={auth} label="header" /></div>
      </div>
      <div className="chips">
        <button type="button" className={tab === 'iphone' ? 'chip active' : 'chip'} onClick={() => setTab('iphone')}>🍎 iPhone (Siri)</button>
        <button type="button" className={tab === 'android' ? 'chip active' : 'chip'} onClick={() => setTab('android')}>🤖 Android</button>
      </div>
      {tab === 'iphone' ? (
        <Steps>
          <li>Open the <strong>Shortcuts</strong> app → <strong>＋</strong> → name it <strong>Money</strong> (that's what you'll say to Siri).</li>
          <li>Add the action <strong>Dictate Text</strong> (Language: English, Stop Listening: After Pause).</li>
          <li>
            Add <strong>Get Contents of URL</strong>: paste the URL above; tap <em>Show More</em> → Method <strong>POST</strong>;
            Headers → add <code>Authorization</code> with the header value above; Request Body <strong>JSON</strong> → add a
            Text field named <code>text</code> and set it to <em>Dictated Text</em>.
          </li>
          <li>Add <strong>Get Dictionary Value</strong>: Get <em>Value</em> for key <code>speech</code> in <em>Contents of URL</em>.</li>
          <li>Add <strong>Speak Text</strong> with the <em>Dictionary Value</em> (optional: also <strong>Show Result</strong>).</li>
          <li>Say <strong>“Hey Siri, Money”</strong>, then e.g. “Sofia made her bed”.</li>
        </Steps>
      ) : (
        <Steps>
          <li>Install <strong>HTTP Shortcuts</strong> (by Roland Meyer) from the Play Store.</li>
          <li>Tap <strong>＋</strong> → <em>Regular Shortcut</em> → name it <strong>Money</strong>.</li>
          <li>Basic Request Settings: Method <strong>POST</strong>, URL = the URL above.</li>
          <li>Request Headers: add <code>Authorization</code> = the header value above.</li>
          <li>
            Request Body: <em>Form parameters (x-www-form-urlencoded)</em> → add parameter <code>text</code>; for its value
            insert a new <strong>variable</strong> of type <em>Text Input</em> (title “What happened?”).
          </li>
          <li>
            Response Handling: Success → <em>Show in a dialog</em>. (Optional, to hear it: Scripting → <em>Run on success</em>:{' '}
            <code>{'const r = JSON.parse(response.body); speak(r.speech); showToast(r.speech);'}</code>)
          </li>
          <li>Long-press the shortcut → <strong>Place on home screen</strong>. Tap it, tap the 🎤 on the keyboard and speak.</li>
        </Steps>
      )}
      <form className="money-form" onSubmit={test}>
        <label>
          Try a command (exactly what the phone will send)
          <input value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        <div className="row">
          <button type="submit" className="btn small primary">Send</button>
        </div>
        {answer && <p className="voice-answer">🔊 {answer}</p>}
      </form>
    </div>
  );
}

/** Parent area: connect phones / voice assistants with revocable keys that can only record money. */
export default function PhonesSection() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [name, setName] = useState('');
  const [created, setCreated] = useState<(Device & { key: string }) | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api.devices().then(setDevices).catch(() => {});
  }, []);
  useEffect(load, [load]);

  const fail = (err: unknown, fallback: string) =>
    setError(err instanceof ApiError && err.status === 403 ? 'Unlock the parent area again.' : fallback);

  async function create(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError('Name the phone, e.g. “TJ’s Android”.');
    setError('');
    try {
      setCreated(await api.addDevice(name.trim()));
      setName('');
      load();
    } catch (err) {
      fail(err, 'Could not create the key.');
    }
  }

  async function revoke(d: Device) {
    if (!confirm(`Disconnect “${d.name}”? Its shortcut will stop working.`)) return;
    try {
      await api.deleteDevice(d.id);
      if (created?.id === d.id) setCreated(null);
      load();
    } catch (err) {
      fail(err, 'Could not revoke.');
    }
  }

  return (
    <section className="card">
      <h2>📱 Phones &amp; voice (Siri, Android)</h2>
      <p className="muted">
        Record money by voice: “Sofia made her bed”, “Luiza minus 3 dollars ice cream”, “both girls read a book”, “how much
        does Sofia have?”, “undo”. Each phone gets its own key that can <strong>only</strong> record or check money.
      </p>
      {devices.length > 0 && (
        <ul className="money-items">
          {devices.map((d) => (
            <li key={d.id} className="money-item">
              <span className="money-item-name">{d.name}</span>
              <span className="muted">{d.lastUsedAt ? `last used ${new Date(d.lastUsedAt).toLocaleString()}` : 'not used yet'}</span>
              <button className="btn small danger" onClick={() => revoke(d)}>Revoke</button>
            </li>
          ))}
        </ul>
      )}
      <form className="money-form" onSubmit={create}>
        <input placeholder="Phone name (e.g. TJ’s Android, Mom’s iPhone)" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
        <div className="row">
          <button type="submit" className="btn small primary">Connect a phone</button>
        </div>
      </form>
      {error && <p className="error">{error}</p>}
      {created && <SetupGuide device={created} />}
    </section>
  );
}
