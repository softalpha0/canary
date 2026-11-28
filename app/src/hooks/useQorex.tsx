import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { config } from "../config";
import { connectQorex, getQorex } from "../lib/qorex";

interface QorexState {
  installed: boolean;
  signArbitrary: boolean;
  qor1?: string;
  error?: string;
  connecting: boolean;
  connect: () => Promise<void>;
}

const Ctx = createContext<QorexState | null>(null);

export function QorexProvider({ children }: { children: ReactNode }) {
  const [installed, setInstalled] = useState(false);
  const [qor1, setQor1] = useState<string>();
  const [error, setError] = useState<string>();
  const [connecting, setConnecting] = useState(false);

  // Extensions may inject after load: look again for a few seconds.
  useEffect(() => {
    let n = 0;
    const t = setInterval(() => {
      if (getQorex()) setInstalled(true);
      if (getQorex() || ++n > 10) clearInterval(t);
    }, 500);
    if (getQorex()) setInstalled(true);
    return () => clearInterval(t);
  }, []);

  const connect = useCallback(async () => {
    setConnecting(true);
    setError(undefined);
    try {
      setQor1(await connectQorex(config.cosmosChainId));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setConnecting(false);
    }
  }, []);

  const signArbitrary = installed && typeof getQorex()?.signArbitrary === "function";
  return <Ctx.Provider value={{ installed, signArbitrary, qor1, error, connecting, connect }}>{children}</Ctx.Provider>;
}

export function useQorex(): QorexState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useQorex outside QorexProvider");
  return v;
}
