import { roundMoney } from "./orderPricing";

export const POINTS_PER_REWARD = 100;
export const REWARD_VALUE = 5;

// one point for each full unit of money spent on finished orders
export function pointsEarned(deliveredTotals: number[]) {
  return Math.floor(roundMoney(deliveredTotals.reduce((sum, total) => sum + total, 0)));
}

export function tierFor(earned: number) {
  if (earned >= 1000) return "Gold";
  return earned >= 300 ? "Silver" : "Bronze";
}
