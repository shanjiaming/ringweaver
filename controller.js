// Ringweaver. A motion-only entry for the battle.training programming game.
// Assign one piece per ring and route extras to the highest-weight ring.
globalThis.controller = (() => {
  const Q = 65536,
    full = 4096,
    scale = full / (2 * Math.PI);
  const clamp = (x) => Math.round(Math.max(-1, Math.min(1, x)) * Q);
  const angle = (a) => ((Math.round(a) + 6144) & 4095) - 2048;
  let rules, width, height, zones, homes, routes;
  function draft(h) {
    return Array(
      Math.min(h.draft.max, Math.floor(h.draft.budget / h.draft.costs.apc)),
    ).fill("apc");
  }
  // Backward distance field per destination. Never cut diagonally through
  // an impassable corner. A second pass can query this field in O(1) per cell.
  function field(map, zone) {
    const N = width * height,
      dist = new Int32Array(N),
      next = new Int32Array(N);
    const open = new Uint8Array(N),
      cost = new Uint8Array(N),
      queue = new Int32Array(N);
    dist.fill(1e8);
    next.fill(-1);
    let read = 0,
      write = 0,
      count = 0;
    const cx = zone.x / Q,
      cy = zone.y / Q;
    function push(i) {
      if (open[i]) return;
      open[i] = 1;
      queue[write] = i;
      write = (write + 1) % N;
      count++;
    }
    for (let i = 0; i < N; i++) {
      const speed = rules.terrainSpeed[map.terrain[i]];
      if (!speed) continue;
      cost[i] = Math.round((10 * Q) / speed);
      const dx = (i % width) + 0.5 - cx,
        dy = ((i / width) | 0) + 0.5 - cy;
      if (dx * dx + dy * dy < (zone.radius / Q - 1.25) ** 2) {
        dist[i] = 0;
        push(i);
      }
    }
    while (count > 0) {
      const i = queue[read];
      read = (read + 1) % N;
      count--;
      open[i] = 0;
      const x = i % width,
        y = (i / width) | 0;
      for (let a = -1; a <= 1; a++)
        for (let b = -1; b <= 1; b++) {
          if (
            (!a && !b) ||
            x + a < 0 ||
            x + a >= width ||
            y + b < 0 ||
            y + b >= height
          )
            continue;
          const j = i + a + b * width;
          if (!cost[j] || (a && b && (!cost[i + a] || !cost[i + b * width])))
            continue;
          const d = dist[i] + (a && b ? 14 : 10) * (cost[i] + cost[j]);
          if (d >= dist[j]) continue;
          dist[j] = d;
          next[j] = i;
          push(j);
        }
    }
    return next;
  }
  function hello(h) {
    rules = h.rules;
    width = h.map.width;
    height = h.map.height;
    zones = h.objectives;
    homes = {};
    routes = {};
    const order = zones
      .map((_, i) => i)
      .sort((i, j) => zones[j].weight - zones[i].weight);
    // Split the initial queue vertically to avoid early crossings.
    // The outer two take the flanks. The middle pair share the central ring.
    const slots = order.slice();
    while (slots.length < h.units.length) slots.push(order[0]);
    slots.sort((i, j) => zones[i].y - zones[j].y);
    const pieces = h.units.slice().sort((a, b) => a.y - b.y || a.id - b.id);
    pieces.forEach((u, j) => {
      const i = slots[j];
      homes[u.id] = i;
      if (!routes[i]) routes[i] = field(h.map, zones[i]);
    });
  }
  function move(u, x, y) {
    const spec = rules.units[u.kind],
      dx = x - u.x,
      dy = y - u.y;
    const delta = angle(Math.atan2(dy, dx) * scale - u.heading);
    // Keep the lead point beyond intermediate grid cells. Stop in the ring.
    const remain = Math.sqrt(dx * dx + dy * dy) + 3 * Q;
    const top = Math.min(
      1,
      Math.sqrt(Math.max(0, 2 * spec.accel * remain)) / spec.maxSpeed,
    );
    const accel = Math.max(0, Math.min(1, (1060 - Math.abs(delta)) / 620));
    return {
      id: u.id,
      steer: clamp(delta / spec.turnRate),
      throttle: clamp(accel * top),
    };
  }
  function tick(o) {
    const units = [];
    if (!o.canMove) return { units };
    for (const u of o.units) {
      if (!u.alive) continue;
      const i = homes[u.id];
      const z = zones[i],
        d = Math.hypot(u.x - z.x, u.y - z.y);
      if (d < z.radius - Q * 0.3) {
        units.push({ id: u.id, throttle: 0, steer: 0 });
        continue;
      }
      const path = routes[i];
      let cell = ((u.y / Q) | 0) * width + ((u.x / Q) | 0);
      for (let k = 0; k < 3 && path[cell] >= 0; k++) cell = path[cell];
      const px = ((cell % width) + 0.5) * Q,
        py = (((cell / width) | 0) + 0.5) * Q;
      const step = move(u, px, py);
      if (u.blocked && o.tick % 48 < 13) step.throttle = -Q;
      units.push(step);
    }
    return { units };
  }
  return { draft, hello, tick };
})();
