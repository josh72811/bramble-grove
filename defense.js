import * as T from 'three'
import { rimPoint } from './island.js'

const { sin, cos, hypot, min, max, PI, random } = Math
const $ = (s) => document.querySelector(s)
const waves = ['TTT', 'TTTTT', 'TSTTS', 'FTTFTS', 'TTFSFTSTF']
const aggroRadius = 6
const flightHeight = 2.32
const tree = { x: 0, z: 0 }
const distance = (a, b) => hypot(a.x - b.x, a.z - b.z)

export function createDefense({
  scene,
  cam,
  players,
  guards,
  combat,
  sapling,
  shield,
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
    'Jump or aim an arrow at a Swoop to hit it. Draw enemies away before their first attack on the sapling. Purple arrows mark incoming enemies.'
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
  function spawn(type) {
    const p = locationFor(type)
    if (!p) return false
    const g = group(scene, p.x, 0.2, p.z),
      body = group(g)
    const flying = type === 'F',
      ranged = type === 'S'
    const h = ranged ? 0.56 : 0.4
    const center = ball(body, purple, 0, h, 0, ranged ? 0.5 : 0.56, h, 0.49)
    ball(body, plum, 0, 2 * h, 0, 0.115, 0.19, 0.11).rotation.z = -0.48
    ball(body, plum, 0.105, 2 * h + 0.12, 0, 0.1)
    const limbs = []
    for (const side of [-1, 1]) {
      ball(body, 0xffcd38, side * 0.145, h + 0.065, 0.462, 0.075, 0.132, 0.043)
      if (flying) {
        const wing = mesh(body, wingGeo, plum, side * 0.36, h + 0.1, 0)
        wing.scale.x = side * 0.8
        limbs.push(wing)
      } else {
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
      pointer,
      enemy: true,
      hit: 0,
      timer: 0,
      hitHeight: 2 * h + 0.4,
      bodyOffset: flying ? flightHeight : 0.04,
      phase: random() * 6,
    }
    combat.prepare(enemy, flying ? 1 : 3)
    guards.push(enemy)
    return true
  }
  function intercept(point, radius, damage, target = null) {
    for (const p of players) {
      if (target && target !== p) continue
      if (p.evade || p.respawn || p.y > 1 || p.invulnerable > 0) continue
      const d = distance(p, point)
      const facing =
        (point.x - p.x) * sin(p.angle) + (point.z - p.z) * cos(p.angle)
      const blocked =
        p.blocking && d <= shield.radius && facing >= d * shield.cosine
      if (!blocked && d > radius) continue
      p.reaction = 0.4
      p.blocked = blocked
      if (!blocked) combat.hurt(p, damage)
      burst(point.x, 0.9, point.z, blocked ? 0x61edff : 0xff7136)
      tone(blocked ? 940 : 160, 0.15)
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

  function updateEnemy(e, dt) {
    const fly = e.type === 'F',
      spit = e.type === 'S'
    const target = chooseTarget(e)
    const attackingTree = target === tree
    const dx = target.x - e.x, dz = target.z - e.z
    const r = hypot(dx, dz)
    const reach = spit ? 5.3 : attackingTree ? 1.04 : 0.84
    if (!e.freeze && !e.altitude && e.hit < 0.18) {
      e.phase += dt * (fly ? 14 : 8)
      e.timer -= dt
      if (r > reach + 0.005) {
        const speed = fly ? 4.15 : spit ? 1.52 : 1.82
        const step = min(r - reach, speed * dt)
        e.x += (step * dx) / r
        e.z += (step * dz) / r
        e.timer = max(e.timer, spit ? 0.8 : 0.35)
      } else if (e.timer <= 0) {
        // Commit on the first strike or shot, even if a defender intercepts it.
        if (attackingTree) e.lockedOnTree = true
        if (spit) {
          const o = ball(scene, plum, e.x, 0.83, e.z, 0.18)
          globs.push({
            o, dx: dx / (r || 1), dz: dz / (r || 1),
            attackingTree, remaining: r + 0.55,
          })
          tone(330, 0.16, 0.04, 120)
        } else if (attackingTree) {
          hurtTree()
        } else {
          intercept(e, 0.98, 1, target)
        }
        e.timer = spit ? 2.8 : 1.65
      }
    }
    const pulse = sin(e.phase)
    e.g.position.x = e.x
    e.g.position.z = e.z
    e.g.rotation.y = Math.atan2(dx, dz)
    // The same bob moves both the visible body and its collision bounds.
    e.bodyOffset = fly
      ? flightHeight + pulse * 0.11
      : 0.04 + Math.abs(pulse) * 0.075
    e.body.position.y = e.bodyOffset - 0.2
    e.body.scale.y = 1 + pulse * 0.06
    e.body.position.z =
      r <= reach + 0.005
        ? 0.38 * max(0, 1 - ((spit ? 2.8 : 1.65) - e.timer) * 4)
        : 0
    if (fly)
      e.limbs.forEach(
        (wing, i) => (wing.rotation.z = (i ? 1 : -1) * pulse * 0.68),
      )
    else if (!spit) e.limbs[0].position.z = 0.27 + e.body.position.z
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
      p.x += dx * dt * 4.5
      p.z += dz * dt * 4.5
      globs[i].remaining -= dt * 4.5
      if (!intercept(p, 0.53, 1)) {
        if (attackingTree && hypot(p.x, p.z) <= 0.55) hurtTree()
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
