import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react";

export type Session = {
  id: string;
  name: string;
  startDate: string | null;
  endDate: string | null;
  status: "active" | "closed";
  isCurrent: boolean;
  createdAt: string;
};

type SessionContextValue = {
  sessions: Session[];
  currentSession: Session | null;
  selectedSession: Session | null;
  isLoading: boolean;
  switchSession: (session: Session) => void;
  refreshSessions: () => Promise<void>;
};

const SessionContext = createContext<SessionContextValue>({
  sessions: [],
  currentSession: null,
  selectedSession: null,
  isLoading: true,
  switchSession: () => {},
  refreshSessions: async () => {},
});

const STORAGE_KEY = "edvixpro_selected_session";

export function SessionProvider({ children, schoolId }: { children: ReactNode; schoolId?: string | null }) {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchSessions = useCallback(async () => {
    if (!schoolId) { setIsLoading(false); return; }
    try {
      const res = await fetch("/api/sessions");
      if (!res.ok) { setIsLoading(false); return; }
      const data: Session[] = await res.json();
      setSessions(data);

      // Restore saved selection or default to is_current
      const saved = localStorage.getItem(`${STORAGE_KEY}_${schoolId}`);
      const exists = data.find(s => s.id === saved);
      if (exists) {
        setSelectedId(exists.id);
      } else {
        const cur = data.find(s => s.isCurrent) ?? data[0] ?? null;
        setSelectedId(cur?.id ?? null);
      }
    } catch {
      // silently ignore
    } finally {
      setIsLoading(false);
    }
  }, [schoolId]);

  useEffect(() => { fetchSessions(); }, [fetchSessions]);

  const switchSession = useCallback((session: Session) => {
    setSelectedId(session.id);
    if (schoolId) localStorage.setItem(`${STORAGE_KEY}_${schoolId}`, session.id);
  }, [schoolId]);

  const currentSession  = sessions.find(s => s.isCurrent)  ?? sessions[0] ?? null;
  const selectedSession = sessions.find(s => s.id === selectedId) ?? currentSession;

  return (
    <SessionContext.Provider value={{ sessions, currentSession, selectedSession, isLoading, switchSession, refreshSessions: fetchSessions }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() { return useContext(SessionContext); }
