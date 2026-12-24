import * as T from 'three'
import { clampToIsland, rimPoint, level, map, maps, orchardLanes, orchardMortars, outlinePoints, fraction } from './island.js'
import { createFrost, onIce } from './frost.js'
import { createNavigation, clearance } from './navigation.js'

const { sin, cos, hypot, min, max, PI, random } = Math
const $ = (s) => document.querySelector(s)
const waves = [
  ['TTT', 'TTJTT', 'TSJTS', 'FTJFTS', 'TJFSFJSTF'],
  ['TMTTJ', 'JTSFTT', 'TMJFTST', 'FTSJMTJF', 'JTMFSTJFMST'],
  ['BTTJFT', 'TMJBSFT', 'BFJTTSJM', 'MBTJFBSFTJ', 'K'],
][level - 1]
const aggroRadius = 6
const flightHeight = 2.32
const globRadius = 0.44
const globSpeed = 6.5
const spitInterval = 1.85
const mortarRange = 13
const mortarRadius = 1.85
const shellTime = 1.35
const melee = {
  B: { speed: 1.65, reach: 2.1, windup: 0.82, travel: 0.22, recovery: 1.65, radius: 2.35 },
  T: { speed: 3.6, reach: 2.5, radius: 1, windup: 0.46, travel: 0.16, recovery: 1.0 },
  J: { speed: 3.6, reach: 5, windup: 0.58, travel: 0.23, radius: 1.35, recovery: 1.0 },
  F: { speed: 5.8, reach: 3.2, windup: 0.48, travel: 0.18, radius: 1.15, recovery: 0.95 },
}
const tree = { x: 0, z: 0 }
const distance = (a, b) => hypot(a.x - b.x, a.z - b.z)

