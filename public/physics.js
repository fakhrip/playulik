// Distances in tiles, time in seconds. A prop is a vertical cylinder extending
// from the ground to its height. Only blocks have a solid top and sides.
const radius = (prop) => prop.size * 0.45 + 0.25
const touches = (p, prop) => (p.x - prop.x) ** 2 + (p.y - prop.y) ** 2 < radius(prop) ** 2

function floorAt(p, props, ceiling) {
  let floor = 0
  for (const prop of props) {
    if (prop.effect === 'block' && prop.height > floor && prop.height <= ceiling && touches(p, prop))
      floor = prop.height
  }
  return floor
}

export function spawn(world) {
  const { x, y } = world.spawn
  return {
    x,
    y,
    z: floorAt(world.spawn, world.props, Infinity),
    vx: 0,
    vy: 0,
    vz: 0,
    grounded: true,
    jumpHeld: false,
    steps: [],
    contacts: [],
    overrides: {},
  }
}

function collide(p, nx, ny, depth, bounce) {
  p.x += depth * nx
  p.y += depth * ny
  const incoming = -(p.vx * nx + p.vy * ny)
  if (incoming <= 0) return
  // Absorb tiny impacts so held movement into a wall settles at rest.
  const impulse = incoming * (incoming < 0.8 ? 1 : 1 + bounce)
  p.vx += impulse * nx
  p.vy += impulse * ny
}

function resolveSides(p, world, ceiling) {
  // A projection can push us into a neighbor. Bound the work even if a teacher
  // overlaps several blocks or places a large block against a board edge.
  for (let pass = 0; pass < 3; pass++) {
    let hit = false
    for (const prop of world.props) {
      if (prop.effect !== 'block' || prop.height <= ceiling || !touches(p, prop)) continue
      const dx = p.x - prop.x,
        dy = p.y - prop.y
      const d = Math.hypot(dx, dy)
      collide(p, d ? dx / d : 1, d ? dy / d : 0, radius(prop) - d, world.bounce)
      hit = true
    }
    if (p.x < 0) collide(p, 1, 0, -p.x, world.bounce)
    if (p.x > 14) collide(p, -1, 0, p.x - 14, world.bounce)
    if (p.y < 0) collide(p, 0, 1, -p.y, world.bounce)
    if (p.y > 8) collide(p, 0, -1, p.y - 8, world.bounce)
    if (!hit) break
  }
}

function enter(p, world) {
  // Leaving the footprint rearms a tile. A jump in place shouldn't submit a
  // second answer, and a spring shouldn't trap a stationary player in a loop.
  const contacts = []
  let tile
  for (const prop of world.props) {
    if (prop.effect === 'block' || !touches(p, prop)) continue
    if (p.contacts.includes(prop.id)) contacts.push(prop.id)
    else if (!tile && p.z === 0) tile = prop
  }
  p.contacts = contacts
  if (!tile) return null
  contacts.push(tile.id)
  if (tile.effect === 'tune') {
    p.overrides[tile.setting] = tile.amount
  } else if (tile.effect === 'spring') {
    p.vz = tile.power
    p.grounded = false
  } else if (tile.effect === 'reset' || tile.effect === 'warp') {
    if (tile.effect === 'reset') {
      Object.assign(p, spawn(world), { jumpHeld: p.jumpHeld })
    } else {
      const portals = world.props.filter((prop) => prop.effect === 'warp')
      const exit = portals[(portals.indexOf(tile) + 1) % portals.length]
      p.x = exit.x
      p.y = exit.y
      p.z = floorAt(exit, world.props, Infinity)
    }
    // Large neighboring portals can overlap the destination. Disarm all
    // contacts there to prevent an immediate return trip or a reset loop.
    p.contacts = world.props.filter((prop) => touches(p, prop)).map((prop) => prop.id)
  }
  return tile.id
}

// Supply a unit direction (or zero) at a fixed 120 Hz. Returns one prop id
// when entering a tile, otherwise null. Scoring and objectives live outside.
export function tick(p, world, input, dt = 1 / 120) {
  // Triggered changes belong to this run, never to the teacher's map.
  if (Object.keys(p.overrides).length) world = { ...world, ...p.overrides }
  let grip = world.grip,
    ax = world.wind,
    ay = 0
  if (p.z === 0) {
    for (const prop of world.props) {
      if (!touches(p, prop)) continue
      if (prop.effect === 'slide') grip = Math.min(grip, 0.5)
      if (prop.effect === 'push') {
        const radians = (prop.angle * Math.PI) / 180
        ax += prop.power * Math.cos(radians)
        ay += prop.power * Math.sin(radians)
      }
    }
  }
  const traction = 1 - Math.exp(-grip * dt)
  p.vx += (input.x * world.speed - p.vx) * traction + ax * dt
  p.vy += (input.y * world.speed - p.vy) * traction + ay * dt
  p.x += p.vx * dt
  p.y += p.vy * dt

  if (input.jump && !p.jumpHeld && p.grounded) p.vz = world.jump
  p.jumpHeld = input.jump
  const lastZ = p.z
  p.z += (p.vz - (world.gravity * dt) / 2) * dt
  p.vz -= world.gravity * dt
  // A descending player crossing a top this tick should land, not be pushed
  // out sideways. A player that never cleared the top hits the side instead.
  const ceiling = Math.max(lastZ, p.z)
  resolveSides(p, world, ceiling)
  const floor = floorAt(p, world.props, ceiling)
  p.grounded = p.z <= floor
  if (p.grounded) {
    p.z = floor
    p.vz = 0
  }
  return enter(p, world)
}
