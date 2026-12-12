import { useGame } from "../store";

export function ErrorBanner() {
  const { error, clearError } = useGame();
  if (!error) return null;
  return (
    <div className="error-banner fade-in row between">
      <span>⚠️ {error}</span>
      <button className="btn small ghost" style={{ color: "var(--charcoal)" }} onClick={clearError}>
        ✕
      </button>
    </div>
  );
}
