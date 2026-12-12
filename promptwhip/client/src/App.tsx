import { useState } from "react";
import { useGame } from "./store";
import { Logo } from "./components/Logo";
import { ErrorBanner } from "./components/ErrorBanner";
import { ChatPanel } from "./components/ChatPanel";
import { DotField } from "./components/DotField";
import { Landing } from "./screens/Landing";
import { CreateRoom } from "./screens/CreateRoom";
import { JoinRoom } from "./screens/JoinRoom";
import { Lobby } from "./screens/Lobby";
import { SettingsScreen } from "./screens/Settings";
import { Answering } from "./screens/Answering";
import { Voting } from "./screens/Voting";
import { Results } from "./screens/Results";
import { Leaderboard } from "./screens/Leaderboard";

type PreGameView = "landing" | "create" | "join";

export default function App() {
  const { connected, session, state } = useGame();
  const [preGameView, setPreGameView] = useState<PreGameView>("landing");
  const [showSettings, setShowSettings] = useState(false);

  const inRoom = !!(session && state);

  return (
    <div className="app-shell">
      <DotField />
      <div className="screen">
        <ErrorBanner />

        {!connected && (
          <div className="pill" style={{ alignSelf: "flex-start" }}>
            🔌 Connecting to the game server…
          </div>
        )}

        {!inRoom && preGameView === "landing" && (
          <Landing onCreate={() => setPreGameView("create")} onJoin={() => setPreGameView("join")} />
        )}
        {!inRoom && preGameView === "create" && <CreateRoom onBack={() => setPreGameView("landing")} />}
        {!inRoom && preGameView === "join" && <JoinRoom onBack={() => setPreGameView("landing")} />}

        {inRoom && state!.snapshot.phase === "lobby" && !showSettings && (
          <Lobby onOpenSettings={() => setShowSettings(true)} />
        )}
        {inRoom && state!.snapshot.phase === "lobby" && showSettings && (
          <SettingsScreen onClose={() => setShowSettings(false)} />
        )}
        {inRoom && state!.snapshot.phase === "answering" && <Answering />}
        {inRoom && state!.snapshot.phase === "voting" && <Voting />}
        {inRoom && state!.snapshot.phase === "results" && <Results />}
        {inRoom && (state!.snapshot.phase === "leaderboard" || state!.snapshot.phase === "game-over") && (
          <Leaderboard />
        )}

        {!inRoom && (
          <footer className="muted center" style={{ marginTop: "auto", paddingTop: 24 }}>
            <Logo small /> is an original party game. No accounts, no downloads — just a room code.
          </footer>
        )}
      </div>
      {inRoom && <ChatPanel />}
    </div>
  );
}
