import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../public/marketing-additions.css", import.meta.url), "utf8");
const section = html.match(/<section id="reviews"[\s\S]*?<\/section>/)?.[0] ?? "";
test("review cards use three distinct decorative illustrations and one shared format", () => {
  const cards = [...section.matchAll(/<article class="trust-card rating-card"[\s\S]*?<\/article>/g)].map(m => m[0]);
  assert.equal(cards.length, 3);
  for (const [i, brand] of ["shine", "clear", "evergreen"].entries()) {
    assert.ok(cards[i].includes("rating-brand-" + brand));
    for (const part of ["rating-identity", "rating-stars", "rating-context", "Example workflow"]) assert.ok(cards[i].includes(part));
    assert.ok(/<svg viewBox="0 0 48 48" focusable="false">/.test(cards[i]));
  }
  assert.ok(cards[0].includes("ShineBros"));
  assert.ok(cards[1].includes("ClearCraft"));
  assert.ok(cards[2].includes("Evergreen Property Care"));
  assert.ok(cards[2].includes("4.5/5") && cards[2].includes('aria-label="4.5 out of 5 stars"'));
  assert.ok(!cards[2].includes("Pending confirmation"));
  assert.ok(!/ShinerBros/i.test(section));
  assert.ok(section.includes("not official company logos"));
  assert.ok(section.includes("not customer quotes or reported project results"));
});
test("review grid and half-star preview have responsive CSS", () => {
  assert.ok(css.includes("grid-template-columns:repeat(3,minmax(0,1fr))"));
  assert.ok(css.includes("@media(max-width:980px){.customer-ratings-grid{grid-template-columns:repeat(2,minmax(0,1fr))}"));
  assert.ok(css.includes("@media(max-width:720px){.customer-ratings-grid{grid-template-columns:1fr}"));
  assert.ok(css.includes("width:90%;overflow:hidden"));
});
