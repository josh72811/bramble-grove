import { frostScale, onIce } from './frost.js'
import { buildIsland, clampToIsland, fraction, level, map, orchardScale } from './island.js'
import { createDefense, showResult } from './defense.js'
import { attackRange } from './swordsman.js'
import { createHero } from './heroes.js'
import { createHud } from './hud.js'
import { classes, overlapsHeight, primaryRelease } from './classes.js'
import { createUpgrades } from './upgrades.js'
import { createCombat } from './combat.js'
import * as T from 'three'
import { RoundedBoxGeometry } from './node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js'
const $ = (s) => document.querySelector(s),
  pi = Math.PI,
  { sin, cos, hypot, abs, min, max } = Math
const params = new URLSearchParams(location.search)
const mobile = navigator.maxTouchPoints > 0 && !params.has('keyboard-test')
document.body.classList.toggle('mobile', mobile)
const mapScale = level === 3 ? frostScale : 1
const practice = params.has('practice')
let viewWidth = innerWidth, viewHeight = innerHeight, rotated = false
let seed = 55
function rand() {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}
const scene = new T.Scene(),
  cam = new T.OrthographicCamera(-10, 10, 6, -6, 0.1, 100)
const renderer = new T.WebGLRenderer({ antialias: true })
document.body.prepend(renderer.domElement)
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
renderer.setPixelRatio(min(devicePixelRatio, mobile ? 1.2 : 1.6))
const sun = new T.DirectionalLight(0xffebc5, 2.45)
sun.position.set(-9, 15, 5)
sun.castShadow = true
Object.assign(sun.shadow.camera, {
  left: -17,
  right: 17,
  top: 17,
  bottom: -17,
  near: 0.5,
  far: 45,
})
sun.shadow.mapSize.setScalar(mobile ? 1024 : 2048)
sun.shadow.normalBias = 0.026
sun.shadow.bias = -0.00024
sun.shadow.radius = 3
scene.add(sun, new T.HemisphereLight(0xfff9ef, 0xb2b4d6, 1.68))
const rim = new T.DirectionalLight(0xfffac5, 1.1)
rim.position.set(1, 4, -8)
scene.add(rim)
function group(p, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  p.add(g)
  g.position.set(x, y, z)
  return g
}
const land = group(scene),
  mats = new Map()
function mesh(p, geo, c, x, y, z) {
  if (!mats.has(c))
    mats.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.69 }))
  const o = new T.Mesh(geo, c.isMaterial ? c : mats.get(c))
  o.position.set(x, y, z)
  p.add(o)
  o.castShadow = o.receiveShadow = true
  return o
}
const sphere = new T.SphereGeometry(1, 18, 12),
  cube = new T.BoxGeometry(),
  gem = new T.OctahedronGeometry(1)
function ball(p, c, x, y, z, w, h = w, d = w) {
  const o = mesh(p, sphere, c, x, y, z)
  o.scale.set(w, h, d)
  return o
}
function box(p, c, x, y, z, w, h, d, r = 0) {
  const o = mesh(
    p,
    r ? new RoundedBoxGeometry(w, h, d, 2, r) : cube,
    c,
    x,
    y,
    z,
  )
  if (!r) o.scale.set(w, h, d)
  return o
}
const cones = new Map()
function cone(p, c, x, y, z, a, b, h, n = 12) {
  const key = [a, b, h, n].join(',')
  if (!cones.has(key)) cones.set(key, new T.CylinderGeometry(a, b, h, n))
  return mesh(p, cones.get(key), c, x, y, z)
}
const wood = 0x994925,
  bark = 0x683126,
  gold = 0xffb51e,
  ivory = 0xffefbd,
  ink = 0x281c2c,
  stone = 0xa39f89
const obstacles = [],
  steps = [],
  guards = [],
  crystals = []
function block(x, z, r) {
  obstacles.push({ x, z, r })
}
box(land, map.water, 0, practice ? -1.25 : -5, 0, 120, 0.35, 120)
for (let i = 0; i < 450; i++) {
  let x = rand() * 46 - 23,
    z = rand() * 37 - 18
  if (abs(x) < 11 && abs(z) < 8) continue
  let o = ball(
    land,
    i % 3 ? 0x71ede0 : 0xe2ffef,
    x,
    practice ? -1.07 : -4.82,
    z,
    0.1 + rand() * 0.55,
    0.009,
    0.032,
  )
  o.castShadow = false
}
if (practice) {
  box(land, 0x82f3d3, 0, -1.39, 0, 26, 0.72, 20, 0.35)
  box(land, 0xaa6436, 0, -1, 0, 25, 1.65, 19, 0.65)
  box(land, 0x629c28, 0, -0.34, 0, 25.2, 0.65, 19.2, 0.31)
  box(land, 0x87c83c, 0, -0.24, 0, 25, 0.48, 19, 0.24)
  // Curving sandy trail
  function path(x, z, w, d) {
    ball(land, 0xdab856, x, 0.001, z, w + 0.13, 0.009, d + 0.12).castShadow =
      false
    ball(land, 0xeebe70, x, 0.012, z, w, 0.009, d).castShadow = false
  }
  path(0.3, 0.15, 5.15, 3.3)
  for (let i = -18; i <= 18; i++)
    path(
      -0.4 + 2 * sin(i * 0.115) + max(0, -i - 4) * 0.39,
      i * 0.5,
      1.43 + rand() * 0.24,
      min(1.16, 9.48 - abs(i * 0.5)),
    )
  for (let i = 0; i < 270; i++) {
    let z = rand() * 18 - 9,
      x = 2 * sin(z * 0.23) - 0.4 + max(0, -z - 2) * 0.78 + (rand() - 0.5) * 2.8
    if (i % 2) {
      x = rand() * 8 - 4
      z = rand() * 4 - 2
    }
    ball(
      land,
      i % 3 ? 0xe2b55d : 0xffdf95,
      x,
      0.022,
      z,
      0.04 + rand() * 0.11,
      0.009,
      0.045,
    ).castShadow = false
  }
}
const trees = []
function tree(x, z, s) {
  block(x, z, 0.56 * s)
  let g = group(scene, x, 0, z)
  g.scale.setScalar(s)
  trees.push({ g, x, z, s })
  cone(g, bark, 0, 1, 0, 0.31, 0.55, 2.35)
  for (let a = 0; a < 6; a++) {
    let t = group(g)
    t.rotation.y = a * 1.047
    ball(t, wood, 0, 0.22, 0.39, 0.21, 0.2, 0.45).rotation.x = 0.36
  }
  if (level === 3) {
    for (let i = 0; i < 3; i++) {
      const radius = 1.55 - i * 0.34
      cone(g, 0x18566a, 0, 1.9 + i * 0.94, 0, 0, radius, 2.45, 9)
      cone(g, 0xe3f7ff, 0, 2.18 + i * 0.94, 0, 0, radius * 0.89, 2.24, 9)
    }
    return
  }
  let palette =
    rand() < 0.48
      ? [0x11704a, 0x249344, 0x65bd36]
      : [0x095f52, 0x10895b, 0x35ad57]
  if (level === 2) palette = rand() < 0.5
    ? [0xb43321, 0xe45d1c, 0xff9c24] : [0xd6741d, 0xffaf17, 0xffdf5c]
  for (let j = 0; j < 3; j++) {
    let r = 1.49 - j * 0.31
    ball(g, palette[j], 0, 2.02 + j * 0.74, 0, r, 0.91, r)
    for (let i = 0; i < 8; i++) {
      let a = (i * pi) / 4 + j
      ball(
        g,
        palette[j],
        cos(a) * r * 0.67,
        1.88 + j * 0.74 + rand() * 0.18,
        sin(a) * r * 0.67,
        r * 0.48,
        0.62,
        r * 0.48,
      )
    }
  }
}
function rock(x, z, s) {
  const r = s * 0.79, h = s * 0.92
  steps.push({ x, z, r, h })
  const stone = rand() < 0.5 ? 0x899696 : 0x768985
  const angle = rand() * 6
  const cap = level === 3 ? 0xf5fcff : level === 2 ? 0xe99b25 : 0x73b533
  cone(land, stone, x, h * 0.34, z, s, r, h * 0.68, 9).rotation.y = angle
  cone(land, 0xa1aaa0, x, h * 0.84, z, r, s, h * 0.32, 9).rotation.y = angle
  cone(land, cap, x, h, z, r, r * 1.08, 0.08, 9).rotation.y = angle
}
if (practice) {
  for (let i = -11; i <= 11; i += 2.2)
    if (abs(i - 2) > 2.4) tree(i, -8 + rand(), 0.85 + rand() * 0.47)
  for (let k of [-1, 1]) {
    for (let z = -5; z <= 8; z += 2.6)
      tree(k * (10.6 + rand()), z, 0.74 + rand() * 0.47)
    for (let i = 0; i < 10; i++)
      rock(k * (8.9 + rand()), rand() * 16 - 8, 0.48 + rand() * 0.56)
    for (let i = 0; i < 4; i++) rock(k * (6.7 + i), 8.65, 0.8 + rand() * 0.55)
  }
}
function fence(x, z, n, angle) {
  const g = group(land, x, 0, z)
  g.rotation.y = angle
  for (let i = 0; i <= n; i++) {
    const t = i * 1.35
    box(g, wood, t, 0.48, 0, 0.24, 1.04, 0.26, 0.045)
    cone(g, 0xffcb79, t, 1.04, 0, 0, 0.18, 0.2, 4).rotation.y = pi / 4
    block(x + t * cos(angle), z - t * sin(angle), 0.18)
    if (i < n) {
      for (let y of [0.32, 0.74])
        box(g, 0xc67a39, t + 0.67, y, 0, 1.42, 0.18, 0.14, 0.03)
      block(x + (t + 0.67) * cos(angle), z - (t + 0.67) * sin(angle), 0.43)
    }
  }
}
if (practice) {
  fence(-8, -4.6, 4, 0.16)
  fence(5, -5.3, 3, -0.21)
  fence(4, 6.3, 4, -0.14)
  fence(-9, 5.6, 3, -0.23)
}
const platforms = !practice
  ? []
  : [
      [-5.3, 1.5, 0.62, 1.04],
      [-6.65, -0.55, 1.26, 1.06],
      [-5.05, -2.55, 1.95, 1.15],
    ]
