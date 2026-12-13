import assert from "node:assert/strict";
import test from "node:test";
import "./controller.js";

const bot = globalThis.controller;
const Q = 65536;
function grid(wall = false) {
  const width = 24,
    height = 24;
  const terrain = new Array(width * height).fill(0);
  // Leave a full-width passage on the upper side of the map.
  if (wall) for (let row = 4; row < height; row++) terrain[5 + width * row] = 1;
  const objectives = [4, 12, 20].map((y, i) => ({
    x: 20 * Q,
    y: y * Q,
    radius: 3 * Q,
    weight: i === 1 ? 4 : 1,
  }));
  const units = [4, 10, 14, 20].map((y, i) => ({
    id: i + 1,
    kind: "apc",
    x: 3 * Q,
    y: y * Q,
    heading: 0,
    alive: true,
  }));
  return {
    units,
    objectives,
    map: { width, height, terrain },
    rules: {
      terrainSpeed: [Q, 0],
      units: { apc: { accel: 1000, maxSpeed: Q / 4, turnRate: 60 } },
    },
  };
}
const step = (units, tick = 1) =>
  bot.tick({ units, tick, canMove: true }).units;

test("draft never spends beyond either limit", () => {
  for (const [budget, max, count] of [
    [12, 6, 4],
    [10, 6, 3],
    [20, 2, 2],
    [2, 2, 0],
  ]) {
    const roster = bot.draft({ draft: { budget, max, costs: { apc: 3 } } });
    assert.deepEqual(roster, Array(count).fill("apc"));
  }
});

test("pieces park on assigned rings even if their input order changes", () => {
  const h = grid();
  bot.hello(h);
  const parked = h.units
    .map((u, i) => ({ ...u, x: 20 * Q, y: [4, 12, 12, 20][i] * Q }))
    .reverse();
  assert.deepEqual(
    step(parked),
    parked.map(({ id }) => ({ id, throttle: 0, steer: 0 })),
  );
  assert.ok(step([{ ...parked[0], y: 4 * Q }])[0].steer > 0);
});

test("movement is gated and output uses bounded integers", () => {
  const h = grid();
  bot.hello(h);
  assert.deepEqual(bot.tick({ canMove: false, units: h.units }), { units: [] });
  h.units[0].alive = false;
  for (let heading = 0; heading < 4096; heading += 127) {
    const orders = step(h.units.map((u) => ({ ...u, heading })));
    assert.deepEqual(
      orders.map((u) => u.id),
      [2, 3, 4],
    );
    for (const order of orders) {
      assert.deepEqual(Object.keys(order).sort(), ["id", "steer", "throttle"]);
      for (const value of [order.steer, order.throttle]) {
        assert.ok(Number.isInteger(value) && Math.abs(value) <= Q);
      }
    }
  }
});

test("routing turns toward the passage and resets between maps", () => {
  const w = grid(true);
  bot.hello(w);
  const unit = { ...w.units[1], y: 12 * Q };
  assert.ok(step([unit])[0].steer < 0);
  bot.hello(grid());
  assert.ok(step([unit])[0].throttle > 0);
  assert.equal(step([{ ...unit, blocked: true }], 48)[0].throttle, -Q);
  assert.ok(step([{ ...unit, blocked: true }], 61)[0].throttle > 0);
});

test("playing the same map twice produces the same opening", () => {
  const h = grid();
  bot.hello(h);
  const first = step(h.units);
  bot.hello(grid(true));
  bot.hello(grid());
  assert.deepEqual(step(h.units), first);
});
