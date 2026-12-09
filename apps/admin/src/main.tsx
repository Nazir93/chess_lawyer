import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ThemeRoot } from "@lcc/ui";
import { App } from "./App.js";
import "@lcc/ui/theme.css";
import "@lcc/ui/components.css";
import "./styles.css";

const prefersDark =
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-color-scheme: dark)").matches;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeRoot theme={prefersDark ? "dark" : "light"} density="compact">
      <App />
    </ThemeRoot>
  </StrictMode>,
);
