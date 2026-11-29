import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { WagmiProvider } from "wagmi";
import { App } from "./App";
import { SignDialogProvider } from "./components/PQAuthorizeButton";
import { QorexProvider } from "./hooks/useQorex";
import { preloadErrorClassifier } from "./lib/errors";
import "./index.css";
import { wagmiConfig } from "./wagmi";

const queryClient = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: true } } });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <QorexProvider>
          <SignDialogProvider>
            <App />
          </SignDialogProvider>
        </QorexProvider>
      </QueryClientProvider>
    </WagmiProvider>
  </StrictMode>,
);

// Fetch the QoreChain SDK in the background once the page is up (window status and error messages use it).
setTimeout(() => void preloadErrorClassifier(), 1500);
