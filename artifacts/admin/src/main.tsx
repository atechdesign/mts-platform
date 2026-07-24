import { createRoot } from "react-dom/client";
import App from "./App";
import { ErrorBoundary } from "./components/ErrorBoundary";
import ClickSpark from "./components/ClickSpark";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <ErrorBoundary>
    <ClickSpark sparkColor="#818cf8" sparkSize={10} sparkRadius={18} sparkCount={8} duration={500}>
      <App />
    </ClickSpark>
  </ErrorBoundary>,
);
