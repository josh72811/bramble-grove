import * as T from 'three'
import { RoundedBoxGeometry } from './node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from './node_modules/three/examples/jsm/utils/BufferGeometryUtils.js'

const { sin, cos, PI } = Math
const hide = 0x71341f,
  dark = 0x412126,
  leather = 0xa55329,
  cream = 0xffdfaa,
  skin = 0xffb16c
const steel = 0x91a4bb,
  trim = 0xdce4eb,
  gold = 0xffb834,
  hair = 0x54231b,
  ink = 0x24141c
const paint = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.62,
})
const metal = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.34,
  metalness: 0.24,
})
const unitBall = new T.SphereGeometry(1, 20, 14)
function joint(parent, x = 0, y = 0, z = 0) {
  const pivot = new T.Group()
  pivot.position.set(x, y, z)
  parent.add(pivot)
  return pivot
}
// Build the rigid parts once. Bake their local transforms and colors together per joint.
function part(parent, geo, c, x, y, z, m = paint) {
  const o = new T.Mesh(geo, m)
  o.userData.tint = c
  o.position.set(x, y, z)
  parent.add(o)
  return o
}
function bake(node) {
  const groups = new Map()
  for (const o of [...node.children]) {
    if (!o.isMesh) {
      bake(o)
      continue
    }
    o.updateMatrix()
    const geo = o.geometry.index
      ? o.geometry.toNonIndexed()
      : o.geometry.clone()
    geo.deleteAttribute('uv')
    geo.applyMatrix4(o.matrix)
    const tint = new T.Color(o.userData.tint)
    const rgb = new Float32Array(geo.attributes.position.count * 3)
    for (let i = 0; i < rgb.length; i += 3) tint.toArray(rgb, i)
    geo.setAttribute('color', new T.BufferAttribute(rgb, 3))
    if (!groups.has(o.material)) groups.set(o.material, [])
    groups.get(o.material).push(geo)
    node.remove(o)
  }
  for (const [material, parts] of groups) {
    const o = new T.Mesh(mergeGeometries(parts), material)
    o.castShadow = o.receiveShadow = true
    node.add(o)
  }
}
function oval(p, c, x, y, z, w, h = w, d = w, m) {
  const o = part(p, unitBall, c, x, y, z, m)
  o.scale.set(w, h, d)
  return o
}
function band(p, c, x, y, z, a, b, h, depth = 1, m) {
  const o = part(p, new T.CylinderGeometry(a, b, h, 24), c, x, y, z, m)
  o.scale.z = depth
  return o
}
function box(p, c, x, y, z, w, h, d, r = 0.018, m) {
  return part(p, new RoundedBoxGeometry(w, h, d, 2, r), c, x, y, z, m)
}
// Swept locks taper along a spline, keeping a continuous cross section around bends.
function sweep(p, c, points, radii) {
  const curve = new T.CatmullRomCurve3(points.map((v) => new T.Vector3(...v)))
  const n = 16,
    sides = 10,
    geo = new T.TubeGeometry(curve, n, 1, sides, false)
  const v = geo.attributes.position,
    tmp = new T.Vector3()
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * (radii.length - 1),
      j = Math.min(Math.floor(t), radii.length - 2)
    const r = T.MathUtils.lerp(radii[j], radii[j + 1], t - j)
    const origin = curve.getPointAt(i / n)
    for (let k = i * (sides + 1); k < (i + 1) * (sides + 1); k++) {
      tmp.fromBufferAttribute(v, k).sub(origin).multiplyScalar(r).add(origin)
      v.setXYZ(k, tmp.x, tmp.y, tmp.z)
    }
  }
  geo.computeVertexNormals()
  part(p, geo, c, 0, 0, 0)
}
function leaf(p, y, z, size) {
  const g = joint(p, 0, y, z)
  g.scale.setScalar(size)
  oval(g, gold, 0, 0.02, 0, 0.12, 0.89, 0.09, metal)
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++) {
      oval(
        g,
        gold,
        s * (i === 2 ? 0.19 : 0.25),
        -0.45 + i * 0.4,
        0,
        0.16,
        0.34,
        0.08,
        metal,
      ).rotation.z = -s * 0.84
    }
  oval(g, gold, 0, 0.64, 0, 0.18, 0.32, 0.09, metal)
}
function makeHead(head, eyes) {
  oval(head, skin, 0, 0, 0, 0.485, 0.454, 0.448)
  oval(head, hair, 0, 0.116, -0.115, 0.535, 0.49, 0.489)
  for (const s of [-1, 1]) {
    oval(head, skin, s * 0.47, -0.064, 0, 0.105, 0.121, 0.08)
    oval(head, 0xd77847, s * 0.509, -0.066, 0.051, 0.049, 0.069, 0.028)
    const eye = joint(head, s * 0.185, -0.031, 0.413)
    eye.rotation.y = s * 0.37
    const lid = joint(eye)
    eyes.push(lid)
    oval(lid, 0xfff6da, 0, 0, 0, 0.089, 0.106, 0.021)
    oval(lid, ink, -s * 0.009, 0.002, 0.014, 0.065, 0.099, 0.024)
    oval(lid, 0xffffff, -0.024, 0.047, 0.036, 0.019)
    oval(eye, hair, 0, 0.107, 0.018, 0.124, 0.035, 0.03).rotation.z = s * 0.32
    oval(
      head,
      0xf69358,
      s * 0.268,
      -0.133,
      0.345,
      0.071,
      0.029,
      0.022,
    ).rotation.y = s * 0.59
    oval(head, hair, s * 0.435, 0.115, 0.133, 0.084, 0.21, 0.129).rotation.z =
      s * 0.15
    for (let i = 0; i < 3; i++) {
      const y = 0.37 - i * 0.17
      sweep(
        head,
        i === 0 ? 0x803421 : hair,
        [
          [s * 0.21, y + 0.09, -0.12],
          [s * 0.43, y, -0.18],
          [s * 0.535, y - 0.09, -0.22],
          [s * 0.635, y + 0.017, -0.27],
        ],
        [0.102, 0.155, 0.09, 0.002],
      )
    }
  }
  oval(head, 0xf79e58, 0, -0.122, 0.43, 0.049, 0.035, 0.045)
  sweep(
    head,
    0x753025,
    [
      [-0.104, -0.199, 0.394],
      [0, -0.216, 0.398],
      [0.089, -0.195, 0.394],
      [0.129, -0.168, 0.396],
    ],
    [0.004, 0.014, 0.014, 0.002],
  )
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.168
    sweep(
      head,
      i % 2 ? hair : 0x67291c,
      [
        [x, 0.38, -0.21],
        [x, 0.18, -0.42],
        [x, -0.095, -0.37],
        [x + 0.09, -0.285, -0.345],
      ],
      [0.087, 0.15, 0.119, 0.002],
    )
  }
  sweep(
    head,
    0x742d1d,
    [
      [0.06, 0.35, 0.206],
      [0.24, 0.46, 0.26],
      [0.45, 0.28, 0.216],
      [0.602, 0.33, 0.15],
    ],
    [0.105, 0.157, 0.107, 0.002],
  )
  sweep(
    head,
    0x662619,
    [
      [0.19, 0.32, 0.022],
      [-0.06, 0.536, -0.046],
      [-0.38, 0.451, -0.146],
      [-0.51, 0.58, -0.204],
    ],
    [0.14, 0.176, 0.13, 0.001],
  )
  sweep(
    head,
    0x8a3920,
    [
      [0.104, 0.34, 0.14],
      [0.094, 0.586, 0.082],
      [-0.034, 0.686, 0.01],
      [-0.192, 0.668, -0.074],
    ],
    [0.13, 0.105, 0.059, 0.001],
  )
  sweep(
    head,
    0x82321d,
    [
      [0.132, 0.381, 0.274],
      [-0.074, 0.426, 0.374],
      [-0.329, 0.258, 0.359],
      [-0.507, 0.218, 0.28],
      [-0.629, 0.341, 0.194],
    ],
    [0.096, 0.172, 0.153, 0.086, 0.002],
  )
  sweep(
    head,
    0xa34a28,
    [
      [0.06, 0.516, 0.38],
      [-0.15, 0.522, 0.459],
      [-0.33, 0.392, 0.46],
      [-0.48, 0.32, 0.33],
    ],
    [0.001, 0.026, 0.021, 0.001],
  )
}
function equipment(right, left) {
  const sword = joint(right, 0, -0.495, 0.13)
  band(sword, hide, 0, 0, 0, 0.054, 0.054, 0.51).rotation.x = PI / 2
  oval(sword, gold, 0, 0, -0.229, 0.079, 0.074, 0.07, metal)
  box(sword, gold, 0, 0, 0.204, 0.498, 0.108, 0.092, 0.035, metal)
  for (const s of [-1, 1]) {
    oval(sword, gold, s * 0.225, 0, 0.21, 0.058, 0.056, 0.064, metal)
  }
  // Diamond section blade with a continuous raised spine.
  const vertices = []
  for (let i = 0; i < 4; i++) {
    const edge = (j, z) => [
      0.148 * cos((j * PI) / 2),
      0.053 * sin((j * PI) / 2),
      z,
    ]
    const a = edge(i, 0.245),
      b = edge(i + 1, 0.245),
      c = edge(i + 1, 1.08),
      d = edge(i, 1.08)
    vertices.push(...a, ...b, ...c, ...a, ...c, ...d, ...d, ...c, 0, 0, 1.413)
  }
  const blade = new T.BufferGeometry()
  blade.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  blade.computeVertexNormals()
  part(sword, blade, 0xe1f6ff, 0, 0, 0, metal)
  const buckler = joint(left, 0.039, -0.415, 0.25)
  buckler.rotation.y = 0.29
  const disc = (r, z, c, m) =>
    (band(buckler, c, 0, 0, z, r, r, 0.073, 1, m).rotation.x = PI / 2)
  disc(0.402, 0, steel, metal)
  disc(0.344, 0.016, 0xad5525)
  for (let i = -2; i <= 2; i++) {
    const h = Math.sqrt(0.338 ** 2 - (Math.abs(i) * 0.124 + 0.052) ** 2)
    if (i !== 2)
      box(
        buckler,
        hide,
        i * 0.124 + 0.062,
        0,
        0.053,
        0.009,
        h * 2,
        0.005,
        0.002,
      )
  }
  for (let i = 0; i < 10; i++) {
    oval(
      buckler,
      trim,
      0.372 * sin(i * 0.62832),
      0.372 * cos(i * 0.62832),
      0.039,
      0.018,
      0.018,
      0.015,
      metal,
    )
  }
  leaf(buckler, 0, 0.078, 0.262)
  return { sword, buckler }
}
// A folded ribbon with a forked end. Each row trails the previous one in motion.
function scarfTail(parent, color, side) {
  const geo = new T.PlaneGeometry(1, 1, 2, 14)
  const pos = geo.attributes.position
  const o = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({ color, side: T.DoubleSide }),
  )
  parent.add(o)
  o.castShadow = true
  o.frustumCulled = false
  return (time, run, air, turn) => {
    for (let i = 0; i <= 14; i++) {
      const t = i / 14,
        wave = sin(time * 5 - t * 6 + side)
      for (let j = -1; j <= 1; j++) {
        const u = t - (i === 14 && j === 0 ? 0.08 : 0)
        const w = j * (0.09 + 0.023 * t)
        pos.setXYZ(
          i * 3 + j + 1,
          -0.1 -
            u * (0.82 + 0.14 * side - 0.14 * run) +
            u * (0.086 * wave + turn * 0.41) +
            w * 0.42,
          0.615 +
            u * (0.219 * side - 0.16 - 0.14 * run + air + 0.077 * wave) +
            w,
          -0.314 - u * (0.56 + 0.64 * run) + w * 0.59 + (j === 0 ? 0.03 : 0),
        )
      }
    }
    pos.needsUpdate = true
    geo.computeVertexNormals()
  }
}
export function createSwordsman(root, color) {
  const body = joint(root),
    torso = joint(body, 0, 0.69, 0),
    head = joint(torso, 0, 1.047, 0.024)
  const eyes = []
  makeHead(head, eyes)
  band(torso, cream, 0, 0.018, 0, 0.293, 0.394, 0.279, 0.79)
  for (const s of [-1, 1]) {
    const flap = box(
      torso,
      steel,
      s * 0.14,
      -0.045,
      0.28,
      0.115,
      0.169,
      0.027,
      0.009,
      metal,
    )
    flap.rotation.z = s * 0.16
    flap.rotation.y = s * 0.42
    oval(torso, gold, s * 0.14, -0.074, 0.301, 0.013)
  }
  box(torso, hide, 0.031, -0.057, 0.324, 0.075, 0.19, 0.028).rotation.z = 0.14
  oval(torso, gold, 0.044, -0.115, 0.338, 0.015)
  band(torso, steel, 0, 0.299, 0, 0.383, 0.292, 0.407, 0.813, metal)
  band(torso, trim, 0, 0.173, 0, 0.328, 0.318, 0.035, 0.83, metal)
  leaf(torso, 0.313, 0.289, 0.127)
  band(torso, hide, 0, 0.093, 0, 0.351, 0.36, 0.123, 0.83)
  box(torso, gold, 0, 0.093, 0.304, 0.196, 0.151, 0.042, 0.024, metal)
  box(torso, hide, 0, 0.093, 0.327, 0.113, 0.079, 0.019)
  box(torso, leather, -0.313, 0.009, 0.135, 0.195, 0.183, 0.198, 0.033)
  box(torso, hide, -0.313, 0.051, 0.231, 0.202, 0.104, 0.056)
  oval(torso, gold, -0.313, 0.031, 0.261, 0.021)
  oval(torso, color, 0, 0.567, 0, 0.448, 0.141, 0.389).rotation.z = 0.098
  oval(torso, color, 0, 0.599, 0.056, 0.425, 0.119, 0.371).rotation.z = -0.17
  oval(torso, color, -0.097, 0.597, -0.332, 0.131)
  const arms = [],
    legs = [],
    knees = [],
    ankles = [],
    elbows = [],
    hands = []
  for (const s of [-1, 1]) {
    const arm = joint(torso, 0.379 * s, 0.442, 0)
    arms.push(arm)
    oval(arm, cream, 0, -0.118, 0, 0.143, 0.207, 0.147)
    band(arm, cream, 0, -0.226, 0, 0.151, 0.147, 0.076)
    oval(arm, leather, 0, 0.017, 0, 0.187, 0.143, 0.2)
    band(arm, hide, 0, -0.03, 0, 0.177, 0.189, 0.051, 1.06)
    oval(arm, gold, 0, 0.021, 0.195, 0.024)
    const elbow = joint(arm, 0, -0.245, 0.01),
      hand = joint(elbow, 0, 0.245, -0.01)
    elbows.push(elbow)
    hands.push(hand)
    oval(hand, skin, 0, -0.286, 0.032, 0.11, 0.14, 0.107)
    band(hand, hide, 0, -0.39, 0.073, 0.145, 0.119, 0.188).rotation.x = -0.38
    band(
      hand,
      gold,
      0,
      -0.459,
      0.103,
      0.131,
      0.129,
      0.045,
      1,
      metal,
    ).rotation.x = -0.38
    oval(hand, hide, 0, -0.506, 0.133, 0.14, 0.125, 0.146)
    oval(hand, leather, -s * 0.083, -0.48, 0.219, 0.064, 0.071, 0.074)
    const hip = joint(body, s * 0.215, 0.638, 0),
      knee = joint(hip, 0, -0.281, 0)
    hip.rotation.y = s * 0.16
    legs.push(hip)
    knees.push(knee)
    oval(hip, dark, 0, -0.126, 0, 0.142, 0.245, 0.143)
    band(knee, hide, 0, -0.121, 0, 0.146, 0.138, 0.281)
    band(knee, 0x552618, 0, -0.106, 0, 0.166, 0.168, 0.035)
    band(knee, leather, 0, -0.031, 0, 0.169, 0.185, 0.128)
    const ankle = joint(knee, 0, -0.205, 0),
      boot = joint(ankle, 0, 0.205, 0)
    ankles.push(ankle)
    box(boot, 0x402124, 0, -0.317, 0.064, 0.338, 0.074, 0.492, 0.032)
    box(boot, hide, 0, -0.237, 0.057, 0.334, 0.196, 0.476, 0.083)
    band(boot, leather, 0, -0.16, 0.018, 0.15, 0.161, 0.043, 1.1)
    box(boot, steel, 0, -0.254, 0.235, 0.318, 0.131, 0.162, 0.056, metal)
  }
  const { sword, buckler } = equipment(...hands)
  bake(body)
  const tails = [-1, 1].map((s) => scarfTail(torso, color, s))
  const trail = bladeTrail(root, sword)
  const { smoothstep: smooth, lerp: mix, clamp } = T.MathUtils
  const wrist = new T.Quaternion(),
    guard = new T.Quaternion(),
    target = new T.Quaternion(),
    angles = new T.Euler()
  let previousAngle,
    previousTime,
    wasGrounded = true,
    landed = -10,
    takeoff = -10,
    lean = 0
  return function pose(
    { phase, ground, vy, angle, combo },
    run,
    progress,
    swing,
    time,
  ) {
    const dt = clamp(time - (previousTime ?? time), 0, 0.1)
    if (time < previousTime) {
      landed = takeoff = -10
      wasGrounded = true
      lean = 0
    }
    if (!ground && wasGrounded) takeoff = time
    if (ground && !wasGrounded) landed = time
    const turn = angle - (previousAngle ?? angle)
    lean = T.MathUtils.damp(
      lean,
      clamp(Math.atan2(sin(turn), cos(turn)) / Math.max(dt, 0.001) / 10, -1, 1),
      14,
      dt,
    )
    previousTime = time
    previousAngle = angle
    wasGrounded = ground
    const impact = ground
      ? smooth(time - landed, 0, 0.055) *
        (1 - smooth(time - landed, 0.055, 0.24))
      : 0
    const air = ground
      ? 1 - smooth(time - landed, 0, 0.064)
      : smooth(time - takeoff, 0, 0.085)
    const fall = ground ? 1 : smooth(-vy, -4, 9)
    const stride = Math.sqrt(run) * (1 - air)
    const beat = sin(phase) * stride
    const breath = sin(time * 3.35)
    const rest = (1 - run) * (1 - air) * (swing ? 0 : 1)
    const blink = 1 - 0.97 * Math.pow(Math.max(0, cos(time * 1.72 + 1.65)), 180)
    for (const eye of eyes) eye.scale.y = blink
    const spin = swing && combo === 2
    const plant = swing
      ? smooth(progress, 0, 0.22) * (1 - smooth(progress, 0.55, 1)) * (1 - air)
      : 0
    const bend =
      0.014 +
      0.072 * plant +
      0.105 * impact +
      0.042 * stride -
      0.084 * beat * beat +
      0.008 * rest * breath
    body.position.set(
      0.043 * cos(phase) * stride + 0.019 * rest * sin(time * 1.7),
      -bend,
      0,
    )

    // Position the ankle first, then solve the thigh and shin angles for it.
    // The support foot travels backward as the body advances over it.
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1
      const cycle = phase + i * PI
      const back = Math.max(0, -cos(cycle))
      const lift = back * back * stride
      const z =
        -0.288 * sin(cycle) * stride * (1 - 0.5 * plant) +
        0.033 * s +
        s * plant * (spin ? 0.05 : combo === 1 ? -0.19 : 0.16)
      const pivot = spin && i === 1 ? 0.24 * plant : 0
      const y = 0.486 - bend - 0.215 * lift - pivot
      const reach = clamp(Math.hypot(y, z), 0.08, 0.486)
      const knee = Math.acos(
        clamp(
          (reach * reach - 0.281 ** 2 - 0.205 ** 2) / (2 * 0.281 * 0.205),
          -1,
          1,
        ),
      )
      const hip =
        -Math.atan2(z, y) -
        Math.atan2(0.205 * sin(knee), 0.281 + 0.205 * cos(knee))
      const leapHip = i ? 0.55 - 1.15 * fall : -1.54 + 0.87 * fall
      legs[i].rotation.x = mix(hip, leapHip, air)
      knees[i].rotation.x = mix(knee, (i ? 1.18 : 1.46) - 0.53 * fall, air)
      ankles[i].rotation.x = mix(
        -hip - knee + 0.57 * lift,
        -0.14 + 0.45 * fall,
        air,
      )
      legs[i].rotation.z =
        s * (0.035 + 0.17 * impact + 0.12 * air + 0.15 * plant)
    }
    const basePitch = 0.265 * run + 0.29 * impact + air * (0.18 - 0.32 * fall)
    const normalYaw = -0.19 * beat + 0.053 * rest * sin(time * 1.7)
    torso.position.y = 0.69 + 0.019 * breath * rest
    // Resample the same swing for the live pose and the translucent blade trail.
    function strike(t) {
      const weight = swing ? smooth(t, 0, 0.115) * (1 - smooth(t, 0.57, 1)) : 0
      const cut = smooth(t, 0.092, 0.43)
      const side = combo === 1 ? -1 : 1
      const arc = side * (2 * cut - 1)
      const thrust = weight * sin(cut * PI)
      const twist = spin ? 2 * PI * smooth(t, 0.06, 0.82) : 0
      body.rotation.y = twist
      torso.rotation.set(
        basePitch + 0.15 * thrust - 0.09 * weight,
        mix(normalYaw, spin ? -0.19 : 0.74 * arc, weight),
        -0.072 * beat - lean * 0.24 + 0.092 * weight * arc,
        'YXZ',
      )
      const ready = (1 - air) * (1 - weight)
      arms[0].rotation.set(
        mix(
          mix(-0.39 - 0.23 * beat - 0.08 * run + 0.025 * breath,
            -0.585 + 0.038 * breath, air),
          -1.14 - 0.3 * thrust,
          weight,
        ),
        weight * (spin ? -0.89 : 0.8 * arc),
        -0.32 - 0.34 * air - 0.23 * weight - 0.14 * ready,
        'YXZ',
      )
      elbows[0].rotation.x = mix(
        mix(-0.89 - 0.15 * run + 0.08 * beat, -0.57 - 0.67 * run, air),
        -0.13 - 0.33 * (1 - cut),
        weight,
      )
      arms[1].rotation.set(
        -0.11 + 0.55 * beat - 0.22 * air + 0.58 * weight -
          ready * (0.14 + 0.49 * beat),
        0.14,
        0.32 + 0.47 * air + 0.4 * weight,
      )
      elbows[1].rotation.x =
        -0.42 - 0.39 * run - 0.15 * rest * breath + 0.26 * weight
      buckler.rotation.set(0.29 + 0.3 * run - 0.44 * weight, 0.29, 0)
      // Keep the shield facing forward as the shoulders rotate through a step.
      guard.copy(torso.quaternion).multiply(arms[1].quaternion)
        .multiply(elbows[1].quaternion).invert()
      target.setFromEuler(angles.set(-0.24, 0.39, 0.05, 'YXZ'))
      buckler.quaternion.slerp(guard.multiply(target), 0.92 * ready)
      const pitch = mix(
        0.24 - 0.35 * run - 0.63 * air - 0.42 * impact,
        spin ? -0.07 : 0.34 * arc - 0.12,
        weight,
      )
      const yaw = mix(
        -0.64 - 0.53 * run - 0.45 * air,
        spin ? -1.25 : 0.86 * arc + 0.21,
        weight,
      )
      wrist.setFromEuler(
        angles.set(pitch, yaw, mix(-0.69, 0.22 * side, weight), 'YXZ'),
      )
      // Set the guard relative to the ground so leaning into a sprint
      // doesn't tip the sword down. Release it for jumps and attacks.
      target.setFromEuler(angles.set(
        -1.13 + 0.12 * run + 0.045 * beat + 0.018 * breath,
        -0.98 - 0.12 * run, -0.17, 'YXZ'))
      guard.copy(torso.quaternion).invert().multiply(target)
      wrist.slerp(guard, ready)
      sword.quaternion
        .copy(arms[0].quaternion)
        .multiply(elbows[0].quaternion)
        .invert()
        .multiply(wrist)
    }
    trail(swing, spin, progress, strike)
    strike(progress)
    head.rotation.set(
      -0.24 - 0.76 * torso.rotation.x + 0.022 * breath + 0.106 * impact,
      -0.71 * torso.rotation.y + 0.13 * lean + 0.083 * rest * sin(time * 1.73),
      0.049 * beat + 0.094 * lean + 0.027 * breath,
    )
    for (const tail of tails)
      tail(
        time,
        run,
        air * (ground ? 0.4 : clamp(-vy * 0.045, -0.29, 0.4)) - impact * 0.22,
        lean - 0.28 * torso.rotation.y + (spin ? 0.9 * sin(progress * PI) : 0),
      )
  }
}

