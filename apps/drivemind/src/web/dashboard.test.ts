import assert from "node:assert/strict";
import test from "node:test";
import { dashboardHtml } from "./dashboard.js";

test("generated dashboard contains syntactically valid browser JavaScript", () => {
  const html = dashboardHtml();
  const open = html.indexOf("<script>");
  const close = html.indexOf("</script>", open + 8);
  assert.ok(open >= 0 && close > open, "dashboard script element must exist");
  const script = html.slice(open + 8, close);
  assert.doesNotThrow(() => new Function(script), "dashboard browser script must parse");
});

test("generated dashboard has unique element IDs", () => {
  const html = dashboardHtml();
  const ids = [...html.matchAll(/id="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(new Set(ids).size, ids.length, "dashboard must not contain duplicate IDs");
});
