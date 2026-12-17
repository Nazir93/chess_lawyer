/** Pick a human label for an audit actor (spec 0079 AC-1). */
export function pickActorLabel(input: {
  displayName: string | null | undefined;
  membershipNumber: string | null | undefined;
}): string | null {
  const name = input.displayName?.trim();
  if (name) return name;
  const number = input.membershipNumber?.trim();
  if (number) return number;
  return null;
}
