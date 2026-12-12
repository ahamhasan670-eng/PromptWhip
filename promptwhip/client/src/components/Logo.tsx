export function Logo({ small = false }: { small?: boolean }) {
  return (
    <div className={`pw-logo${small ? " small" : ""}`} aria-label="PromptWhip">
      <span>Prompt</span>
      <span>Whip</span>
    </div>
  );
}