// Sample in character space, so the streak stays attached even on a slow frame.
function bladeTrail(root, sword) {
  const count = 14,
    geo = new T.PlaneGeometry(1, 1, 1, count)
  const pos = geo.attributes.position,
    colors = []
  for (let i = 0; i <= count; i++)
    for (let j = 0; j < 2; j++)
      colors.push(
        1,
        0.78 + 0.18 * j,
        0.29 + 0.47 * j,
        (i / count) * (0.14 + 0.74 * j),
      )
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 4))
  const ribbon = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
    }),
  )
  root.add(ribbon)
  ribbon.frustumCulled = false
  ribbon.visible = false
  const inverse = new T.Matrix4(),
    matrix = new T.Matrix4(),
    point = new T.Vector3()
  return (swing, spin, t, sample) => {
    const end = spin ? 0.8 : 0.45
    ribbon.visible = swing && t > 0.103 && t < end + 0.15
    if (!ribbon.visible) return
    root.updateWorldMatrix(true, false)
    inverse.copy(root.matrixWorld).invert()
    ribbon.material.opacity = 1 - T.MathUtils.smoothstep(t, end, end + 0.15)
    for (let i = 0; i <= count; i++) {
      sample(Math.max(0.095, t - (1 - i / count) * (spin ? 0.21 : 0.23)))
      sword.updateWorldMatrix(true, false)
      matrix.multiplyMatrices(inverse, sword.matrixWorld)
      for (let j = 0; j < 2; j++) {
        point.set(0, 0, j ? 1.406 : 0.75).applyMatrix4(matrix)
        pos.setXYZ(i * 2 + j, point.x, point.y, point.z)
      }
    }
    pos.needsUpdate = true
  }
}
