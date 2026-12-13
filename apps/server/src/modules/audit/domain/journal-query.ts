/** Default journal hides historical AUDIT_READ unless the action filter is set (spec 0072 AC-7). */
export function excludeDefaultAuditRead(actionFilter?: string): boolean {
  return !actionFilter;
}