const sapling = practice
  ? null
  : buildIsland({
      land,
      scene,
      group,
      ball,
      cone,
      mesh,
      tree,
      rock,
      block,
      wood,
      bark,
    })
for (let i = 0; i < (practice ? 530 : 300); i++) {
  let x = (level === 2 ? 8 : 0) + (rand() - 0.5) * (practice ? 22 : 28 * mapScale),
    z = (rand() - 0.5) * (practice ? 18 : 21 * mapScale)
  if (
    practice
      ? abs(x + 0.4 - 2 * sin(z * 0.23) - max(0, -z - 2) * 0.78) < 1.85 ||
        hypot(x, z * 1.45) < 5.4
      : fraction(x, z) > 0.965 ||
        hypot(x, z) < 1.4 ||
        (i % 17 === 0 && fraction(x, z) < 0.72)
  )
    continue
  if (
    (level === 3 && onIce(x,z)) ||
    steps.some(o => hypot(x - o.x, z - o.z) < o.r + 0.26) ||
    platforms.some(([u, v, h, r]) => hypot(x - u, z - v) < r + 0.26) ||
    obstacles.some((o) => hypot(x - o.x, z - o.z) < o.r + 0.23)
  )
    continue
  let g = group(land, x, 0, z)
  if (i % 7 === 0) {
    let c = [0xfffaf1, 0xffb300, 0xff7194][i % 3]
    for (let j = 0; j < 5; j++)
      ball(
        g,
        c,
        0.088 * cos(j * 1.257),
        0.21,
        0.088 * sin(j * 1.257),
        0.08,
        0.06,
        0.08,
      )
    ball(g, gold, 0, 0.25, 0, 0.065)
  } else if (i % 17 === 0) {
    cone(g, ivory, 0, 0.18, 0, 0.085, 0.14, 0.36)
    ball(g, 0xf34221, 0, 0.36, 0, 0.28, 0.21, 0.28)
    ball(g, ivory, 0.08, 0.54, 0.03, 0.07, 0.03, 0.07)
  } else {
    for (let j = -1; j <= 1; j++) {
      let blade = cone(
        g,
        level === 3 ? (i % 2 ? 0x66aacb : 0xe7ffff)
          : level === 2 ? (i % 2 ? 0xc56628 : 0xf6d055)
          : i % 2 ? 0x5da72b : 0xb7dd36,
        j * 0.095,
        0.095,
        0,
        0,
        0.065,
        1,
        4,
      )
      blade.scale.y = 0.17 + rand() * 0.23
      blade.rotation.z = -j * 0.45
    }
  }
}
if (practice) {
  // Ruined gate
  for (let k of [-1, 1]) {
    let x = 1.6 + k * 1.58
    block(x, -7, 0.56)
    for (let i = 0; i < 5; i++)
      box(
        land,
        i % 2 ? stone : 0xbab59b,
        x,
        0.35 + i * 0.68,
        -7,
        i === 0 ? 1.35 : 1,
        0.67,
        1.12,
        0.08,
      )
    for (let y of [1, 3.24])
      box(land, 0x757e72, x, y, -7, 1.25, 0.21, 1.31, 0.04)
    ball(land, 0x78ae29, x, 3.65, -7, 0.76, 0.31, 0.72)
    box(land, 0x138387, x, 2.24, -6.39, 0.67, 1.32, 0.06)
    mesh(land, gem, gold, x, 2.26, -6.32).scale.set(0.24, 0.42, 0.09)
  }
  box(land, stone, 1.6, 3.59, -7, 3.2, 0.72, 1, 0.09)
  box(land, 0x89bc39, 1.6, 4, -7, 3.7, 0.23, 1.23, 0.11)
  for (let [x, z, h, r] of platforms) {
    steps.push({ x, z, h, r })
    cone(land, 0x777f74, x, h / 2, z, r * 0.95, r, h, 8)
    cone(land, 0xc1bfa5, x, h - 0.17, z, r * 1.04, r, 0.32, 8)
    cone(land, 0xafd839, x, h, z, r, r * 1.04, 0.09, 8)
  }
  for (let [x, z] of [
    [3.55, 0.6],
    [6, -2.15],
    [6.75, 2.55],
  ]) {
    block(x, z, 0.38)
    cone(land, bark, x, 0.13, z, 0.47, 0.58, 0.26)
    let g = group(scene, x, 0.2, z)
    g.rotation.y = -0.65
    cone(g, wood, 0, 0.7, 0, 0.12, 0.16, 1.45)
    box(g, wood, 0, 0.97, 0, 1.74, 0.13, 0.14, 0.05)
    const center = ball(g, 0xe99736, 0, 0.88, 0, 0.48, 0.52, 0.36)
    for (let j = 0; j < 3; j++)
      cone(
        g,
        j === 1 ? ivory : 0xc62c16,
        0,
        0.91,
        0.32 + j * 0.042,
        0.34 - j * 0.115,
        0.34 - j * 0.115,
        0.065,
        24,
      ).rotation.x = pi / 2
    ball(g, 0xf2b953, 0, 1.54, 0, 0.43, 0.37, 0.39)
    for (let k of [-1, 1]) ball(g, ink, k * 0.15, 1.55, 0.36, 0.044, 0.09, 0.04)
    cone(g, 0xba5926, 0, 1.81, 0, 0.47, 0.6, 0.13)
    cone(g, 0xea922a, 0, 1.97, 0, 0.09, 0.43, 0.32)
    guards.push({ x, z, g, center, hit: 0 })
  }
  for (let [x, z, y = 0] of [
    [-2.2, 3.6],
    [-5.3, 1.5, 0.62],
    [-6.65, -0.55, 1.26],
    [-5.05, -2.55, 1.95],
    [1.6, -5],
    [4.2, -2.9],
    [6, 4.25],
    [-2.7, 7],
  ]) {
    const o = mesh(scene, gem, gold, x, y + 0.8, z)
    o.scale.set(0.26, 0.43, 0.26)
    o.material.emissive.setHex(0xad5400)
    crystals.push({ o, x, z, y })
  }
}
// Soft contact shadows under scenery
const tex = document.createElement('canvas')
tex.width = tex.height = 64
const ctx = tex.getContext('2d'),
  grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
