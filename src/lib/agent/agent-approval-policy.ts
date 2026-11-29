/**
 * Approval policy shared by the canvas agent and its UI.
 *
 * Spending tools are single-use by design: a session-wide "always allow"
 * would silently keep running paid generations for every later request, so
 * `canvas_run` never qualifies for a session grant. Destructive-but-cheap
 * tools may still be granted for the conversation.
 */
export const SINGLE_USE_APPROVAL_TOOLS: ReadonlySet<string> = new Set([
  "canvas_run",
]);

export function approvalAllowsSessionGrant(tool: string): boolean {
  return !SINGLE_USE_APPROVAL_TOOLS.has(tool);
}