export function showResult(banner, message) {
  banner.hidden = false
  banner.innerHTML =
    '<strong>' +
    message +
    '</strong><button>Play again · Enter / A</button>'
  banner.lastChild.onclick = () => location.reload()
}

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
  steps,
  floor,
  keyboardTest,
  upgrades,
}) {
  const steer = createNavigation(obstacles, outlinePoints, fraction)
  const checkpoint = players.map(p => ({ ...p.upgrades }))
  const startKills = Number(sessionStorage.getItem('groveKills') || 0)
  sessionStorage.removeItem('groveKills')
  let kills = startKills
  const maxHp = 20
  let hp = maxHp,
    wave = 0,
    delay = 0,
    clock = 0,
    flash = 0,
    alertUntil = 0,
    ended = false
  const queue = [],
    globs = [], shells = []
  const marker = new T.Vector3()
  const alert = document.createElement('div')
  alert.id = 'sapling-alert'
  alert.hidden = true
  alert.setAttribute('role', 'img')
  alert.setAttribute('aria-label', 'Sapling under attack')
  alert.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true">
    <path d="M20 7 Q24 0 28 7 L45 37 Q48 44 40 44 H8 Q0 44 3 37Z"
      fill="#e82632" stroke="#fff6ce" stroke-width="3"/>
    <path d="M24 16 V28 M24 35 v.2" stroke="white" stroke-width="5" stroke-linecap="round"/>
    <path class="bearing" d="M51 19 H59 V13 L72 24 59 35 V29 H51Z"
      fill="#ff3641" stroke="#fff6ce" stroke-width="2.5" stroke-linejoin="round"/>
  </svg>`
  document.body.append(alert)
  const bearing = alert.querySelector('.bearing')
  const purple = 0x561960,
    plum = 0x982d94
  document.body.classList.add('defense')
  $('header small').textContent = 'LEVEL ' + level
  $('h1').textContent = map.name
  $('aside .pill').innerHTML =
    '<div id="objective"><small></small><strong></strong><div><div></div></div></div>'
  const label = $('#objective strong'),
    fill = $('#objective div div')
  $('#objective small').textContent = 'LEVEL ' + level
  $('#pause-menu p').textContent =
    'Every 25 team kills, hold Attack on your pickup until the ring fills. Attack adds 1 damage, Defense adds 4 HP and Agility boosts speed and recovery. Stand over a fallen teammate and hold Attack to revive them. Tap the Swordsman ultimate to start a moving spin.'
  $('.stick-help + p').textContent = level === 3
    ? 'Blue ice is slippery. Strike cubes into enemies for 4 damage. In wave 5, knock a cube into the Frost King to break his shield for 8 seconds or one third of his health.'
    : level === 2
      ? 'Mortars fire from the rim. Move out of the marked circle, then hunt down the launcher.'
      : 'Sidestep when a Thumper draws back its fist. Dodge Jumper and Swoop attacks when the red circle turns gold. Purple arrows mark incoming enemies.'
  const banner = document.createElement('section')
  banner.id = 'wave'
  banner.innerHTML =
    '<button>Start defense &nbsp; · &nbsp; Enter / A</button><a></a>'
  document.body.append(banner)
  banner.firstChild.onclick = start
  function visit(next) {
    const url = new URL(location.href)
    url.searchParams.set('level', next)
    const advance = ended && next > level
    const retry = ended && next === level
    sessionStorage.setItem('groveKills', advance ? kills : retry ? startKills : 0)
    sessionStorage.setItem('groveParty', JSON.stringify(players.map(({ kind, id, upgrades }, i) => ({
      kind, id, upgrades: advance ? upgrades : retry ? checkpoint[i] : undefined,
    }))))
    location.assign(url)
  }
  const picker = document.createElement('nav')
  picker.setAttribute('aria-label', 'Choose level')
  maps.forEach(({ name }, i) => {
    const button = document.createElement('button')
    button.textContent = i + 1
    button.title = name
    button.setAttribute('aria-label', 'Level ' + (i + 1) + ' ' + name)
    button.disabled = i + 1 === level
    button.onclick = () => visit(i + 1)
    picker.append(button)
  })
  const heading = document.createElement('strong')
  heading.textContent = map.name
  banner.prepend(heading, picker)
  banner.lastChild.textContent = keyboardTest
    ? 'P1 controller · P2 WASD · P3 UHJK'
    : 'Three-player test'
  banner.lastChild.href = keyboardTest ? '#controls' : '?keyboard-test&level=' + level
  if (keyboardTest)
    banner.lastChild.onclick = (e) => {
      e.preventDefault()
      $('#pause').click()
    }
  function start() {
    if (wave) return
    banner.hidden = true
    nextWave()
  }
  function nextWave() {
    const pattern = waves[wave++]
    const total = pattern === 'K' ? 1 : Math.round(pattern.length * (1 + 0.2 * (players.length - 1)))
    for (let i = 0; i < total; i++) queue.push(pattern[i % pattern.length])
    delay = wave === 1 ? 1.5 : 0
    tone(420, 0.4, 0.07, 840)
  }
  function finish(win) {
    ended = true
    banner.hidden = true
    if (!hp) {
      sapling.stem.rotation.z = 1.52
      result('Sapling lost', level)
    }
    tone(win ? 440 : 180, 1, 0.12, win ? 1320 : 32)
  }
  function result(message, next) {
    showResult(banner, message)
    const button = banner.lastChild
    if (next > level) button.textContent = 'Level ' + next + ' - ' + maps[next - 1].name + ' / Enter / A'
    if (next < level) button.textContent = 'Play from Level 1 / Enter / A'
    button.onclick = () => visit(next)
  }
  function hurtTree() {
    if (ended) return
    hp = max(0, hp - 1)
    flash = 0.36
    alertUntil = clock + 2
    burst(0, 1, 0, 0xff7136)
    tone(190, 0.18, 0.1, 54)
    if (!hp) finish(false)
  }

  let nextLane = Math.floor(random() * orchardLanes.length)
  function openSite(sites) {
    const start = Math.floor(random() * sites.length)
    for (let i = 0; i < sites.length; i++) {
      const p = sites[(start + i) % sites.length]
      if (players.some(hero => !hero.downed && distance(hero, p) < 2.6)) continue
      if (guards.some(g => distance(g, p) < 1.25)) continue
      if (obstacles.some(o => distance(o, p) < o.r + 0.75)) continue
      return p
    }
  }
  function locationFor(type) {
    if (level === 2 && type !== 'F') {
      if (type === 'M') return openSite(orchardMortars.filter(p => distance(p, tree) <= mortarRange))
      for (let i = 0; i < orchardLanes.length; i++) {
        const lane = orchardLanes[nextLane]
        nextLane = (nextLane + 1) % orchardLanes.length
        const site = openSite(lane)
        if (site) return site
      }
      return
    }
    for (let attempt = 0; attempt < 64; attempt++) {
      const angle = level === 2 && type === 'F'
        ? PI + (random() < 0.5 ? -0.48 : 0.48) + (random() - 0.5) * 0.12
        : random() * PI * 2
      let p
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
      } else {
        p = rimPoint(angle, 0.86 + random() * 0.045)
        if (obstacles.some((o) => {
          if (!o.x && !o.z) return false
          const t = min(
            1,
            max(0, (p.x * o.x + p.z * o.z) / (p.x * p.x + p.z * p.z)),
          )
          return hypot(t * p.x - o.x, t * p.z - o.z) < o.r + 0.75
        })) continue
      }
      if (players.some((hero) => !hero.downed && distance(hero, p) < 2.6))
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
  const frost = level === 3 ? createFrost({
    scene, group, mesh, ball, cone, combat, guards, players, obstacles,
    burst, tone, fraction, clampToIsland, attackMarker, hitArea, steer,
  }) : null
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

  function equipHeavy(body, tank) {
    const iron = 0x343250, trim = 0xe79937
    if (tank) {
      ball(body, iron, 0, 0.68, 0, 0.59, 0.26, 0.52)
      cone(body, trim, 0, 0.62, 0, 0.61, 0.61, 0.06)
      for (const side of [-1, 1]) {
        ball(body, iron, side * 0.5, 0.4, 0, 0.25, 0.29, 0.37)
        cone(body, 0xffebad, side * 0.41, 0.88, 0, 0, 0.115, 0.45, 7).rotation.z = -side * 0.6
        ball(body, trim, side * 0.56, 0.45, 0.36, 0.068)
      }
    } else {
      const tube = group(body, 0, 0.89, -0.22)
      tube.rotation.x = 0.34
      cone(tube, iron, 0, 0.32, 0, 0.32, 0.4, 0.84)
      cone(tube, trim, 0, 0.69, 0, 0.39, 0.39, 0.17)
      cone(tube, 0x24122c, 0, 0.78, 0, 0.29, 0.29, 0.02)
      ball(tube, 0xff5724, 0, 0.79, 0, 0.18, 0.045, 0.18)
      for (const side of [-1, 1])
        ball(body, iron, side * 0.46, 0.21, -0.08, 0.18, 0.25, 0.32)
    }
  }

  function spawn(type) {
    if (type === 'K') return frost.spawnBoss()
    const p = locationFor(type)
    if (!p) return false
    const g = group(scene, p.x, 0.2, p.z),
      body = group(g)
    const jumper = type === 'J',
      flying = type === 'F',
      tank = type === 'B', mortar = type === 'M',
      ranged = type === 'S' || mortar
    const h = ranged ? 0.56 : 0.4
    const scale = tank ? 2.05 : jumper ? jumperScale : 1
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
    if (tank || mortar) equipHeavy(body, tank)
    if (type === 'S') {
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
      hit: 0, vx: 0, vz: 0,
      timer: mortar ? 1.15 : 0,
      hitHeight: mortar ? 1.75 : 2 * h * scale + 0.4,
      extraRadius: center.scale.x * (scale - 1),
      bodyOffset: flying ? flightHeight : 0.04,
      phase: random() * 6,
    }
    combat.prepare(enemy, tank ? 15 : flying ? 1 : 3)
    guards.push(enemy)
    return true
  }
  function hitArea(point, radius, damage = 1, source = point) {
    for (const player of players) {
      if (Math.abs(player.y - (point.height ?? 0)) <= 1 && distance(player, point) <= radius) combat.hurt(player, damage, source)
    }
  }
  function intercept(point, radius, target = null, source = null) {
    for (const p of players) {
      if (target && target !== p) continue
      if (p.evade || p.downed || Math.abs(p.y - (point.height ?? 0)) > 1 || p.invulnerable > 0) continue
      if (!source && combat.block(p, point, true)) return true
      if (distance(p, point) > radius) continue
      combat.hurt(p, 1, source)
      return true
    }
    return false
  }
  function chooseTarget(e) {
    if (e.lockedOnTree) return tree
    let target = tree, nearest = e.type === 'M' ? mortarRange : aggroRadius
    for (const player of players) {
      if (player.downed || !player.hp) continue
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
    const tank = e.type === 'B'
    if (tank && !a.locked) {
      a.x = e.x
      a.z = e.z
      a.angle = Math.atan2(target.x - e.x, target.z - e.z)
      a.locked = true
    }
    if (!a.locked) {
      // Lead runners briefly, then leave a fixed landing zone to dodge.
      const lead = punch ? 0 : spec.travel + 0.08
      a.x = target.x + (target.vx || 0) * lead
      a.z = target.z + (target.vz || 0) * lead
      clampToIsland(a, 0.96)
      a.angle = Math.atan2(a.x - e.x, a.z - e.z)
      if (a.time >= spec.windup - 0.18) {
        // Keep the punch center within dash reach, even if the target ran away.
        if (punch && distance(a, a.start) > spec.reach) {
          a.x = a.start.x + sin(a.angle) * spec.reach
          a.z = a.start.z + cos(a.angle) * spec.reach
        }
        a.locked = true
        if (warning) {
          warning.outline.material = countdown
          warning.sweep.material = edge
        }
        tone(fly ? 960 : 370, 0.16, 0.045, fly ? 1550 : 560)
      }
    }
    a.height = fly ? floor(a.x, a.z) - 0.03 : e.elevation
    if (warning) {
      if (tank && a.time >= spec.windup) warning.outline.material = countdown
      warning.root.position.set(a.x, a.height + 0.065, a.z)
      warning.root.scale.setScalar(spec.radius)
      warning.sweep.scale.setScalar(min(0.91, a.time / total))
    }
    if (a.time >= spec.windup) {
      const t = min(1, (a.time - spec.windup) / spec.travel)
      const d = distance(a, a.start)
      const stop = target === tree ? 1.04 : punch ? 0.8 : 0.46
      const travel = max(0, d - stop) * t
      e.x = a.start.x + sin(a.angle) * travel
      e.z = a.start.z + cos(a.angle) * travel
    }
    if (a.time < total) return
    if (tank) {
      hitArea(a, spec.radius, 2, e)
      if (target === tree) {
        e.lockedOnTree = true
        hurtTree()
      }
    } else if (target === tree) {
      e.lockedOnTree = true
      hurtTree()
    } else if (punch) {
      hitArea(a, spec.radius, 1, e)
    } else intercept(a, spec.radius, target, e)
    if (!punch) burst(a.x, a.height + 0.22, a.z, fly ? 0xff9452 : 0xffbc44)
    tone(fly ? 420 : 118, 0.22, 0.085, 44)
    e.timer = spec.recovery
    stopStrike(e)
  }

  function mortarAttack(e, target, dt, disabled) {
    const dx = target.x - e.x, dz = target.z - e.z
    e.g.position.x = e.x
    e.g.position.z = e.z
    if (!disabled) {
      e.phase += dt * 4
      e.timer -= dt
      if (e.timer <= 0) {
        if (target === tree) e.lockedOnTree = true
        const warning = attackMarker()
        const height = floor(target.x, target.z) - 0.03
        warning.root.position.set(target.x, height + 0.065, target.z)
        warning.root.scale.setScalar(mortarRadius)
        warning.sweep.scale.setScalar(0)
        const o = ball(scene, 0x592043, e.x, 1.65, e.z, 0.36)
        o.name = 'Mortar shell'
        ball(o, 0xff6324, 0, 0.4, 0, 0.94)
        ball(o, 0xffdb65, 0, 1.16, 0, 0.57)
        shells.push({ o, warning, height, age: 0, x: target.x, z: target.z,
          startX: e.x, startZ: e.z, tree: target === tree })
        e.timer = 3.6
        tone(120, 0.28, 0.09, 420)
      }
    }
    const recoil = max(0, 1 - (3.6 - e.timer) * 4)
    e.body.scale.y = 1 + 0.04 * sin(e.phase) - 0.26 * recoil
    e.body.position.y = e.bodyOffset - 0.2
    e.g.rotation.y = Math.atan2(dx, dz)
  }

  function updateShells(dt) {
    for (let i = shells.length - 1; i >= 0; i--) {
      const s = shells[i]
      s.age += dt
      const t = min(1, s.age / shellTime)
      s.o.position.set(s.startX + (s.x - s.startX) * t,
        1.65 * (1 - t) + s.height * t + 19 * t * (1 - t), s.startZ + (s.z - s.startZ) * t)
      s.o.rotation.x = t * 4 * PI
      s.warning.sweep.scale.setScalar(t * 0.92)
      if (t > 0.76) s.warning.outline.material = countdown
      if (t < 1) continue
      hitArea(s, mortarRadius)
      if (s.tree) hurtTree()
      burst(s.x, s.height + 0.25, s.z, 0xff7122)
      tone(135, 0.32, 0.1, 35)
      s.o.removeFromParent()
      s.warning.root.removeFromParent()
      shells.splice(i, 1)
    }
  }

  function exitRock(rock, target) {
    const heading = Math.atan2(target.z - rock.z, target.x - rock.x)
    for (const gap of [0.9, 1.6, 2.2]) {
      for (let i = 0; i < 24; i++) {
        const a = heading + Math.ceil(i / 2) * (i % 2 ? 1 : -1) * PI / 12
        const p = { x: rock.x + (rock.r + gap)*cos(a), z: rock.z + (rock.r + gap)*sin(a) }
        if (fraction(p.x, p.z) < 0.95 && obstacles.every(o => distance(o,p) > o.r + clearance))
          return p
      }
    }
  }

  // Keep voluntary jumps separate from combat knock-up and its stun timer.
  function jumpRock(e, dest, rock) {
    e.leap = { x: e.x, z: e.z, height: e.elevation, dest, rock, age: 0 }
    e.g.rotation.y = Math.atan2(dest.x - e.x, dest.z - e.z)
    e.rock = null
  }
  function advanceLeap(e, dt) {
    const leap = e.leap
    leap.age += dt
    const t = min(1, leap.age / 0.56)
    const height = leap.rock ? leap.rock.h + 0.01 : 0
    // Rise before crossing the lip, and clear it before descending.
    const travel = leap.rock ? t*t : 1 - (1-t)**2
    e.x = leap.x + (leap.dest.x - leap.x) * travel
    e.z = leap.z + (leap.dest.z - leap.z) * travel
    e.elevation = leap.height * (1-t) + height*t + 4.6*t*(1-t)
    e.g.position.x = e.x
    e.g.position.z = e.z
    if (t === 1) {
      e.rock = leap.rock
      e.leap = null
      e.timer = max(e.timer, 0.18)
    }
  }
  function updateEnemy(e, dt) {
    if (e.type === 'K') return frost.updateBoss(e,dt,clock)
    const fly = e.type === 'F',
      spit = e.type === 'S'
    const spec = melee[e.type]
    const jumper = e.type === 'J'
    let hopping = false
    // Normal hit recoil is visual. Only crowd control interrupts an attack.
    const disabled = e.stun || e.freeze || e.altitude || e.rise
    if (e.strike && (disabled || e.strike.target.downed)) {
      stopStrike(e)
      e.timer = 0.3
    }
    if (e.strike?.target === tree && !e.lockedOnTree && chooseTarget(e) !== tree)
      stopStrike(e)
    const target = e.strike?.target ?? chooseTarget(e)
    if (e.type === 'M') return mortarAttack(e, target, dt, disabled)
    const attackingTree = target === tree
    let goal = target
    if (!fly && !disabled && !e.strike && !e.leap) {
      const surface = attackingTree ? 0 : floor(target.x, target.z)
      const rock = surface > 0.03 && target.y >= surface - 0.08 && steps.find(s =>
        distance(target, s) < s.r + 0.09 && surface === s.h + 0.04)
      if (e.rock && e.rock !== rock) {
        const landing = exitRock(e.rock, target)
        if (landing) jumpRock(e, landing, null)
      } else if (!e.rock && rock) {
        goal = rock
        if (distance(e, rock) <= rock.r + 1.25) {
          const away = distance(target, rock) > 0.1
            ? Math.atan2(rock.z - target.z, rock.x - target.x)
            : Math.atan2(e.z - rock.z, e.x - rock.x)
          const offset = min(rock.r * 0.65, 0.75)
          jumpRock(e, { x: rock.x + offset*cos(away), z: rock.z + offset*sin(away) }, rock)
        }
      }
    }
    if (e.leap) return advanceLeap(e, dt)
    const dest = fly || disabled || e.strike || e.rock ? target : steer(e, goal, clock)
    const detour = dest !== target
    const dx = dest.x - e.x, dz = dest.z - e.z
    const r = hypot(dx, dz)
    const sliding = frost && !fly && !e.rock && !disabled && onIce(e.x,e.z)
    let vx = 0, vz = 0
    const reach = spit ? 5.3 : attackingTree ? 1.04 : spec.reach
    if (!disabled) {
      e.phase += dt * (fly ? 14 : jumper ? 12 : 8)
      e.timer -= dt
      if (e.strike) advanceStrike(e, dt)
      else if (!detour && !spit && r <= reach + 1e-6 && e.timer <= 0) {
        e.strike = {
          spec, target, time: 0, start: { x: e.x, z: e.z },
          warning: e.type === 'T' ? null : attackMarker(),
        }
        advanceStrike(e, dt)
      } else if (detour || r > reach + 1e-6 || (!spit && !attackingTree && r > 0.9)) {
        const speed = spit ? 1.52 : !attackingTree ? spec.speed : fly ? 4.15 : 1.82
        hopping = jumper
        const stride = hopping ? 1 - 0.91 * cos(e.phase) : 1
        const stop = detour ? 0 : spit || attackingTree ? reach : 0.9
        const step = min(r - stop, speed * stride * dt)
        vx = step * dx / ((r || 1) * (dt || 1))
        vz = step * dz / ((r || 1) * (dt || 1))
        if (spit) e.timer = max(e.timer, 0.8)
      } else if (spit && e.timer <= 0) {
        if (attackingTree) e.lockedOnTree = true
        const o = ball(scene, 0xd637ad, e.x, e.elevation + 0.83, e.z, globRadius)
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
    // Drift through turns on ice. Locked attacks have their own trajectory.
    const blend = sliding && !e.strike ? 1 - Math.exp(-3.4 * dt) : 1
    e.vx += (vx-e.vx)*blend
    e.vz += (vz-e.vz)*blend
    e.x += e.vx*dt
    e.z += e.vz*dt
    if (sliding) clampToIsland(e,0.96)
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
    } else if (e.type === 'B') {
      const raise = lift * (1 - strike)
      e.bodyOffset = 0.04 + 0.05 * Math.abs(pulse)
      body.scale.set(2.05 + 0.24 * slam, 2.05 + 0.24 * raise - 0.36 * slam, 2.05)
      body.rotation.x = -0.2 * lift + 0.28 * slam
      e.limbs.forEach((fist, i) => {
        fist.scale.setScalar(0.25 + 0.065 * wind)
        fist.position.set(i ? 0.54 : -0.54, 0.24 + 0.82 * raise, 0.37 + 0.21 * slam)
        const arm = e.arms[i]
        const dy = fist.position.y - 0.4
        const dz = fist.position.z - 0.12
        arm.position.set(i ? 0.52 : -0.52, 0.4 + dy / 2, 0.12 + dz / 2)
        arm.rotation.x = Math.atan2(dz, dy)
        arm.scale.y = hypot(dy, dz) / 2 + 0.08
      })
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
    if (e.rock) {
      const d = distance(e, e.rock)
      if (d > e.rock.r) {
        e.x = e.rock.x + (e.x - e.rock.x) * e.rock.r / d
        e.z = e.rock.z + (e.z - e.rock.z) * e.rock.r / d
      }
    } else if (!fly) {
      for (const o of obstacles) {
        if (!o.x && !o.z) continue
        const d = distance(e, o)
        if (d < o.r + clearance && d > 0) {
          e.x = o.x + ((e.x - o.x) * (o.r + clearance)) / d
          e.z = o.z + ((e.z - o.z) * (o.r + clearance)) / d
        }
      }
    }
  }
  let reinforcement = 0
  function step(dt) {
    if (ended) return
    clock += dt
    flash = max(0, flash - dt)
    sapling.stem.rotation.z = flash * sin(clock * 42) * 0.6
    sapling.leaf.rotation.z =
      0.24 + sin(clock * 2) * 0.05 - (1 - hp / maxHp) * 1.1
    if (!wave) return
    frost?.step(dt)
    delay -= dt
    const bossFight = frost && wave === 5
    // Leave room for the team to line up ice cubes. The King also occupies a guard slot.
    const adding = bossFight && frost.boss?.hp > 0 && guards.length - 1 < players.length + 1
    const next = adding ? waves[1][reinforcement % waves[1].length] : queue[0]
    if (next && delay <= 0 && spawn(next)) {
      if (adding) reinforcement++
      else queue.shift()
      delay = bossFight ? 3 : max(0.46, 1.28 - 0.08 * (level - 1) - 0.09 * wave - 0.16 * (players.length - 1))
    }
    for (let i = guards.length - 1; i >= 0; i--) {
      const e = guards[i]
      if (e.hp) updateEnemy(e, dt)
      else {
        stopStrike(e)
        e.warning?.root.removeFromParent()
        combat.defeat(e)
        e.g.removeFromParent()
        e.ice.material.dispose()
        e.ice.geometry.dispose()
        e.pointer.remove()
        e.bar.remove()
        guards.splice(i, 1)
        if (++kills === 25) {
          kills = 0
          upgrades.grant()
        }
      }
    }
    for (let i = globs.length - 1; i >= 0; i--) {
      const { o, dx, dz, attackingTree } = globs[i],
        p = o.position
      p.x += dx * dt * globSpeed
      p.z += dz * dt * globSpeed
      globs[i].remaining -= dt * globSpeed
      p.height = p.y - 0.83
      if (!intercept(p, 0.35 + globRadius)) {
        if (attackingTree && hypot(p.x, p.z) <= 0.37 + globRadius) hurtTree()
        else if (globs[i].remaining > 0) continue
      }
      o.removeFromParent()
      globs.splice(i, 1)
    }
    updateShells(dt)
    if (!ended && players.every(p => p.downed)) finish(false)
    if (!ended && !queue.length && !guards.length && !globs.length && !shells.length) {
      if (wave === waves.length) finish(true)
      else nextWave()
    }
  }
  function drawSaplingAlert() {
    marker.set(tree.x, 0.8, tree.z).project(cam)
    const offscreen = Math.abs(marker.x) > 1 || Math.abs(marker.y) > 1
    alert.hidden = ended || !offscreen || !(clock < alertUntil ||
      guards.some(e => e.hp && e.strike?.target === tree) ||
      shells.some(s => s.tree) || globs.some(g => g.attackingTree))
    if (alert.hidden) return

    // Use game-space pixels even when the phone's portrait viewport is rotated.
    const halfW = document.body.clientWidth / 2, halfH = document.body.clientHeight / 2
    const dx = marker.x * halfW, dy = -marker.y * halfH
    const scale = min((halfW - 56) / Math.abs(dx), (halfH - 56) / Math.abs(dy))
    const x = halfW + dx * scale
    let y = max(halfH + dy * scale, $('#top').offsetHeight + 60)
    if (document.body.classList.contains('mobile')) {
      const stick = $('#stick').offsetWidth
      if (x < stick + 70 || x > 2 * halfW - 2 * stick)
        y = min(y, 2 * halfH - stick - 62)
    }
    alert.style.left = x + 'px'
    alert.style.top = y + 'px'
    bearing.setAttribute('transform', 'rotate(' +
      Math.atan2(halfH + dy - y, halfW + dx - x) * 180 / PI + ' 24 24)')
  }
  function draw() {
    drawSaplingAlert()
    frost?.draw()
    const percent = Math.round(100 * hp / maxHp)
    label.textContent = 'Sapling ' + percent + '%'
    fill.style.width = percent + '%'
    fill.style.background = flash || percent <= 25 ? '#ff7454' : '#b7dd36'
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
        Math.atan2(y * document.body.clientHeight, x * document.body.clientWidth) +
        'rad)'
    }
  }
  return {
    start,
    step,
    draw,
    revealResult() {
      if (players.every(p => p.downed)) result('Team down', level)
      else if (level < maps.length) result('Sapling saved!', level + 1)
      else result('Frostfall Ridge saved!', 1)
    },
    get finalWaveCleared() {
      return wave === waves.length && !queue.length && !guards.length
    },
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