grad.addColorStop(0, 'rgba(255,255,255,.62)')
grad.addColorStop(0.52, 'rgba(255,255,255,.36)')
grad.addColorStop(1, 'rgba(255,255,255,0)')
ctx.fillStyle = grad
ctx.fillRect(0, 0, 64, 64)
const shadeMat = new T.MeshBasicMaterial({
  map: new T.CanvasTexture(tex),
  color: 0x353516,
  transparent: true,
  depthWrite: false,
})
const plane = new T.PlaneGeometry(2, 2)
for (const o of [...obstacles, ...steps]) {
  const size = o.r * 1.55 + 0.27
  const shade = mesh(land, plane, shadeMat, o.x, 0.034, o.z)
  shade.scale.set(size, size, 1)
  shade.rotation.x = -pi / 2
  shade.castShadow = false
}
// Instance repeated scenery
function instanceScenery(land) {
  const batches = new Map()
  land.updateMatrixWorld()
  const inv = land.matrixWorld.clone().invert()
  land.traverse((o) => {
    if (!o.isMesh) return
    const key = o.geometry.uuid + o.material.uuid + o.castShadow
    if (!batches.has(key)) batches.set(key, [])
    batches.get(key).push(o)
  })
  for (let list of batches.values()) {
    let o = list[0]
    if (list.length < 2) continue
    let batch = new T.InstancedMesh(o.geometry, o.material, list.length)
    batch.castShadow = o.castShadow
    batch.receiveShadow = true
    list.forEach((m, i) => {
      batch.setMatrixAt(i, m.matrixWorld.clone().premultiply(inv))
      m.removeFromParent()
    })
    land.add(batch)
  }
}
instanceScenery(land)
for (const t of trees) instanceScenery(t.g)
const players = [],
  colors = [0xf54322, 0x1788ff, 0x9642ea, 0x18b88d]
const keyboardTest = params.has('keyboard-test')
const layouts = keyboardTest
  ? [
      null,
      {
        up: 'KeyW',
        left: 'KeyA',
        down: 'KeyS',
        right: 'KeyD',
        attack: 'KeyE',
        jump: 'KeyF',
        guard: 'KeyR',
        special: 'KeyQ',
        ultimate: 'Digit2',
        picker: 'KeyC',
      },
      {
        up: 'KeyU',
        left: 'KeyH',
        down: 'KeyJ',
        right: 'KeyK',
        attack: 'KeyI',
        jump: 'KeyL',
        guard: 'KeyO',
        special: 'KeyY',
        ultimate: 'Digit7',
        picker: 'KeyN',
      },
    ]
  : [
      {
        up: 'KeyW',
        left: 'KeyA',
        down: 'KeyS',
        right: 'KeyD',
        attack: 'KeyJ',
        jump: 'Space',
        guard: 'KeyK',
        special: 'KeyL',
        ultimate: 'Semicolon',
        picker: 'KeyC',
      },
    ]
const arrows = {
  ArrowUp: 'up',
  ArrowLeft: 'left',
  ArrowDown: 'down',
  ArrowRight: 'right',
}
function guardSector(root) {
  const { radius, halfAngle } = classes.swordsman.guard
  const sector = group(root)
  sector.visible = false
  sector.position.y = 0.045
  sector.rotation.x = pi / 2
  for (const [inner, color, opacity] of [[0, 0x00bbdf, 0.33], [radius - 0.055, 0x7bffff, 1]]) {
    const arc = new T.RingGeometry(inner, radius, 32, 1, pi / 2 - halfAngle, 2 * halfAngle)
    const mat = new T.MeshBasicMaterial({
      color, opacity, transparent: true, side: T.DoubleSide, depthWrite: false, depthTest: opacity < 1,
    })
    sector.add(new T.Mesh(arc, mat))
  }
  return sector
}
function spawn(id) {
  const i = players.length,
    c = colors[i],
    root = group(scene),
    model = group(root),
    pose = createHero(model, c)
  const [startX, startZ] = (
    practice
      ? [
          [-1, 1.1],
          [1.25, 1.1],
          [-1.1, -1.45],
          [1.25, -1.45],
        ]
      : level === 2 ? [
          [1.1, 0.7],
          [2.4, 0.7],
          [1.1, -0.8],
          [2.4, -0.8],
        ] : [
          [-2.6, 1.35],
          [2.6, 1.35],
          [-1.45, -2.65],
          [1.45, -2.65],
        ]
  )[i]
  const shadow = ball(
    scene,
    new T.MeshBasicMaterial({
      color: 0x392317,
      transparent: true,
      opacity: 0.27,
    }),
    0,
    0.05,
    0,
    0.5,
    0.008,
    0.34,
  )
  shadow.castShadow = false
  const label = document.createElement('div')
  label.className = 'marker'
  label.textContent = 'P' + (i + 1)
  label.style.setProperty('--c', '#' + c.toString(16))
  document.body.append(label)
  players.push({
    id,
    keyboard: layouts[i],
    kind: 'swordsman',
    models: new Map([['swordsman', { model, pose }]]),
    cooldowns: {},
    recoveryTime: 0,
    upgrades: { attack: 0, defense: 0, agility: 0, pending: 0 },
    color: c,
    energy: classes.swordsman.resource.max,
    hp: classes.swordsman.hp,
    maxHp: classes.swordsman.hp,
    startX,
    startZ,
    reviveProgress: 0,
    specialCD: 0,
    ultimateCD: 0,
    downed: false,
    invulnerable: 0,
    shake: 0,
    cast: null,
    root,
    pose,
    shadow,
    label,
    x: startX,
    z: startZ,
    y: 0,
    vx: 0,
    vz: 0,
    vy: 0,
    angle: 0.55,
    phase: 0,
    ground: true,
    coyote: 0.1,
    jump: 0,
    attack: 0,
    reaction: 0,
    shieldImpact: false,
    sector: guardSector(root),
    blocking: false,
    brace: 0,
    buffer: 0,
    combo: 0,
    chain: 0,
    prevA: false,
    prevX: false,
  })
}
spawn(null)
if (keyboardTest) {
  spawn(null)
  spawn(null)
  const table = $('.controls')
  table.rows[0].cells[1].textContent = 'P1 Xbox'
  const labels = ['P2', 'P3']
  for (const layout of layouts.slice(1)) {
    const label = (action) => layout[action].replace(/^(Key|Digit)/, '')
    const values = [
      labels.shift(),
      ['up', 'left', 'down', 'right'].map(label).join(' '),
      label('attack') + ' / ' + label('jump'),
      label('guard'),
      label('special'),
      label('ultimate'),
      label('picker'),
      'Esc',
    ]
    for (const [i, row] of Array.from(table.rows).entries()) {
      const cell = row.cells[1].cloneNode(false)
      cell.textContent = values[i]
      row.append(cell)
    }
  }
  for (const row of table.rows) row.deleteCell(2)
  $('#keyboard-test').href = practice ? '?practice' : '?level=' + level
  $('#keyboard-test').textContent = 'Restart with standard controls'
}
if (!keyboardTest && practice)
  $('#keyboard-test').href = '?practice&keyboard-test'
$('#switch-map').href = practice
  ? keyboardTest
    ? '?keyboard-test'
    : './'
  : keyboardTest
    ? '?practice&keyboard-test'
    : '?practice'
$('#switch-map').textContent = practice
  ? 'Defend the Elder Sapling'
  : 'Training grounds'
