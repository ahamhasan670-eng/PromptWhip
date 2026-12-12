import { Logo } from "../components/Logo";

export function Landing({ onCreate, onJoin }: { onCreate: () => void; onJoin: () => void }) {
  return (
    <div className="stack fade-in" style={{ marginTop: "8vh" }}>
      <Logo />
      <p className="tagline">
        The party game where everyone answers absurd prompts, nobody knows who wrote what, and the worst idea
        usually wins the most votes. Grab 3 to 24 people and a pile of devices — that's the whole setup.
      </p>
      <div className="row wrap" style={{ marginTop: 8 }}>
        <button className="btn primary" onClick={onCreate}>
          Host a room
        </button>
        <button className="btn mint" onClick={onJoin}>
          Join a room
        </button>
      </div>
      <div className="surface-card" style={{ marginTop: 18 }}>
        <h3 style={{ marginBottom: 10 }}>How it works</h3>
        <ol style={{ margin: 0, paddingLeft: 20, lineHeight: 1.9 }}>
          <li>One person hosts and shares a short room code.</li>
          <li>Everyone answers two ridiculous prompts from their own device.</li>
          <li>Answers go head-to-head and the room votes anonymously.</li>
          <li>Points, chaos, and a final leaderboard follow.</li>
        </ol>
      </div>
    </div>
  );
}
