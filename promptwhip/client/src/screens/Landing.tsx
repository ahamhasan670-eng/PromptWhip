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
    </div>
  );
}
