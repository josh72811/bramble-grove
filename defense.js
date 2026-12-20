import * as T from 'three'
import { fraction, rimPoint } from './island.js'

const { sin, cos, hypot, min, max, PI, random } = Math
const $ = (s) => document.querySelector(s)
const waves = ['TTT', 'TTJTT', 'TSJTS', 'FTJFTS', 'TJFSFJSTF']
const aggroRadius = 6
const flightHeight = 2.32
const globRadius = 0.44
const globSpeed = 6.5
const spitInterval = 1.85
const melee = {
  T: { speed: 3.6, reach: 2.5, windup: 0.46, travel: 0.16, recovery: 1.0 },
  J: { speed: 3.6, reach: 5, windup: 0.58, travel: 0.23, radius: 1.35, recovery: 1.0 },
  F: { speed: 5.8, reach: 3.2, windup: 0.48, travel: 0.18, radius: 1.15, recovery: 0.95 },
}
const tree = { x: 0, z: 0 }
const distance = (a, b) => hypot(a.x - b.x, a.z - b.z)

export function createDefense({
  scene,
  cam,
  players,
  guards,
  combat,
  sapling,
  group,
  ball,
  cone,
  mesh,
  tone,
  burst,
  obstacles,
  keyboardTest,
}) {
  let between = false
  const maxHp = 20
  let hp = maxHp,
    wave = 0,
    delay = 0,
    clock = 0,
    flash = 0,
    ended = false
  const queue = [],
    globs = []
  const marker = new T.Vector3()
  const purple = 0x561960,
    plum = 0x982d94
  document.body.classList.add('defense')
  $('header small').textContent = 'ISLAND DEFENSE'
  $('h1').textContent = 'Elder Sapling'
  $('aside .pill').innerHTML =
    '<div id="objective"><small></small><strong></strong><div><div></div></div></div>'
  const label = $('#objective strong'),
    fill = $('#objective div div')
  $('#pause-menu p').textContent =
    'Keep the sapling alive for five waves. Hold the Swordsman ultimate to charge a moving spin.'
  $('.stick-help + p').textContent =
    'Sidestep when a Thumper draws back its fist. Dodge Jumper and Swoop attacks when the red circle turns gold. Purple arrows mark incoming enemies.'
  const banner = document.createElement('section')
  banner.id = 'wave'
  banner.innerHTML =
    '<button>Start defense &nbsp; · &nbsp; Enter / A</button><a></a>'
  document.body.append(banner)
  banner.firstChild.onclick = start
  banner.lastChild.textContent = keyboardTest
    ? 'P1 controller · P2 WASD · P3 UHJK'
    : 'Three-player test'
  banner.lastChild.href = keyboardTest ? '#controls' : '?keyboard-test'
  if (keyboardTest)
    banner.lastChild.onclick = (e) => {
      e.preventDefault()
      $('#pause').click()
    }
  function start() {
    if (wave) return
    nextWave()
  }
  function nextWave() {
    between = true
    const pattern = waves[wave++]
    const total = Math.ceil(pattern.length * (1 + 0.55 * (players.length - 1)))
    for (let i = 0; i < total; i++) queue.push(pattern[i % pattern.length])
    delay = wave === 1 ? 1.5 : 4
    tone(420, 0.4, 0.07, 840)
  }
  function finish(win) {
    ended = true
    banner.hidden = false
    banner.innerHTML =
      '<strong>' +
      (win ? 'Sapling saved!' : 'Sapling lost') +
      '</strong><button>Play again · Enter / A</button>'
    banner.lastChild.onclick = () => location.reload()
    if (!win) sapling.stem.rotation.z = 1.52
    tone(win ? 440 : 180, 1, 0.12, win ? 1320 : 32)
  }
  function hurtTree() {
    if (ended) return
    hp = max(0, hp - 1)
    flash = 0.36
    burst(0, 1, 0, 0xff7136)
    tone(190, 0.18, 0.1, 54)
    if (!hp) finish(false)
  }

  function locationFor(type) {
    for (let attempt = 0; attempt < 64; attempt++) {
      const angle = random() * PI * 2
      let p = rimPoint(angle, 0.86 + random() * 0.045)
      if (type === 'F') {
        // Extend the approach outside both the island and the current view.
        const dx = cos(angle),
          dz = sin(angle)
        let r = 16
        while (r < 120) {
          p = { x: dx * r, z: dz * r }
          // Keep both the ground point and the top of the wings offscreen.
          marker.set(p.x, 0, p.z).project(cam)
          if (Math.abs(marker.x) > 1.14 || marker.y > 1.14) break
          marker.set(p.x, flightHeight + 1.4, p.z).project(cam)
          if (marker.y < -1.14) break
          r += 1
        }
      } else if (
        obstacles.some((o) => {
          if (!o.x && !o.z) return false
          const t = min(
            1,
            max(0, (p.x * o.x + p.z * o.z) / (p.x * p.x + p.z * p.z)),
          )
          return hypot(t * p.x - o.x, t * p.z - o.z) < o.r + 0.75
        })
      )
        continue
      if (players.some((hero) => !hero.respawn && distance(hero, p) < 2.6))
        continue
      if (guards.some((g) => distance(g, p) < 1.25)) continue
      return p
    }
  }
  const wingShape = new T.Shape()
  wingShape.moveTo(0, 0)
  wingShape.quadraticCurveTo(0.43, 0.77, 1, 0.18)
  wingShape.quadraticCurveTo(0.75, 0.26, 0.57, -0.1)
  wingShape.quadraticCurveTo(0.33, 0.04, 0, -0.28)
  const wingGeo = new T.ExtrudeGeometry(wingShape, {
    depth: 0.065,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 1,
  })
  const snout = new T.TorusGeometry(0.12, 0.05, 8, 14)
  const disc = new T.CircleGeometry(1, 48).rotateX(-PI / 2)
  const rim = new T.RingGeometry(0.92, 1, 48).rotateX(-PI / 2)
  const warningPaint = (color, opacity) =>
    new T.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false })
  const danger = warningPaint(0xff3221, 0.34)
  const edge = warningPaint(0xc01c25, 0.97)
  const countdown = warningPaint(0xffef9a, 1)
  const talon = new T.ConeGeometry(0.09, 1, 6).rotateX(PI)
  const slash = warningPaint(0xffdf72, 0.92)
  function attackMarker() {
    const root = group(scene)
    root.name = 'Enemy windup'
    root.position.y = 0.065
    const fill = new T.Mesh(disc, danger)
    const outline = new T.Mesh(rim, edge)
    const sweep = new T.Mesh(rim, countdown)
    root.add(fill, outline, sweep)
    root.children.forEach((o, i) => (o.renderOrder = 5 + i))
    return { root, outline, sweep }
  }
  const jumperScale = 1.5
  function poseJumper(e, bounce, lift, strike, land) {
    const air = sin(PI * strike)
    const kick = 0.6 * bounce + air
    const tuck = lift + land
    const { body } = e
    e.bodyOffset = 0.04 + bounce * 0.43 + air * 1.25
    body.position.z = -0.16 * lift
    body.rotation.x = 0.16 * sin(e.phase) * bounce - 0.14 * lift - 0.3 * sin(2 * PI * strike)
    body.scale.set(1 + 0.17 * tuck, 1 - 0.46 * tuck + 0.08 * kick, 1 + 0.26 * kick)
    body.scale.multiplyScalar(jumperScale)
  }

  function spawn(type) {
    const p = locationFor(type)
    if (!p) return false
    const g = group(scene, p.x, 0.2, p.z),
      body = group(g)
    const jumper = type === 'J',
      flying = type === 'F',
      ranged = type === 'S'
    const h = ranged ? 0.56 : 0.4
    const scale = jumper ? jumperScale : 1
    const center = ball(body, purple, 0, h, 0, ranged ? 0.5 : 0.56, h, 0.49)
    ball(body, plum, 0, 2 * h, 0, 0.115, 0.19, 0.11).rotation.z = -0.48
    ball(body, plum, 0.105, 2 * h + 0.12, 0, 0.1)
    const limbs = [], arms = [], claws = []
    for (const side of [-1, 1]) {
      ball(body, 0xffcd38, side * 0.145, h + 0.065, 0.462, 0.075, 0.132, 0.043)
      if (jumper) continue
      if (flying) {
        const wing = mesh(body, wingGeo, plum, side * 0.36, h + 0.1, 0)
        wing.scale.x = side * 0.8
        limbs.push(wing)
        const claw = new T.Mesh(talon, slash)
        g.add(claw)
        claws.push(claw)
      } else {
        if (!ranged) arms.push(ball(body, purple, side * 0.45, 0.3, 0.2, 0.14))
        limbs.push(
          ball(
            body,
            plum,
            side * (ranged ? 0.35 : 0.52),
            ranged ? 0.42 : 0.17,
            0.27,
            ranged ? 0.12 : 0.205,
          ),
        )
      }
    }
    if (ranged) {
      mesh(body, snout, plum, 0, 0.415, 0.54)
      ball(body, 0x301336, 0, 0.415, 0.535, 0.105, 0.1, 0.04)
    }
    const pointer = document.createElement('div')
    pointer.className = 'incoming'
    document.body.append(pointer)
    const enemy = {
      ...p,
      type,
      g,
      body,
      center,
      limbs,
      arms,
      claws,
      pointer,
      enemy: true,
      hit: 0,
      timer: 0,
      hitHeight: 2 * h * scale + 0.4,
      extraRadius: center.scale.x * (scale - 1),
      bodyOffset: flying ? flightHeight : 0.04,
      phase: random() * 6,
    }
    combat.prepare(enemy, flying ? 1 : 3)
    guards.push(enemy)
    return true
  }
  function intercept(point, radius, target = null) {
    for (const p of players) {
      if (target && target !== p) continue
      if (p.evade || p.respawn || p.y > 1 || p.invulnerable > 0) continue
      if (distance(p, point) > radius) continue
      combat.hurt(p, 1)
      return true
    }
    return false
  }
  function chooseTarget(e) {
    if (e.lockedOnTree) return tree
    let target = tree, nearest = aggroRadius
    for (const player of players) {
      if (player.respawn || !player.hp) continue
      const d = distance(e, player)
      if (d <= nearest) {
        target = player
        nearest = d
      }
    }
    return target
  }

  function stopStrike(e) {
    e.strike?.warning?.root.removeFromParent()
    e.strike = null
  }

  function advanceStrike(e, dt) {
    const a = e.strike
    const { target, spec, warning } = a
    const total = spec.windup + spec.travel
    const fly = e.type === 'F'
    const punch = e.type === 'T'
    a.time += dt
    if (!a.locked) {
      // Lead runners briefly, then leave a fixed landing zone to dodge.
      const lead = punch ? 0 : spec.travel + 0.08
      a.x = target.x + (target.vx || 0) * lead
      a.z = target.z + (target.vz || 0) * lead
      const scale = max(1, fraction(a.x, a.z) / 0.96)
      a.x /= scale
      a.z /= scale
      a.angle = Math.atan2(a.x - e.x, a.z - e.z)
      if (a.time >= spec.windup - 0.18) {
        a.locked = true
        if (warning) {
          warning.outline.material = countdown
          warning.sweep.material = edge
        }
        tone(fly ? 960 : 370, 0.16, 0.045, fly ? 1550 : 560)
      }
    }
    if (warning) {
      warning.root.position.set(a.x, 0.065, a.z)
      warning.root.scale.setScalar(spec.radius)
      warning.sweep.scale.setScalar(min(0.91, a.time / total))
    }
    if (a.time >= spec.windup) {
      const t = min(1, (a.time - spec.windup) / spec.travel)
      const d = distance(a, a.start)
      const stop = target === tree ? 1.04 : punch ? 0.8 : 0.46
      const travel = max(0, (punch ? min(d, spec.reach) : d) - stop) * t
      e.x = a.start.x + sin(a.angle) * travel
      e.z = a.start.z + cos(a.angle) * travel
    }
    if (a.time < total) return
    if (target === tree) {
      e.lockedOnTree = true
      hurtTree()
    } else if (punch) {
      // The fist and the dash together have a maximum reach of 2.5 units.
      const dx = target.x - a.start.x, dz = target.z - a.start.z
      const forward = dx * sin(a.angle) + dz * cos(a.angle)
      const side = dx * cos(a.angle) - dz * sin(a.angle)
      if (forward >= 0 && hypot(dx, dz) <= spec.reach && Math.abs(side) < 0.7)
        intercept(e, 1.22, target)
    } else intercept(a, spec.radius, target)
    if (!punch) burst(a.x, 0.22, a.z, fly ? 0xff9452 : 0xffbc44)
    tone(fly ? 420 : 118, 0.22, 0.085, 44)
    e.timer = spec.recovery
    stopStrike(e)
  }

  function updateEnemy(e, dt) {
    const fly = e.type === 'F',
      spit = e.type === 'S'
    const spec = melee[e.type]
    const jumper = e.type === 'J'
    let hopping = false
    // Normal hit recoil is visual. Only crowd control interrupts an attack.
    const disabled = e.stun || e.freeze || e.altitude || e.rise
    if (e.strike && (disabled || e.strike.target.respawn)) {
      stopStrike(e)
      e.timer = 0.3
    }
    if (e.strike?.target === tree && !e.lockedOnTree && chooseTarget(e) !== tree)
      stopStrike(e)
    const target = e.strike?.target ?? chooseTarget(e)
    const attackingTree = target === tree
    const dx = target.x - e.x, dz = target.z - e.z
    const r = hypot(dx, dz)
    const reach = spit ? 5.3 : attackingTree ? 1.04 : spec.reach
    if (!disabled) {
      e.phase += dt * (fly ? 14 : jumper ? 12 : 8)
      e.timer -= dt
      if (e.strike) advanceStrike(e, dt)
      else if (!spit && r <= reach + 1e-6 && e.timer <= 0) {
        e.strike = {
          spec, target, time: 0, start: { x: e.x, z: e.z },
          warning: spec.radius ? attackMarker() : null,
        }
        advanceStrike(e, dt)
      } else if (r > reach + 1e-6 || (!spit && !attackingTree && r > 0.9)) {
        const speed = spit ? 1.52 : !attackingTree ? spec.speed : fly ? 4.15 : 1.82
        hopping = jumper
        const stride = hopping ? 1 - 0.91 * cos(e.phase) : 1
        const step = min(r - (spit || attackingTree ? reach : 0.9), speed * stride * dt)
        e.x += (step * dx) / r
        e.z += (step * dz) / r
        if (spit) e.timer = max(e.timer, 0.8)
      } else if (spit && e.timer <= 0) {
        if (attackingTree) e.lockedOnTree = true
        const o = ball(scene, 0xd637ad, e.x, 0.83, e.z, globRadius)
        o.name = 'Spitter glob'
        o.rotation.y = Math.atan2(dx, dz)
        ball(o, 0xffbee6, -0.3, 0.74, 0.36, 0.22)
        ball(o, plum, 0, 0, -0.85, 0.63, 0.63, 0.91)
        ball(o, 0xf568bc, 0, 0, -2, 0.29)
        globs.push({
          o, dx: dx / (r || 1), dz: dz / (r || 1),
          attackingTree, remaining: r + 0.37 + globRadius,
        })
        tone(330, 0.16, 0.04, 120)
        e.timer = spitInterval
      }
    }
    const pulse = sin(e.phase)
    e.g.position.x = e.x
    e.g.position.z = e.z
    e.g.rotation.y = e.strike?.angle ?? Math.atan2(dx, dz)
    const elapsed = e.strike?.time ?? 0
    const wind = spit ? 0 : T.MathUtils.smoothstep(elapsed, 0, spec.windup * 0.76)
    const strike = spit ? 0 : max(0, (elapsed - spec.windup) / spec.travel)
    const land = spit ? 0 : T.MathUtils.clamp(1 - (spec.recovery - e.timer) / 0.24, 0, 1)
    const lift = wind * (1 - strike)
    const slam = strike + land
    const body = e.body
    if (fly) {
      // Climb with spread wings, then fold them into a steep diving pass.
      e.bodyOffset = flightHeight + pulse * 0.11 + lift * 1.65
      body.rotation.x = -0.35 * lift + 0.95 * slam
      body.scale.y = 1 + pulse * 0.06 + 0.22 * lift
      body.position.z = -0.35 * lift
      e.limbs.forEach((wing, i) => {
        wing.rotation.z = (i ? 1 : -1) * (pulse * 0.68 * (1 - wind) + lift * 0.48 - slam * 1.05)
        wing.rotation.y = (i ? 1 : -1) * (0.49 * lift + 0.9 * slam)
        wing.scale.x = (i ? 1 : -1) * (0.8 + 0.47 * lift)
      })
      // The talon streaks reach the ground while the Swoop stays airborne.
      e.claws.forEach((claw, i) => {
        const length = e.bodyOffset * slam
        claw.visible = length > 0
        claw.scale.y = length
        claw.rotation.x = -0.24
        claw.position.set(i ? 0.24 : -0.24, e.bodyOffset - 0.2 - length / 2, 0.16 + length * 0.12)
      })
    } else if (jumper) {
      if (!disabled)
        e.bounce = hopping ? (1 - cos(e.phase)) / 2 : max(0, (e.bounce || 0) - 7 * dt)
      poseJumper(e, e.bounce || 0, lift, strike, land)
    } else if (!spit) {
      e.bodyOffset = 0.04 + Math.abs(pulse) * 0.075
      body.position.z = -0.26 * lift
      body.rotation.x = -0.25 * lift + 0.35 * slam
      body.rotation.y = 0.65 * lift - 0.52 * slam
      const squash = lift + land
      body.scale.set(1 + 0.22 * squash, 1 + pulse * 0.06 - 0.32 * squash, 1)
      e.limbs.forEach((fist, i) => {
        // One fist winds back as the other guards the face.
        fist.position.y = 0.17 + (i ? 0.65 : 0.48) * (wind + land)
        fist.position.z = 0.27 + (i ? -0.48 : 0.31) * lift + (i ? 0.7 : -0.27) * slam
        fist.scale.setScalar(0.205 + (i ? 0.21 : 0.06) * (wind + land))
        const arm = e.arms[i]
        const dy = fist.position.y - 0.3, dz = fist.position.z - 0.16
        arm.position.set((i ? 1 : -1) * 0.45, 0.3 + dy / 2, 0.16 + dz / 2)
        arm.rotation.x = Math.atan2(dz, dy)
        arm.scale.y = hypot(dy, dz) / 2 + 0.09
      })
    } else {
      e.bodyOffset = 0.04 + Math.abs(pulse) * 0.075
      body.scale.y = 1 + pulse * 0.06
      body.position.z = r <= reach + 0.005 ? 0.38 * max(0, 1 - (spitInterval - e.timer) * 4) : 0
    }
    body.position.y = e.bodyOffset - 0.2
    if (!fly) {
      for (const o of obstacles) {
        if (!o.x && !o.z) continue
        const d = distance(e, o)
        if (d < o.r + 0.38 && d > 0) {
          e.x = o.x + ((e.x - o.x) * (o.r + 0.38)) / d
          e.z = o.z + ((e.z - o.z) * (o.r + 0.38)) / d
        }
      }
    }
  }
  function step(dt) {
    if (ended) return
    clock += dt
    flash = max(0, flash - dt)
    sapling.stem.rotation.z = flash * sin(clock * 42) * 0.6
    sapling.leaf.rotation.z =
      0.24 + sin(clock * 2) * 0.05 - (1 - hp / maxHp) * 1.1
    if (!wave) return
    delay -= dt
    if (queue.length && delay <= 0 && spawn(queue[0])) {
      between = false
      queue.shift()
      delay = max(0.46, 1.28 - 0.09 * wave - 0.16 * (players.length - 1))
    }
    for (let i = guards.length - 1; i >= 0; i--) {
      const e = guards[i]
      if (e.hp) updateEnemy(e, dt)
      else {
        stopStrike(e)
        e.g.removeFromParent()
        e.ice.material.dispose()
        e.ice.geometry.dispose()
        e.pointer.remove()
        e.bar.remove()
        guards.splice(i, 1)
      }
    }
    for (let i = globs.length - 1; i >= 0; i--) {
      const { o, dx, dz, attackingTree } = globs[i],
        p = o.position
      p.x += dx * dt * globSpeed
      p.z += dz * dt * globSpeed
      globs[i].remaining -= dt * globSpeed
      if (!intercept(p, 0.35 + globRadius)) {
        if (attackingTree && hypot(p.x, p.z) <= 0.37 + globRadius) hurtTree()
        else if (globs[i].remaining > 0) continue
      }
      o.removeFromParent()
      globs.splice(i, 1)
    }
    if (!ended && !queue.length && !guards.length && !globs.length) {
      if (wave === waves.length) finish(true)
      else nextWave()
    }
  }
  function draw() {
    $('#objective small').textContent = wave ? 'WAVE ' + wave + ' / 5' : 'DEFEND'
    const percent = Math.round(100 * hp / maxHp)
    label.textContent = 'Sapling ' + percent + '%'
    fill.style.width = percent + '%'
    fill.style.background = flash || percent <= 25 ? '#ff7454' : '#b7dd36'
    $('header small').textContent = wave
      ? 'WAVE ' + wave + ' / 5'
      : 'ISLAND DEFENSE'
    if (wave && !ended) {
      const rest = between
      banner.hidden = !rest
      if (rest)
        banner.textContent = 'Wave ' + wave + ' in ' + max(1, Math.ceil(delay))
    }
    for (const e of guards) {
      marker.set(e.x, 1, e.z).project(cam)
      const x = marker.x,
        y = -marker.y
      const ratio = max(Math.abs(x) / 0.94, Math.abs(y) / 0.76)
      e.pointer.hidden = ratio <= 1 || !e.hp
      if (e.pointer.hidden) continue
      e.pointer.style.left = 50 + (50 * x) / ratio + '%'
      e.pointer.style.top = 50 + (50 * y) / ratio + '%'
      e.pointer.style.transform =
        'translate(-50%,-50%) rotate(' +
        Math.atan2(y * innerHeight, x * innerWidth) +
        'rad)'
    }
  }
  return {
    start,
    step,
    draw,
    get ready() {
      return !wave
    },
    get ended() {
      return ended
    },
    get hp() {
      return hp
    },
    get wave() {
      return wave
    },
  }
}
