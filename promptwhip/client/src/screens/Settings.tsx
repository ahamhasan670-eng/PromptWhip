import { useGame, ack } from "../store";
import { CATEGORY_LABELS, GameSettings } from "../types";

const ANSWER_PRESETS = [30, 45, 60, 90];
const VOTE_PRESETS = [10, 15, 20, 30];

export function SettingsScreen({ onClose }: { onClose: () => void }) {
  const { state } = useGame();
  if (!state) return null;
  const settings = state.snapshot.settings;

  function update(partial: Partial<GameSettings>) {
    ack("settings:update", partial);
  }

  function toggleCategory(cat: string) {
    const set = new Set(settings.categories);
    if (set.has(cat)) set.delete(cat);
    else set.add(cat);
    update({ categories: [...set] });
  }

  return (
    <div className="stack fade-in">
      <div className="row between">
        <h2>Game settings</h2>
        <button className="btn small ghost" onClick={onClose}>
          ← Back to lobby
        </button>
      </div>

      <div className="surface-card stack">
        <h3 style={{ margin: 0 }}>Players & rounds</h3>
        <div className="row wrap">
          <div className="field">
            <label>Max players</label>
            <input
              type="number"
              min={3}
              max={24}
              className="input"
              value={settings.maxPlayers}
              onChange={(e) => update({ maxPlayers: Number(e.target.value) })}
              style={{ width: 100 }}
            />
          </div>
          <div className="field">
            <label>Number of rounds</label>
            <input
              type="number"
              min={1}
              max={10}
              className="input"
              value={settings.rounds}
              onChange={(e) => update({ rounds: Number(e.target.value) })}
              style={{ width: 100 }}
            />
          </div>
        </div>
        <p className="muted" style={{ margin: 0 }}>
          A special final round (with a {3}× score multiplier) is always added after these rounds.
        </p>
      </div>

      <div className="surface-card stack">
        <h3 style={{ margin: 0 }}>Timers</h3>
        <div className="field">
          <label>Answer timer</label>
          <div className="row wrap">
            {ANSWER_PRESETS.map((s) => (
              <button
                key={s}
                className={`btn small ${settings.answerSeconds === s ? "primary" : "ghost"}`}
                style={settings.answerSeconds !== s ? { color: "var(--paper)" } : undefined}
                onClick={() => update({ answerSeconds: s })}
              >
                {s}s
              </button>
            ))}
            <input
              type="number"
              className="input"
              style={{ width: 90 }}
              min={15}
              max={180}
              value={settings.answerSeconds}
              onChange={(e) => update({ answerSeconds: Number(e.target.value) })}
            />
          </div>
        </div>
        <div className="field">
          <label>Voting timer</label>
          <div className="row wrap">
            {VOTE_PRESETS.map((s) => (
              <button
                key={s}
                className={`btn small ${settings.voteSeconds === s ? "primary" : "ghost"}`}
                style={settings.voteSeconds !== s ? { color: "var(--paper)" } : undefined}
                onClick={() => update({ voteSeconds: s })}
              >
                {s}s
              </button>
            ))}
            <input
              type="number"
              className="input"
              style={{ width: 90 }}
              min={8}
              max={60}
              value={settings.voteSeconds}
              onChange={(e) => update({ voteSeconds: Number(e.target.value) })}
            />
          </div>
        </div>
      </div>

      <div className="surface-card stack">
        <h3 style={{ margin: 0 }}>Prompt source</h3>
        <div className="row wrap">
          {(["built-in", "custom", "mixture", "categories"] as const).map((mode) => (
            <button
              key={mode}
              className={`btn small ${settings.promptSource === mode ? "mint" : "ghost"}`}
              style={settings.promptSource !== mode ? { color: "var(--paper)" } : undefined}
              onClick={() => update({ promptSource: mode })}
            >
              {mode === "built-in" && "Built-in only"}
              {mode === "custom" && "Custom only"}
              {mode === "mixture" && "Mixture"}
              {mode === "categories" && "Selected categories"}
            </button>
          ))}
        </div>

        {settings.promptSource === "mixture" && (
          <div className="field">
            <label>Share of custom prompts: {Math.round(settings.customPromptRatio * 100)}%</label>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.customPromptRatio}
              onChange={(e) => update({ customPromptRatio: Number(e.target.value) })}
            />
          </div>
        )}

        {settings.promptSource === "categories" && (
          <div className="row wrap">
            {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
              <button
                key={key}
                className={`btn small ${settings.categories.includes(key) ? "mint" : "ghost"}`}
                style={!settings.categories.includes(key) ? { color: "var(--paper)" } : undefined}
                onClick={() => toggleCategory(key)}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