const combat = createCombat(scene, guards, tone, burst, floor)
const upgrades = createUpgrades(scene, players, constrainPosition, floor, tone, burst)
const hud = createHud(players, colors, setClass)
function setClass(p, kind) {
  if (!classes[kind] || p.kind === kind) return
  combat.stopRevive(p)
  combat.endCast(p)
  combat.cancelDraw(p)
  combat.endRapid(p)
  p.cooldowns[p.kind] = {
    energy: p.energy,
    savedAt: p.recoveryTime,
    special: p.recoveryTime + p.specialCD,
    ultimate: p.recoveryTime + p.ultimateCD,
  }
  p.models.get(p.kind).model.removeFromParent()
  if (!p.models.has(kind)) {
    const model = new T.Group()
    p.models.set(kind, { model, pose: createHero(model, p.color, kind) })
  }
  const { model, pose } = p.models.get(kind)
  p.root.add(model)
  const { resource } = classes[kind]
  const maxHp = classes[kind].hp + 4 * p.upgrades.defense
  const saved = p.cooldowns[kind]
  p.sector.visible = false
  Object.assign(p, {
    blocking: false,
    brace: 0,
    kind,
    pose,
    evade: null,
    stickAim: false,
    wizardAim: null,
    stickConsumed: false,
    bowTrigger: false,
    aimHold: 0,
    energy: resource && saved
      ? min(resource.max, saved.energy + (p.recoveryTime - saved.savedAt) * resource.regen)
      : resource?.max,
    hp: p.hp ? max(1, Math.round((p.hp / p.maxHp) * maxHp)) : 0,
    maxHp,
    specialCD: max(0, (p.cooldowns[kind]?.special || 0) - p.recoveryTime),
    ultimateCD: max(0, (p.cooldowns[kind]?.ultimate || 0) - p.recoveryTime),
    attack: 0,
    jump: 0,
    combo: 0,
    chain: 0,
    buffer: 0,
    queued: null,
  })
}
let keyboardActive = false
const keys = new Set(),
  menus = new Set(),
  dialog = $('#pause-menu')
let sound,
  time = 0,
  count = 0
const finishDuration = 1.25
let finishTime = 0
let practiceEnded = false
if (!practice && sessionStorage.getItem('groveParty')) {
  const party = JSON.parse(sessionStorage.getItem('groveParty'))
  sessionStorage.removeItem('groveParty')
  for (const [i, member] of party.entries()) {
    if (!players[i]) spawn(member.id)
    players[i].id = member.id
    setClass(players[i], member.kind)
    if (member.upgrades) {
      players[i].upgrades = member.upgrades
      players[i].maxHp += 4 * member.upgrades.defense
      players[i].hp = players[i].maxHp
    }
  }
}
const gameEnded = () => practiceEnded || defense?.ended
const defense = practice
  ? null
  : createDefense({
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
      obstacles: [...obstacles, ...steps],
      steps,
      floor,
      keyboardTest,
      upgrades,
    })
function tone(freq, length, volume = 0.045, end = freq * 1.5, swell = false) {
  if (!sound || sound.state !== 'running') return
  const o = sound.createOscillator(),
    v = sound.createGain(),
    t = sound.currentTime
  o.type = 'triangle'
  o.frequency.value = freq
  o.frequency.exponentialRampToValueAtTime(end, t + length)
  v.gain.value = swell ? 0.001 : volume
  if (swell) v.gain.linearRampToValueAtTime(volume, t + length * 0.88)
  v.gain.exponentialRampToValueAtTime(0.0001, t + length)
  o.connect(v)
  v.connect(sound.destination)
  o.start()
  o.stop(t + length)
  if (swell) return () => {
    const now = sound.currentTime
    if (now >= t + length) return
    v.gain.cancelAndHoldAtTime(now)
    v.gain.linearRampToValueAtTime(0, now + 0.014)
    o.stop(now + 0.015)
  }
}
function recoverAudio() {
  if (!sound || document.hidden || !document.hasFocus()) return
  if (sound.state === 'suspended' || sound.state === 'interrupted') {
    // Browser policy may require the next click or keypress to unlock audio.
    sound.resume().catch(() => {})
  }
}
function audio() {
  if (!sound || sound.state === 'closed') {
    sound = new AudioContext()
    sound.onstatechange = recoverAudio
  }
  recoverAudio()
}
// Reuse the ordinary player input and cooldowns for touch.
const touch = { x: 0, z: 0, held: new Set() }
if (mobile) {
  document.addEventListener('dblclick', event => event.preventDefault())
  const panel = document.createElement('div')
  panel.id = 'touch'
  panel.innerHTML = '<div id="stick"><i></i></div>' +
    ['attack','guard','jump','special','ultimate'].map(a =>
      '<button data-action="'+a+'">'+a+'</button>').join('')
  document.body.append(panel)
  const stick = $('#stick')
  const owners = new Map()
  function steer(e) {
    if (owners.get(stick) !== e.pointerId) return
    const rect = stick.getBoundingClientRect()
    const dx = e.clientX - rect.left - rect.width/2
    const dy = e.clientY - rect.top - rect.height/2
    const r = rect.width * 0.34
    const scale = max(r, hypot(dx,dy))
    touch.x = (rotated ? dy : dx) / scale
    touch.z = (rotated ? -dx : dy) / scale
    stick.firstChild.style.transform = 'translate('+touch.x*r+'px,'+touch.z*r+'px)'
  }
  function release(el) {
    owners.delete(el)
    el.classList.remove('held')
    if (el === stick) {
      touch.x = touch.z = 0
      stick.firstChild.style.transform = ''
    } else touch.held.delete(el.dataset.action)
  }
  function resetTouch() {
    for (const el of owners.keys()) release(el)
  }
  for (const el of panel.children) {
    el.onpointerdown = e => {
      e.preventDefault()
      if (owners.has(el)) return
      el.setPointerCapture(e.pointerId)
      owners.set(el,e.pointerId)
      el.classList.add('held')
      if (el === stick) return steer(e)
      const action = el.dataset.action
      touch.held.add(action)
      if (action === 'special' || action === 'ultimate') players[0].queued = action
    }
    el.onlostpointercapture = el.onpointerup = el.onpointercancel = e => {
      if (owners.get(el) === e.pointerId) release(el)
    }
  }
  stick.onpointermove = steer
  panel.oncontextmenu = e => e.preventDefault()
  window.addEventListener('blur', resetTouch)
  window.addEventListener('resize', resetTouch)
  document.addEventListener('visibilitychange', resetTouch)
  document.addEventListener('pointerdown', e => {
    if (!panel.contains(e.target)) resetTouch()
  }, true)
  $('.stick-help').textContent = 'Drag the left stick to move. Tap your hero panel to change class. Hold Attack to draw a bow or collect an upgrade.'
  if (defense?.ready) $('#wave > button').textContent = 'Start defense'
}
function pause() {
  players.forEach(combat.cancelDraw)
  keys.clear()
  if (dialog.open) {
    if (document.hidden || !document.hasFocus()) return
    dialog.close()
    audio()
  } else dialog.showModal()
}
$('#pause').onclick = pause
$('#resume').onclick = pause
$('#reset').onclick = () => location.reload()
dialog.oncancel = (e) => {
  e.preventDefault()
  pause()
}
let cheatCount = 0, lastNine = -Infinity
window.onkeydown = (e) => {
  if (e.repeat) return
  if (gameEnded()) {
    if (finishTime >= finishDuration && e.code === 'Enter') $('#wave button')?.click()
    return
  }
  audio()
  if (hud.picking) {
    if (
      [
        'ArrowLeft',
        'KeyA',
        'ArrowRight',
        'KeyD',
        'Enter',
        'Space',
        'Escape',
        'KeyC',
      ].includes(e.code)
    ) {
      e.preventDefault()
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') hud.step(-1)
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') hud.step(1)
      else if (e.code === 'Enter' || e.code === 'Space') hud.confirm()
      else hud.cancel()
    }
    return
  }
  if (!dialog.open && !e.ctrlKey && !e.altKey && !e.metaKey) {
    if (e.key === '9') {
      cheatCount = e.timeStamp - lastNine < 1200 ? cheatCount + 1 : 1
      lastNine = e.timeStamp
      if (cheatCount === 3) {
        cheatCount = 0
        upgrades.grant()
      }
      return
    }
    cheatCount = 0
    if (e.code === 'Enter' && defense?.ready) {
      e.preventDefault()
      defense.start()
      return
    }
    for (const [index, player] of players.entries()) {
      const layout = player.keyboard
      if (!layout) continue
      const action =
        (!keyboardTest && arrows[e.code]) ||
        Object.keys(layout).find((name) => layout[name] === e.code)
      if (!action) continue
      e.preventDefault()
      if (action === 'picker') {
        keys.clear()
        hud.open(index)
      } else if (action === 'special' || action === 'ultimate') {
        keys.add(e.code)
        player.queued = action
      } else {
        keys.add(e.code)
        if (!keyboardTest) keyboardActive = true
      }
      return
    }
  }
  if (e.code === 'Escape') {
    e.preventDefault()
    pause()
  }
}
window.onkeyup = (e) => keys.delete(e.code)
function onBackground() {
  keys.clear()
  if (!dialog.open && !hud.picking) pause()
}
window.onblur = onBackground
window.addEventListener('focus', recoverAudio)
window.addEventListener('pageshow', recoverAudio)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) onBackground()
  else recoverAudio()
})
window.onpointerdown = audio
function pressed(p, i) {
  return !!p?.buttons[i]?.pressed
}
const selectionInputs = new Map()
function pads() {
  const all = Array.from(navigator.getGamepads?.() || []).filter(Boolean)
  for (const index of menus)
    if (!all.some((g) => g.index === index)) menus.delete(index)
  for (const index of selectionInputs.keys())
    if (!all.some((g) => g.index === index)) selectionInputs.delete(index)
  for (const p of players) if (!all.some((g) => g.index === p.id)) p.id = null
  for (const g of all) {
    if (!sound && g.buttons.some((button) => button?.pressed)) audio()
    const menu = pressed(g, 9) && !menus.has(g.index)
    if (pressed(g, 9)) menus.add(g.index)
    else menus.delete(g.index)
    const last = selectionInputs.get(g.index) || {}
    const input = {
      view: pressed(g, 8),
      left: pressed(g, 14) || g.axes[0] < -0.6,
      right: pressed(g, 15) || g.axes[0] > 0.6,
      ok: pressed(g, 0),
      back: pressed(g, 1),
    }
    selectionInputs.set(g.index, input)
    if (hud.picking) {
      const p = players[hud.playerIndex]
      if (p.id === g.index) {
        p.prevDefend = input.back
        if (input.left && !last.left) hud.step(-1)
        if (input.right && !last.right) hud.step(1)
        if (input.ok && !last.ok) {
          p.prevA = true
          hud.confirm()
        } else if ((input.back && !last.back) || (input.view && !last.view))
          hud.cancel()
      }
      continue
    }
    if (gameEnded()) {
      if (finishTime >= finishDuration && input.ok && !last.ok && players[0].id === g.index) $('#wave button')?.click()
      continue
    }
    if (players[0].id === g.index && menu) pause()
    if (!players.some((p) => p.id === g.index)) {
      const empty = players.find(
        (p) =>
          p.id === null &&
          !(keyboardTest && p.keyboard) &&
          (!menu || p !== players[0] || !keyboardActive),
      )
      if (
        empty &&
        (menu ||
          (empty === players[0] &&
            (!keyboardActive ||
              pressed(g, 0) ||
              pressed(g, 1) ||
              pressed(g, 2) ||
              pressed(g, 3) ||
              pressed(g, 8) ||
              pressed(g, 4) ||
              pressed(g, 5) ||
              (empty.kind === 'archer' && hypot(g.axes[2] || 0, g.axes[3] || 0) > 0.34) ||
              hypot(...g.axes.slice(0, 2)) > 0.2)))
      )
        empty.id = g.index
      else if (menu && players.length < 4 && !dialog.open) spawn(g.index)
    }
    const playerIndex = players.findIndex((p) => p.id === g.index)
    if (
      playerIndex === 0 &&
      input.ok &&
      !last.ok &&
      !dialog.open &&
      defense?.ready
    ) {
      defense.start()
      players[0].prevA = true
    }
    if (input.view && !last.view && playerIndex >= 0 && !dialog.open)
      hud.open(playerIndex)
  }
  $('#status').textContent =
    all.length + ' gamepad(s) connected · ' + players.length + ' player(s)'
  $('#join').textContent = players.length === 4 ? '4 players' : 'Join'
  return all
}
const sparks = []
function burst(x, y, z, c) {
  for (let i = 0; i < 12; i++) {
    const o = mesh(scene, gem, c, x, y, z)
    o.scale.setScalar(0.08)
    sparks.push({
      o,
      v: new T.Vector3(rand() * 6 - 3, rand() * 5, rand() * 6 - 3),
      life: 0.34,
    })
  }
}
function floor(x, z) {
  let height = 0.03
  for (let s of steps)
    if (hypot(x - s.x, z - s.z) < s.r + 0.09) height = max(height, s.h + 0.04)
  return height
}
// The closest straw guard doubles as a repeating archery trainer.
const archer = guards[0] ?? { g: new T.Group() }
const bow = group(archer.g, 0, 0.91, 0.54)
const bowCurve = new T.CatmullRomCurve3([
  new T.Vector3(-0.86, 0, -0.28),
  new T.Vector3(-0.47, 0, 0.05),
  new T.Vector3(0, 0, 0.14),
  new T.Vector3(0.47, 0, 0.05),
  new T.Vector3(0.86, 0, -0.28),
])
mesh(bow, new T.TubeGeometry(bowCurve, 24, 0.055, 8), bark, 0, 0, 0)
for (const s of [-1, 1]) {
  ball(bow, gold, s * 0.86, 0, -0.28, 0.081)
  box(bow, ivory, s * 0.43, 0, -0.28, 0.87, 0.021, 0.021)
}
box(bow, gold, 0, 0, 0.14, 0.29, 0.14, 0.14, 0.035)
const arrow = group(scene)
box(arrow, bark, 0, 0, -0.42, 0.058, 0.058, 0.66)
cone(arrow, 0xc8eeff, 0, 0, -0.12, 0, 0.12, 0.28, 5).rotation.x = pi / 2
for (const s of [-1, 1])
  box(arrow, 0xff4421, s * 0.053, 0, -0.69, 0.08, 0.068, 0.22).rotation.y =
    -s * 0.4
