import * as T from 'three'

const { sin, cos, hypot, atan2, PI } = Math
// Radius samples around the shoreline, clockwise from east in map coordinates.
const params = new URLSearchParams(location.search)
export const level = params.has('practice') ? 1 : ({ 2: 2, 3: 3 }[Number(params.get('level'))] || 1)
export const maps = [
  { name: 'Elder Sapling', water: 0x23c8c4, ground: 0x87c83c, moss: 0x629c28 },
  { name: 'Amber Orchard', water: 0x348e9e, ground: 0xe5aa4f, moss: 0xba5e31 },
  { name: 'Frostfall Ridge', water: 0x47629d, ground: 0xb4dcec, moss: 0x6697c4 },
]
export const map = maps[level - 1]
const meadow = [
  0.84, 0.93, 1.18, 1.14, 0.96, 0.88, 0.94, 1.02, 1, 0.99, 1.02, 1.04, 0.91,
  0.93, 1, 1.03, 1.04, 1, 1.02, 1.05, 1.02, 1.06, 1, 0.88, 0.81, 0.94, 1, 1.02,
  1.02, 1.03, 0.98, 0.91,
]
// A broad eastern orchard and a smaller clearing around the western sapling.
export const orchardScale = 1.15
const orchardPoint = (x,z) => ({ x: x * orchardScale, z: z * orchardScale })
const orchardVector = ([x,z]) => new T.Vector3(x,0,z).multiplyScalar(orchardScale)
const orchardCenter = orchardPoint(8,-2)
const orchardCurve = new T.CatmullRomCurve3([
  [-3,0], [-2.4,-2.8], [0,-4.1], [2.4,-4.5], [4,-6.6],
  [5.5,-9.2], [8.5,-10.4], [11,-9.6], [12.8,-8.3], [15.6,-8.8],
  [18.8,-7.9], [20,-5.5], [19.6,-2.9], [18.5,-1], [16.1,0.5],
  [15.6,2.4], [14,5], [11.5,5.8], [8.4,4.6], [6,4.4],
  [3.1,4], [0.6,4.8], [-1.8,3.7],
].map(orchardVector), true)
const orchardOutline = orchardCurve.getPoints(92).slice(0,-1)
// Keep artillery inside its 13-unit range as the orchard expands.
export const orchardMortars = [orchardPoint(7.8,-8), orchardPoint(10.7,3.25)]
export const orchardLanes = [
  [[7,-8.1],[8.5,-7.3],[9.8,-6.6]],
  [[16,-4.6],[17.5,-4.1],[15.5,-3.3]],
  [[11.5,4.3],[12.8,3.8],[13.5,2.9]],
].map(sites => sites.map(([x,z]) => orchardPoint(x,z)))
const cross = (a, b) => a.x * b.z - a.z * b.x
function orchardRim(angle, scale, center = { x: 0, z: 0 }) {
  const d = { x: 14 * cos(angle), z: 10.4 * sin(angle) }
  let nearest = Infinity
  for (let i = 0; i < orchardOutline.length; i++) {
    const a = orchardOutline[i], b = orchardOutline[(i + 1) % orchardOutline.length]
    const edge = { x: b.x - a.x, z: b.z - a.z }
    const den = cross(d, edge)
    if (Math.abs(den) < 1e-9) continue
    const rel = { x: a.x - center.x, z: a.z - center.z }
    const t = cross(rel, edge) / den, u = cross(rel, d) / den
    if (t > 0 && u >= 0 && u <= 1) nearest = Math.min(nearest, t)
  }
  const r = Number.isFinite(nearest) ? nearest * scale : 0
  return { x: center.x + d.x * r, z: center.z + d.z * r }
}
const coast = level === 1 ? meadow : meadow.map((_, i) => {
  const a = i * PI / 16
  return level === 2
    ? 0.99 + 0.15 * cos(4 * a + 0.5) + 0.05 * sin(3 * a)
    : 0.91 - 0.12 * cos(6 * a) - 0.07 * cos(2 * a) + 0.035 * sin(9 * a)
})
const turn = (2 * PI) / coast.length
export function rimPoint(angle, scale = 1) {
  if (level === 2) return orchardRim(angle, scale)
  const t = (angle / turn + coast.length) % coast.length
  const i = Math.floor(t)
  const radius =
    scale * T.MathUtils.lerp(coast[i], coast[(i + 1) % coast.length], t - i)
  return { x: 14 * cos(angle) * radius, z: 10.4 * sin(angle) * radius }
}
export function fraction(x, z) {
  if (level === 2) {
    const dx = x - orchardCenter.x, dz = z - orchardCenter.z
    const rim = orchardRim(atan2(dz / 10.4, dx / 14), 1, orchardCenter)
    return hypot(dx, dz) / hypot(rim.x - orchardCenter.x, rim.z - orchardCenter.z)
  }
  const rim = rimPoint(atan2(z / 10.4, x / 14))
  return hypot(x, z) / hypot(rim.x, rim.z)
}

