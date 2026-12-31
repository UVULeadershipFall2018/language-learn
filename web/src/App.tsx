import { useCallback, useEffect, useState } from 'react';
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { api, setUnauthorizedHandler, type AuthStatus } from './api';
import { configureServerTts } from './speech';
import { SetupPage, LoginPage } from './pages/Auth';
import ChildPicker from './pages/ChildPicker';
import KidLayout from './pages/KidLayout';
import KidHome from './pages/KidHome';
import Letters from './pages/Letters';
import Syllables from './pages/Syllables';
import Tracing from './pages/Tracing';
import Words from './pages/Words';
import Parent from './pages/Parent';
import Guide from './pages/Guide';
import Spelling from './pages/Spelling';
import Sentences from './pages/Sentences';
import Gender from './pages/Gender';
import WordRain from './pages/WordRain';
import MyMoney from './pages/MyMoney';

export default function App() {
  const [status, setStatus] = useState<AuthStatus | null>(null);
  const [error, setError] = useState(false);
  const navigate = useNavigate();

  const refresh = useCallback(async () => {
    try {
      const s = await api.status();
      configureServerTts(s.tts, s.voice);
      setStatus(s);
      setError(false);
    } catch {
      setError(true);
    }
  }, []);

  useEffect(() => {
    refresh();
    setUnauthorizedHandler(() => {
      setStatus((s) => (s ? { ...s, loggedIn: false, parentUnlocked: false } : s));
      navigate('/login');
    });
  }, [refresh, navigate]);

  if (error) {
    return (
      <div className="center-page">
        <p>Could not reach the server.</p>
        <button className="btn" onClick={refresh}>Try again</button>
      </div>
    );
  }
  if (!status) return <div className="center-page">…</div>;

  if (status.setupRequired) {
    return (
      <Routes>
        <Route path="/setup" element={<SetupPage onDone={refresh} />} />
        <Route path="*" element={<Navigate to="/setup" replace />} />
      </Routes>
    );
  }
  if (!status.loggedIn) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage onDone={refresh} />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }
  return (
    <Routes>
      <Route path="/" element={<ChildPicker />} />
      <Route path="/parent" element={<Parent onLoggedOut={refresh} />} />
      <Route path="/parent/guide" element={<Guide />} />
      <Route path="/kid/:childId" element={<KidLayout />}>
        <Route index element={<KidHome />} />
        <Route path="letras" element={<Letters />} />
        <Route path="silabas" element={<Syllables />} />
        <Route path="escrever" element={<Tracing />} />
        <Route path="palavras" element={<Words />} />
        <Route path="soletrar" element={<Spelling />} />
        <Route path="frases" element={<Sentences />} />
        <Route path="o-ou-a" element={<Gender />} />
        <Route path="chuva" element={<WordRain />} />
        <Route path="dinheiro" element={<MyMoney />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
