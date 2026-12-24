import * as T from 'three'

const { sin, cos, hypot, atan2, PI, min, max } = Math
export const frostScale = 1.2
const radiusX = 14 * frostScale, radiusZ = 10.4 * frostScale
const tau = 2 * PI
const distance = (a,b) => hypot(a.x-b.x, a.z-b.z)
// Radii are fractions of the island's elliptical footprint. Snow bridges
// are deliberately absent, so every approach crosses the frozen channel.
const banks = [[-1.26, 0.61], [0.72, 0.91], [2.93, 0.72]]
function iceLimits(a) {
  const inner = 0.365 + 0.028*sin(5*a) + 0.022*cos(8*a)
  let outer = 1.18
  for (const [center, width] of banks) {
    const u = atan2(sin(a-center), cos(a-center)) / width
    if (Math.abs(u) < 1) outer = min(outer, 0.93 - 0.29*Math.sqrt(1-u*u) + 0.025*sin(9*a))
  }
  return [inner, outer]
}
export function onIce(x,z) {
  const a = atan2(z/radiusZ, x/radiusX)
  const [inner,outer] = iceLimits(a)
  const r = hypot(x/radiusX,z/radiusZ)
  return r > inner && r < outer
}

export function frozenLake({ land, mesh, ball, rimPoint }) {
  const points = [], colors = [], faces = []
  const shades = [0xf1ffff,0x7bebff,0x3ba6df,0x52c5f2,0x81edff,0xe8ffff].map(c => new T.Color(c))
  for (let i=0; i<=192; i++) {
    const a = i*tau/192
    const [inside, bank] = iceLimits(a)
    const rim = rimPoint(a,0.988)
    const outside = min(bank, hypot(rim.x/radiusX,rim.z/radiusZ))
    const radii = [inside,inside+0.014,inside+0.07,outside-0.06,outside-0.013,outside]
    radii.forEach((r,j) => {
      const k = points.length/3
      points.push(radiusX*r*cos(a),0.012,radiusZ*r*sin(a))
      colors.push(...shades[j].toArray())
      if (i && j) faces.push(k-7,k-1,k, k-7,k,k-6)
    })
    if (i%3 === 0) {
      const r = inside + (outside-inside)*(0.50+0.31*sin(i*24))
      const streak = ball(land,0xacecff,radiusX*r*cos(a),0.016,radiusZ*r*sin(a),0.17+0.12*cos(i),0.005,0.024)
      streak.rotation.y = -0.42
      streak.castShadow = false
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points,3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors,3))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  mesh(land,geo,new T.MeshStandardMaterial({vertexColors:true,roughness:0.28}),0,0,0).castShadow = false
}

