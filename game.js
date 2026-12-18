import { createSwordsman } from './swordsman.js'
import * as T from 'three'
import { RoundedBoxGeometry } from './node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js'
const $ = (s) => document.querySelector(s),
  pi = Math.PI,
  { sin, cos, hypot, abs, min, max } = Math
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
renderer.setPixelRatio(min(devicePixelRatio, 1.6))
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
sun.shadow.mapSize.set(2048, 2048)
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
const water = box(land, 0x23c8c4, 0, -1.25, 0, 120, 0.35, 120)
for (let i = 0; i < 450; i++) {
  let x = rand() * 46 - 23,
    z = rand() * 37 - 18
  if (abs(x) < 11 && abs(z) < 8) continue
  let o = ball(
    land,
    i % 3 ? 0x71ede0 : 0xe2ffef,
    x,
    -1.07,
    z,
    0.1 + rand() * 0.55,
    0.009,
    0.032,
  )
  o.castShadow = false
}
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
  let palette =
    rand() < 0.48
      ? [0x11704a, 0x249344, 0x65bd36]
      : [0x095f52, 0x10895b, 0x35ad57]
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
  block(x, z, s * 0.74)
  let o = mesh(
    land,
    new T.DodecahedronGeometry(s),
    rand() < 0.5 ? 0x899696 : 0x768985,
    x,
    0.24 * s,
    z,
  )
  o.scale.y = 0.84
  o.rotation.y = rand() * 6
  ball(land, 0x73b533, x, 0.88 * s, z, 0.74 * s, 0.17 * s, 0.6 * s)
}
for (let i = -11; i <= 11; i += 2.2)
  if (abs(i - 2) > 2.4) tree(i, -8 + rand(), 0.85 + rand() * 0.47)
