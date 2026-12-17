import assert from "node:assert/strict";
import test from "node:test";
import { dashboardHtml } from "./dashboard.js";

test("generated dashboard contains syntactically valid browser JavaScript", () => {
  const html = dashboardHtml();
  const match = html.match(/<script>([\\s\\S]*?)<\\/script>/);
  assert.ok(match, "dashboard script element must exist");
  assert.doesNotThrow(() => new Function(match[1]!), "dashboard browser script must parse");
});

test("generated dashboard has unique element IDs", () => {
  const html = dashboardHtml();
  const ids = [...html.matchAll(/\\sid="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(new Set(ids).size, ids.length, "dashboard must not contain duplicate IDs");
});
