import { useGame } from "../store";

const REACTIONS = ["😂", "😱", "👏", "🤨", "🤯", "💀", "🙄", "🫠"];

export function ReactionBar({ targetAnswerId }: { targetAnswerId: string }) {
  const { sendReaction } = useGame();
  return (
    <div className="reaction-bar">
      {REACTIONS.map((e) => (
        <button key={e} className="reaction-btn" onClick={() => sendReaction(targetAnswerId, e)}>
          {e}
        </button>
      ))}
    </div>
  );
}

export function FloatingReactions({ targetAnswerId }: { targetAnswerId: string }) {
  const { reactionFx } = useGame();
  const mine = reactionFx.filter((f) => f.targetAnswerId === targetAnswerId);
  return (
    <div className="floating-reactions">
      {mine.map((f, i) => (
        <span
          key={f.id}
          className="floating-reaction"
          style={{ left: `${10 + ((i * 37) % 80)}%` }}
        >
          {f.emoji}
        </span>
      ))}
    </div>
  );
}
