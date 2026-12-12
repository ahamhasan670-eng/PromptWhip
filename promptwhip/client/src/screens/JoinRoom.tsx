import { useState } from "react";
import { useGame } from "../store";
import { Logo } from "../components/Logo";

export function JoinRoom({ onBack }: { onBack: () => void }) {
  const { joinRoom } = useGame();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  async function go() {
    if (!code.trim() || !name.trim()) return;
    setBusy(true);
    await joinRoom(code, name);
    setBusy(false);
  }

  return (
    <div className="stack fade-in" style={{ marginTop: "8vh" }}>
      <Logo small />
      <h2>Join a room</h2>
      <p className="muted">Ask the host for their 4-letter room code.</p>
      <div className="card stack" style={{ maxWidth: 420 }}>
        <div className="field">
          <label htmlFor="code">Room code</label>
          <input
            id="code"
            className="input"
            value={code}
            maxLength={4}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="ABCD"
            style={{ textTransform: "uppercase", letterSpacing: "0.2em", textAlign: "center" }}
            autoFocus
          />
        </div>
        <div className="field">
          <label htmlFor="joinName">Your display name</label>
          <input
            id="joinName"
            className="input"
            value={name}
            maxLength={20}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Mx. Mayhem"
            onKeyDown={(e) => e.key === "Enter" && go()}
          />
        </div>
        <div className="row">
          <button className="btn ghost" style={{ color: "var(--charcoal)" }} onClick={onBack}>
            ← Back
          </button>
          <button className="btn mint block" disabled={!code.trim() || !name.trim() || busy} onClick={go}>
            {busy ? "Joining…" : "Join room"}
          </button>
        </div>
      </div>
    </div>
  );
}