export function createFrost({scene, group, mesh, ball, cone, combat, guards, players,
  obstacles, burst, tone, fraction, clampToIsland, attackMarker, hitArea, steer}) {
  let boss
  const panel = document.createElement('div')
  panel.id = 'frost-boss'
  panel.hidden = true
  panel.innerHTML = '<strong></strong><div><i></i></div><span></span>'
  document.body.append(panel)
  const cubeGeo = new T.BoxGeometry(1.32,1.32,1.32)
  const edges = new T.EdgesGeometry(cubeGeo)
  const ice = new T.MeshStandardMaterial({color:0x38bbff,roughness:0.19,metalness:0.13})
  const glint = new T.LineBasicMaterial({color:0xf2ffff})
  const cubes = [[-11,-1.8],[5.8,-7.1],[6.3,6.8]].map(([u,v]) => {
    const x = u*frostScale, z = v*frostScale
    const root = group(scene,x,0.7,z)
    root.name = 'Ice cube'
    mesh(root,cubeGeo,ice,0,0,0)
    root.add(new T.LineSegments(edges,glint))
    for (const side of [-1,1]) {
      const stripe = ball(root,0xc7ffff,side*0.22,0.67,0,0.065,0.012,0.52)
      stripe.rotation.y = -0.54
      ball(root,0x8de6ff,side*0.21,0.04,0.67,0.055,0.46,0.012).rotation.z = -0.45
    }
    const c = { x,z,root, hp:1, hitHeight:1.4, extraRadius:0.29, vx:0,vz:0, hits:new Set() }
    c.push = (owner, direction) => {
      if (!owner) return
      const dx = c.x-owner.x, dz = c.z-owner.z
      const angle = direction ? atan2(direction.x,direction.z) :
        hypot(dx,dz) < 0.1 ? owner.angle : atan2(dx,dz)
      c.vx = 16*sin(angle)
      c.vz = 16*cos(angle)
      c.hits.clear()
      burst(c.x,0.8,c.z,0x8cfaff)
      tone(820,0.13,0.07,360)
    }
    return c
  })
  combat.cubes.push(...cubes)

  function spawnBoss() {
    const spawnZ = -5.6 * frostScale
    const g = group(scene,0,0.2,spawnZ)
    const body = group(g,0,-0.2,0)
    const center = ball(body,0x263664,0,1.48,0,1.36,1.24,1.04)
    const fists = []
    for (const side of [-1,1]) {
      ball(body,0x254b86,side*0.67,0.37,0,0.6,0.42,0.69)
      ball(body,0x5fd5ff,side*1.27,1.85,0,0.68,0.63,0.76)
      const fist = group(body,side*1.42,1.04,0.58)
      ball(fist,0x395994,0,0,0,0.63,0.68,0.62)
      cone(fist,0x92edff,0,0.22,0,0.7,0.69,0.22,8)
      fists.push(fist)
      ball(body,0xffb938,side*0.33,2.05,0.94,0.17,0.105,0.085).rotation.z = side*0.32
      cone(body,0xe7ffff,side*0.74,2.44,0.32,0,0.28,1.05,6).rotation.z = -side*0.49
    }
    for (let i=-2;i<=2;i++)
      cone(body,0x74eaff,i*0.32,2.8,0,0,0.33,1.55-Math.abs(i)*0.32,5).rotation.z = -i*0.21
    const core = mesh(body,new T.OctahedronGeometry(0.47),new T.MeshBasicMaterial({color:0x76eaff}),0,1.18,1.05)
    const shield = mesh(body,new T.IcosahedronGeometry(2.15,1),
      new T.MeshBasicMaterial({color:0x99f5ff,transparent:true,opacity:0.28,wireframe:true,depthWrite:false}),0,1.5,0)
    const pointer = document.createElement('div')
    pointer.className = 'incoming frost-pointer'
    document.body.append(pointer)
    boss = { type:'K', enemy:true, g, body, center, core, shield, fists, pointer,
      x:0,z:spawnZ, bodyOffset:0,hitHeight:3.45,extraRadius:1, timer:1.4, open:0, budget:0 }
    combat.prepare(boss,27*players.length)
    boss.acceptDamage = amount => {
      if (!boss.open) return 0
      const dealt = min(amount,boss.budget,boss.hp)
      boss.budget -= dealt
      if (!boss.budget) boss.open = 0
      return dealt
    }
    guards.push(boss)
    panel.hidden = false
    return true
  }

  function breakShield() {
    if (boss.open || !boss.hp) return
    boss.open = 8
    boss.budget = boss.maxHp/3
    boss.warning?.root.removeFromParent()
    boss.warning = null
    boss.timer = 1.35
    burst(boss.x,2,boss.z,0xbfffff)
    tone(420,0.38,0.12,90)
  }

  function moveCube(c,dt) {
    const speed = hypot(c.vx,c.vz)
    if (!speed) return
    const friction = onIce(c.x,c.z) ? 1.8 : 7
    const decay = max(0,1-friction*dt/speed)
    c.vx *= decay
    c.vz *= decay
    c.x += c.vx*dt
    c.z += c.vz*dt
    // Rebound inward so every cube remains reachable for another strike.
    if (fraction(c.x,c.z)>0.905) {
      clampToIsland(c,0.9)
      c.vx = -c.vx*0.46
      c.vz = -c.vz*0.46
    }
    for (const o of obstacles) {
      const d = distance(c,o)
      if (d >= o.r+0.74 || !d) continue
      const nx = (c.x-o.x)/d, nz = (c.z-o.z)/d
      c.x = o.x + nx*(o.r+0.74)
      c.z = o.z + nz*(o.r+0.74)
      const into = min(0,c.vx*nx+c.vz*nz)
      c.vx -= 1.5*into*nx
      c.vz -= 1.5*into*nz
    }
    c.root.position.set(c.x,0.7,c.z)
    if (speed < 2) return
    for (const e of guards) {
      if (!e.hp || e.type==='F' || e.altitude+e.elevation>1.3 || c.hits.has(e) ||
          distance(c,e)>1.18+e.extraRadius) continue
      c.hits.add(e)
      if (e===boss) {
        breakShield()
        c.vx *= -0.44
        c.vz *= -0.44
      } else combat.damage(e,4,{heavy:true,direction:{x:c.vx,z:c.vz}})
    }
  }

  function updateBoss(e,dt,clock) {
    e.open = max(0,e.open-dt)
    e.shield.visible = !e.open
    e.core.material.color.setHex(e.open ? 0xffac22 : 0x76eaff)
    e.shield.rotation.y = clock*0.35
    e.core.rotation.y = clock*3
    e.body.rotation.x = e.open ? 0.32 : 0
    e.body.position.y = e.open ? -0.42 : -0.2 + 0.05*sin(clock*4)
    for (const fist of e.fists) fist.position.y = e.warning ? 2.6 : e.open ? 0.68 : 1.05
    if (e.open) return
    e.timer -= dt
    if (e.warning) {
      e.warning.sweep.scale.setScalar(0.92*(1-e.timer/1.1))
      if (e.timer <= 0) {
        hitArea(e,3.35,3)
        burst(e.x,0.25,e.z,0x85eaff)
        tone(140,0.26,0.13,48)
        e.warning.root.removeFromParent()
        e.warning = null
        e.timer = 2.5
      }
      return
    }
    const target = players.filter(p=>!p.downed).sort((a,b)=>distance(e,a)-distance(e,b))[0]
    if (!target) return
    const dest = steer(e,target,clock)
    const dx = dest.x-e.x, dz = dest.z-e.z
    const d = hypot(dx,dz)
    e.g.rotation.y = atan2(dx,dz)
    if (distance(e,target)<3.1 && e.timer<=0) {
      e.warning = attackMarker()
      e.warning.root.position.set(e.x,0.065,e.z)
      e.warning.root.scale.setScalar(3.35)
      e.timer = 1.1
    } else if (d && (dest!==target || d>1.85)) {
      const move = min(d,1.55*dt)/d
      e.x += dx*move
      e.z += dz*move
      e.g.position.x = e.x
      e.g.position.z = e.z
    }
  }
  function draw() {
    if (!boss) return
    panel.hidden = !boss.hp
    if (!boss.hp) return
    panel.querySelector('strong').textContent = 'Frost King  ·  '+boss.hp+' / '+boss.maxHp
    panel.querySelector('i').style.width = (boss.hp/boss.maxHp*100)+'%'
    panel.querySelector('span').textContent = boss.open
      ? 'Strike now!  '+boss.open.toFixed(1)+'s  ·  '+min(boss.hp,boss.budget)+' damage left'
      : 'Hit a cube into the king'
    panel.classList.toggle('open',!!boss.open)
  }
  return { spawnBoss, updateBoss, draw, get boss(){return boss}, step(dt){for(const c of cubes)moveCube(c,dt)} }
}