arrow.visible = false
const warning = new T.MeshBasicMaterial({
  color: 0xff522b,
  transparent: true,
  opacity: 0.72,
  depthWrite: false,
})
const aimLine = box(scene, warning, 0, 0.06, 0, 0.064, 0.018, 1)
aimLine.castShadow = aimLine.visible = false
const shot = { delay: 2.4, remaining: 0, dx: 0, dz: 0 }

function updateArchery(dt) {
  if (shot.remaining > 0) {
    const travel = dt * 6.4
    const tip = arrow.position
    tip.x += shot.dx * travel
    tip.z += shot.dz * travel
    shot.remaining -= travel
    if (
      floor(tip.x, tip.z) > tip.y ||
      guards
        .slice(1)
        .some(
          (g) =>
            g.hp &&
            g.altitude < tip.y &&
            hypot(tip.x - g.x, tip.z - g.z) < 0.45,
        )
    )
      shot.remaining = 0
    else
      for (const p of players) {
        if (p.evade || p.downed || p.invulnerable > 0 || p.y > tip.y) continue
        const dx = tip.x - p.x,
          dz = tip.z - p.z
        const distance = hypot(dx, dz)
        if (!combat.block(p, tip, true)) {
          if (distance > 0.43) continue
          combat.hurt(p, 1)
        }
        shot.remaining = 0
        break
      }
    if (shot.remaining <= 0) arrow.visible = false
    return
  }
  let distance = 9,
    target
  for (const p of players) {
    const d = hypot(p.x - archer.x, p.z - archer.z)
    if (!p.downed && d < distance) {
      distance = d
      target = p
    }
  }
  aimLine.visible = false
  if (
    !target ||
    !archer.hp ||
    archer.stun ||
    archer.freeze ||
    archer.altitude ||
    archer.rise
  ) {
    shot.delay = 1.35
    return
  }
  shot.delay -= dt
  // Lock the direction before release so players can sidestep the shot.
  if (shot.delay > 0.42) {
    shot.dx = (target.x - archer.x) / distance
    shot.dz = (target.z - archer.z) / distance
    archer.g.rotation.y = Math.atan2(shot.dx, shot.dz)
  }
  if (shot.delay > 0.85) return
  if (shot.delay > 0) {
    aimLine.visible = true
    aimLine.rotation.y = archer.g.rotation.y
    aimLine.scale.z = distance
    aimLine.position.set(
      archer.x + (shot.dx * distance) / 2,
      0.06,
      archer.z + (shot.dz * distance) / 2,
    )
    warning.opacity = 0.45 + 0.45 * sin(shot.delay * 21) ** 2
    return
  }
  arrow.position.set(archer.x + shot.dx * 0.67, 1.11, archer.z + shot.dz * 0.67)
  arrow.rotation.y = archer.g.rotation.y
  arrow.visible = true
  shot.remaining = 9
  shot.delay = 1.85
  tone(670, 0.11, 0.04, 200)
}
function constrainPosition(p) {
  for (const obj of [...obstacles, ...steps]) {
    if (obj.h && p.y >= obj.h - 0.04) continue
    let u = p.x - obj.x,
      v = p.z - obj.z,
      d = hypot(u, v),
      r = obj.r + (obj.h ? 0.19 : 0.34)
    if (d < r && d > 0) {
      p.x += u * (r / d - 1)
      p.z += v * (r / d - 1)
    }
  }
  constrainToMap(p)
}
function constrainToMap(p) {
  if (practice) {
    p.x = min(12, max(-12, p.x))
    p.z = min(9, max(-9, p.z))
  } else {
    clampToIsland(p, 0.953)
  }
}