for (let k of [-1, 1]) {
  for (let z = -5; z <= 8; z += 2.6)
    tree(k * (10.6 + rand()), z, 0.74 + rand() * 0.47)
  for (let i = 0; i < 10; i++)
    rock(k * (8.9 + rand()), rand() * 16 - 8, 0.48 + rand() * 0.56)
  for (let i = 0; i < 4; i++) rock(k * (6.7 + i), 8.65, 0.8 + rand() * 0.55)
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
fence(-8, -4.6, 4, 0.16)
fence(5, -5.3, 3, -0.21)
fence(4, 6.3, 4, -0.14)
fence(-9, 5.6, 3, -0.23)
const platforms = [
  [-5.3, 1.5, 0.62, 1.04],
  [-6.65, -0.55, 1.26, 1.06],
  [-5.05, -2.55, 1.95, 1.15],
]
for (let i = 0; i < 530; i++) {
  let x = rand() * 22 - 11,
    z = rand() * 18 - 9
  if (
    abs(x + 0.4 - 2 * sin(z * 0.23) - max(0, -z - 2) * 0.78) < 1.85 ||
    hypot(x, z * 1.45) < 5.4
  )
    continue
  if (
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
        i % 2 ? 0x5da72b : 0xb7dd36,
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
  for (let y of [1, 3.24]) box(land, 0x757e72, x, y, -7, 1.25, 0.21, 1.31, 0.04)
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
  ball(g, 0xe99736, 0, 0.88, 0, 0.48, 0.52, 0.36)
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
  guards.push({ x, z, g, hit: 0 })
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
function spawn(id) {
  const i = players.length,
    c = colors[i],
    root = group(scene),
    pose = createSwordsman(root, c)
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
    root,
    pose,
    shadow,
    label,
    x: -1 + i * 0.92,
    z: 1.1 + i * 0.4,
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
    buffer: 0,
    combo: 0,
    chain: 0,
    prevA: false,
    prevX: false,
  })
}
spawn(null)
let keyboardActive = false
const keys = new Set(),
  menus = new Set(),
  dialog = $('dialog')
let sound,
  time = 0,
  count = 0
function tone(freq, length, volume = 0.045, end = freq * 1.5) {
  if (!sound || sound.state !== 'running') return
  const o = sound.createOscillator(),
    v = sound.createGain(),
    t = sound.currentTime
  o.type = 'triangle'
  o.frequency.value = freq
  o.frequency.exponentialRampToValueAtTime(end, t + length)
  v.gain.value = volume
  v.gain.exponentialRampToValueAtTime(0.0001, t + length)
  o.connect(v)
  v.connect(sound.destination)
  o.start()
  o.stop(t + length)
}
function audio() {
  sound ??= new AudioContext()
  if (sound.state === 'suspended') sound.resume()
}
function pause() {
  keys.clear()
  if (dialog.open) dialog.close()
  else dialog.showModal()
}
$('#pause').onclick = pause
$('#resume').onclick = pause
$('#reset').onclick = () => location.reload()
dialog.oncancel = (e) => {
  e.preventDefault()
  pause()
}
window.onkeydown = (e) => {
  if (e.repeat) return
  audio()
  if (e.code === 'Escape') {
    e.preventDefault()
    pause()
    return
  }
  if (
    !dialog.open &&
    !e.ctrlKey &&
    !e.altKey &&
    [
      'KeyW',
      'KeyA',
      'KeyS',
      'KeyD',
      'KeyX',
      'Space',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
    ].includes(e.code)
  ) {
    e.preventDefault()
    keys.add(e.code)
    keyboardActive = true
  }
}
window.onkeyup = (e) => keys.delete(e.code)
window.onblur = () => {
  keys.clear()
  if (!dialog.open) pause()
}
window.onpointerdown = audio
function pressed(p, i) {
  return !!p?.buttons[i]?.pressed
}
function pads() {
  const all = Array.from(navigator.getGamepads?.() || []).filter(Boolean)
  for (const index of menus)
    if (!all.some((g) => g.index === index)) menus.delete(index)
  for (const p of players) if (!all.some((g) => g.index === p.id)) p.id = null
  for (const g of all) {
    const menu = pressed(g, 9) && !menus.has(g.index)
    if (pressed(g, 9)) menus.add(g.index)
    else menus.delete(g.index)
    if (players[0].id === g.index && menu) pause()
    if (players.some((p) => p.id === g.index)) continue
    const empty = players.find(
      (p) => p.id === null && (!menu || p !== players[0] || !keyboardActive),
    )
    if (
      empty &&
      (menu ||
        (empty === players[0] &&
          (!keyboardActive ||
            pressed(g, 0) ||
            pressed(g, 2) ||
            hypot(...g.axes.slice(0, 2)) > 0.2)))
    )
      empty.id = g.index
    else if (menu && players.length < 4 && !dialog.open) spawn(g.index)
  }
  $('#status').textContent =
    all.length + ' gamepad(s) connected � ' + players.length + ' player(s)'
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
  for (let s of steps)
    if (hypot(x - s.x, z - s.z) < s.r + 0.09) return s.h + 0.04
  return 0.03
}
function move(p, g, dt, renderPose = true) {
  const key = (a, b) => +(keys.has(a) || keys.has(b)),
    first = p === players[0]
  let x = g?.axes[0] || 0,
    z = g?.axes[1] || 0,
    l = hypot(x, z)
  let power = min(1, max(0, (l - 0.15) / 0.83))
  if (first) {
    let kx = key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft'),
      kz = key('KeyS', 'ArrowDown') - key('KeyW', 'ArrowUp')
    if (kx || kz) {
      x = kx
      z = kz
      l = hypot(x, z)
      power = 1
    }
  }
  x = (x / (l || 1)) * power
  z = (z / (l || 1)) * power
  const a = pressed(g, 0) || (first && keys.has('Space')),
    b = pressed(g, 2) || (first && keys.has('KeyX'))
  p.jump -= dt
  p.buffer -= dt
  p.chain -= dt
  p.attack -= dt
  if (a && !p.prevA) p.jump = 0.135
  if (b && !p.prevX) p.buffer = 0.18
  p.prevA = a
  p.prevX = b
  p.coyote = p.ground ? 0.105 : p.coyote - dt
  if (p.jump > 0 && p.coyote > 0) {
    p.vy = 10.2
    p.ground = false
    p.coyote = 0
    p.jump = 0
    tone(320, 0.15)
  }
  if (power && p.attack < 0.115) {
    const delta = Math.atan2(x, z) - p.angle
    p.angle += Math.atan2(sin(delta), cos(delta)) * min(1, dt * 26)
  }
  if (p.buffer > 0 && p.attack <= 0) {
    p.combo = p.chain > 0 ? (p.combo + 1) % 3 : 0
    p.chain = 0.63
    p.buffer = 0
    p.duration = p.combo === 2 ? 0.42 : 0.29
    p.attack = p.duration
    p.struck = false
    p.vx += sin(p.angle) * 2.85
    p.vz += cos(p.angle) * 2.85
    tone(210, 0.14, 0.055, 42)
  }
  const swing = p.attack > 0,
    progress = swing ? 1 - p.attack / p.duration : 0
  let speed = 6.7 * (swing ? 0.66 : 1),
    dx = x * speed - p.vx,
    dz = z * speed - p.vz
  let accel = p.ground
    ? !power
      ? 40
      : p.vx * x + p.vz * z < 0
        ? 60
        : 34
    : power
      ? 24
      : 8
  const step = min(1, (accel * dt) / (hypot(dx, dz) || 1))
  p.vx += dx * step
  p.vz += dz * step
  p.x += dt * p.vx
  p.z += dt * p.vz
  p.vy -= dt * (p.vy > 0 ? (a ? 26 : 58) : 34)
  p.y += p.vy * dt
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
  p.x = min(12, max(-12, p.x))
  p.z = min(9, max(-9, p.z))
  let ground = floor(p.x, p.z)
  p.ground = p.y <= ground && p.vy <= 0
  if (p.ground) {
    p.y = ground
    p.vy = 0
  }
  if (swing && progress > 0.19 && !p.struck) {
    p.struck = true
    for (let target of guards) {
      let u = target.x - p.x,
        v = target.z - p.z
      if (
        hypot(u, v) < 2.27 &&
        p.y < 1.45 &&
        (p.combo === 2 || u * sin(p.angle) + v * cos(p.angle) > 0.05)
      ) {
        target.hit = 0.34
        burst(target.x, 1.25, target.z, ivory)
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
  const run = min(1, hypot(p.vx, p.vz) / 6.7)
  if (p.ground) p.phase += dt * (run > 0 ? 6 * Math.sqrt(run) + 11 * run : 0)
  if (!renderPose) return
  p.root.position.set(p.x, p.y, p.z)
  p.root.rotation.y = p.angle
  p.shadow.position.set(p.x, ground + 0.017, p.z)
  p.pose(p, run, progress, swing, time)
}
let cx = -1,
  cz = 0.6,
  width = max(17, (10.8 * innerWidth) / innerHeight),
  last = performance.now()
function resize() {
  renderer.setSize(innerWidth, innerHeight)
}
window.onresize = resize
resize()
function frame(now) {
  let dt = max(0, min(0.05, (now - last) / 1000))
  last = now
  const all = pads()
  if (!dialog.open) {
    time += dt
    for (let n = 0; n < 3; n++)
      for (let p of players)
        move(
          p,
          all.find((g) => g.index === p.id),
          dt / 3,
          n === 2,
        )
    for (let t of guards) {
      t.hit = max(0, t.hit - dt)
      t.g.rotation.x = -sin(t.hit * 25) * t.hit * 1.6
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
      aspect = innerWidth / innerHeight
    const ease = 1 - Math.exp(-6 * dt)
    cx += ((max(...xs) + min(...xs)) / 2 - cx) * ease
    cz += ((max(...zs) + min(...zs)) / 2 - 0.5 - cz) * ease
    width +=
      (max(
        17,
        10.8 * aspect,
        max(...xs) - min(...xs) + 5,
        (0.64 * (max(...zs) - min(...zs)) + 7) * aspect,
      ) -
        width) *
      ease
    cam.left = -width / 2
    cam.right = width / 2
    cam.top = width / 2 / aspect
    cam.bottom = -cam.top
    cam.position.set(cx, 19, cz + 24)
    cam.lookAt(cx, 0.55, cz)
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    for (let p of players) {
      let v = new T.Vector3(p.x, p.y + 2.73, p.z).project(cam)
      p.label.style.left = ((1 + v.x) * innerWidth) / 2 + 'px'
      p.label.style.top = ((1 - v.y) * innerHeight) / 2 + 'px'
    }
    for (const t of trees) {
      const hidden = players.some(
        (p) =>
          abs(p.x - t.x) < t.s * 1.9 && t.z - p.z > -0.6 && t.z - p.z < 5 * t.s,
      )
      t.g.scale.y += ((hidden ? 0.18 : 1) * t.s - t.g.scale.y) * min(1, dt * 16)
    }
    renderer.render(scene, cam)
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
