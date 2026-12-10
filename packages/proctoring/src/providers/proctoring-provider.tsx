import { createContext, PropsWithChildren, useContext } from "react";

// Filled in as the provider gains state.
export type ProctoringContextProps = Record<string, never>;

const defaultProctoringContext: ProctoringContextProps = {};

const ProctoringContext = createContext<ProctoringContextProps>({ ...defaultProctoringContext });

export type ProctoringContextProviderProps = PropsWithChildren;

export function ProctoringContextProvider({ children }: ProctoringContextProviderProps) {
  return <ProctoringContext.Provider value={{}}>{children}</ProctoringContext.Provider>;
}

export function useProctoringContext() {
  const ctx = useContext(ProctoringContext);
  if (!ctx) {
    throw new Error("useProctoringContext must be used within a ProctoringContextProvider");
  }
  return ctx;
}