// Remember the direction at the player's deliberate stick extension. Returning
// toward center (including spring rebound) must not steer a shot or guide.
function rememberStickAim(aim, tilt, heading) {
  aim.peakTilt = Math.max(aim.peakTilt ?? 0, Math.min(1, tilt))
  if (tilt >= aim.peakTilt * 0.85) aim.heading = heading
  return aim.heading
}

// Sample the entire blink path in one simulation tick.
function advanceEvade(p, spec, dt) {
  const action = p.evade
  const before = action.progress
  if (spec.stun && before === 0) combat.dashContact(p, spec)
  action.progress = min(1, before + dt / spec.duration)
  const travel = spec.instant
    ? (before === 0 ? spec.distance : 0)
    // Push off quickly, then brake as the leading foot plants.
    : spec.distance * (action.progress - before) * (1.4 - 0.4 * (action.progress + before))
  const steps = Math.ceil(travel / 0.15)
  for (let i = 0; i < steps; i++) {
    p.x += sin(p.angle) * travel / steps
    p.z += cos(p.angle) * travel / steps
    constrainPosition(p)
    if (spec.stun) combat.dashContact(p, spec)
  }
  if (spec.instant && before === 0) burst(p.x, p.y + 1, p.z, 0x79edff)
  if (action.progress >= 1) p.evade = null
}

function reviveTarget(p) {
  if (!p.ground || p.evade || p.cast || p.attack > 0) return
  let closest, range = 1.5
  for (const ally of players) {
    if (!ally.downed || (ally.reviver && ally.reviver !== p)) continue
    const distance = hypot(ally.x - p.x, ally.y - p.y, ally.z - p.z)
    if (ally === p.reviving && distance <= 1.5) return ally
    if (distance > range) continue
    closest = ally
    range = distance
  }
  return closest
}

