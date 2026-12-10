import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { App } from "./pages/App";
import { ConfirmHost, ToastHost } from "./ui/kit";
import { startAutoContrast } from "./lib/autocontrast";
import { CrashGuard } from "./ui/CrashGuard";
import { watchStaleChunks } from "./lib/staleChunk";
import { startThemeTips } from "./lib/themetips";

watchStaleChunks();

// Dark text on a dark panel (or light on light) is switched to a readable colour by itself.
startAutoContrast();

// Tooltips and form messages in the interface's own colours.
startThemeTips();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ToastHost>
      <ConfirmHost>
        <CrashGuard><App /></CrashGuard>
      </ConfirmHost>
    </ToastHost>
  </StrictMode>,
);
