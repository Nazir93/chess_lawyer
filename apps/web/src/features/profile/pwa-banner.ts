/** S15 / P02: profile install banner — hide when already installed or dismissed. */
export function shouldShowPwaBanner(opts: {
  standalone: boolean;
  dismissed: boolean;
}): boolean {
  return !opts.standalone && !opts.dismissed;
}
