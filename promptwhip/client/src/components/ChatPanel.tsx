import { useEffect, useRef, useState } from "react";
import { useGame } from "../store";

export function ChatPanel() {
  const { chat, sendChat } = useGame();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [chat, open]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    sendChat(text);
    setText("");
  }

  return (
    <div className="chat-dock">
      {open ? (
        <div className="chat-panel fade-in">
          <div className="row between" style={{ padding: "8px 12px", borderBottom: "2px solid var(--line)" }}>
            <strong>Room chat</strong>
            <button className="btn small ghost" onClick={() => setOpen(false)}>
              ▾
            </button>
          </div>
          <div className="chat-log" ref={logRef}>
            {chat.length === 0 && <span className="muted">Say hi to the room — chat never spoils answers or votes.</span>}
            {chat.map((m) => (
              <div key={m.id}>
                <span className="who">{m.playerName}: </span>
                <span>{m.text}</span>
              </div>
            ))}
          </div>
          <form className="chat-input-row" onSubmit={submit}>
            <input
              value={text}
              onChange={(e) => setText(e.target.value.slice(0, 200))}
              placeholder="Type a message…"
              maxLength={200}
            />
          </form>
        </div>
      ) : (
        <button className="chat-toggle" onClick={() => setOpen(true)}>
          💬 Chat{chat.length > 0 ? ` (${chat.length})` : ""}
        </button>
      )}
    </div>
  );
}
