const KEY_PREFIX = 'arras:'

const RENAMES = {
  basic: 'Rookie',
  twin: 'Duplex',
  sniper: 'Longshot',
  machineGun: 'Burster',
  flankGuard: 'Pincer',
  director: 'Handler',
  trapper: 'Snarer',
  assassin: 'Reaper',
  auto3: 'Triturret',
  auto5: 'Pentaturret',
  autoGunner: 'Autovolley',
  autoSmasher: 'Autobasher',
  annihilator: 'Obliterator',
  battleship: 'Dreadboat',
  booster: 'Jetter',
  destroyer: 'Wrecker',
  doubleTwin: 'Twofold',
  factory: 'Foundry',
  fighter: 'Skirmisher',
  gunner: 'Volley',
  gunnerTrapper: 'Volleylock',
  hunter: 'Chaser',
  hybrid: 'Chimera',
  landmine: 'Sapper',
  manager: 'Steward',
  necromancer: 'Reanimator',
  octoTank: 'Octal',
  overlord: 'Sovereign',
  overseer: 'Warden',
  overtrapper: 'Warlock',
  megaTrapper: 'Bulkhead',
  pentaShot: 'Quintet',
  predator: 'Ambusher',
  ranger: 'Pathfinder',
  rocketeer: 'Rocketeer',
  skimmer: 'Swirler',
  smasher: 'Basher',
  spike: 'Barb',
  spreadshot: 'Fanshot',
  sprayer: 'Mister',
  stalker: 'Lurker',
  streamliner: 'Torrent',
  triAngle: 'Delta',
  triTrapper: 'Triplock',
  tripleShot: 'Trident',
  tripleTwin: 'Sixfold',
  triplet: 'Trio',
  underseer: 'Undertaker'
}

const projectileDrawScale = function(family, projectile) {
  if(family === 'trap' && projectile.SHAPE === -3) { return 2.3 }
  if(family === 'trap' && Array.isArray(projectile.TURRETS) && projectile.TURRETS.length) { return 1.32 }
  if(family === 'drone') { return 1.81 }
  return 1
}

const FAMILY_REFERENCE = {
  bullet: { type: 0, damage: 1.5, damageBase: 0.75, penetration: 1.5, speed: 4 },
  swarm: { type: 0, damage: 1.5, damageBase: 0.75, penetration: 1.5, speed: 4 },
  trap: { type: 1, damage: 0.65, damageBase: 0.75, penetration: 8, speed: 3.25 },
  boomerang: { type: 1, damage: 0.65, damageBase: 0.75, penetration: 8, speed: 3.25 },
  drone: { type: 2, damage: 1, damageBase: 1, penetration: 2, speed: 1.5 },
  minion: { type: 4, damage: 1, damageBase: 1, penetration: 2, speed: 3 }
}

const PROJECTILE_TYPE_TO_FAMILY = {
  bullet: 'bullet',
  swarm: 'swarm',
  trap: 'trap',
  drone: 'drone',
  satellite: 'drone',
  minion: 'minion'
}

const PROJECTILE_FAMILIES_WITH_GUNS = ['bullet', 'swarm', 'trap', 'boomerang']

const DEFAULT_SNAKE = { invert: 1, period: 5, amplitude: 150, yOffset: 0, angle: 0 }

const DEFAULT_SATELLITE_SPEED = 2

const DEFAULT_SPIN = 0.04

const FIXED_RANGE_CALCULATORS = ['sustained', 'sustained+lowspeed', 'trap', 'block']

const EXTRA_UPGRADES = {
  launcher: [{ name: 'rocketeer', level: 45 }]
}

const DRONE_TOUGHNESS = {
  bigCheese: 2.5
}

const MINION_SIZE_ADJUST = {
  topBanana: 0.5,
  foundry: 0.65,
  stocker: 0.65,
  autoFoundry: 0.65,
  foundrydrive: 0.65
}

const MAX_PROJECTILE_GUN_DEPTH = 3

const round = function(value, places) {
  const factor = Math.pow(10, places === undefined ? 4 : places)
  const out = Math.round(value * factor) / factor
  return out === 0 ? 0 : out
}

