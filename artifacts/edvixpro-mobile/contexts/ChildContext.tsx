import React, { createContext, useContext, useState, ReactNode, useEffect } from "react";

export interface ChildStudent {
  id: string;
  firstName: string;
  lastName: string;
  className?: string;
  classId?: string;
  status?: string;
  admissionNo?: string;
  gender?: string;
  attendanceRate?: number | null;
  feesDue?: number | null;
  averagePercent?: number | null;
}

interface ChildCtx {
  childList: ChildStudent[];
  setChildList: (list: ChildStudent[]) => void;
  activeChild: ChildStudent | null;
  setActiveChild: (c: ChildStudent) => void;
}

const ChildContext = createContext<ChildCtx>({
  childList: [],
  setChildList: () => {},
  activeChild: null,
  setActiveChild: () => {},
});

export function ChildProvider({ children }: { children: ReactNode }) {
  const [childList, setChildListState] = useState<ChildStudent[]>([]);
  const [activeChild, setActiveChild] = useState<ChildStudent | null>(null);

  const setChildList = (list: ChildStudent[]) => {
    setChildListState(list);
  };

  useEffect(() => {
    if (childList.length > 0 && !activeChild) {
      setActiveChild(childList[0]);
    }
  }, [childList]);

  return (
    <ChildContext.Provider value={{ childList, setChildList, activeChild, setActiveChild }}>
      {children}
    </ChildContext.Provider>
  );
}

export function useChild() {
  return useContext(ChildContext);
}
