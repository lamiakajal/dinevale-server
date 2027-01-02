import { randomInt } from "node:crypto";

// no 0, O, 1 or I, so a code can be read out over the phone
const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function newGroupCode() {
  return Array.from({ length: 8 }, () => LETTERS[randomInt(LETTERS.length)]).join("");
}
