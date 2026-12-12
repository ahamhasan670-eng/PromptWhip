import { useState } from "react";
import { useGame } from "../store";
import { Logo } from "../components/Logo";

export function CreateRoom({ onBack }: { onBack: () => void }) {
  const { createRoom } = useGame();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  async function go() {
    if (!name.trim()) return;
    setBusy(true);
    await createRoom(name);
    setBusy(false);
  }

  return (
    <div className="stack fade-in" style={{ marginTop: "8vh" }}>
      <Logo small />
      <h2>Host a new room</h2>
      <p className="muted">You'll get a room code to share — you control settings and start the game.</p>
      <div className="card stack" style={{ maxWidth: 420 }}>
        <div className="field">
          <label htmlFor="hostName">Your display name</label>
          <input
            id="hostName"
            className="input"
            value={name}
            maxLength={20}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Captain Chaos"
            onKeyDown={(e) => e.key === "Enter" && go()}
            autoFocus
          />
        </div>
        <div className="row">
          <button className="btn ghost" style={{ color: "var(--charcoal)" }} onClick={onBack}>
            ← Back
          </button>
          <button className="btn primary block" disabled={!name.trim() || busy} onClick={go}>
            {busy ? "Creating…" : "Create room"}
          </button>
        </div>
      </div>
    </div>
  );
}
