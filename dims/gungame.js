!function() {
  const LADDER = ['node', 'mono', 'flank', 'sniper', 'split', 'destroyer', 'gunner', 'minigun', 'streamliner', 'penta', 'spread', 'octo', 'deca', 'spray', 'annihilator', 'sky']
  const progress = new Map()
  const label = function(id) {
    return String(id).charAt(0).toUpperCase() + String(id).slice(1)
  }
  const keyOf = function(tank) {
    return tank.ws && (tank.ws.accountName || tank.ws.accountNameParsed) || ('name:' + (tank.name || ''))
  }
  const getProgress = function(tank) {
    const key = keyOf(tank)
    let p = progress.get(key)
    if(!p) {
      p = { index: 0, kills: 0 }
      progress.set(key, p)
    }
    return p
  }
  const setWeapon = function(tank, index) {
    let id = LADDER[Math.max(0, Math.min(LADDER.length - 1, index))]
    if(!(id in dim.weapons)) { id = 'node' }
    tank.removeBullets()
    generator.setTankWeapon(tank, id)
    tank.firedBarrels = {}
    generator.updateTank(tank)
    dim.updatedTanks[tank.id] = tank
  }
  const dim = dimension.create({
    mapSize: 3200,
    name: 'gungame',
    type: 'ffa',
    freeJoin: true,
    displayName: 'Gun Game',
    entryMessage: 'Entering Gun Game...',
    displayColor: 2,
    walls: [],
    gates: [],
    ...mainModeLook,
    maxPolygonSides: 13,
    maxPolygonCount: 120,
    spawnPlayer: function(team, tank) {
      tank.team = 0
      const p = getProgress(tank)
      dim.after(function() {
        if(tank.dim !== dim || !tank.alive) { return }
        setWeapon(tank, p.index)
        p.kills = tank.kills || 0
        if(tank.ws && tank.ws.sendPacket) {
          tank.ws.sendPacket('announcement', `Gun Game: get a kill with ${label(LADDER[p.index])} to advance (${p.index + 1}/${LADDER.length}).`)
        }
      }, 200)
      return randomSpawnAwayFromTanks(dim, dim.mapSize * 0.85, 600)
    }
  })
  dim.gungame = { ladder: LADDER, progress: progress }
  dim.every(function() {
    for(const tank of dim.tanks) {
      if(tank.alive === false || !tank.ws || !tank.ws.data || !tank.ws.data.isPlayer) { continue }
      const p = getProgress(tank)
      const kills = tank.kills || 0
      if(kills <= p.kills) { continue }
      let advanced = kills - p.kills
      p.kills = kills
      let won = false
      while(advanced > 0) {
        advanced --
        if(p.index >= LADDER.length - 1) {
          won = true
          p.index = 0
        } else {
          p.index ++
        }
      }
      setWeapon(tank, p.index)
      if(tank.ws.sendPacket) {
        if(won) {
          tank.ws.sendPacket('announcement', 'Gun Game: you won! Starting back at Node.')
          dim.broadcast(`${tank.name || 'A player'} won Gun Game!`)
        } else {
          tank.ws.sendPacket('announcement', `Gun Game: advanced to ${label(LADDER[p.index])} (${p.index + 1}/${LADDER.length}).`)
        }
      }
    }
  }, 150)
}()
