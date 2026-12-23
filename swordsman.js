import { classes, spinTurns } from './classes.js'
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
  return g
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
// Measured from the grip. The bright edge of a cut reaches past the steel.
const bladeTip = 1.72
const slashTip = bladeTip + 0.24
// Extra collision reach only. The blade and ribbon still use their original tips.
export const attackRange = 0.84 + slashTip + 1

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
      c = edge(i + 1, bladeTip - 0.38),
      d = edge(i, bladeTip - 0.38)
    vertices.push(
      ...a,
      ...b,
      ...c,
      ...a,
      ...c,
      ...d,
      ...d,
      ...c,
      0,
      0,
      bladeTip,
    )
  }
  const blade = new T.BufferGeometry()
  blade.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  blade.computeVertexNormals()
  // Grow the steel out from the crossguard. The hilt stays in the hand.
  const steelBlade = joint(sword, 0, 0, 0.245)
  steelBlade.name = 'Blade'
  part(steelBlade, blade, 0xe1f6ff, 0, 0, -0.245, metal)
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
  const emblem = leaf(buckler, 0, 0.078, 0.262)
  // Bake the raised emblem in the same local coordinates as the shield face.
  emblem.updateMatrix()
  for (const lobe of [...emblem.children]) {
    lobe.applyMatrix4(emblem.matrix)
    buckler.add(lobe)
  }
  buckler.remove(emblem)
  return { sword, buckler, steelBlade }
}