const makeConverter = function(classTable, report) {
  const memo = new Map()

  const count = function(bucket, reason) {
    if(!report[bucket]) { report[bucket] = {} }
    report[bucket][reason] = (report[bucket][reason] || 0) + 1
  }

  const isUsable = function(def) {
    return def && typeof def === 'object' && !def.PLACEHOLDER
  }

  const lookup = function(name) {
    if(Object.prototype.hasOwnProperty.call(classTable, name)) { return classTable[name] }
    return null
  }

  const merge = function(target, source) {
    for(const key of Object.keys(source)) {
      if(key === 'PARENT' || /^UPGRADES_TIER_/.test(key) || /^DMCA_/.test(key)) { continue }
      if(key === 'BODY') {
        target.BODY = Object.assign({}, target.BODY, source.BODY)
      } else {
        target[key] = source[key]
      }
    }
    return target
  }

  const resolveDef = function(def, depth) {
    if(!isUsable(def)) { return { PLACEHOLDER: true } }
    if(depth > 40) { return { PLACEHOLDER: true } }
    const out = {}
    const parents = def.PARENT === undefined ? [] : [].concat(def.PARENT)
    for(const parent of parents) {
      const parentDef = typeof parent === 'string' ? lookup(parent) : parent
      const resolved = resolveDef(parentDef, depth + 1)
      if(resolved.PLACEHOLDER) { out.PLACEHOLDER = true; continue }
      merge(out, resolved)
    }
    merge(out, def)
    return out
  }

  const resolve = function(name) {
    if(memo.has(name)) { return memo.get(name) }
    const resolved = resolveDef(lookup(name), 0)
    memo.set(name, resolved)
    return resolved
  }

  const resolveType = function(type) {
    if(typeof type === 'string') { return resolve(type) }
    if(Array.isArray(type)) {
      const base = typeof type[0] === 'string' ? resolve(type[0]) : resolveDef(type[0], 0)
      if(base.PLACEHOLDER) { return base }
      return merge(Object.assign({}, base, { BODY: Object.assign({}, base.BODY) }), type[1] || {})
    }
    if(type && typeof type === 'object') { return resolveDef(type, 0) }
    return { PLACEHOLDER: true }
  }

  const normalizeGunPosition = function(position) {
    let p = position
    if(Array.isArray(p)) {
      p = { LENGTH: p[0], WIDTH: p[1], ASPECT: p[2], X: p[3], Y: p[4], ANGLE: p[5], DELAY: p[6] }
    }
    p = p || {}
    return {
      L: p.LENGTH === undefined ? 18 : p.LENGTH,
      W: p.WIDTH === undefined ? 8 : p.WIDTH,
      A: p.ASPECT === undefined ? 1 : p.ASPECT,
      X: p.X || 0,
      Y: p.Y || 0,
      ANGLE: p.ANGLE || 0,
      DELAY: p.DELAY || 0
    }
  }

  const normalizeTurretPosition = function(position) {
    let p = position
    if(Array.isArray(p)) {
      p = { SIZE: p[0], X: p[1], Y: p[2], ANGLE: p[3], ARC: p[4], LAYER: p[5] }
    }
    p = p || {}
    return {
      SIZE: p.SIZE === undefined ? 10 : p.SIZE,
      X: p.X || 0,
      Y: p.Y || 0,
      ANGLE: p.ANGLE || 0,
      ARC: p.ARC === undefined ? 360 : p.ARC,
      LAYER: p.LAYER || 0
    }
  }

  const stat = function(settings, key) {
    const v = settings && settings[key]
    return typeof v === 'number' && isFinite(v) ? v : 1
  }

  const hasController = function(projectile, name) {
    return Array.isArray(projectile.CONTROLLERS) && projectile.CONTROLLERS.some(function(entry) {
      return (Array.isArray(entry) ? entry[0] : entry) === name
    })
  }

  const spinSpeed = function(projectile) {
    const facing = projectile.FACING_TYPE
    if(facing === 'spin') { return DEFAULT_SPIN }
    if(Array.isArray(facing) && facing[0] === 'spin' && facing[1] && typeof facing[1].speed === 'number') {
      return facing[1].speed
    }
    return 0
  }

  const motionType = function(projectile) {
    return Array.isArray(projectile.MOTION_TYPE) ? projectile.MOTION_TYPE[0] : projectile.MOTION_TYPE
  }

  const typeName = function(type, resolved) {
    if(typeof type === 'string') { return type }
    if(Array.isArray(type)) {
      if(typeof type[0] === 'string') { return type[0] }
      if(type[0] && typeof type[0] === 'object') { return type[0].LABEL || (resolved && resolved.LABEL) || 'inline' }
    }
    if(type && typeof type === 'object') { return type.LABEL || (resolved && resolved.LABEL) || 'inline' }
    return resolved && resolved.LABEL ? String(resolved.LABEL) : 'inline'
  }

  const controllerNames = function(controllers) {
    if(!Array.isArray(controllers)) { return [] }
    return controllers.map(function(entry) { return Array.isArray(entry) ? entry[0] : entry }).filter(function(name) { return typeof name === 'string' })
  }

  const BODY_STAT_RATIOS = {
    ACCELERATION: 'acceleration',
    SPEED: 'speed',
    HEALTH: 'health',
    DAMAGE: 'damage',
    PENETRATION: 'penetration',
    SHIELD: 'shield',
    REGEN: 'regen',
    FOV: 'fov',
    DENSITY: 'density',
    PUSHABILITY: 'pushability',
    RESIST: 'resist',
    HETERO: 'hetero'
  }

  const FAMILY_BASE_CLASS = { bullet: 'bullet', swarm: 'swarm', trap: 'trap', boomerang: 'boomerang', drone: 'drone', minion: 'minion' }

  const projectileBodyRatios = function(projectile, family) {
    const baseName = FAMILY_BASE_CLASS[family]
    const baseDef = baseName ? resolve(baseName) : null
    const base = baseDef && !baseDef.PLACEHOLDER ? (baseDef.BODY || {}) : {}
    const body = projectile.BODY || {}
    const stats = {}
    let any = false
    for(const key of Object.keys(BODY_STAT_RATIOS)) {
      const value = body[key]
      const baseValue = base[key]
      if(typeof value === 'number' && typeof baseValue === 'number' && baseValue > 0 && Math.abs(value - baseValue) > 1e-6) {
        stats[BODY_STAT_RATIOS[key]] = round(value / baseValue)
        any = true
      }
    }
    return any ? stats : null
  }

  const ancestry = function(type) {
    const names = new Set()
    const visit = function(def, depth) {
      if(!def || typeof def !== 'object' || depth > 40) { return }
      for(const parent of def.PARENT === undefined ? [] : [].concat(def.PARENT)) {
        if(typeof parent === 'string') {
          names.add(parent)
          visit(lookup(parent), depth + 1)
        } else {
          visit(parent, depth + 1)
        }
      }
    }
    if(typeof type === 'string') {
      names.add(type)
      visit(lookup(type), 0)
    } else if(Array.isArray(type)) {
      for(const name of ancestry(type[0])) { names.add(name) }
      visit(type[1], 0)
    } else {
      visit(type, 0)
    }
    return names
  }

  const controllerOptions = function(projectile, wanted) {
    if(!Array.isArray(projectile.CONTROLLERS)) { return null }
    for(const entry of projectile.CONTROLLERS) {
      const name = Array.isArray(entry) ? entry[0] : entry
      if(name === wanted) { return Array.isArray(entry) && entry[1] ? entry[1] : {} }
    }
    return null
  }

  const snakeSettings = function(projectile, lineage) {
    const opts = controllerOptions(projectile, 'snake') || (lineage.has('snake') ? DEFAULT_SNAKE : null)
    if(!opts) { return null }
    return {
      invert: opts.invert ? -1 : 1,
      period: round(opts.period === undefined ? DEFAULT_SNAKE.period : opts.period),
      amplitude: round(opts.amplitude === undefined ? DEFAULT_SNAKE.amplitude : opts.amplitude),
      yOffset: round(opts.yOffset || 0),
      angle: round(opts.angle || 0)
    }
  }

  const orbitSettings = function(projectile, owner) {
    const opts = controllerOptions(projectile, 'orbit') || {}
    const ai = owner && owner.AI
    return {
      speed: round(ai && typeof ai.SPEED === 'number' ? ai.SPEED : DEFAULT_SATELLITE_SPEED),
      invert: opts.invert ? -1 : 1,
      phase: round((projectile.ANGLE || 0) * Math.PI / 180)
    }
  }

  const turnWithSpeed = function(projectile) {
    const facing = projectile.FACING_TYPE
    if(facing === 'turnWithSpeed') { return 1 }
    if(Array.isArray(facing) && facing[0] === 'turnWithSpeed') {
      return facing[1] && typeof facing[1].multiplier === 'number' ? facing[1].multiplier : 1
    }
    return 0
  }

  const makeBulletBody = function(sides, turrets, sourceName) {
    return { arrasType: 'arras:body', arrasClass: sourceName || '', movementSpeed: 1, maxHealth: 1, bodyDamage: 1, cameraSizeMultiplier: 1, sides, turrets, auras: [] }
  }

  const convertGun = function(gun, depth, insideIndependent, owner, options) {
    options = options || {}
    if(!gun || typeof gun !== 'object') { count('skippedGuns', 'malformed'); return null }
    const p = normalizeGunPosition(gun.POSITION)
    const hb = p.A > 0 ? p.W / 2 : Math.abs(p.A) * p.W / 2
    const hf = p.A > 0 ? p.W / 2 * p.A : p.W / 2
    const m = Math.max(hb, hf)
    if(!(m > 0) || !(p.L > 0)) { count('skippedGuns', 'zero size'); return null }
    const width = m / 10
    const barrel = {
      damage: 1,
      reload: 1,
      delay: round(p.DELAY),
      speed: 1,
      width: round(width),
      height: round(p.L / 20),
      d: round(p.ANGLE * Math.PI / 180),
      x: round(p.Y / 10),
      y: round(-p.X / 10),
      penetration: 1,
      type: 10,
      recoil: 0,
      time: 1,
      customBarrel: [{ points: [[
        [round(-hb / (2 * m)), 0],
        [round(-hf / (2 * m)), 1],
        [round(hf / (2 * m)), 1],
        [round(hb / (2 * m)), 0]
      ]] }]
    }
    const props = gun.PROPERTIES
    const settings = props && props.SHOOT_SETTINGS
    if(!props || !settings || props.TYPE === undefined) {
      count('visualOnlyGuns', props ? 'no shoot settings or type' : 'no properties')
      return barrel
    }
    const projectile = resolveType(props.TYPE)
    if(projectile.PLACEHOLDER) {
      count('visualOnlyGuns', 'unresolved projectile type')
      return barrel
    }
    const sourceName = typeName(props.TYPE, projectile)
    let family = PROJECTILE_TYPE_TO_FAMILY[projectile.TYPE]
    if(family === 'trap' && hasController(projectile, 'boomerang')) { family = 'boomerang' }
    if(family === 'swarm' && motionType(projectile) !== 'swarm') { family = 'bullet' }
    if(!(stat(settings, 'speed') > 0) && !(stat(settings, 'range') > 0)) {
      count('visualOnlyGuns', 'fake gun')
      return barrel
    }
    if(!family) {
      count('visualOnlyGuns', 'unknown projectile family ' + projectile.TYPE)
      return barrel
    }
    const ref = FAMILY_REFERENCE[family]
    const lineage = ancestry(props.TYPE)
    const spray = stat(settings, 'spray')
    const shudder = stat(settings, 'shudder')
    barrel.type = ref.type
    const toughness = stat(settings, 'health') * stat(settings, 'pen')
    barrel.damage = round(ref.damage * stat(settings, 'damage') / ref.damageBase * (options.rawDamage ? 1 : toughness))
    barrel.reload = round(stat(settings, 'reload') / 15)
    barrel.speed = round(stat(settings, 'speed') / ref.speed)
    barrel.penetration = round(ref.penetration * Math.sqrt(toughness))
    barrel.recoil = round(stat(settings, 'recoil') / 1.4)
    barrel.time = round(stat(settings, 'range'))
    barrel.size = round(stat(settings, 'size') * (p.W / 20) / width * projectileDrawScale(family, projectile))
    if(family === 'minion' && options.tank && MINION_SIZE_ADJUST[options.tank]) {
      barrel.size = round(barrel.size * MINION_SIZE_ADJUST[options.tank], 4)
    }
    barrel.spread = round(Math.min(spray / 2, 2 * spray * shudder) / 90)
    if(family === 'swarm') { barrel.visualType = 2 }
    if(family === 'drone' || family === 'minion') {
      barrel.drones = props.MAX_CHILDREN || 4
    }
    if(family === 'minion' && typeof props.MAX_CHILDREN !== 'number') {
      barrel.noDroneLimit = true
    }
    if(family === 'minion') {
      if(depth > 0) {
        count('visualOnlyGuns', 'nested minion')
        barrel.type = 10
        delete barrel.drones
      } else {
        const minionGuns = convertGuns(projectile.GUNS || [], depth + 1, false, projectile, { rawDamage: true })
        for(const sub of minionGuns) {
          const subRef = sub.arras && FAMILY_REFERENCE[sub.arras.family]
          if(subRef) { sub.penetration = subRef.penetration }
        }
        barrel.bulletWeapon = { barrels: minionGuns, weaponTurrets: [] }
        barrel.bulletBody = makeBulletBody(0, [], sourceName)
      }
    }
    if(family === 'drone' && typeof projectile.SHAPE === 'number' && projectile.SHAPE >= 0 && projectile.SHAPE !== 3) {
      barrel.bulletSides = projectile.SHAPE
    }
    if(family === 'swarm' && typeof projectile.SHAPE === 'number' && projectile.SHAPE >= 3) {
      barrel.bulletSides = projectile.SHAPE
    }
    const star = (family === 'trap' || family === 'boomerang') && typeof projectile.SHAPE === 'number' && projectile.SHAPE <= -3 ? -projectile.SHAPE : 0
    if(star) {
      barrel.bulletStar = star
    }
    if(PROJECTILE_FAMILIES_WITH_GUNS.indexOf(family) >= 0 && depth < MAX_PROJECTILE_GUN_DEPTH) {
      const subBarrels = convertGuns(projectile.GUNS || [], depth + 1, !!projectile.INDEPENDENT, projectile)
      const subTurrets = family === 'swarm' ? [] : convertTurrets(projectile.TURRETS, {})
      if(subBarrels.length || subTurrets.length) {
        const solid = family === 'trap' || family === 'boomerang'
        barrel.bulletWeapon = { barrels: subBarrels, weaponTurrets: [] }
        barrel.bulletBody = makeBulletBody(solid ? 4 : 0, subTurrets, sourceName)
        if(star) { barrel.bulletBody.star = star }
        if(solid) { barrel.type = 3 }
      }
    }
    if((family === 'drone' || family === 'swarm' || family === 'minion') && depth < MAX_PROJECTILE_GUN_DEPTH && Array.isArray(projectile.TURRETS) && projectile.TURRETS.length) {
      const riders = convertTurrets(projectile.TURRETS, {})
      if(riders.length) {
        if(!barrel.bulletWeapon) { barrel.bulletWeapon = { barrels: [], weaponTurrets: [] } }
        const sides = typeof projectile.SHAPE === 'number' && projectile.SHAPE >= 3 ? projectile.SHAPE : family === 'minion' ? 0 : 3
        barrel.bulletBody = barrel.bulletBody ? Object.assign({}, barrel.bulletBody, { turrets: barrel.bulletBody.turrets.concat(riders) }) : makeBulletBody(sides, riders, sourceName)
      }
    }
    if(projectile.HEALER) { barrel.healer = true }
    if(Array.isArray(projectile.INVISIBLE) && (projectile.INVISIBLE[0] > 0 || projectile.INVISIBLE[1] > 0)) {
      barrel.stealth = [round(projectile.INVISIBLE[0]), round(projectile.INVISIBLE[1])]
    }
    if(typeof props.MAX_CHILDREN === 'number' && family !== 'drone' && family !== 'minion') {
      barrel.maxChildren = props.MAX_CHILDREN
      if(props.DESTROY_OLDEST_CHILD) { barrel.destroyOldest = true }
    }
    if(props.SHOOT_ON_DEATH) { barrel.shootOnDeath = true }
    if(props.AUTOFIRE) { barrel.autoFire = true }
    if(props.ALT_FIRE) { barrel.altFire = true }
    if('WAIT_TO_CYCLE' in props) { barrel.waitToCycle = !!props.WAIT_TO_CYCLE }
    if('SYNCS_SKILLS' in props) { barrel.syncSkills = !!props.SYNCS_SKILLS }
    barrel.arrasType = 'arras:projectile'
    barrel.arrasClass = sourceName
    barrel.arras = {
      type: 'arras:projectile',
      class: sourceName,
      family,
      speed: round(stat(settings, 'speed')),
      maxSpeed: round(stat(settings, 'maxSpeed')),
      range: round(stat(settings, 'range')),
      recoil: round(stat(settings, 'recoil'))
    }
    const bodyStats = projectileBodyRatios(projectile, family)
    if(bodyStats) { barrel.arras.stats = bodyStats }
    if(projectile.BODY && typeof projectile.BODY.RANGE === 'number') { barrel.arras.bodyRange = projectile.BODY.RANGE }
    if(projectile.DIE_AT_RANGE) { barrel.arras.dieAtRange = true }
    if(projectile.INDEPENDENT) { barrel.arras.independent = true }
    const motion = motionType(projectile)
    if(motion) { barrel.arras.motion = motion }
    if(projectile.HITS_OWN_TYPE) { barrel.arras.hitType = projectile.HITS_OWN_TYPE }
    if(projectile.NECRO && projectile.NECRO !== false) { barrel.arras.necro = projectile.NECRO }
    const projectileControllers = controllerNames(projectile.CONTROLLERS)
    if(projectileControllers.length) { barrel.arras.controllers = projectileControllers }
    if(projectile.AI && typeof projectile.AI === 'object') {
      const ai = {}
      for(const ak of Object.keys(projectile.AI)) {
        const av = projectile.AI[ak]
        if(typeof av !== 'function') { ai[ak] = av }
      }
      if(Object.keys(ai).length) { barrel.arras.ai = ai }
    }
    if(FIXED_RANGE_CALCULATORS.indexOf(props.STAT_CALCULATOR) >= 0) { barrel.arras.fixedRange = true }
    const snake = snakeSettings(projectile, lineage)
    if(snake) { barrel.arras.snake = snake }
    if(projectile.TYPE === 'satellite' || hasController(projectile, 'orbit') || controllerOptions(projectile, 'orbit')) {
      barrel.arras.orbit = orbitSettings(projectile, owner)
    }
    if(props.NEGATIVE_RECOIL) { barrel.arras.negativeRecoil = true }
    if(family === 'swarm') { barrel.arras.homing = true }
    if(family === 'swarm' && insideIndependent) { barrel.arras.autoTarget = true }
    if(family === 'boomerang') { barrel.arras.boomerang = true }
    if(hasController(projectile, 'goToMasterTarget')) { barrel.arras.goToTarget = true }
    if(hasController(projectile, 'targetSelf')) { barrel.arras.targetSelf = true }
    if(projectile.PERSISTS_AFTER_DEATH) { barrel.arras.persists = true }
    const spin = spinSpeed(projectile)
    if(spin) { barrel.arras.spin = round(spin) }
    const turn = turnWithSpeed(projectile)
    if(turn) { barrel.arras.turnWithSpeed = round(turn) }
    return barrel
  }

  const convertGuns = function(guns, depth, insideIndependent, owner, options) {
    const out = []
    for(const gun of guns || []) {
      const barrel = convertGun(gun, depth, insideIndependent, owner, options)
      if(barrel) { out.push(barrel) }
    }
    return out
  }

  const convertTurrets = function(turrets, bodyOut, layer) {
    const out = []
    for(const turret of turrets || []) {
      const pos = normalizeTurretPosition(turret.POSITION)
      const cls = resolveType(turret.TYPE)
      if(cls.PLACEHOLDER) { count('skippedTurrets', 'unresolved type'); continue }
      const clsName = typeName(turret.TYPE, cls)
      const guns = cls.GUNS || []
      if(!guns.length) {
        if(layer === 'under') { continue }
        const sides = typeof cls.SHAPE === 'number' ? cls.SHAPE : 0
        if(sides >= 3 && pos.X === 0 && pos.Y === 0 && pos.LAYER <= 0 && !bodyOut.outerSides) {
          bodyOut.outerSides = sides
          bodyOut.outerSize = round(pos.SIZE / 20)
        } else {
          count('skippedTurrets', 'decoration without guns')
        }
        continue
      }
      if(layer === 'under' && pos.LAYER > 0) { continue }
      if(layer === 'over' && pos.LAYER <= 0) { continue }
      const barrels = convertGuns(guns, 0, false, cls)
      if(!barrels.length) { count('skippedTurrets', 'no convertible guns'); continue }
      const a = pos.ANGLE * Math.PI / 180
      const forward = (pos.X * Math.cos(a) - pos.Y * Math.sin(a)) / 10
      const right = (pos.X * Math.sin(a) + pos.Y * Math.cos(a)) / 10
      const item = {
        x: round(-right),
        y: round(-forward),
        size: round(pos.SIZE / 10),
        arrasType: 'arras:turret',
        arrasClass: clsName,
        arras: {
          type: 'arras:turret',
          class: clsName
        },
        sectionWeapon: { barrels, weaponTurrets: [] }
      }
      if(cls.INDEPENDENT) { item.arras.independent = true }
      if(cls.HAS_NO_RECOIL) { item.arras.noRecoil = true }
      if(cls.FACING_TYPE) { item.arras.facing = cls.FACING_TYPE }
      const clsControllers = controllerNames(cls.CONTROLLERS)
      if(clsControllers.length) { item.arras.controllers = clsControllers }
      if(cls.AI && typeof cls.AI === 'object') {
        const ai = {}
        for(const ak of Object.keys(cls.AI)) {
          const av = cls.AI[ak]
          if(typeof av !== 'function') { ai[ak] = av }
        }
        if(Object.keys(ai).length) { item.arras.ai = ai }
      }
      if(pos.ARC < 360) {
        item.angle = round(a)
        item.angleRange = round(pos.ARC * Math.PI / 180 / 2)
      }
      out.push(item)
    }
    return out
  }

  const convertTank = function(name) {
    const resolved = resolve(name)
    if(resolved.PLACEHOLDER) { return null }
    const own = lookup(name)
    const key = KEY_PREFIX + name
    const body0 = resolved.BODY || {}
    const censorName = !!own.DMCA_CENSOR_NAME
    const censorDesign = !!own.DMCA_CENSOR_DESIGN
    if((censorName || censorDesign) && !RENAMES[name]) {
      throw new Error('flagged tank without rename: ' + name)
    }
    const label = (censorName || censorDesign) && RENAMES[name] ? RENAMES[name] : resolved.LABEL || name
    const body = {
      label,
      movementSpeed: round((body0.SPEED || 0) / 5.25),
      maxHealth: round((body0.HEALTH || 0) / 20),
      bodyDamage: round((body0.DAMAGE || 0) / 3),
      size: round((resolved.SIZE || 12) / 12),
      cameraSizeMultiplier: round((body0.FOV || 1.02) / 1.02),
      sides: typeof resolved.SHAPE === 'number' && resolved.SHAPE >= 3 ? resolved.SHAPE : 0
    }
    body.turrets = convertTurrets(resolved.TURRETS, body, 'over')
    body.auras = []
    body.arrasType = 'arras:body'
    body.arrasClass = name
    body.arras = { type: 'arras:body', class: name, speed: round(body0.SPEED || 0), accel: round(body0.ACCELERATION || 0) }
    if(Array.isArray(resolved.INVISIBLE) && (resolved.INVISIBLE[0] > 0 || resolved.INVISIBLE[1] > 0)) {
      body.stealth = [round(resolved.INVISIBLE[0]), round(resolved.INVISIBLE[1])]
    }
    body.censorName = censorName
    body.censorDesign = censorDesign
    if(resolved.PROPS && resolved.PROPS.length) { count('approximations', 'props and hats skipped') }
    const weapon = {
      label,
      cameraSizeMultiplier: 1,
      barrels: convertGuns(resolved.GUNS, 0, false, resolved, { tank: name }),
      weaponTurrets: convertTurrets(resolved.TURRETS, {}, 'under'),
      renderBody: key,
      pairedBody: key,
      arrasType: 'arras:weapon',
      arrasClass: name,
      arras: { type: 'arras:weapon', class: name }
    }
    for(const entry of Array.isArray(resolved.CONTROLLERS) ? resolved.CONTROLLERS : []) {
      const ctrl = Array.isArray(entry) ? entry[0] : entry
      const opts = Array.isArray(entry) && entry[1] && typeof entry[1] === 'object' ? entry[1] : {}
      if(ctrl === 'zoom' && !weapon.arrasZoom) {
        weapon.arrasZoom = { distance: typeof opts.distance === 'number' ? round(opts.distance) : null }
        weapon.arras.zoom = weapon.arrasZoom
      } else if(ctrl === 'whirlwind') {
        weapon.arrasWhirlwind = true
        weapon.arras.whirlwind = true
      }
    }
    if(DRONE_TOUGHNESS[name]) {
      for(const barrel of weapon.barrels) {
        if(barrel.type === 2) { barrel.penetration = round(FAMILY_REFERENCE.drone.penetration * DRONE_TOUGHNESS[name]) }
      }
    }
    return { key, weapon, body }
  }

  const upgradeTargets = function(name) {
    const own = lookup(name)
    const out = []
    for(let tier = 0; tier <= 9; tier++) {
      const list = own && own['UPGRADES_TIER_' + tier]
      if(!Array.isArray(list)) { continue }
      for(const entry of list) {
        if(typeof entry !== 'string') { count('skippedUpgradeEntries', 'non-string entry'); continue }
        out.push({ name: entry, level: 15 * tier })
      }
    }
    for(const extra of EXTRA_UPGRADES[name] || []) {
      if(out.every(function(e) { return e.name !== extra.name })) { out.push(extra) }
    }
    return out
  }

  const reachableFrom = function(rootName) {
    const order = []
    const seen = new Set([rootName])
    const queue = [rootName]
    while(queue.length) {
      const name = queue.shift()
      const resolved = resolve(name)
      if(resolved.PLACEHOLDER) { count('skippedTanks', 'placeholder or unresolved: ' + name); continue }
      order.push(name)
      for(const target of upgradeTargets(name)) {
        if(seen.has(target.name)) { continue }
        seen.add(target.name)
        queue.push(target.name)
      }
    }
    return order
  }

  const buildUpgradeMap = function(reachable) {
    const set = new Set(reachable)
    const map = {}
    for(const name of reachable) {
      const best = new Map()
      for(const target of upgradeTargets(name)) {
        if(!set.has(target.name)) { continue }
        if(!best.has(target.name) || best.get(target.name) > target.level) {
          best.set(target.name, target.level)
        }
      }
      if(!best.size) { continue }
      const entries = Array.from(best.entries()).sort(function(a, b) { return a[1] - b[1] })
      map[KEY_PREFIX + name] = {
        level: entries[0][1],
        upgrades: entries.map(function(e) { return KEY_PREFIX + e[0] }),
        levels: entries.map(function(e) { return e[1] })
      }
    }
    return map
  }

  return { resolve, convertTank, buildUpgradeMap, reachableFrom, lookup }
}

module.exports = { makeConverter, RENAMES, KEY_PREFIX }
