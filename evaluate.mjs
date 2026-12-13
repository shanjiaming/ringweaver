// Offline replay of the seeded benchmark. The game SDK and rules stay external.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import "./controller.js";
const [sdk, table, count = "25", start = "251"] = process.argv.slice(2);
if (!sdk || !table) {
  console.error(
    "Usage: node evaluate.mjs PATH_TO_SDK PATH_TO_RULES [seeds] [first_seed]",
  );
  process.exit(1);
}
const sha256 = (path) =>
  createHash("sha256").update(readFileSync(path)).digest("hex");
assert.equal(
  sha256(sdk),
  "e1bb4b8845628237f9a420ae9f248d3b99ba227094936a4769385b6d78c8184a",
  "Unexpected SDK build. Review the new SDK before changing the pinned hash.",
);
const { rules, rules_hash } = JSON.parse(readFileSync(table, "utf8"));
assert.equal(rules_hash, "9b40fd0b");
assert.equal(rules.version, "s3.0.1");
const { runMatch, makeHouseBot } = await import(pathToFileURL(sdk).href);
const n = Number(count),
  first = Number(start);
assert.ok(
  Number.isSafeInteger(first) &&
    first >= 0 &&
    Number.isSafeInteger(n) &&
    n >= 1 &&
    n <= 10000,
);
const original = globalThis.controller;
const results = [];
for (const style of ["holder", "brawler", "hunter", "random"]) {
  const row = { style, wins: 0, losses: 0, draws: 0, refused: 0 };
  for (let seed = first; seed < first + n; seed++) {
    for (const side of [0, 1]) {
      const mine = {
        ...original,
        tick(o) {
          row.refused += (o.lastRefused || []).length;
          return { tick: o.tick, ...original.tick(o) };
        },
      };
      const house = makeHouseBot({ style, seed: 7 });
      const match = runMatch(seed, side ? house : mine, side ? mine : house, {
        rules,
      });
      const winner = match.final.winner;
      if (winner === side) row.wins++;
      else if (winner === 1 - side) row.losses++;
      else row.draws++;
    }
  }
  results.push(row);
}
console.table(results);
