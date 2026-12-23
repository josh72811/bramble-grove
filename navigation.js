const distance = (a, b) => Math.hypot(b.x - a.x, b.z - a.z)
export const clearance = 0.38

// Visibility graph shared by all walkers. Only the start and goal move.
export function createNavigation(obstacles, shore, fraction) {
  const walls = obstacles.filter(o => o.x || o.z)
  const edges = shore.map((a, i) => {
    const b = shore[(i + 1) % shore.length]
    return { a, x: b.x - a.x, z: b.z - a.z }
  })
  function clear(a, b) {
    const x = b.x - a.x, z = b.z - a.z
    const length2 = x*x + z*z
    if (!length2) return true
    for (const o of walls) {
      const u = o.x - a.x, v = o.z - a.z
      const t = (u*x + v*z) / length2
      // Allow escape after knockback and approach a hero pressed against a wall.
      if (t <= 0 || t >= 1) continue
      if ((u - t*x)**2 + (v - t*z)**2 < (o.r + clearance)**2) return false
    }
    for (const edge of edges) {
      const den = x*edge.z - z*edge.x
      if (!den) continue
      const u = edge.a.x - a.x, v = edge.a.z - a.z
      const t = (u*edge.z - v*edge.x) / den
      if (t <= 0 || t >= 1) continue
      const s = (u*z - v*x) / den
      if (s >= 0 && s <= 1) return false
    }
    return true
  }

  const nodes = []
  for (const o of walls) {
    // Inflate the ring so even the straight chords between samples clear the rock.
    const radius = (o.r + clearance + 0.05) / Math.cos(Math.PI / 12)
    for (let i = 0; i < 12; i++) {
      const angle = i * Math.PI / 6
      const p = { x: o.x + radius*Math.cos(angle), z: o.z + radius*Math.sin(angle) }
      if (fraction(p.x, p.z) < 0.97 && walls.every(w => distance(p,w) > w.r + clearance))
        nodes.push(p)
    }
  }

  function route(start, goal) {
    const open = new Set([start])
    const cost = new Map([[start, 0]])
    const score = new Map([[start, distance(start, goal)]])
    const prev = new Map()
    while (open.size) {
      let best
      for (const p of open) if (!best || score.get(p) < score.get(best)) best = p
      open.delete(best)
      if (best !== start && clear(best, goal)) {
        const path = []
        for (let p = best; p !== start; p = prev.get(p)) path.push(p)
        return path.reverse()
      }
      const links = best === start ? nodes.filter(p => clear(start,p))
        : best.links ??= nodes.filter(p => p !== best && clear(best,p))
      for (const p of links) {
        const next = cost.get(best) + distance(best,p)
        if (next >= (cost.get(p) ?? Infinity)) continue
        cost.set(p, next)
        score.set(p, next + distance(p,goal))
        prev.set(p, best)
        open.add(p)
      }
    }
    return []
  }

  const routes = new WeakMap()
  return function steer(enemy, target, time) {
    if (clear(enemy, target)) {
      routes.delete(enemy)
      return target
    }
    let plan = routes.get(enemy)
    if (!plan || plan.target !== target || distance(plan, target) > 0.6 ||
        (!plan.path.length && time >= plan.retry) ||
        (plan.path.length && !clear(enemy, plan.path[0]))) {
      plan = { x: target.x, z: target.z, target, path: route(enemy, target), retry: time + 0.25 }
      routes.set(enemy, plan)
    }
    const path = plan.path
    while (path.length > 1 && clear(enemy, path[1])) path.shift()
    if (path.length && distance(enemy, path[0]) < 0.001) path.shift()
    return path[0] ?? enemy
  }
}