function move(p, g, dt, renderPose = true) {
  p.pickup = null
  combat.updateHero(p, dt)
  if (p.downed) {
    if (renderPose) p.pose(p, 0, 0, false, 0)
    p.queued = null
    return
  }
  const kit = classes[p.kind]
  const key = (action, arrow) =>
    (p === players[0] && touch.held.has(action)) || (!!p.keyboard &&
    (keys.has(p.keyboard[action]) ||
      (!keyboardTest && !!arrow && keys.has(arrow))))
  const steering = p === players[0] && (touch.x || touch.z)
  let x = steering ? touch.x : g?.axes[0] || 0,
    z = steering ? touch.z : g?.axes[1] || 0,
    l = hypot(x, z)
  let power = min(1, max(0, (l - 0.15) / 0.83))
  let keyboardMove = false
  if (p.keyboard) {
    let kx = key('right', 'ArrowRight') - key('left', 'ArrowLeft'),
      kz = key('down', 'ArrowDown') - key('up', 'ArrowUp')
    if (kx || kz) {
      keyboardMove = true
      x = kx
      z = kz
      l = hypot(x, z)
      power = 1
    }
  }
  x = (x / (l || 1)) * power
  z = (z / (l || 1)) * power
  // The Wizard can release the movement stick just before pressing Attack.
  // Retain the peak through that gap and windup, without filtering movement.
  let rebound = false
  if (p.kind === 'wizard' && g && !keyboardMove && !steering) {
    const aim = p.wizardAim ??= { remaining: 0 }
    aim.remaining -= dt
    if (aim.remaining <= 0 && !(p.attack > 0 && !p.struck)) aim.peakTilt = 0
    if (power) {
      const heading = Math.atan2(x, z)
      const saved = rememberStickAim(aim, l, heading)
      rebound = saved !== heading
      if (l >= aim.peakTilt * 0.85) aim.remaining = 0.12
    }
  } else p.wizardAim = null
  const reviveHeld = key('attack') || pressed(g, 2) || (p.kind === 'archer' && pressed(g, 7))
  if (!reviveHeld) p.waitForRelease = false
  const target = reviveHeld && !p.waitForRelease && reviveTarget(p)
  if (!target && reviveHeld && !p.waitForRelease) {
    p.pickup = upgrades.choiceFor(p)
    if (p.pickup) {
      combat.cancelDraw(p)
      p.stickConsumed = true
      p.buffer = 0
    }
  }
  if (p.reviving && p.reviving !== target) combat.stopRevive(p)
  if (target) {
    p.blocking = p.sector.visible = false
    p.brace = 0
    combat.cancelDraw(p)
    p.stickConsumed = true
    p.prevX = true
    p.queued = null
    p.vx = p.vz = p.jump = p.buffer = p.chain = 0
    p.angle = Math.atan2(target.x - p.x, target.z - p.z)
    p.reaction = max(0, p.reaction - dt)
    if (renderPose) {
      p.root.position.set(p.x, p.y, p.z)
      p.root.rotation.y = p.angle
      p.pose(p, 0, 0, false, time)
    }
    combat.advanceRevive(p, target, dt)
    if (!target.downed) p.waitForRelease = true
    return
  }
  // Separate engage and release thresholds keep stick drift from changing aim.
  const rx = g?.axes[2] || 0, rz = g?.axes[3] || 0
  const tilt = hypot(rx, rz)
  const wasAiming = p.stickAim
  p.stickAim = p.kind === 'archer' && tilt >= (wasAiming ? 0.22 : 0.34)
  const wasTrigger = p.bowTrigger
  p.bowTrigger = p.kind === 'archer' && !p.pickup && !p.waitForRelease && pressed(g, 7)
  // Only Rapid Fire uses stick release as an attack.
  const stickReleased = wasAiming && !p.stickAim && !!g && !p.stickConsumed && !p.bowTrigger
  if (!p.stickAim) p.stickConsumed = false
  else if (p.bowTrigger) p.stickConsumed = true
  const bowStick = p.stickAim && !p.pickup && !p.waitForRelease
  if (kit.drawTime) p.aimHold = g && !keyboardMove ? max(0, p.aimHold - dt) : 0
  if ((wasAiming || wasTrigger) && !g && p.draw) combat.cancelDraw(p)
  if (bowStick && tilt >= 0.34 && !p.cast && !p.evade && !p.rapid) {
    // Ignore rebound after the shot, too, until the bow can draw again.
    if (p.attack <= dt) {
      const heading = Math.atan2(rx, rz)
      p.angle = p.draw ? rememberStickAim(p.draw, tilt, heading) : heading
    }
  }
  const a = pressed(g, 0) || key('jump'),
    attack = !p.pickup && !p.waitForRelease && (key('attack') || p.bowTrigger || ((!kit.drawTime || p.rapid) && pressed(g, 2))),
    defend = pressed(g, 1) || key('guard'),
    dodge = defend && !p.prevDefend && (!kit.guard || p.upgrades.agility >= 1) && kit.evade
  p.prevDefend = defend
  p.jump -= dt
  p.buffer -= dt
  p.chain -= dt
  p.attack -= dt
  const yButton = pressed(g, 3),
    bumpers = pressed(g, 4) && pressed(g, 5)
  const request =
    bumpers && !p.prevUlt
      ? 'ultimate'
      : yButton && !p.prevY
        ? 'special'
        : p.queued
  p.queued = null
  p.prevUlt = bumpers
  p.prevY = yButton
  const held = (type) => type === 'ultimate'
    ? bumpers || key('ultimate')
    : yButton || key('special')
  if (request && (!kit.casts[request].requiresHold || held(request)))
    combat.startCast(p, request)
  if (p.cast?.charging && p.cast.area.requiresHold && !held(p.cast.type)) combat.endCast(p)
  if (p.cast?.area.effect === 'fan') {
    if (p.stickAim) p.stickConsumed = true
    if (p.cast.marker) {
      if (tilt >= 0.34) {
        rememberStickAim(p.cast, tilt, Math.atan2(rx, rz))
      } else if (!p.stickAim) {
        p.cast.peakTilt = 0
        if (keyboardMove) p.cast.heading = Math.atan2(x, z)
      }
    }
  }
  if (dodge && !p.evade && !p.cast && p.attack <= 0 && p.ground &&
      p.energy >= dodge.cost) {
    combat.cancelDraw(p)
    p.energy -= dodge.cost
    p.aimHold = 0
    p.evade = { progress: 0 }
    if (dodge.stun) {
      p.evade.hits = new Set()
      burst(p.x, 0.18, p.z, 0xffd56a)
    }
    if (power) p.angle = Math.atan2(x, z)
    p.vx = p.vz = p.jump = p.buffer = 0
    if (dodge.instant) burst(p.x, p.y + 1, p.z, 0xad80ff)
    tone(dodge.instant ? 490 : 190, dodge.duration, 0.05, dodge.instant ? 1200 : 60)
  }
  const whirl = p.cast?.area.turns && !p.cast.charging
  const strafing = p.cast?.charging || whirl
  p.blocking = !!kit.guard && defend && !p.cast && p.attack <= 0
  p.sector.visible = p.blocking
  p.brace = T.MathUtils.damp(p.brace, p.blocking ? 1 : 0, 29, dt)
  if (p.cast && !strafing) {
    const { area, marker } = p.cast
    if (area.aimSpeed && marker && power && !rebound) {
      const dx = area.x - p.x + x * area.aimSpeed * dt
      const dz = area.z - p.z + z * area.aimSpeed * dt
      const scale = max(1, hypot(dx, dz) / area.aimRange)
      area.x = p.x + dx / scale
      area.z = p.z + dz / scale
      constrainToMap(area)
      area.y = floor(area.x, area.z)
      marker.root.position.set(area.x, area.y, area.z)
      if (hypot(area.x - p.x, area.z - p.z) > 0.1)
        p.angle = Math.atan2(area.x - p.x, area.z - p.z)
    }
    const fire = attack && !p.prevX
    p.prevA = a
    p.prevX = attack
    p.reaction = max(0, p.reaction - dt)
    combat.advanceCast(p, dt, fire, !!dodge)
    if (renderPose) {
      p.root.position.set(p.x, p.y, p.z)
      p.root.rotation.y = p.angle
      p.pose(p, 0, 0, false, time)
    }
    return
  }
  if (!p.evade && !strafing && a && !p.prevA) p.jump = 0.135
  if (p.evade || p.blocking || strafing) p.buffer = 0
  else if ((attack && !p.prevX) || (p.rapid && stickReleased)) p.buffer = 0.18
  p.prevA = a
  p.prevX = attack
  p.reaction = max(0, p.reaction - dt)
  p.coyote = p.ground ? 0.105 : p.coyote - dt
  if (p.jump > 0 && p.coyote > 0) {
    p.vy = 10.2
    p.ground = false
    p.coyote = 0
    p.jump = 0
    tone(320, 0.15)
  }
  // Keep the final stick heading through release, even with left-stick input.
  const aimLocked = p.aimHold > 0 || (!p.rapid && (bowStick || stickReleased ||
    ((p.bowTrigger || wasTrigger) && p.draw?.heading != null)))
  const aimingBolt = p.kind === 'wizard' && (p.attack > 0 ? !p.struck : p.buffer > 0)
  if (aimingBolt && power && !p.evade) {
    p.angle = rebound ? p.wizardAim.heading : Math.atan2(x, z)
  } else if (!rebound && !aimLocked && !p.evade && !strafing && power && p.attack < 0.115) {
    const delta = Math.atan2(x, z) - p.angle
    p.angle += Math.atan2(sin(delta), cos(delta)) * min(1, dt * 26)
  }
  let releaseStage
  if (p.rapid) {
    if (p.buffer > 0 && p.attack <= 0) {
      p.buffer = 0
      releaseStage = 'rapid'
      p.attack = kit.casts.ultimate.interval
      p.duration = p.attack / (1 - primaryRelease)
      p.struck = true
    }
  } else if (kit.drawTime) {
    if (!attack) {
      p.buffer = 0
      if (p.draw && p.draw.stage !== 'drawing') {
        releaseStage = p.draw.stage
        if (p.draw.heading != null) p.angle = p.draw.heading
      }
      combat.cancelDraw(p)
      if (releaseStage) {
        // Resume the bow animation at release and play only its recovery.
        p.duration = kit.primaryTime
        p.attack = p.duration * (1 - primaryRelease)
        p.struck = true
      }
    } else if (p.draw || ((p.buffer > 0 || p.bowTrigger) && p.attack <= 0 && !p.evade)) {
      p.buffer = 0
      combat.drawBow(p, dt)
      if (p.stickAim && p.draw.heading == null) rememberStickAim(p.draw, tilt, p.angle)
    }
  } else if (p.buffer > 0 && p.attack <= 0) {
    p.combo = !kit.projectile && p.chain > 0 ? (p.combo + 1) % 3 : 0
    p.chain = 0.63
    p.buffer = 0
    p.duration = p.combo === 2 ? 0.52 : kit.primaryTime
    p.attack = p.duration
    p.struck = false
    if (p.combo !== 2 && !kit.projectile) {
      p.vx += sin(p.angle) * 2.85
      p.vz += cos(p.angle) * 2.85
    }
    if (!kit.projectile) tone(210, 0.14, 0.055, 42)
  }
  const swing = p.attack > 0,
    progress = swing ? 1 - p.attack / p.duration : 0
  const spin = swing && p.combo === 2
  // Aim with the movement input above, then stop even an in-progress sprint.
  if (p.draw) p.vx = p.vz = 0
  if (p.evade || p.draw) x = z = power = 0
  const speedFactor = strafing ? (p.cast.area.chargeSpeed ?? 0.3) :
    p.blocking ? 0.3 : spin ? 0.19 : swing ? 0.66 : 1
  const speed =
      whirl ? p.cast.area.moveSpeed :
      6.7 * (1 + 0.1 * p.upgrades.agility) * speedFactor,
    dx = x * speed - p.vx,
    dz = z * speed - p.vz
  const along = p.vx * x + p.vz * z
  let accel = power ? 24 : 8
  if (p.ground) {
    // Brake harder than we launch. Cancel sideways momentum on turns.
    const lateral = abs(p.vx * z - p.vz * x)
    if (swing && !spin) accel = !power ? 40 : along < 0 ? 60 : 34
    else if (!power || spin) accel = 112
    else if (along < 0 || lateral > 2) accel = 132
    else accel = hypot(p.vx, p.vz) > power * speed ? 100 : 60
  }
  if (level === 3 && p.ground && p.y < 0.1 && onIce(p.x,p.z) && !p.evade && !p.draw)
    accel = power ? 10 : 5
  const step = min(1, (accel * dt) / (hypot(dx, dz) || 1))
  p.vx += dx * step
  p.vz += dz * step
  const lastX = p.x,
    lastZ = p.z
  if (p.evade) advanceEvade(p, kit.evade, dt)
  p.x += dt * p.vx
  p.z += dt * p.vz
  p.vy -= dt * (p.vy > 0 ? (a ? 26 : 58) : 34)
  p.y += p.vy * dt
  constrainPosition(p)
  let ground = floor(p.x, p.z)
  p.ground = p.y <= ground && p.vy <= 0
  if (p.ground) {
    p.y = ground
    p.vy = 0
  }
  if (strafing) combat.advanceCast(p, dt)
  if (releaseStage) combat.launch(p, releaseStage === 'perfect')
  if (p.draw && renderPose) combat.aimBow(p)
  // Trigger contact when the cut crosses the forward direction.
  let firebolt = false
  if (swing && progress >= (kit.projectile ? kit.release ?? primaryRelease : 0.31) && !p.struck) {
    p.struck = true
    if (kit.projectile) firebolt = true
    else
      for (let target of combat.targets()) {
        let u = target.x - p.x,
          v = target.z - p.z
        if (
          target.hp > 0 &&
          hypot(u, v) < attackRange &&
          overlapsHeight(target, p.y + 0.95, p.y + 1.9) &&
          (p.combo === 2 || u * sin(p.angle) + v * cos(p.angle) > 0.05)
        ) {
          combat.damage(target, kit.hits[p.combo], { owner: p })
          tone(145, 0.19, 0.16, 36)
          g?.vibrationActuator
            ?.playEffect?.('dual-rumble', {
              duration: 70,
              strongMagnitude: 0.35,
              weakMagnitude: 0.65,
            })
            .catch(() => {})
        }
      }
  }
  for (let item of crystals)
    if (
      item.o.visible &&
      hypot(p.x - item.x, p.z - item.z) < 0.75 &&
      abs(p.y - item.y) < 1.22
    ) {
      item.o.visible = false
      $('#score').textContent = ++count
      burst(item.x, item.y + 0.8, item.z, gold)
      tone(570 + count * 52, 0.28)
      if (count === 8) {
        $('small').textContent = 'ALL CRYSTALS FOUND'
        tone(880, 0.7, 0.07, 1760)
      }
    }
  const distance = hypot(p.x - lastX, p.z - lastZ)
  const run = dt > 0 && !p.evade ? min(1, distance / (dt * 6.7)) : 0
  if (p.ground && run > 0) {
    const backingUp = p.kind === 'archer' &&
      (p.x - lastX) * sin(p.angle) + (p.z - lastZ) * cos(p.angle) < -distance * 0.1
    p.phase += (backingUp ? -dt : dt) * (6 * Math.sqrt(run) + 11 * run)
  }
  // Sample the release pose even on simulation steps between rendered frames.
  if (!renderPose && !firebolt) return
  p.root.position.set(p.x, p.y, p.z)
  p.root.rotation.y = p.angle
  p.shadow.position.set(p.x, ground + 0.017, p.z)
  p.pose(p, run, progress, swing, time)
  if (firebolt) combat.launch(p, false, null, p.root.getObjectByName('Staff crystal'))
}
let cx = -1,
  cz = 0.6,
  width = max(17, (10.8 * viewWidth) / viewHeight),
  last = performance.now()
