import { createContext, useContext, useEffect, useState } from 'react';
import { Navigate, Outlet, useParams } from 'react-router-dom';
import { api, type Child } from '../api';

const ChildContext = createContext<Child | null>(null);

export function useChild(): Child {
  const c = useContext(ChildContext);
  if (!c) throw new Error('useChild outside KidLayout');
  return c;
}

export default function KidLayout() {
  const { childId } = useParams();
  const [child, setChild] = useState<Child | null | undefined>(undefined);

  useEffect(() => {
    api
      .children()
      .then((list) => setChild(list.find((c) => String(c.id) === childId) ?? null))
      .catch(() => setChild(null));
  }, [childId]);

  if (child === undefined) return <div className="center-page">…</div>;
  if (child === null) return <Navigate to="/" replace />;
  return (
    <ChildContext.Provider value={child}>
      <Outlet />
    </ChildContext.Provider>
  );
}