// Shade the actual wood, emblem and rim. No geometry projects off the face.
function shieldChime(buckler) {
  const age = { value: 1 }
  buckler.name = 'Buckler'
  buckler.userData.impactAge = age
  for (const child of buckler.children) {
    const material = child.material.clone()
    child.material = material
    material.onBeforeCompile = (shader) => {
      shader.uniforms.impactAge = age
      shader.vertexShader =
        'varying vec3 shieldPoint;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nshieldPoint = position;',
        )
      shader.fragmentShader =
        'varying vec3 shieldPoint; uniform float impactAge;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
          if (impactAge < 0.54 && shieldPoint.z > 0.03) {
            float radius = length(shieldPoint.xy);
            for(int i = 0; i < 3; ++i) {
              float t = (impactAge - float(i)*0.074)/0.39;
              if(t >= 0.0 && t < 1.0){
                float distanceToWave = abs(radius - mix(0.045, 0.383, t*(1.65-0.65*t)));
                float intensity = (1.0-smoothstep(0.004,0.026,distanceToWave))
                                  * (1.0-smoothstep(0.65,1.0,t));
                vec3 glow = i==0 ? vec3(1.0) : (i==1 ? vec3(0.08,0.95,1.0) : vec3(1.0,0.84,0.25));
                outgoingLight = mix(outgoingLight,glow,intensity);
              }
            }
          }
          #include <opaque_fragment>
        `,
        )
    }
  }
  return (elapsed) => {
    age.value = elapsed
  }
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
// Contact, push-off, extension, heel kick, passing, knee drive, reach, catch.
// Blend the loop into the planted walk only as the stick approaches full tilt.
const sprintKeys = [
  [-0.48, 1.12, -0.64],
  [0.31, 0.55, -0.44],
  [0.92, 0.69, -0.22],
  [0.49, 1.73, -0.41],
  [-0.53, 2.22, -0.47],
  [-1.39, 1.76, -0.21],
  [-1.29, 0.55, 0.49],
  [-0.85, 0.48, 0.29],
]
function sprintAngle(cycle, axis) {
  const key = (cycle * 4) / PI
  const frame = Math.floor(key)
  const t = key - frame
  // Backpedaling runs the cycle through negative frames.
  const count = sprintKeys.length
  const i = T.MathUtils.euclideanModulo(frame, count)
  const a = sprintKeys[(i + count - 1) % count][axis]
  const b = sprintKeys[i][axis]
  const c = sprintKeys[(i + 1) % count][axis]
  const d = sprintKeys[(i + 2) % count][axis]
  const start = (c - a) / 2
  const end = (d - b) / 2
  return (
    b +
    t *
      (start +
        t * (3 * (c - b) - 2 * start - end + t * (2 * (b - c) + start + end)))
  )
}
// A variant builds its outfit once, before baking, and may return a pose
// callback. Attach moving parts to joints: static meshes are merged per joint.
export function createSwordsman(root, color, variant = null) {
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
  const { sword, buckler, steelBlade } = equipment(...hands)
  sword.visible = buckler.visible = !variant
  const animateVariant = variant?.({
    body,
    torso,
    head,
    arms,
    hands,
    elbows,
    legs,
    knees,
    ankles,
    sword,
    buckler,
    color,
    helpers: {
      joint,
      oval,
      band,
      box,
      part,
      sweep,
      leaf,
      bake,
      gold,
      steel,
      trim,
      hide,
      dark,
      cream,
      leather,
      metal,
      paint,
    },
  })
  bake(body)
  const blade = steelBlade.children[0]
  // Each local player can be at a different point in their charge.
  blade.material = blade.material.clone()
  blade.material.emissive.setHex(0xffa319)
  const chime = shieldChime(buckler)
  // The shared paint and metal must never flash on a teammate.
  const hurtPaint = paint.clone(), hurtMetal = metal.clone()
  body.traverse(part => {
    if (part.material === paint) part.material = hurtPaint
    else if (part.material === metal) part.material = hurtMetal
  })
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
  return function pose(player, run, progress, attacking, time) {
    const flash = player.downed
      ? 0.72 * (1 - smooth(player.fall, 0, 0.32))
      : smooth(player.hurtTime ?? 0, 0.19, 0.38)
    hurtPaint.emissive.setRGB(2.2 * flash, 0.075 * flash, 0.025 * flash)
    hurtMetal.emissive.copy(hurtPaint.emissive)
    const {
      phase,
      ground,
      vy,
      angle,
      combo,
      reaction = 0,
      shieldImpact = false,
    } = player
    const cast = !variant && player.cast
    const swing = !variant && !cast && attacking
    const ultimate = cast?.type === 'ultimate'
    const t = cast ? clamp(cast.progress, 0, 1) : 0
    const smash = cast?.type === 'special'
    const spec = classes.swordsman.casts.ultimate
    const spinTime = t * spec.duration
    const spinEnd = spec.windup + spec.turns * spec.turnTime
    const turns = ultimate ? spinTurns(spec, t) : 0
    const whirl = ultimate
      ? smooth(spinTime, 0, spec.windup) *
        (1 - smooth(spinTime, spinEnd, spec.duration))
      : 0
    const wind = smash ? smooth(t, 0, 0.24) * (1 - smooth(t, 0.8, 1)) : 0
    const charge = ultimate
      ? whirl
      : smooth(t, 0, 0.59) * (1 - smooth(t, 0.775, 0.965))
    const slam = smash ? smashCut(t) : 0
    const coil = smash ? smooth(t, 0.41, 0.55) * (1 - smooth(t, 0.55, 0.59)) : 0
    const rebound = smash ? sin(PI * smooth(t, 0.77, 0.92)) : 0
    const leap = smash ? smashJump(t) : 0
    const heavyLand = smash
      ? smooth(t, 0.695, 0.72) * (1 - smooth(t, 0.77, 0.875))
      : 0
    steelBlade.scale.set(
      1 + charge * (ultimate ? 2.65 : 2.2),
      1 + charge * 1.9,
      1 +
        charge *
          (ultimate ? (spec.radius - 1.11) / (bladeTip - 0.245) - 1 : 1.63),
    )
    blade.material.emissiveIntensity =
      charge * ((ultimate ? 0.24 : 0.6) + 0.26 * sin(t * 36) ** 2 + heavyLand * 0.65)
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
    const elapsed = shieldImpact ? 0.54 - reaction : 1
    chime(elapsed)
    const vibration = sin(elapsed * 65) * Math.exp(-elapsed * 9)
    const recoil = shieldImpact
      ? smooth(elapsed, 0, 0.05) * (1 - smooth(elapsed, 0.05, 0.23))
      : smooth(reaction, 0.32, 0.54)
    const dash = !variant && player.evade ? player.evade.progress : 0
    const defending = Math.max(player.brace ?? 0, smooth(dash, 0, 0.16) * (1 - smooth(dash, 0.72, 1)))
    const sprint = smooth(run, 0.46, 1) * (1 - air)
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
    const drive = plant * smooth(progress, 0.16, 0.38)
    const bounce = sprint * (0.105 * beat * beat - 0.022)
    const hop = spin
      ? smooth(progress, 0.14, 0.37) * (1 - smooth(progress, 0.47, 0.71))
      : 0
    const landing = spin
      ? smooth(progress, 0.62, 0.735) * (1 - smooth(progress, 0.735, 1))
      : 0
    const bend =
      whirl * (0.092 + 0.034 * cos(turns * 4 * PI)) +
      0.084 * wind * (1 - leap) +
      0.105 * heavyLand +
      0.095 * coil -
      0.047 * rebound +
      0.173 * defending +
      0.05 * recoil +
      0.014 +
      (spin
        ? 0.139 * plant * (1 - hop) + 0.067 * landing
        : 0.116 * plant + 0.039 * drive) -
      bounce +
      0.105 * impact +
      0.042 * stride -
      0.084 * beat * beat +
      0.008 * rest * breath
    body.position.set(
      (0.043 + 0.04 * sprint) * cos(phase) * stride +
        0.019 * rest * sin(time * 1.7),
      -bend + 0.19 * hop + 1.18 * leap,
      spin
        ? 0
        : 0.19 * drive -
            0.068 * plant +
            defending * (0.076 - recoil * 0.09) +
            wind * (0.19 * slam - 0.065),
    )

    // Position the ankle first, then solve the thigh and shin angles for it.
    // The support foot travels backward as the body advances over it.
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1
      const cycle = phase + i * PI
      const back = Math.max(0, -cos(cycle))
      const lift = back * back * stride
      // During contact the sole travels back by the exact distance covered
      // per radian of stride. Release into the keyed heel kick at toe-off.
      const contact = Math.atan2(sin(cycle), cos(cycle))
      const planted =
        (1 - smooth(Math.abs(contact), 0.43, 0.93)) *
        smooth(run, 0.06, 0.32) *
        (1 - air) *
        (1 - plant)
      const travel = run > 0 ? (6.7 * run) / (6 * Math.sqrt(run) + 11 * run) : 0
      const z = mix(
        -0.288 * sin(cycle) * stride * (1 - 0.5 * plant) +
          (0.033 + 0.2 * defending + 0.125 * wind) * s +
          s * plant * (spin ? 0.05 : combo === 1 ? -0.31 : 0.28) -
          body.position.z,
        -contact * travel,
        planted,
      )
      const y = 0.486 - bend - 0.215 * lift + 0.003 * planted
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
      legs[i].position.x = s * 0.215 - planted * body.position.x
      legs[i].rotation.y = s * 0.16 * (1 - planted)
      legs[i].rotation.z =
        s *
        (0.035 + 0.17 * impact + 0.12 * air + 0.31 * plant + 0.09 * sprint) *
        (1 - planted)
      legs[i].rotation.z += s * (0.27 * defending + 0.29 * wind)
      // Counter the wide hip angle so the boots sit flat in the brace.
      if (defending > 0 || wind > 0) {
        guard.copy(legs[i].quaternion).multiply(knees[i].quaternion).invert()
        target.setFromEuler(angles.set(0, s * 0.24, 0))
        ankles[i].quaternion.slerp(
          guard.multiply(target),
          Math.max(defending, wind) * (1 - air) * (1 - lift),
        )
      }
      const speed = sprint * (1 - plant) * (1 - planted)
      if (speed > 0) {
        legs[i].rotation.x = mix(
          legs[i].rotation.x,
          sprintAngle(cycle, 0),
          speed,
        )
        knees[i].rotation.x = mix(
          knees[i].rotation.x,
          sprintAngle(cycle, 1),
          speed,
        )
        ankles[i].rotation.x = mix(
          ankles[i].rotation.x,
          sprintAngle(cycle, 2),
          speed,
        )
      }
      if (whirl) {
        const pivot = sin(2 * PI * turns) * s
        legs[i].rotation.x = mix(
          legs[i].rotation.x,
          -0.48 + 0.33 * pivot,
          whirl,
        )
        legs[i].rotation.z += s * 0.21 * whirl
        knees[i].rotation.x = mix(
          knees[i].rotation.x,
          0.94 - 0.39 * pivot,
          whirl,
        )
        ankles[i].rotation.x = mix(ankles[i].rotation.x, -0.42, whirl)
      }
      if (spin || leap > 0) {
        const tuck = hop + leap
        legs[i].rotation.x = mix(legs[i].rotation.x, i ? -1.21 : 0.23, tuck)
        knees[i].rotation.x = mix(knees[i].rotation.x, i ? 1.48 : 1.15, tuck)
        ankles[i].rotation.x = mix(
          ankles[i].rotation.x,
          i ? -0.16 : -0.56,
          tuck,
        )
      }
    }
    const basePitch =
      0.265 * run +
      sprint * (0.16 + 0.043 * cos(phase * 2)) +
      0.29 * impact +
      air * (0.18 - 0.32 * fall)
    const normalYaw =
      -(0.19 + 0.15 * sprint) * beat + 0.053 * rest * sin(time * 1.7)
    torso.position.y = 0.69 + 0.019 * breath * rest
    // Resample the same swing for the live pose and the translucent blade trail.
    function strike(t, cutPhase = slam) {
      const weight = swing
        ? smooth(t, 0, 0.15) * (1 - smooth(t, spin ? 0.72 : 0.62, 1))
        : 0
      const cut = smooth(t, 0.18, 0.445)
      const side = combo === 1 ? -1 : 1
      const arc = side * (2 * cut - 1 + 0.15 * (1 - smooth(t, 0.46, 0.7)) * cut)
      const thrust = weight * sin(cut * PI)
      // The shoulders coil first. Unwind on takeoff and land facing forward.
      const extend = spin
        ? smooth(t, 0.1, 0.24) * (1 - smooth(t, 0.65, 0.87))
        : 0
      body.rotation.y = spin ? 2 * PI * smooth(t, 0.135, 0.705) : 0
      torso.rotation.set(
        basePitch * (1 - weight) +
          weight * (-0.22 + 0.49 * cut) +
          0.31 * thrust,
        mix(normalYaw, 1.02 * arc, weight),
        -(0.072 + 0.072 * sprint) * beat - lean * 0.34 + 0.24 * weight * arc,
        'YXZ',
      )
      if (spin) {
        torso.rotation.set(
          mix(basePitch, 0.31 - 0.23 * extend, weight),
          mix(
            normalYaw,
            -0.85 + 1.22 * smooth(t, 0.12, 0.32) + 0.46 * smooth(t, 0.59, 0.76),
            weight,
          ),
          -0.08 * beat * (1 - weight) - 0.12 * weight * (1 - extend),
          'YXZ',
        )
      }
      const ready = (1 - air) * (1 - weight)
      torso.rotation.x =
        mix(torso.rotation.x, 0.36 + 0.018 * breath, defending) -
        recoil * (shieldImpact ? 0.11 : 0.42)
      torso.rotation.y = mix(torso.rotation.y, -0.66, defending)
      torso.rotation.z += 0.095 * defending
      if (wind) {
        // Lean back under the blade's weight and drive through the knees.
        torso.rotation.x = mix(torso.rotation.x, -0.23 + 0.84 * cutPhase, wind)
        torso.rotation.y = mix(torso.rotation.y, -0.34 + 0.73 * cutPhase, wind)
        torso.rotation.z = mix(torso.rotation.z, -0.14 + 0.08 * cutPhase, wind)
      }
      arms[0].rotation.set(
        mix(
          mix(
            -0.39 - (0.23 + 0.54 * sprint) * beat - 0.08 * run + 0.025 * breath,
            -0.585 + 0.038 * breath,
            air,
          ),
          spin ? -0.52 - 0.81 * extend : -1.32 - 0.27 * thrust,
          weight,
        ),
        weight * (spin ? -1.05 * extend : 0.91 * arc),
        -0.32 - 0.34 * air - 0.23 * weight - 0.14 * ready,
        'YXZ',
      )
      elbows[0].rotation.x = mix(
        mix(-0.89 - 0.15 * run + 0.08 * beat, -0.57 - 0.67 * run, air),
        spin ? -0.98 + 0.92 * extend : -0.13 - 0.33 * (1 - cut),
        weight,
      )
      arms[1].rotation.set(
        -0.11 +
          0.55 * beat -
          0.22 * air +
          0.58 * weight -
          ready * (0.14 + (0.49 - 0.4 * sprint) * beat),
        0.14,
        0.32 + 0.47 * air + 0.4 * weight,
      )
      elbows[1].rotation.x =
        -0.42 - 0.39 * run - 0.15 * rest * breath + 0.26 * weight
      if (spin) {
        arms[1].rotation.x = mix(arms[1].rotation.x, -0.21, weight)
        arms[1].rotation.z = mix(arms[1].rotation.z, 0.28, weight)
        elbows[1].rotation.x = mix(elbows[1].rotation.x, -0.96, weight)
      }
      arms[1].rotation.x = mix(
        arms[1].rotation.x,
        -1.64 + 0.44 * recoil,
        defending,
      )
      arms[1].rotation.y = mix(arms[1].rotation.y, 0.02, defending)
      arms[1].rotation.z = mix(arms[1].rotation.z, 0.13, defending)
      elbows[1].rotation.x = mix(
        elbows[1].rotation.x,
        -0.41 - 0.57 * recoil,
        defending,
      )
      arms[0].rotation.z -= 0.56 * defending
      arms[0].rotation.x += 0.42 * defending
      if (wind) {
        // Lift the hilt outside the head, then extend across the centre line.
        arms[0].rotation.x = mix(
          arms[0].rotation.x,
          -0.1 - 1.24 * cutPhase,
          wind,
        )
        arms[0].rotation.y = mix(
          arms[0].rotation.y,
          -0.18 + 0.03 * cutPhase,
          wind,
        )
        arms[0].rotation.z = mix(
          arms[0].rotation.z,
          -2.34 + 2.66 * cutPhase,
          wind,
        )
        elbows[0].rotation.x = mix(
          elbows[0].rotation.x,
          -0.64 + 0.48 * cutPhase,
          wind,
        )
        arms[1].rotation.x = mix(
          arms[1].rotation.x,
          -0.54 + 0.91 * cutPhase,
          wind,
        )
        arms[1].rotation.z = mix(
          arms[1].rotation.z,
          0.54 + 0.31 * cutPhase,
          wind,
        )
        elbows[1].rotation.x = mix(elbows[1].rotation.x, -0.65, wind)
      }
      if (whirl) {
        // Pivot over bent knees, sword arm extended and shield pulled in.
        torso.rotation.x = mix(torso.rotation.x, 0.14, whirl)
        torso.rotation.y = mix(torso.rotation.y, 0, whirl)
        torso.rotation.z = mix(torso.rotation.z, -0.04, whirl)
        arms[0].rotation.x *= 1 - whirl
        arms[0].rotation.y *= 1 - whirl
        arms[0].rotation.z = mix(arms[0].rotation.z, -PI / 2, whirl)
        elbows[0].rotation.x = mix(elbows[0].rotation.x, 0.4, whirl)
        arms[1].rotation.x = mix(arms[1].rotation.x, -0.75, whirl)
        arms[1].rotation.z = mix(arms[1].rotation.z, 0.13, whirl)
        elbows[1].rotation.x = mix(elbows[1].rotation.x, -1.28, whirl)
      }
      buckler.scale.setScalar(1 + 0.36 * defending)
      buckler.rotation.set(0.29 + 0.3 * run - 0.44 * weight, 0.29, 0)
      // Keep the shield facing forward as the shoulders rotate through a step.
      guard
        .copy(torso.quaternion)
        .multiply(arms[1].quaternion)
        .multiply(elbows[1].quaternion)
        .invert()
      target.setFromEuler(
        angles.set(
          -0.24 + 0.12 * vibration,
          0.39 * (1 - defending) + 0.09 * vibration,
          0.05,
          'YXZ',
        ),
      )
      buckler.quaternion.slerp(
        guard.multiply(target),
        mix(0.92 * ready + (spin ? 0.86 * weight : 0), 1, defending),
      )
      // Keep the grip behind the shield as the forearm pumps independently.
      buckler.position.set(0, 0, 0.211).applyQuaternion(buckler.quaternion)
      buckler.position.y -= 0.457
      buckler.position.z += 0.13
      const pitch = mix(
        0.24 - 0.35 * run - 0.63 * air - 0.42 * impact,
        spin
          ? -0.46 + 0.47 * extend + 0.62 * smooth(t, 0.65, 0.82)
          : 0.53 * arc - 0.24,
        weight,
      )
      const yaw = mix(
        -0.64 - 0.53 * run - 0.45 * air,
        spin
          ? -1.45 + 2.12 * smooth(t, 0.61, 0.81)
          : 0.78 * arc + 0.12 - 0.36 * Math.max(0, arc),
        weight,
      )
      wrist.setFromEuler(
        angles.set(pitch, yaw, mix(-0.69, 0.22 * side, weight), 'YXZ'),
      )
      // Set the guard relative to the ground so leaning into a sprint
      // doesn't tip the sword down. Release it for jumps and attacks.
      target.setFromEuler(
        angles.set(
          -1.13 + 0.12 * run + 0.045 * beat + 0.018 * breath + 0.56 * defending,
          -0.98 - 0.12 * run - 1.08 * defending,
          -0.17,
          'YXZ',
        ),
      )
      guard.copy(torso.quaternion).invert().multiply(target)
      wrist.slerp(guard, ready)
      if (wind) {
        // Pitch in player space to keep the strike on the locked aim line.
        const overhead = -1.94 - 0.21 * leap
        // Local X spans the two sharpened edges. Keep it in the swing
        // plane so the lower edge, rather than the tip, meets the ground.
        target.setFromEuler(
          angles.set(
            mix(overhead, 0.048 - 0.18 * rebound, cutPhase),
            0.07 * (1 - cutPhase),
            -PI / 2,
            'YXZ',
          ),
        )
        guard.copy(torso.quaternion).invert().multiply(target)
        wrist.slerp(guard, wind)
      }
      if (whirl) {
        target.setFromEuler(
          angles.set(0.025 * sin(2 * PI * turns), spec.startAngle, 0, 'YXZ'),
        )
        guard.copy(torso.quaternion).invert().multiply(target)
        wrist.slerp(guard, whirl)
      }
      sword.quaternion
        .copy(arms[0].quaternion)
        .multiply(elbows[0].quaternion)
        .invert()
        .multiply(wrist)
    }
    if (ultimate) {
      strike(0)
      const pivot = (n) => {
        body.rotation.y = 2 * PI * n
      }
      trail(true, false, spinTime, pivot, steelBlade.scale.z, spec)
      pivot(turns)
    } else if (smash) {
      trail(true, false, t, (u) => strike(0, smashCut(u)), steelBlade.scale.z)
    } else trail(swing, spin, progress, strike)
    if (!ultimate) strike(progress)
    head.rotation.set(
      -0.24 -
        0.76 * torso.rotation.x +
        0.022 * breath +
        0.106 * impact +
        0.13 * defending,
      -0.71 * torso.rotation.y +
        0.13 * lean +
        0.083 * rest * sin(time * 1.73) +
        0.56 * hop,
      0.049 * beat + 0.094 * lean + 0.027 * breath,
    )
    if (wind) head.rotation.x += wind * (0.085 + 0.12 * slam)
    if (player.downed) {
      const t = player.fall
      const flinch = sin(PI * smooth(t, 0, 0.39))
      const buckle = sin(PI * smooth(t, 0.09, 0.72))
      const land = smooth(t, 0.48, 0.77)
      const settle = sin(PI * smooth(t, 0.74, 1))
      body.position.set(0, -0.17 * buckle, 0)
      body.rotation.set(0, 0, 0)
      torso.rotation.set(-0.29 * flinch + 0.15 * land, 0.12 * buckle, -0.08 * flinch)
      head.rotation.set(-0.21 - 0.31 * flinch + 0.34 * buckle + 0.09 * settle,
        0.33 * land, 0.12 * buckle - 0.13 * land)
      for (const eye of eyes) eye.scale.y = 1 - 0.95 * smooth(t, 0.02, 0.18)
      for (let i = 0; i < 2; i++) {
        const side = i ? 1 : -1
        const kick = sin(PI * smooth(t, 0.32 + i * 0.09, 0.92 + i * 0.08))
        legs[i].rotation.set(-0.23 - 0.8 * buckle - (i ? 0.32 : 0.61) * kick + (i ? 0.26 : -0.19) * land,
          side * 0.25, side * (0.07 + 0.21 * land))
        knees[i].rotation.x = 0.51 + 1.04 * buckle + 0.32 * kick - (i ? 0.34 : -0.31) * land
        ankles[i].rotation.x = -0.24 - 0.24 * buckle + 0.32 * land
        arms[i].rotation.set(-0.33 - 0.62 * flinch + 0.48 * land - 0.26 * settle,
          0, side * (0.32 + 0.56 * buckle + (i ? 0.46 : 0.71) * land))
        elbows[i].rotation.x = -0.52 - 0.48 * flinch + 0.29 * land
      }
      // Keep the blade out beside the shoulder as the wrist relaxes.
      sword.quaternion.copy(torso.quaternion).multiply(arms[0].quaternion)
        .multiply(elbows[0].quaternion).invert()
        .multiply(target.setFromEuler(angles.set(-0.34, -0.68 - 0.96 * land, 0, 'YXZ')))
    }
    animateVariant?.({ player, run, progress, swing: attacking, time })
    for (const tail of tails)
      tail(
        time,
        run,
        air * (ground ? 0.4 : clamp(-vy * 0.045, -0.29, 0.4)) -
          impact * 0.22 -
          sprint * (0.18 + 0.09 * sin(phase * 2)) +
          0.25 * heavyLand -
          0.17 * leap,
        lean -
          0.28 * torso.rotation.y +
          0.96 * whirl +
          (spin ? 0.9 * sin(progress * PI) : 0),
      )
  }
}

// A short hang at the top, then a fast cut and a held contact pose.
function smashJump(t) {
  const u = T.MathUtils.clamp((t - 0.56) / 0.16, 0, 1)
  return 0.88 * 4 * u * (1 - u)
}
function smashCut(t) {
  return T.MathUtils.smoothstep(t, 0.632, 0.72) ** 1.5
}

// Sample in character space, so the streak stays attached even on a slow frame.
// A low, translucent wake follows the blade. Its bright rim is at hit radius.
function spinWake(root) {
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { angle: { value: 0 }, strength: { value: 0 } },
    vertexShader: `
      varying vec2 p;
      void main() {
        p = (uv - .5) * 2.24;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 p;
      uniform float angle, strength;
      float band(float d, float width) {
        return exp(-d*d / (width*width));
      }
      void main() {
        float r = length(p);
        if (r < .26 || r > 1.12) discard;
        float a = atan(p.x, -p.y) - angle;
        float sweep = pow(.5 + .5*cos(a + .65), 3.);
        float echo = pow(.5 + .5*cos(a - 2.15), 5.);
        float ripple = .007*sin(5.*a) + .004*sin(11.*a);
        float rim = band(r - .985, .014);
        float haze = band(r - .955, .078);
        float gold = band(r - .96 - ripple, .034) * (.17 + sweep + .65*echo);
        float wind = 0.;
        for (int i = 0; i < 5; i++) {
          float n = float(i);
          float arc = a + n*2.4 + .28*sin(angle+n);
          float line = .89 - n*.112 + .046*sin(arc) + ripple*.4;
          wind += band(r-line, .009 + .004*n) * pow(.5+.5*cos(arc), 3.);
        }
        float hot = clamp(.75*rim + gold + .34*wind, 0., 1.);
        vec3 color = mix(vec3(.98,.16,.006), vec3(1.,.85,.34), hot);
        float alpha = .54*haze + .36*rim + .78*gold + .68*wind
                    + .095*band(r-.72,.24);
        gl_FragColor = vec4(color, strength * min(alpha, .98));
        #include <colorspace_fragment>
      }`,
  })
  const wake = new T.Mesh(new T.PlaneGeometry(1, 1), material)
  wake.rotation.x = -PI / 2
  wake.position.y = 0.12
  wake.visible = false
  root.add(wake)
  return (spec, t, end) => {
    wake.visible = !!spec && t > spec.windup && t < end + 0.18
    if (!wake.visible) return
    wake.scale.setScalar(2.24 * spec.radius)
    material.uniforms.angle.value = spec.startAngle + 2 * PI * spinTurns(spec, t / spec.duration)
    material.uniforms.strength.value =
      T.MathUtils.smoothstep(t, spec.windup, spec.windup + 0.095) *
      (1 - T.MathUtils.smoothstep(t, end, end + 0.18))
  }
}

function bladeTrail(root, sword) {
  const wake = spinWake(root)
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
  const normalTrail = ribbon.material
  const crescent = new T.ShaderMaterial({
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
    uniforms: { opacity: { value: 1 } },
    vertexShader: `
      varying vec2 st;
      void main(){
        st=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 st;
      uniform float opacity;
      void main(){
        float bright=smoothstep(.49,.54,st.x)*(1.-smoothstep(.88,.93,st.x));
        vec3 ember=mix(vec3(1.,.09,.008),vec3(1.,.61,.035),st.x);
        vec3 color=mix(ember,vec3(1.,1.,.86),bright);
        float alpha=opacity*(1.-smoothstep(.66,1.,st.y))*smoothstep(.0,.27,st.x);
        gl_FragColor=vec4(color,alpha);
        #include <colorspace_fragment>
      }`,
  })
  root.add(ribbon)
  ribbon.frustumCulled = false
  ribbon.visible = false
  const inverse = new T.Matrix4(),
    matrix = new T.Matrix4(),
    point = new T.Vector3()
  return (swing, spin, t, sample, bladeScale = 0, whirl = null) => {
    const smash = bladeScale > 0
    const start = whirl ? whirl.windup : smash ? 0.64 : 0.18
    const end = whirl
      ? start + whirl.turnTime * whirl.turns
      : smash
        ? 0.72
        : spin
          ? 0.7
          : 0.45
    wake(whirl, t, end)
    const fade = smash ? 0.068 : 0.15
    ribbon.visible = swing && t > start && t < end + fade
    if (!ribbon.visible) return
    root.updateWorldMatrix(true, false)
    inverse.copy(root.matrixWorld).invert()
    ribbon.material = smash ? crescent : normalTrail
    const opacity = 1 - T.MathUtils.smoothstep(t, end, end + fade)
    if (smash) crescent.uniforms.opacity.value = opacity * (whirl ? 0.58 : 1)
    else normalTrail.opacity = opacity
    for (let i = 0; i <= count; i++) {
      const u = i / count
      const sampleTime = Math.max(
        start,
        smash
          ? Math.min(t, end) -
              (1 - u) * 0.077 +
              (1 - u) * Math.max(0, t - end) * 0.65
          : t - (1 - u) * (spin ? 0.25 : 0.26),
      )
      if (whirl)
        sample(
          spinTurns(
            whirl,
            (t - (1 - u) * Math.min(t - start, whirl.turnTime * 0.48)) / whirl.duration,
          ),
        )
      else sample(sampleTime)
      sword.updateWorldMatrix(true, false)
      matrix.multiplyMatrices(inverse, sword.matrixWorld)
      for (let j = 0; j < 2; j++) {
        // Taper the slash to a point behind the blade.
        const radius = smash
          ? 0.245 +
            (bladeTip - 0.245) * bladeScale -
            (j ? 0 : 1.18 * Math.sqrt(u))
          : j
            ? slashTip
            : 0.88
        point.set(0, 0, radius).applyMatrix4(matrix)
        if (smash && !whirl)
          point.y += 1.18 * (smashJump(sampleTime) - smashJump(t))
        pos.setXYZ(i * 2 + j, point.x, point.y, point.z)
      }
    }
    pos.needsUpdate = true
  }
}