export function clampToIsland(p, limit) {
  const scale = Math.max(1, fraction(p.x, p.z) / limit)
  if (scale === 1) return
  const center = level === 2 ? orchardCenter : { x: 0, z: 0 }
  p.x = center.x + (p.x - center.x) / scale
  p.z = center.z + (p.z - center.z) / scale
}

export const outlinePoints = level === 2 ? orchardOutline : coast.map((_, i) => rimPoint(i * turn))

export function buildIsland({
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
}) {
  // One outline drives the grassy top, tapered cliff, player bounds and spawn positions.
  const outline = new T.Shape()
  outlinePoints.forEach(({ x, z }, i) => {
    if (!i) outline.moveTo(x, -z)
    else outline.lineTo(x, -z)
  })
  outline.closePath()
  const top = new T.ShapeGeometry(outline).rotateX(-PI / 2)
  mesh(land, top, map.ground, 0, 0, 0)
  function band(y, bottom, a, b, color) {
    const vertices = []
    for (let i = 0; i < outlinePoints.length; i++) {
      const p = outlinePoints[i], q = outlinePoints[(i + 1) % outlinePoints.length]
      const center = level === 2 ? orchardCenter : { x: 0, z: 0 }
      const vertex = (v, height, s) => [v.x * s + center.x * (1-s), height, v.z * s + center.z * (1-s)]
      const u = vertex(p,y,a),
        v = vertex(q,y,a)
      const w = vertex(p,bottom,b), t = vertex(q,bottom,b)
      vertices.push(...u, ...v, ...w, ...w, ...v, ...t)
    }
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    geometry.computeVertexNormals()
    mesh(land, geometry, color, 0, 0, 0)
  }
  band(0, -0.27, 1, 1.004, map.moss)
  band(-0.27, -0.8, 1.004, 0.99, level === 3 ? 0x96c9ec : 0xaa6436)
  band(-0.8, -1.95, 0.99, 0.94, 0x768985)
  band(-1.95, -3.2, 0.94, 0.79, 0x899696)
  if (level === 2) {
    // Low, winding trails leave the center clear for combat.
    const trail = points => {
      const curve = new T.CatmullRomCurve3(points.map(orchardVector))
      curve.getSpacedPoints(Math.ceil(curve.getLength() / 0.65)).forEach(({x,z}, i) => {
        const r = 0.71 + 0.09 * sin(i * 1.75)
        ball(land, 0xf5c878, x, 0.001, z, r, 0.012, r).castShadow = false
        if (i % 2 === 0) {
          const slab = cone(land, 0xffdc98, x, 0.018, z + 0.12*sin(i), 0.32, 0.36, 0.035, 7)
          slab.scale.x = 1.36
          slab.rotation.y = i * 0.4
        }
      })
    }
    trail([[1,0],[3,-1.1],[6,-1.55],[10,-2.5],[13,-4.9],[17.6,-4.2]])
    trail([[9,-2.25],[10.6,-4.9],[8,-7.8]])
    trail([[3,-1],[4.7,1.7],[7,2.5],[11.9,3.5]])
    for (const [u,v,r] of [[5.8,-4.6,1.48],[8,0.35,1.26]]) {
      const {x,z} = orchardPoint(u,v)
      rock(x,z,r)
      rock(x+0.86*r,z+0.32*r,0.49*r)
      rock(x-0.65*r,z+0.56*r,0.32*r)
    }
    for (const [tx,tz,s] of [
      [-1.5,-2.4,0.78],[0.2,-3.3,0.95],[3.8,-5.6,0.73],
      [5.8,-8.5,0.93],[9.6,-9.2,0.8],[11,-8.3,1.03],
      [14.5,-7.7,0.93],[16.5,-7.5,1.12],[18.4,-6.5,0.75],
      [18.5,-2.6,0.69],[16.8,-1,0.83],[14.4,2.5,0.67],
      [10,4.2,0.48],[5.3,3.35,0.44],[-1,3.3,0.5],
    ]) {
      const {x,z} = orchardPoint(tx,tz)
      tree(x,z,s)
      for (let j=0; j<5; j++) {
        const u=x+0.85*cos(j*2), v=z+0.66*sin(j*2)
        ball(land, j%2 ? 0x799534 : 0x90ad39, u,0.16,v,0.54,0.35,0.46)
        if (j%2) ball(land,0xf44917,u,0.47,v,0.17)
      }
    }
  } else if (level === 3) {
    // Broken stepping-stone paths radiate from the sapling into the approaches.
    const paths = [3, 13, 19, 29]
    for (const i of paths) {
      for (let j = 0; j < 8; j++) {
        const a = i * turn + 0.12 * sin(j * 0.8)
        const p = rimPoint(a, 0.18 + j * 0.087)
        const slab = cone(land, 0x8abddc,
          p.x, 0.003, p.z, 0.53, 0.55, 0.018, 7)
        slab.scale.x = 1.35
        slab.rotation.y = j * 0.61
      }
    }
    const groves = [1, 6, 10, 15, 17, 20, 21, 24, 27, 31]
    for (const i of groves) {
      const p = rimPoint(i * turn, 0.92)
      tree(p.x, p.z, i < 16 ? 0.46 : 0.79 + 0.12 * sin(i))
    }
    for (const i of [0, 5, 9, 11, 14, 16, 18, 22, 25, 28, 30]) {
      const p = rimPoint(i * turn, 0.92)
      rock(p.x, p.z, 0.69)
      for (let j = -1; j <= 1; j++) {
        const crystal = cone(land, j ? 0x65bfed : 0xdafaff, p.x + j * 0.29,
          0.61, p.z, 0, 0.29, j ? 1.45 : 2.4, 5)
        crystal.rotation.z = -j * 0.36
      }
    }
  } else {
    for (const [i, size] of [
      [17, 0.59],
      [20, 0.78],
      [21, 0.52],
      [23, 0.63],
      [26, 0.75],
      [27, 0.5],
      [30, 0.65],
      [2, 0.54],
      [12, 0.48],
    ]) {
      const p = rimPoint(i * turn, 0.94)
      tree(p.x, p.z, size)
    }
    for (const i of [
      1.5, 2.7, 3, 6.5, 10, 10.35, 13, 14.6, 15, 18, 18.5, 19, 22, 25.5, 29, 30.5,
    ]) {
      const p = rimPoint(i * turn, 0.94)
      rock(p.x, p.z, 0.48 + 0.38 * Math.abs(sin(i * 5)))
    }
    for (const i of [
      1.15, 2.28, 3.35, 6.32, 9.8, 12.48, 14.1, 15.45, 16.65, 18.95, 20.52, 22.7,
      25.95, 27.55, 29.7,
    ]) {
      const p = rimPoint(i * turn, 0.916)
      for (let j = -1; j <= 1; j++) {
        ball(
          land,
          j === 0 ? 0x249344 : 0x65bd36,
          p.x + j * 0.39,
          0.23,
          p.z + 0.15 * cos(i + j),
          0.46,
          j === 0 ? 0.5 : 0.33,
          0.46,
        )
      }
      cone(land, 0xffefbd, p.x, 0.18, p.z + 0.54, 0.085, 0.14, 0.36)
      ball(land, 0xf34221, p.x, 0.38, p.z + 0.54, 0.31, 0.22, 0.31)
      ball(land, 0xffefbd, p.x + 0.07, 0.56, p.z + 0.58, 0.075, 0.038, 0.075)
    }
  }
  block(0, 0, 0.56)
  ball(land, 0x629c28, 0, 0.03, 0, 1.05, 0.14, 0.88)
  ball(land, 0xaa6436, 0, 0.14, 0, 0.72, 0.16, 0.64)
  for (let i = 0; i < 7; i++)
    ball(
      land,
      0xa39f89,
      0.88 * cos(i * 2),
      0.115,
      0.75 * sin(i * 2),
      0.09 + i * 0.009,
      0.09,
      0.12,
    )
  const stem = group(scene, 0, 0.23, 0)
  cone(stem, bark, -0.055, 0.45, 0, 0.079, 0.15, 1, 7).rotation.z = 0.12
  cone(stem, wood, 0.02, 1.06, 0, 0.052, 0.084, 0.49, 7).rotation.z = -0.59
  const leaf = group(stem, 0.14, 1.23, 0)
  const blade = new T.BufferGeometry()
  blade.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [
        0, 0, 0, 0.27, 0.36, 0, 0.65, 0.44, 0, 1.05, 0.35, 0, 0.68, -0.08, 0,
        0.32, -0.14, 0, 0.5, 0.16, 0.13,
      ],
      3,
    ),
  )
  blade.setIndex([0, 6, 1, 1, 6, 2, 2, 6, 3, 3, 6, 4, 4, 6, 5, 5, 6, 0])
  blade.computeVertexNormals()
  mesh(
    leaf,
    blade,
    new T.MeshStandardMaterial({
      color: 0x249344,
      side: T.DoubleSide,
      flatShading: true,
    }),
    0,
    0,
    0,
  )
  ball(leaf, 0x65bd36, 0.42, 0.14, 0.116, 0.43, 0.023, 0.025).rotation.z = 0.32
  leaf.rotation.x = -0.5
  return { stem, leaf }
}
