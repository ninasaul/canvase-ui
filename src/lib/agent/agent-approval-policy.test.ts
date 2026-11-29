import assert from "node:assert/strict";
import { test } from "node:test";

import {
  approvalAllowsSessionGrant,
  SINGLE_USE_APPROVAL_TOOLS,
} from "./agent-approval-policy";

test("paid runs never qualify for a session-wide approval", () => {
  assert.equal(approvalAllowsSessionGrant("canvas_run"), false);
  assert.ok(SINGLE_USE_APPROVAL_TOOLS.has("canvas_run"));
});

test("other approval-gated tools may keep a session grant", () => {
  assert.equal(approvalAllowsSessionGrant("canvas_delete_nodes"), true);
  assert.equal(approvalAllowsSessionGrant("canvas_get"), true);
});
