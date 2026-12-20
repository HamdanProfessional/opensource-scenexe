    const abilityMenu = (function() {
      const data = JSON_abilities
      const titles = { passive: 'Choose a passive ability', active: 'Choose an active ability, then press F to use it', upgrade: 'Choose an upgrade for your active ability' }

      const circle = function(c, x, y, r, alpha, dashed) {
        c.save()
        c.globalAlpha = alpha || 1
        if(dashed) { c.setLineDash([9, 11]) }
        c.beginPath()
        c.arc(x, y, r, 0, 2 * Math.PI)
        c.fill()
        c.stroke()
        c.restore()
      }
      const square = function(c, x, y, r) {
        c.beginPath()
        c.rect(x - r, y - r, r * 2, r * 2)
        c.fill()
        c.stroke()
      }
      const icons = {
        accelerate: function(c) {
          c.beginPath()
          c.moveTo(-62, -20)
          c.lineTo(-24, -20)
          c.moveTo(-72, 0)
          c.lineTo(-24, 0)
          c.moveTo(-62, 20)
          c.lineTo(-24, 20)
          c.stroke()
          circle(c, 22, 0, 30)
        },
        growth: function(c) {
          square(c, -50, 14, 10)
          square(c, -14, 6, 18)
          square(c, 38, -4, 28)
        },
        ghost: function(c) {
          circle(c, -44, 0, 18)
          circle(c, 0, 0, 18, 0.5)
          circle(c, 44, 0, 18, 0.2, true)
        },
        heal: function(c) {
          const a = 14, b = 42
          c.beginPath()
          c.moveTo(-a, -b)
          c.lineTo(a, -b)
          c.lineTo(a, -a)
          c.lineTo(b, -a)
          c.lineTo(b, a)
          c.lineTo(a, a)
          c.lineTo(a, b)
          c.lineTo(-a, b)
          c.lineTo(-a, a)
          c.lineTo(-b, a)
          c.lineTo(-b, -a)
          c.lineTo(-a, -a)
          c.closePath()
          c.fill()
          c.stroke()
        },
        blink: function(c) {
          circle(c, -40, 0, 24, 0.3, true)
          c.beginPath()
          c.moveTo(-8, -12)
          c.lineTo(4, 0)
          c.lineTo(-8, 12)
          c.stroke()
          circle(c, 40, 0, 24)
        },
        cloak: function(c) {
          c.save()
          c.globalAlpha = 0.3
          c.setLineDash([9, 11])
          c.beginPath()
          c.rect(-12, -64, 24, 40)
          c.fill()
          c.stroke()
          c.restore()
          circle(c, 0, 4, 36, 0.3, true)
        },
        adrenaline: function(c) {
          c.beginPath()
          c.moveTo(12, -56)
          c.lineTo(-34, -4)
          c.lineTo(-2, -4)
          c.lineTo(-10, 56)
          c.lineTo(34, 2)
          c.lineTo(4, 2)
          c.closePath()
          c.fill()
          c.stroke()
        },
        barrier: function(c) {
          c.beginPath()
          c.moveTo(0, -56)
          c.lineTo(42, -34)
          c.lineTo(38, 12)
          c.lineTo(0, 56)
          c.lineTo(-38, 12)
          c.lineTo(-42, -34)
          c.closePath()
          c.fill()
          c.stroke()
          circle(c, 0, 0, 12, 0.4)
        },
        warp: function(c) {
          circle(c, -48, 0, 12, 0.25, true)
          circle(c, -18, 0, 12, 0.45, true)
          circle(c, 36, 0, 22)
          c.beginPath()
          c.moveTo(-34, 0)
          c.lineTo(4, 0)
          c.stroke()
        },
        sidestep: function(c) {
          circle(c, -30, 0, 18, 0.3, true)
          circle(c, 26, 0, 24)
          c.beginPath()
          c.moveTo(-8, -18)
          c.lineTo(4, 0)
          c.lineTo(-8, 18)
          c.stroke()
        },
        veil: function(c) {
          c.save()
          c.globalAlpha = 0.25
          c.setLineDash([7, 9])
          c.beginPath()
          c.rect(-16, -66, 32, 50)
          c.fill()
          c.stroke()
          c.restore()
          circle(c, 0, 6, 42, 0.25, true)
          circle(c, 0, 6, 20, 0.15)
        },
        specter: function(c) {
          c.save()
          c.globalAlpha = 0.3
          c.beginPath()
          c.rect(-12, -64, 24, 40)
          c.fill()
          c.stroke()
          c.restore()
          circle(c, 0, 12, 13)
          c.beginPath()
          c.moveTo(0, 0)
          c.lineTo(0, -48)
          c.stroke()
        }
      }
      const drawIcon = function(canvas, key, shift) {
        const c = canvas.getContext('2d'), s = canvas.width / 200
        c.setTransform(1, 0, 0, 1, 0, 0)
        c.clearRect(0, 0, canvas.width, canvas.height)
        c.setTransform(s, 0, 0, s, canvas.width / 2, canvas.height / 2 + shift * s)
        c.lineWidth = 7
        c.lineJoin = c.lineCap = 'round'
        c.strokeStyle = '#000'
        c.fillStyle = '#fff'
        icons[key](c)
      }

      let menu = false, shownKey = '', picked = '', pickedAt = 0
      const upgradeKeys = function(me) {
        if(!me || !me.activeAbility) { return [] }
        return Object.keys(data.active).filter(function(key) {
          const a = data.active[key]
          return a.parent === me.activeAbility && me.level >= (a.level || data.activeLevel)
        })
      }
      const show = function(group, me) {
        if(menu) {
          const old = menu
          old.style.top = '-260px'
          old.style.pointerEvents = 'none'
          setTimeout(function() { old.remove() }, 1000)
          menu = false
        }
        const upgrade = group === 'active' && !!(me && me.activeAbility)
        shownKey = group ? (upgrade ? 'active:upgrade' : group) : ''
        if(!group) { return }
        const keys = group === 'active' ? (upgrade ? upgradeKeys(me) : Object.keys(data.active).filter(function(key) { return !data.active[key].parent })) : Object.keys(data[group])
        if(!keys.length) { shownKey = ''; return }
        menu = document.createElement('div')
        menu.className = 'abilityUpgrades'
        menu.style.width = `${140 * keys.length}px`
        const title = document.createElement('div')
        title.className = 'abilityTitle bold'
        title.textContent = upgrade ? titles.upgrade : titles[group]
        menu.appendChild(title)
        const info = document.createElement('div')
        info.className = 'abilityInfo bold'
        for(let i=0;i<keys.length;i++) {
          const key = keys[i], ability = data[group][key]
          const box = document.createElement('div')
          box.className = 'upgradeBox'
          box.style.left = `${70 + 140 * i}px`
          box.style.top = '110px'
          box.style.transform = 'translate(-50%, -50%)'
          box.style.background = render.rgb(render.polygonColors[(group === 'active' ? 3 : 0) + i])
          box.innerHTML = '<div class="upgradeBoxLower"></div><canvas class="upgradeCanvas" width="200" height="200"></canvas><div class="upgradeName"></div>'
          box.lastChild.textContent = ability.name
          drawIcon(box.querySelector('canvas'), key, -14)
          box.addEventListener('mouseenter', function() { info.textContent = ability.text })
          box.addEventListener('click', function() {
            if(!gameData.me) { return }
            gameSend(gameCurrentServer.ws, ['upgradeAbility', key])
            picked = group
            pickedAt = render.now
            show('', null)
          })
          menu.appendChild(box)
        }
        menu.appendChild(info)
        overlay1.appendChild(menu)
        const added = menu
        setTimeout(function() { added.style.top = '10px' }, 100)
      }

      const button = document.createElement('div')
      button.id = 'abilityButton'
      button.innerHTML = '<canvas width="120" height="120"></canvas><div class="abilityShade"></div><div class="abilityKey bold">F</div><div class="abilityTime bold"></div>'
      overlay1.appendChild(button)
      const icon = button.querySelector('canvas')
      const shade = button.querySelector('.abilityShade')
      const time = button.querySelector('.abilityTime')
      let buttonKey = '', readyAt = 0, total = 1, tankId = -1

      const hud = function(me) {
        const key = me ? me.activeAbility || '' : ''
        if(me && me.id !== tankId) {
          tankId = me.id
          readyAt = 0
        }
        if(key !== buttonKey) {
          buttonKey = key
          setStyleC(button, 'display', key ? 'block' : 'none')
          if(key) {
            drawIcon(icon, key, 0)
            button.title = `${data.active[key].name}: ${data.active[key].text}`
          }
        }
        if(!key) { return }
        const left = readyAt - render.now
        setStyleC(shade, 'height', left > 0 ? `${left / total * 100}%` : '0%')
        setTextC(time, left > 0 ? Math.ceil(left / 1000) : '')
      }

      const update = function(me) {
        let group = ''
        if(me) {
          if(!me.passiveAbility && me.level >= data.passiveLevel) {
            group = 'passive'
          } else if(!me.activeAbility && me.level >= data.activeLevel) {
            group = 'active'
          } else if(upgradeKeys(me).length) {
            group = 'active'
          }
        }
        if(group && group === picked && render.now - pickedAt < 400) { group = '' }
        const key = group ? (group === 'active' && me && me.activeAbility ? 'active:upgrade' : group) : ''
        if(key !== shownKey) { show(group, me) }
        hud(me)
      }
      const cooldown = function(ms) {
        readyAt = render.now + ms
        total = ms > 0 ? ms : 1
      }

      const inGame = function() {
        return page.overlay === 2 && gameData.me && !game.dead && gameCurrentServer && gameCurrentServer.ws
      }
      const use = function() {
        if(!inGame() || !gameData.me.activeAbility || readyAt > render.now) { return }
        gameSend(gameCurrentServer.ws, ['useAbility', null])
      }
      button.addEventListener('click', function(e) {
        if(e.isTrusted) { use() }
      })
      window.addEventListener('keydown', function(e) {
        if(e.keyCode !== 70 || e.repeat || !e.isTrusted || e.ctrlKey || e.metaKey) { return }
        const tag = e.target.tagName.toLowerCase()
        if(tag === 'input' || tag === 'textarea' || document.activeElement === chat) { return }
        use()
      })

      return { update: update, cooldown: cooldown }
    })()
