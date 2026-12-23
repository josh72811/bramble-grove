import * as T from 'three'

const options = [
  ['attack', 0xff7855],
  ['defense', 0x60cbff],
  ['agility', 0xffdf36],
]

// Clone these models for each player so repeat drops reuse geometry and materials.
function pickupModels() {
  const gold = 0xffae25
  const models = { attack: new T.Group(), defense: new T.Group(), agility: new T.Group() }
  function relief(parent, points, color, z, depth, bevel) {
    const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)))
    const geometry = new T.ExtrudeGeometry(shape, {
      depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1,
    })
    const part = new T.Mesh(geometry, new T.MeshStandardMaterial({
      color, flatShading: true, roughness: 0.42, metalness: 0.22,
    }))
    part.position.z = z
    parent.add(part)
    return part
  }

  const sword = new T.Group()
  models.attack.add(sword)
  sword.rotation.z = -0.64
  relief(sword, [[-0.06,-0.8],[0.06,-0.8],[0.06,-0.29],[-0.06,-0.29]], 0x79262a, -0.06, 0.12, 0.025)
  relief(sword, [[-0.14,-0.31],[-0.14,0.56],[0,0.88],[0.14,0.56],[0.14,-0.31]], 0xeafaff, -0.05, 0.1, 0.055)
  relief(sword, [[0,-0.29],[0,0.86],[0.14,0.56],[0.14,-0.29]], 0x73b6dc, 0.106, 0.01, 0)
  relief(sword, [[-0.38,-0.4],[-0.34,-0.28],[0,-0.22],[0.34,-0.28],[0.38,-0.4],[0,-0.35]], gold, -0.1, 0.2, 0.035)
  const gem = new T.Mesh(new T.OctahedronGeometry(0.145), new T.MeshStandardMaterial({color: 0xff3622}))
  gem.position.set(0, -0.3, 0.15)
  sword.add(gem)
  const pommel = new T.Mesh(new T.IcosahedronGeometry(0.13), new T.MeshStandardMaterial({color: gold}))
  pommel.position.y = -0.79
  sword.add(pommel)

  const kite = [[0,0.63],[0.55,0.43],[0.49,-0.15],[0.3,-0.45],[0,-0.68],[-0.3,-0.45],[-0.49,-0.15],[-0.55,0.43]]
  relief(models.defense, kite, gold, -0.11, 0.16, 0.05)
  relief(models.defense, kite, 0x1267d9, 0.11, 0.05, 0.04).scale.set(0.81, 0.81, 1)
  relief(models.defense, [[0,0.32],[0.18,0.04],[0,-0.29],[-0.18,0.04]], 0xaffaff, 0.21, 0.04, 0.025)

  const bolt = [[0.04,0.74],[0.43,0.74],[0.07,0.13],[0.43,0.13],[-0.35,-0.78],[-0.1,-0.1],[-0.48,-0.1]]
  relief(models.agility, bolt, 0xf18509, -0.12, 0.2, 0.05)
  relief(models.agility, bolt, 0xffed28, 0.13, 0.04, 0.015)
  return models
}

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

// Sample rings around the hero. Favor open ground away from other players' drops.
function landing(p, occupied, constrain) {
  let best, score = -Infinity
  for (const radius of [2.5, 3.4, 4.4]) {
    for (let i = 0; i < 24; i++) {
      const angle = i * Math.PI / 12
      const point = { x: p.x + radius * Math.cos(angle), z: p.z + radius * Math.sin(angle), y: 0 }
      const check = { ...point }
      constrain(check)
      if (distance(check, point) > 0.01) continue
      const gap = Math.min(3, ...occupied.map(other => distance(point, other)))
      const value = gap - (radius - 2.5) * 0.45
      if (value > score) {
        score = value
        best = point
      }
    }
    if (score >= 2.45) break
  }
  return best
}

