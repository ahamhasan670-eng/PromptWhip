import { useEffect, useState } from "react";

export function Timer({ endsAt }: { endsAt: number | null }) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);

  if (!endsAt) return null;
  const remainingMs = Math.max(0, endsAt - now);
  const seconds = Math.ceil(remainingMs / 1000);
  const low = seconds <= 5;

  return (
    <div className={`timer-ring${low ? " low" : ""}`} role="timer" aria-label={`${seconds} seconds left`}>
      {seconds}
    </div>
  );
}
