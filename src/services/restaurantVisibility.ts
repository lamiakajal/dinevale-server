export function restaurantIsLive(approval: string | undefined, ownerBlocked: boolean) {
  return !ownerBlocked && (approval ?? "approved") === "approved";
}
