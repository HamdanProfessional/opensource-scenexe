  const abilityData = require('./shared/abilities.js')

  const abilities = {
    accelerate: Math.pow(1.6, dimension.tickTime),
    valid: function(group, key) {
      return typeof key === 'string' && Object.prototype.hasOwnProperty.call(abilityData[group], key) ? key : ''
    },
    choose: function(tank, key) {
      if(abilities.valid('passive', key)) {
        if(tank.passiveAbility || tank.level < abilityData.passiveLevel) { return false }
        tank.passiveAbility = key
      } else if(abilities.valid('active', key)) {
        let info = abilityData.active[key]
        if(tank.level < (info.level || abilityData.activeLevel)) { return false }
        if(info.parent) {
          if(tank.activeAbility !== info.parent) { return false }
        } else if(tank.activeAbility) {
          return false
        }
        tank.activeAbility = key
      } else {
        return false
      }
      tank.dim.updatedTanks[tank.id] = tank
      return true
    },
    use: function(tank, now) {
      let info = abilityData.active[tank.activeAbility]
      if(!info || !tank.alive || now < tank.abilityReady) { return false }
      if(tank.activeAbility === 'heal') {
        if(tank.health >= tank.maxHealth) { return false }
        tank.health = Math.min(tank.maxHealth, tank.health + tank.maxHealth * 0.4)
      } else if(tank.activeAbility === 'adrenaline') {
        tank.health = Math.min(tank.maxHealth, tank.health + tank.maxHealth * 0.3)
        tank.adrenalineTime = now + 3000
      } else if(tank.activeAbility === 'barrier') {
        tank.health = Math.min(tank.maxHealth, tank.health + tank.maxHealth * 0.15)
        tank.shield = Math.max(tank.shield || 0, tank.maxHealth * 0.4)
        tank.shieldTime = now + 4000
      } else if(tank.activeAbility === 'blink') {
        if(!abilities.blink(tank)) { return false }
      } else if(tank.activeAbility === 'warp') {
        if(!abilities.blink(tank, 700)) { return false }
      } else if(tank.activeAbility === 'sidestep') {
        if(!abilities.blink(tank, 280)) { return false }
      } else if(tank.activeAbility === 'cloak') {
        tank.cloakTime = now + 5000
      } else if(tank.activeAbility === 'veil') {
        tank.cloakTime = now + 8000
      } else if(tank.activeAbility === 'specter') {
        tank.cloakTime = now + 5000
      }
      tank.abilityReady = now + info.cooldown * 1000
      if(tank.dim) { tank.dim.updatedTanks[tank.id] = tank }
      if(tank.ws && tank.ws.sendPacket) { tank.ws.sendPacket('flag', ['ability', info.cooldown * 1000]) }
      return true
    },
    blocked: function(tank, x, y) {
      let dim = tank.dim, r = tank.size
      for(let i=dim.walls.length-1;i>=0;i--) {
        let w = dim.walls[i]
        if(!w || (w[5] && w[5].noHitBox) || dimension.isSameTeam(tank, { team: w[4] || -1 })) { continue }
        if(Math.abs(x - w[0]) < w[2] + r && Math.abs(y - w[1]) < w[3] + r) { return true }
      }
      for(let gx=dim.flat(x - r);gx<=dim.flat(x + r);gx++) {
        let m = dim.matrixWalls[gx]
        if(!m) { continue }
        for(let gy=dim.flat(y - r);gy<=dim.flat(y + r);gy++) {
          if(m[gy]) { return true }
        }
      }
      return false
    },
    blink: function(tank, reachMax) {
      let dx = tank.controlPosition[0], dy = tank.controlPosition[1]
      let length = Math.sqrt(dx * dx + dy * dy)
      if(!(length >= 1)) { return false }
      let reach = Math.min(length, (reachMax || 450) * (tank.fovMultiplier || 1))
      let steps = Math.ceil(reach / 20), x = tank.x, y = tank.y
      let edge = tank.dim.mapSize - tank.size
      for(let i=1;i<=steps;i++) {
        let nx = tank.x + dx / length * reach * i / steps
        let ny = tank.y + dy / length * reach * i / steps
        if(!tank.dim.wrap && (Math.abs(nx) > edge || Math.abs(ny) > edge)) { break }
        if(!tank.clip && abilities.blocked(tank, nx, ny)) { break }
        x = nx
        y = ny
      }
      if(x === tank.x && y === tank.y) { return false }
      tank.x = tank.lx = x
      tank.y = tank.ly = y
      return true
    },
    cloak: function(tank, now) {
      if(tank.cloakTime < now || (tank.firing && tank.activeAbility !== 'specter')) {
        tank.cloakTime = 0
      } else {
        tank.alpha = 0
      }
    },
    bullet: function(bullet, tank) {
      if(bullet.type === 0 && tank.passiveAbility === 'accelerate' && bullet.timeExisted < 1) {
        bullet.xv *= abilities.accelerate
        bullet.yv *= abilities.accelerate
      } else if(bullet.type === 1 && tank.passiveAbility === 'growth') {
        if(!bullet.baseSize) { bullet.baseSize = bullet.size }
        bullet.size = bullet.baseSize * (1 + 0.6 * Math.min(bullet.timeExisted / 3, 1))
      }
    }
  }