function resize() {
  rotated = mobile && innerHeight > innerWidth
  viewWidth = rotated ? innerHeight : innerWidth
  viewHeight = rotated ? innerWidth : innerHeight
  document.body.classList.toggle('rotated', rotated)
  document.body.style.width = viewWidth + 'px'
  document.body.style.height = viewHeight + 'px'
  renderer.setSize(viewWidth, viewHeight)
}
window.onresize = resize
resize()
function frame(now) {
  let dt = max(0, min(0.05, (now - last) / 1000))
  last = now
  // Let the last enemy finish tumbling before the victory screen freezes the scene.
  const defeatDt = dt * 0.65
  const all = pads()
  if (hud.picking) keys.clear()
  const finishing = gameEnded()
  if (finishing && defense?.hp === 0) finishTime = finishDuration
  if (dialog.open || hud.picking || finishing) players.forEach(combat.cancelDraw)
  if (!dialog.open && !hud.picking && (!finishing || finishTime < finishDuration)) {
    if (finishing) keys.clear()
    // Start on the final kill even if a Spitter shot still has to resolve.
    if (finishTime < finishDuration && (finishing || defense?.finalWaveCleared)) {
      const elapsed = min(dt, finishDuration - finishTime)
      finishTime += elapsed
      const progress = finishTime / finishDuration
      // Leave enough simulation time for the full collapse before freezing.
      const wipe = finishing && players.every(p => p.downed)
      dt = elapsed * (wipe ? 0.6 - 0.34 * progress : 0.32 - 0.2 * progress)
    }
    time += dt
    for (let n = 0; n < 3; n++) {
      for (let p of players)
        move(
          p,
          finishing ? null : all.find((g) => g.index === p.id),
          dt / 3,
          n === 2,
        )
      if (finishing) {
        // Let winning projectiles travel, but never deal more damage after a wipe.
        if (defense && !guards.length) combat.step(dt / 3)
        continue
      }
      if (practice) updateArchery(dt / 3)
      else defense.step(dt / 3)
      combat.step(dt / 3)
      upgrades.step(dt / 3)
      if (practice && players.every(p => p.downed)) practiceEnded = true
      if (gameEnded()) {
        // A lingering projectile can still wipe the party after the last kill.
        if (players.every(p => p.downed)) finishTime = 0
        break
      }
    }
    crystals.forEach(({ o, y }, i) => {
      o.position.y = y + 0.79 + 0.105 * sin(time * 3 + i)
      o.rotation.y = time * 2 + i
    })

    for (let j = sparks.length - 1; j >= 0; j--) {
      let s = sparks[j]
      s.life -= dt
      s.v.y -= dt * 13
      s.o.position.addScaledVector(s.v, dt)
      s.o.scale.setScalar(s.life * 0.32)
      if (s.life < 0) {
        scene.remove(s.o)
        sparks.splice(j, 1)
      }
    }
    const xs = players.map((p) => p.x),
      zs = players.map((p) => p.z),
      aspect = viewWidth / viewHeight
    const ease = 1 - Math.exp(-6 * dt)
    cx += ((max(...xs) + min(...xs)) / 2 - cx) * ease
    cz += ((max(...zs) + min(...zs)) / 2 - 0.5 - cz) * ease
    const desired = defense?.ready
      ? max(33, 20 * aspect) * (level === 2 ? orchardScale : mapScale)
      : max(
          17,
          10.8 * aspect,
          max(...xs) - min(...xs) + 5,
          (0.64 * (max(...zs) - min(...zs)) + (practice ? 7 : 9)) * aspect,
        )
    width +=
      (desired - width) * (1 - Math.exp(-(desired > width ? 10 : 3) * dt))
    if (defense?.ready) {
      width = desired
      cx = level === 2 ? 8.6 * orchardScale : 0
      cz = level === 2 ? -2 * orchardScale : 0
    }
    if (defense) {
      for (const p of players)
        width = max(
          width,
          2 * abs(p.x - cx) + 3,
          (1.24 * abs(p.z - cz) + 7.8) * aspect,
        )
    }
    cam.left = -width / 2
    cam.right = width / 2
    cam.top = width / 2 / aspect
    cam.bottom = -cam.top
    const shake = max(...players.map((p) => p.shake))
    for (const p of players) p.shake = max(0, p.shake - dt)
    const tx = cx + shake * 0.44 * sin(time * 115),
      tz = cz + shake * 0.49 * cos(time * 99)
    cam.position.set(tx, 19, tz + 24)
    cam.lookAt(tx, 0.55, tz)
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    for (let p of players) {
      if (p.downed && !gameEnded()) {
        p.label.dataset.revive = p.reviver ? 'Reviving ' + Math.floor(p.reviveProgress * 100) + '%' : 'Hold Attack'
      } else delete p.label.dataset.revive
      p.label.toggleAttribute('data-rapid', !!p.rapid)
      let v = new T.Vector3(
        p.x,
        p.y + (p.downed ? 1.25 : p.kind === 'wizard' ? 3.44 : 2.8),
        p.z,
      ).project(cam)
      p.label.style.left = ((1 + v.x) * viewWidth) / 2 + 'px'
      p.label.style.top = ((1 - v.y) * viewHeight) / 2 + 'px'
    }
    for (const t of trees) {
      const hidden = players.some(
        (p) =>
          abs(p.x - t.x) < t.s * 1.9 && t.z - p.z > -0.6 && t.z - p.z < 5 * t.s,
      )
      t.g.scale.y += ((hidden ? 0.18 : 1) * t.s - t.g.scale.y) * min(1, dt * 16)
    }
    if (gameEnded()) players.forEach(upgrades.clear)
    else upgrades.draw()
    defense?.draw()
    combat.draw(dt, cam, max(dt, defeatDt))
    renderer.render(scene, cam)
    if (gameEnded() && finishTime >= finishDuration && defense?.hp !== 0) {
      if (defense) defense.revealResult()
      else {
        const banner = document.createElement('section')
        banner.id = 'wave'
        document.body.append(banner)
        showResult(banner, 'Team down')
      }
    }
  }
  hud.update()
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
