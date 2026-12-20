!function() {
  const PLAYER_TEAM = 1
  const FIRST_DELAY = 3000
  const BREAK_MS = 5000
  const RANGE = 3200
  const dim = dimension.create({
    mapSize: 4000,
    name: 'bossrush',
    type: 'bossrush',
    freeJoin: true,
    displayName: 'Boss Rush',
    entryMessage: 'Entering Boss Rush...',
    displayColor: 3,
    walls: [],
    gates: [],
    ...mainModeLook,
    maxPolygonSides: 13,
    maxPolygonCount: 120,
    spawnPlayer: function(team, tank) {
      tank.team = PLAYER_TEAM
      if(tank.ws && tank.ws.data) { tank.ws.data.lastTeam = PLAYER_TEAM }
      const a = Math.random() * 2 * Math.PI, r = 2500
      return [Math.cos(a) * r, Math.sin(a) * r]
    }
  })
  spawnCenterPolygon(dim)
  const state = { wave: 0, boss: false, bossAlive: false, nextAt: 0, started: false }
  dim.bossrush = state
  const players = function() {
    return dim.tanks.filter(function(t) { return t.alive !== false && t.ws && t.ws.data && t.ws.data.isPlayer })
  }
  const bossIds = function() {
    return generator.bossIds().filter(function(id) { return id in dim.bodies && id in dim.weapons })
  }
  const pickSpot = function() {
    for(let i=0;i<12;i++) {
      const x = (2 * Math.random() - 1) * RANGE, y = (2 * Math.random() - 1) * RANGE
      let ok = true
      for(const p of players()) {
        const dx = p.x - x, dy = p.y - y
        if(dx * dx + dy * dy < 1400 * 1400) { ok = false; break }
      }
      if(ok) { return [x, y] }
    }
    return [(2 * Math.random() - 1) * RANGE, (2 * Math.random() - 1) * RANGE]
  }
  const spawnBoss = function() {
    const ids = bossIds()
    if(!ids.length) { return false }
    const id = generator.randomBoss(ids)
    const pos = pickSpot()
    const boss = generator.boss(dim, id, pos[0], pos[1])
    state.wave ++
    state.boss = boss
    state.bossAlive = true
    const name = tankData.bodies[id].boss.name
    dim.broadcast(`Boss Rush wave ${state.wave}: ${name} has arrived!`)
    dim.after(function() {
      if(state.boss !== boss || !boss.alive || dim.tanks.indexOf(boss) < 0) { return }
      if(players().length) { dim.broadcast(`Boss Rush: ${name} is still alive!`) }
    }, 30000)
    return true
  }
  const reset = function() {
    if(state.boss && state.boss.alive && state.boss.remove) { state.boss.remove() }
    state.boss = false
    state.bossAlive = false
    state.wave = 0
    state.started = false
    state.nextAt = 0
  }
  dim.every(function() {
    const list = players()
    if(!list.length) {
      if(state.started || state.boss) { reset() }
      return
    }
    if(!state.started) {
      state.started = true
      state.nextAt = dim.simTime + FIRST_DELAY
      dim.broadcast(`Boss Rush: first boss arrives in ${FIRST_DELAY / 1000} seconds.`)
      return
    }
    if(state.bossAlive) {
      if(!state.boss || state.boss.alive === false || dim.tanks.indexOf(state.boss) < 0) {
        state.bossAlive = false
        state.boss = false
        state.nextAt = dim.simTime + BREAK_MS
        dim.broadcast(`Boss Rush wave ${state.wave} cleared! Next boss in ${BREAK_MS / 1000} seconds.`)
      }
      return
    }
    if(dim.simTime >= state.nextAt) { spawnBoss() }
  }, 250)
}()
