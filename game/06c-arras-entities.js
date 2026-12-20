  const arrasEntities = (function() {
    const TYPE = {
      weapon: 'arras:weapon',
      body: 'arras:body',
      turret: 'arras:turret',
      projectile: 'arras:projectile',
      tank: 'arras:tank'
    }

    const copy = function(target, source) {
      if(!source) { return target }
      for(const key in source) {
        if(Object.prototype.hasOwnProperty.call(source, key)) { target[key] = source[key] }
      }
      return target
    }

    // ---- Arras bodies ----
    function ArrasBody(data, owner) {
      copy(this, data)
      this.arrasType = TYPE.body
      this.arrasClass = (data && (data.arrasClass || (data.arras && data.arras.class))) || ''
      this.arrasOwner = owner || null
    }
    ArrasBody.prototype.isArrasBody = true

    const body = function(data, owner) {
      if(!data) { return data }
      if(data instanceof ArrasBody) { return data }
      if(data.arrasType === TYPE.body || (data.arras && data.arras.type === TYPE.body)) {
        return new ArrasBody(data, owner)
      }
      return data
    }

    // ---- Arras turrets ----
    function ArrasTurret(data, owner) {
      copy(this, data)
      this.arrasType = TYPE.turret
      this.arrasClass = data.arrasClass || (data.arras && data.arras.class) || ''
      this.arrasMeta = data.arras || null
      this.arrasOwner = owner || null
      this.arrasNoRecoil = !!(this.arrasMeta && this.arrasMeta.noRecoil)
    }
    ArrasTurret.prototype.isArrasTurret = true
    ArrasTurret.prototype.arrasUpdate = function(tank, parent) {
      const turret = this
      if(turret.position === 'weaponTurret' || turret.position === 'turret') {
        turret.active = parent.passive ? false : true
      }
      if(turret.rotationType === 1) {
        turret.d += turret.rotationSpeed * dimension.per50
        turret.d = turret.d % (2 * Math.PI)
      } else if(!turret.rotationType) {
        const item = turret.detector.closestTank || turret.detector.closestObject
        let followMouse = false
        if(parent.physics === 'arras' && parent.firing && parent.mousePosition) {
          const d = Math.atan2(turret.gameX - parent.mousePosition[0], parent.mousePosition[1] - turret.gameY) - tank.d
          if(dimension.validateAngle(d, turret.angle, turret.angleRange)) {
            turret.d = tank.d + d
            followMouse = true
          }
        }
        turret.followingMouse = followMouse
        turret.aimPoint = followMouse ? parent.mousePosition : (item ? [item.x, item.y] : null)
        if(followMouse) {
          turret.active = !parent.passive
        } else if(item) {
          const d = dimension.aimAtTarget(
            { x: turret.gameX, y: turret.gameY },
            item,
            turret.barrels[0] ? dimension.getBulletSpeed(turret.barrels[0].data, parent) : 0
          )
          turret.d = tank.d + dimension.clampAngle(Math.atan2(-d[0], d[1]) - tank.d, turret.angle, turret.angleRange)
        } else {
          turret.active = false
          let ud = true
          if(parent.firing && parent.mousePosition) {
            const dx = turret.gameX - parent.mousePosition[0]
            const dy = turret.gameY - parent.mousePosition[1]
            const d = Math.atan2(dx, dy) - tank.d
            if(dimension.validateAngle(d, turret.angle, turret.angleRange)) {
              turret.d = tank.d + d
              ud = false
            }
          }
          if(ud) {
            if(turret.angle >= 0 || turret.angle <= 0) {
              const d = (turret.angle + tank.d) % (2 * Math.PI)
              turret.d = dimension.averageAngles(turret.d, d, dimension.smooth(2))
            } else {
              turret.d += dimension.tickMultiplier * 0.01
              if(turret.d >= 2 * Math.PI) { turret.d -= 2 * Math.PI }
            }
          }
        }
      }
    }

    const isArrasTurretSource = function(source) {
      return !!(source && (source.arrasType === TYPE.turret || (source.arras && source.arras.type === TYPE.turret)))
    }

    const attachTurret = function(turret, source) {
      if(!turret || !isArrasTurretSource(source)) { return turret }
      if(!(turret instanceof ArrasTurret)) {
        Object.setPrototypeOf(turret, ArrasTurret.prototype)
      }
      turret.arrasType = TYPE.turret
      turret.arrasClass = source.arrasClass || (source.arras && source.arras.class) || ''
      turret.arrasMeta = source.arras || turret.arrasMeta || null
      turret.arrasNoRecoil = !!(turret.arrasMeta && turret.arrasMeta.noRecoil)
      return turret
    }

    const turretRecoilDisabled = function(barrel) {
      return !!(barrel && barrel.turret && barrel.turret.arrasType === TYPE.turret && barrel.turret.arrasNoRecoil)
    }

    // ---- Arras projectiles ----
    function ArrasProjectile() {}
    ArrasProjectile.prototype.arrasType = TYPE.projectile
    ArrasProjectile.prototype.arrasKind = 'bullet'
    ArrasProjectile.prototype.arrasInit = function(options, barrel, tank) {
      const meta = (barrel && barrel.data && barrel.data.arras) || {}
      this.arrasType = TYPE.projectile
      this.arrasClass = meta.class || (barrel && barrel.data && barrel.data.arrasClass) || ''
      this.arrasKind = this.arrasKind || meta.family || 'bullet'
      this.arrasMeta = meta
      this.arrasStats = meta.stats || null
      if(meta.independent) { this.arrasIndependent = true }
      if(meta.hitType) { this.arrasHitType = meta.hitType }
      if(meta.necro) { this.arrasNecro = meta.necro }
      if(meta.motion) { this.arrasMotion = meta.motion }
      if(Array.isArray(meta.controllers)) { this.arrasControllers = meta.controllers }
      if(meta.ai) { this.arrasAI = meta.ai }
      if(this.arrasKind === 'minion') {
        const base = arrasPhysics.constants.minionBody
        const stats = meta.stats || {}
        this.arrasBodySpeed = base.speed * (stats.speed || 1)
        this.arrasBodyAccel = base.acceleration * (stats.acceleration || 1)
        this.arrasSpeedFactor = meta.speed > 0 ? meta.speed / arrasPhysics.constants.minionShootSpeed : 1
        this.arrasOwnDrag = true
        if(tank && tank.levelMultiplier > 0) {
          this.maxHealth *= tank.levelMultiplier
          this.health = this.maxHealth
        }
      }
      if(this.arrasStats) { this.arrasApplyStats(this.arrasStats) }
      if(meta.dieAtRange) {
        this.arrasDieAtRange = true
        if((this.arrasKind === 'minion' || this.arrasKind === 'drone') && meta.bodyRange) {
          const skillRange = Math.sqrt(arrasPhysics.originalSpeedSkill(tank))
          this.lifeTime = meta.bodyRange * (meta.range || 1) / (skillRange || 1) / arrasPhysics.constants.osaTickRate * 0.719
          if(!(this.lifeTime > 0)) { this.lifeTime = 1 }
        } else if(!(this.lifeTime > 0)) {
          this.lifeTime = 1
        }
      }
      if(this.arrasInitKind) { this.arrasInitKind(barrel, tank, options) }
    }
    ArrasProjectile.prototype.arrasApplyStats = function(stats) {
      if(!stats) { return }
      if(typeof stats.health === 'number' && stats.health !== 1) {
        this.maxHealth *= stats.health
        this.health = this.maxHealth
      }
      if(typeof stats.penetration === 'number' && stats.penetration !== 1) {
        this.maxHealth *= stats.penetration
        this.health = this.maxHealth
      }
      if(typeof stats.damage === 'number' && stats.damage !== 1) {
        this.damageMultiplier *= stats.damage
      }
      if(typeof stats.speed === 'number' && stats.speed !== 1) {
        this.speed *= stats.speed
        this.xv *= stats.speed
        this.yv *= stats.speed
      }
    }
    ArrasProjectile.prototype.arrasGlide = function() {
      if(this.arrasTop >= 0) { arrasPhysics.glide(this) }
    }
    ArrasProjectile.prototype.arrasTick = function(tank, dim) {
      if(this.arrasTop >= 0) { arrasPhysics.update(this) }
      this.arrasMove(tank, dim)
      this.arrasLifetimeCheck()
    }
    ArrasProjectile.prototype.arrasMove = function() {}
    ArrasProjectile.prototype.arrasLifetimeCheck = function() {
      if(!this.arrasDieAtRange || this.dying) { return }
      if(this.timeExisted > this.lifeTime) {
        if(this.hasDeathBarrels) { this.dying = true }
        else { this.remove() }
      }
    }

    function ArrasBullet() {}
    ArrasBullet.prototype = Object.create(ArrasProjectile.prototype)
    ArrasBullet.prototype.constructor = ArrasBullet
    ArrasBullet.prototype.arrasKind = 'bullet'

    function ArrasSwarm() {}
    ArrasSwarm.prototype = Object.create(ArrasProjectile.prototype)
    ArrasSwarm.prototype.constructor = ArrasSwarm
    ArrasSwarm.prototype.arrasKind = 'swarm'

    function ArrasTrap() {}
    ArrasTrap.prototype = Object.create(ArrasProjectile.prototype)
    ArrasTrap.prototype.constructor = ArrasTrap
    ArrasTrap.prototype.arrasKind = 'trap'

    function ArrasBoomerang() {}
    ArrasBoomerang.prototype = Object.create(ArrasTrap.prototype)
    ArrasBoomerang.prototype.constructor = ArrasBoomerang
    ArrasBoomerang.prototype.arrasKind = 'boomerang'

    function ArrasPillbox() {}
    ArrasPillbox.prototype = Object.create(ArrasTrap.prototype)
    ArrasPillbox.prototype.constructor = ArrasPillbox
    ArrasPillbox.prototype.arrasKind = 'pillbox'

    function ArrasAssemblent() {}
    ArrasAssemblent.prototype = Object.create(ArrasTrap.prototype)
    ArrasAssemblent.prototype.constructor = ArrasAssemblent
    ArrasAssemblent.prototype.arrasKind = 'assemblent'

    function ArrasDrone() {}
    ArrasDrone.prototype = Object.create(ArrasProjectile.prototype)
    ArrasDrone.prototype.constructor = ArrasDrone
    ArrasDrone.prototype.arrasKind = 'drone'
    ArrasDrone.prototype.arrasTick = function(tank, dim) {
      if(this.arrasOrbit) {
        if(this.arrasTop >= 0) { arrasPhysics.update(this) }
      } else {
        arrasPhysics.driveDrone(this, tank)
      }
      this.arrasLifetimeCheck()
    }

    function ArrasMinion() {}
    ArrasMinion.prototype = Object.create(ArrasProjectile.prototype)
    ArrasMinion.prototype.constructor = ArrasMinion
    ArrasMinion.prototype.arrasKind = 'minion'
    ArrasMinion.prototype.arrasTick = function(tank, dim) {
      this.arrasMove(tank, dim)
      this.arrasLifetimeCheck()
    }
    ArrasMinion.prototype.arrasMove = function(tank) {
      const bullet = this
      const c = arrasPhysics.constants
      let dir = 1
      let reverse = false
      let moveTo = [tank.x, tank.y]
      let attacking = false
      bullet.target = false
      if(tank.firing || tank.droneControl) {
        moveTo = tank.mousePosition
        attacking = true
        reverse = !!tank.droneControl
      } else if(tank.passive == false) {
        if(tank.detector) {
          if(tank.detector.closestObject) {
            bullet.target = tank.detector.closestObject
            moveTo = [bullet.target.x, bullet.target.y]
            attacking = true
          } else {
            bullet.target = false
          }
        }
      }
      let d
      if(!reverse) {
        d = Math.atan2(bullet.x - moveTo[0], moveTo[1] - bullet.y)
        if(bullet.type === 4 && attacking && bullet.visualType !== 2) {
          const dx = bullet.x - moveTo[0], dy = bullet.y - moveTo[1]
          const distance = Math.sqrt(dx * dx + dy * dy) - bullet.size - (bullet.target ? bullet.target.size : 0)
          if(distance < ((tank.size + bullet.size * 0.5) * (tank.firing ? 2.5 : 0.5) + bullet.size) * (tank.fovMultiplier || 1)) {
            dir = -1
          }
        }
      } else {
        d = Math.atan2(moveTo[0] - bullet.x, bullet.y - moveTo[1])
      }
      if(bullet.timeExisted < 1.5) {
        const slide = 10 * (1 - bullet.timeExisted / 1.5)
        bullet.d = dimension.averageAngles(bullet.d, d, dimension.smooth(slide))
      } else {
        bullet.d = d
      }
      const bodySpeed = bullet.arrasBodySpeed || c.minionBody.speed
      const bodyAccel = bullet.arrasBodyAccel || c.minionBody.acceleration
      const f = arrasPhysics.tickFactor()
      const speedFactor = Math.sqrt(bodySpeed / c.minionBody.speed) * (bullet.arrasSpeedFactor || 1)
      const top = c.runSpeed * c.minionBody.speed * speedFactor * c.minionSpeedScale * c.lengthScale * c.movementScale * f * (tank.sBulletSpeed || 1)
      const k = bodyAccel / bodySpeed
      const decay = Math.pow(1 + k, -f)
      const gain = top * (1 - decay)
      const ux = -Math.sin(bullet.d) * dir
      const uy = Math.cos(bullet.d) * dir
      bullet.xv = bullet.xv * decay + ux * gain
      bullet.yv = bullet.yv * decay + uy * gain
    }

    const attachProjectile = function(bullet, options, barrel) {
      const meta = (barrel && barrel.data && barrel.data.arras) || {}
      const family = meta.family || ''
      const className = String(meta.class || '')
      let proto = ArrasBullet.prototype
      if(family === 'swarm') { proto = ArrasSwarm.prototype }
      else if(family === 'drone') { proto = ArrasDrone.prototype }
      else if(family === 'minion') { proto = ArrasMinion.prototype }
      else if(family === 'boomerang') { proto = ArrasBoomerang.prototype }
      else if(family === 'trap') {
        if(meta.hitType === 'assembler' || /assemblent/i.test(className)) { proto = ArrasAssemblent.prototype }
        else if(/pillbox/i.test(className)) { proto = ArrasPillbox.prototype }
        else { proto = ArrasTrap.prototype }
      }
      if(!proto.isPrototypeOf(bullet)) { Object.setPrototypeOf(bullet, proto) }
      bullet.arrasType = TYPE.projectile
      bullet.arrasClass = className
      bullet.arrasKind = proto.arrasKind || family || 'bullet'
      bullet.arrasMeta = meta
      if(typeof bullet.arrasInit === 'function') { bullet.arrasInit(options, barrel, options.parent) }
      return bullet
    }

    return {
      TYPE,
      ArrasBody,
      ArrasTurret,
      ArrasProjectile,
      ArrasBullet,
      ArrasSwarm,
      ArrasTrap,
      ArrasBoomerang,
      ArrasPillbox,
      ArrasAssemblent,
      ArrasDrone,
      ArrasMinion,
      body,
      attachTurret,
      attachProjectile,
      turretRecoilDisabled,
      isArrasProjectile: function(entity) {
        return !!(entity && entity.arrasType === TYPE.projectile && typeof entity.arrasTick === 'function')
      }
    }
  })()
