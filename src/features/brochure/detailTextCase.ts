import { createContext } from "react";
import type { DetailTextCase } from "../../domain/models";

const appleNames = [
  "Apple", "iPhone", "iPad", "iMac", "iPod", "iOS", "iPadOS", "macOS",
  "watchOS", "tvOS", "visionOS", "MacBook", "AirPods",
  "Apple Watch", "Apple Pencil", "Apple Vision Pro", "Apple TV",
  "MacBook Air", "MacBook Pro", "AirPods Pro", "AirPods Max",
];
const officialCase = new Map(appleNames.map((name) => [name.toLowerCase(), name]));
const detailWords = /\b(?:Apple[ \t]+(?:Watch|Pencil|Vision[ \t]+Pro|TV)|MacBook[ \t]+(?:Air|Pro)|AirPods[ \t]+(?:Pro|Max))\b|[\p{L}\p{N}]+(?:[-‑][\p{L}\p{N}]+)*/giu;

export function formatDetailTextCase(
  text: string,
  textCase?: DetailTextCase,
  brand?: string,
) {
  if (!textCase) return text;
  return text.replace(detailWords, (word) => {
    const lower = word.toLowerCase();
    const official = officialCase.get(lower.replace(/[ \t]+/g, " "));
    if (official) {
      const parts = official.split(" ");
      return word.replace(/\S+/g, () => parts.shift()!);
    }
    if (
      lower === brand?.trim().toLowerCase() ||
      /\p{Ll}/u.test(word) && /\p{Lu}/u.test(word.slice(1))
    )
      return word;
    if (textCase === "uppercase") return word.toUpperCase();
    if (textCase === "lowercase") return lower;
    return word;
  });
}

export const DetailTextCaseContext = createContext<{
  textCase?: DetailTextCase;
  brand?: string;
}>({});
