import { createRoot } from "react-dom/client";
import App from "../../src/App";
import { languageChoice, setLanguageChoice } from "../../src/lib/language-preference";
import { applySkinChoice, readSkinChoice } from "../../src/lib/skins";
import "../../src/styles.css";

// This entry point is served only by the disposable verification launcher.
// The voice-latency harness opts in with ?ombVoiceProbe=1; the recorder in
// src/lib/voice-latency-probe stays inert without this sink.
if (new URLSearchParams(location.search).has("ombVoiceProbe")) {
  (window as typeof window & { __ombVoiceProbe?: unknown[] }).__ombVoiceProbe = [];
}
// Tests use English accessibility names from the first render, including after a reload.
if (languageChoice() === null) setLanguageChoice("en");
applySkinChoice(readSkinChoice());
createRoot(document.getElementById("root")!).render(<App />);