export function createUpgrades(scene, players, constrain, floor, tone, burst) {
  const active = new Map()
  const models = pickupModels()
  const rings = new Map()
  const meters = new Map()
  const track = new T.RingGeometry(0.76, 0.96, 80)
  const paint = color => new T.MeshBasicMaterial({
    color, transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide,
  })
  const dark = paint(0x302237), bright = paint(0xffef82)
  function meterFor(p) {
    if (!meters.has(p)) {
      const meter = new T.Mesh(track, dark)
      const arc = new T.Mesh(new T.RingGeometry(0.79, 0.93, 80, 1, Math.PI / 2, -2 * Math.PI), bright)
      meter.rotation.x = -Math.PI / 2
      meter.renderOrder = 100
      arc.renderOrder = 101
      meter.add(arc)
      meters.set(p, { meter, arc })
    }
    return meters.get(p)
  }
  const ringGeometry = new T.RingGeometry(0.35, 0.46, 40)
  const shadow = new T.Mesh(new T.CircleGeometry(0.47, 40),
    new T.MeshBasicMaterial({ color: 0x261822, transparent: true, opacity: 0.36, depthWrite: false }))
  shadow.rotation.x = -Math.PI / 2
  function grant() {
    for (const p of players) p.upgrades.pending++
    tone(660, 0.4, 0.08, 1320)
  }
  function scatter(p) {
    const occupied = [...active.values()].flatMap(set => set.items)
    for (const hero of players) {
      occupied.push(hero, { x: hero.x, z: hero.z - 1.4 })
    }
    // Leave the current running lane clear while the choices land.
    const speed = Math.hypot(p.vx, p.vz)
    if (speed > 1) occupied.push({ x: p.x + 3 * p.vx / speed, z: p.z + 3 * p.vz / speed })
    const items = []
    for (const [key, color] of options) {
      const spot = landing(p, occupied, constrain)
      if (!spot) return
      occupied.push(spot)
      const model = models[key].clone()
      model.name = 'Upgrade ' + key
      const base = shadow.clone()
      if (!rings.has(p.color)) rings.set(p.color, new T.MeshBasicMaterial({ color: p.color }))
      const ring = new T.Mesh(ringGeometry, rings.get(p.color))
      ring.position.z = 0.005
      base.add(ring)
      base.position.set(spot.x, floor(spot.x, spot.z) + 0.02, spot.z)
      items.push({ ...spot, key, color, model, base })
    }
    for (const item of items) scene.add(item.model, item.base)
    active.set(p, { items, age: 0, x: p.x, y: p.y + 1, z: p.z })
  }
  function clear(p) {
    meters.get(p)?.meter.removeFromParent()
    p.pickup = null
    active.get(p)?.items.forEach(({ model, base }) => scene.remove(model, base))
    active.delete(p)
  }
  function choiceFor(p) {
    const set = active.get(p)
    if (!set || p.downed || !p.ground || p.evade || set.age < 0.55) return null
    return set.items.find(item => distance(item, p) < 0.8) ?? null
  }
  function step(dt) {
    for (const p of players) {
      const stats = p.upgrades
      if (!stats.pending) continue
      // Keep existing drops anchored even while their owner is down or off camera.
      if (!active.has(p) && !p.downed) scatter(p)
      const set = active.get(p)
      if (!set) continue
      set.age += dt
      const choice = choiceFor(p)
      if (choice !== set.focus) {
        set.focus = choice
        set.held = 0
        meters.get(p)?.meter.removeFromParent()
      }
      if (!choice) continue
      const { meter, arc } = meterFor(p)
      if (!meter.parent) scene.add(meter)
      meter.position.copy(choice.base.position)
      set.held = p.pickup === choice ? set.held + dt : 0
      const progress = Math.min(1, set.held / 0.75)
      arc.geometry.setDrawRange(0, 6 * Math.floor(80 * progress))
      if (progress < 1) continue
      p.waitForRelease = true
      stats[choice.key]++
      stats.pending--
      if (choice.key === 'defense') {
        p.maxHp += 4
        p.hp += 4
      }
      burst(p.x, p.y + 1, p.z, choice.color)
      tone(880, 0.3, 0.07, 1760)
      clear(p)
    }
  }
  function draw() {
    for (const set of active.values()) {
      const t = Math.min(1, set.age / 0.5)
      for (const [i, { model, base, x, z }] of set.items.entries()) {
        const phase = set.age * 3 + i * 2
        const height = base.position.y + 1.04 + 0.13 * Math.sin(phase)
        model.position.set(set.x + (x - set.x) * t,
          set.y + (height - set.y) * t + 6 * t * (1 - t),
          set.z + (z - set.z) * t)
        // Rock toward the camera so even the thinnest pickups keep their silhouette.
        model.rotation.set(-0.52, 0.56 * Math.sin(phase * 0.65), 0.08 * Math.cos(phase) + (1 - t) * Math.PI * 2)
        model.scale.setScalar(0.3 + 0.7 * t)
        base.scale.setScalar(t * (1 - 0.06 * Math.sin(phase)))
      }
    }
  }
  function nearby() {
    return [...active].flatMap(([p, set]) => set.items.filter(item => distance(item, p) < 5))
  }
  return { grant, step, draw, clear, nearby, choiceFor }
}
