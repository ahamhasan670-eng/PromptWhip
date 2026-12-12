import { PromptRecord, GameSettings } from "./types";
import raw from "./data/prompts.json";

type Bank = Record<string, string[]>;
const bank = raw as Bank;

export const ALL_CATEGORIES = Object.keys(bank).filter((c) => c !== "final_round");

let builtinCounter = 0;
function toBuiltinRecords(category: string): PromptRecord[] {
  return bank[category].map((text) => ({
    id: `b-${category}-${builtinCounter++}`,
    text,
    category,
    isCustom: false,
  }));
}

export function getBuiltinPrompts(categories?: string[]): PromptRecord[] {
  const cats = categories && categories.length > 0 ? categories : ALL_CATEGORIES;
  return cats.flatMap((c) => (bank[c] ? toBuiltinRecords(c) : []));
}

export function getFinalRoundPrompts(): PromptRecord[] {
  return bank["final_round"].map((text, i) => ({
    id: `b-final-${i}`,
    text,
    category: "final_round",
    isCustom: false,
  }));
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Builds the working prompt pool for a game according to the host's chosen
 * prompt source, de-duplicating by normalized text so the same prompt never
 * appears twice in one game.
 */
export function buildPromptPool(
  settings: GameSettings,
  customPrompts: PromptRecord[]
): PromptRecord[] {
  const seen = new Set<string>();
  const dedupe = (list: PromptRecord[]) =>
    list.filter((p) => {
      const key = p.text.trim().toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

  let pool: PromptRecord[] = [];

  if (settings.promptSource === "custom") {
    pool = dedupe(shuffle(customPrompts));
  } else if (settings.promptSource === "categories") {
    pool = dedupe(shuffle(getBuiltinPrompts(settings.categories)));
  } else if (settings.promptSource === "mixture") {
    const customShare = Math.min(1, Math.max(0, settings.customPromptRatio));
    const builtins = dedupe(shuffle(getBuiltinPrompts()));
    const customs = shuffle(customPrompts).filter((p) => {
      const key = p.text.trim().toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    // Interleave roughly according to the ratio requested.
    const merged: PromptRecord[] = [];
    let bi = 0;
    let ci = 0;
    while (bi < builtins.length || ci < customs.length) {
      if (ci < customs.length && (bi >= builtins.length || Math.random() < customShare)) {
        merged.push(customs[ci++]);
      } else if (bi < builtins.length) {
        merged.push(builtins[bi++]);
      }
    }
    pool = merged;
  } else {
    pool = dedupe(shuffle(getBuiltinPrompts()));
  }

  return pool;
}
