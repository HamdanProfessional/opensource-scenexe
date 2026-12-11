    const skinMenu = (function() {
      const LIGHT = -1, DARK = -2, MAX_COLORS = 64, MAX_SKINS = 12

      let saved = [], choice = ''
      try {
        saved = JSON.parse(localStorage.skins || '[]').filter(function(s) {
          return Array.isArray(s) && Array.isArray(s[2]) && Array.isArray(s[3]) && [16, 32, 64].indexOf(s[0]) >= 0 && s[3].length === s[0] * s[0]
        })
        choice = localStorage.skinChoice || ''
      } catch(e) {}

      const store = function() {
        try {
          localStorage.skins = JSON.stringify(saved)
          localStorage.skinChoice = choice
          return true
        } catch(e) {
          return false
        }
      }
      const mine = function(key) {
        return key.startsWith('mine:') ? Number(key.slice(5)) : -1
      }
      const chosen = function() {
        if(mine(choice) >= 0) { return saved[mine(choice)] || '' }
        return Object.prototype.hasOwnProperty.call(render.builtInSkins, choice) ? choice : ''
      }

      const button = document.createElement('button')
      button.id = 'skinsButton'
      button.className = 'menuBtn'
      button.textContent = 'Skins'
      githubButton.after(button)

      const root = document.createElement('div')
      root.id = 'skinMenu'
      root.innerHTML = `<div id="skTitle">Skins</div>` +
        `<div id="skPick">` +
          `<div id="skList"></div>` +
          `<div class="skNote">The edge of your tank always keeps your team color, so teams stay easy to tell apart. A new skin shows the next time you spawn.</div>` +
          `<div class="skButtons"><button class="csBtn" data-act="new">NEW SKIN</button><button class="csBtn" data-act="edit">EDIT</button><button class="csBtn" data-act="close">CLOSE</button></div>` +
        `</div>` +
        `<div id="skEdit">` +
          `<div id="skWork">` +
            `<canvas id="skGrid" width="384" height="384"></canvas>` +
            `<div id="skTools">` +
              `<canvas id="skPreview" width="200" height="100"></canvas>` +
              `<div class="skRow"><button class="skTool" data-tool="draw">Draw</button><button class="skTool" data-tool="fill">Fill</button><button class="skTool" data-tool="erase">Erase</button></div>` +
              `<div class="skRow"><input id="skColor" type="color" value="#ffffff"><button class="skSwatch" data-color="${LIGHT}" title="Lighter team color"></button><button class="skSwatch" data-color="${DARK}" title="Darker team color"></button></div>` +
              `<div id="skUsed"></div>` +
              `<div class="skRow"><select id="skSize"><option value="16">16 x 16</option><option value="32">32 x 32</option><option value="64">64 x 64</option></select></div>` +
              `<div class="skRow"><button class="csBtn" data-act="import">IMAGE</button><button class="csBtn" data-act="clear">CLEAR</button></div>` +
              `<input id="skFile" type="file" accept="image/*" hidden>` +
            `</div>` +
          `</div>` +
          `<div class="skNote" id="skInfo"></div>` +
          `<div class="skButtons"><button class="csBtn" data-act="save">SAVE</button><button class="csBtn" data-act="delete">DELETE</button><button class="csBtn" data-act="back">CANCEL</button></div>` +
        `</div>`
      document.body.appendChild(root)
      const list = root.querySelector('#skList')
      const grid = root.querySelector('#skGrid')
      const preview = root.querySelector('#skPreview')
      const colorInput = root.querySelector('#skColor')
      const used = root.querySelector('#skUsed')
      const sizeSelect = root.querySelector('#skSize')
      const file = root.querySelector('#skFile')
      const info = root.querySelector('#skInfo')

      let editing = -1, size = 32, pixels = [], color = 0xffffff, tool = 'draw', painting = false, erasing = false, last = -1

      const cssColor = function(value) {
        if(value === LIGHT) { return 'rgba(255, 255, 255, 0.35)' }
        if(value === DARK) { return 'rgba(0, 0, 0, 0.27)' }
        return '#' + value.toString(16).padStart(6, '0')
      }
      const toSkin = function() {
        const palette = [], out = []
        for(let i=0;i<pixels.length;i++) {
          if(pixels[i] === null) {
            out.push(0)
            continue
          }
          let at = palette.indexOf(pixels[i])
          if(at < 0) { at = palette.push(pixels[i]) - 1 }
          out.push(at + 1)
        }
        return [size, size, palette, out]
      }
      const drawTank = function(canvas, key, x, y, radius, teamColor) {
        const old = ctx
        try {
          ctx = canvas.getContext('2d')
          const t = render.getTankData('node', 'base')
          t.size = radius
          t.color = teamColor
          t.d = Math.PI
          t.skin = key
          ctx.setTransform(1, 0, 0, 1, x, y)
          render.drawTank(t)
          ctx.setTransform(1, 0, 0, 1, 0, 0)
        } catch(e) {}
        ctx = old
      }

      const tile = function(key, label) {
        const el = document.createElement('button')
        el.className = 'skTile' + (choice === key ? ' chosen' : '')
        const cv = document.createElement('canvas')
        cv.width = cv.height = 80
        drawTank(cv, key, 40, 40, 28, render.teamColors[1])
        const name = document.createElement('div')
        name.textContent = label
        el.appendChild(cv)
        el.appendChild(name)
        el.addEventListener('click', function() {
          choice = key
          store()
          paintList()
        })
        return el
      }
      const paintList = function() {
        list.textContent = ''
        list.appendChild(tile('', 'None'))
        for(const key in render.builtInSkins) {
          list.appendChild(tile(key, render.builtInSkins[key].name))
        }
        for(let i=0;i<saved.length;i++) {
          render.addSkin('mine:' + i, saved[i], true)
          list.appendChild(tile('mine:' + i, 'Skin ' + (i + 1)))
        }
        root.querySelector('[data-act="edit"]').disabled = mine(choice) < 0
        root.querySelector('[data-act="new"]').disabled = saved.length >= MAX_SKINS
      }

      const drawGrid = function() {
        const c = grid.getContext('2d'), w = grid.width, cell = w / size
        c.fillStyle = render.rgb(render.teamColors[1])
        c.fillRect(0, 0, w, w)
        for(let i=0;i<pixels.length;i++) {
          if(pixels[i] === null) { continue }
          c.fillStyle = cssColor(pixels[i])
          c.fillRect((i % size) * cell, Math.floor(i / size) * cell, cell, cell)
        }
        if(size <= 32) {
          c.strokeStyle = 'rgba(0, 0, 0, 0.12)'
          c.lineWidth = 1
          c.beginPath()
          for(let i=1;i<size;i++) {
            c.moveTo(i * cell, 0)
            c.lineTo(i * cell, w)
            c.moveTo(0, i * cell)
            c.lineTo(w, i * cell)
          }
          c.stroke()
        }
        c.fillStyle = 'rgba(0, 0, 0, 0.45)'
        c.beginPath()
        c.rect(0, 0, w, w)
        c.arc(w / 2, w / 2, w / 2, 0, 2 * Math.PI, true)
        c.fill()
      }
      const paintUsed = function() {
        used.textContent = ''
        const colors = []
        for(let i=0;i<pixels.length;i++) {
          if(pixels[i] !== null && pixels[i] >= 0 && colors.indexOf(pixels[i]) < 0) { colors.push(pixels[i]) }
        }
        for(const value of colors) {
          const swatch = document.createElement('button')
          swatch.className = 'skSwatch' + (value === color ? ' on' : '')
          swatch.style.background = cssColor(value)
          swatch.dataset.color = value
          used.appendChild(swatch)
        }
        const count = toSkin()[2].length
        info.textContent = `${count} of ${MAX_COLORS} colors. Dark parts of the grid are hidden on round tanks.`
        info.classList.toggle('skBad', count > MAX_COLORS)
      }
      const paintTools = function() {
        for(const b of root.querySelectorAll('.skTool')) { b.classList.toggle('on', b.dataset.tool === tool) }
        for(const b of root.querySelectorAll('#skTools > .skRow .skSwatch')) { b.classList.toggle('on', Number(b.dataset.color) === color) }
      }
      const changed = function() {
        drawGrid()
        render.addSkin('edit', toSkin(), true)
        const c = preview.getContext('2d')
        c.clearRect(0, 0, preview.width, preview.height)
        drawTank(preview, 'edit', 50, 50, 34, render.teamColors[1])
        drawTank(preview, 'edit', 150, 50, 34, render.teamColors[0])
        if(!painting) { paintUsed() }
      }

      const cellAt = function(e) {
        const box = grid.getBoundingClientRect()
        const x = Math.floor((e.clientX - box.left) / box.width * size)
        const y = Math.floor((e.clientY - box.top) / box.height * size)
        return x >= 0 && y >= 0 && x < size && y < size ? y * size + x : -1
      }
      const paintLine = function(from, to) {
        const x0 = from % size, y0 = Math.floor(from / size), x1 = to % size, y1 = Math.floor(to / size)
        const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1)
        for(let s=0;s<=steps;s++) {
          const x = Math.round(x0 + (x1 - x0) * s / steps), y = Math.round(y0 + (y1 - y0) * s / steps)
          pixels[y * size + x] = erasing ? null : color
        }
      }
      const fill = function(start, value) {
        const target = pixels[start]
        if(target === value) { return }
        const stack = [start]
        while(stack.length) {
          const i = stack.pop()
          if(pixels[i] !== target) { continue }
          pixels[i] = value
          const x = i % size
          if(x > 0) { stack.push(i - 1) }
          if(x < size - 1) { stack.push(i + 1) }
          if(i >= size) { stack.push(i - size) }
          if(i < size * size - size) { stack.push(i + size) }
        }
      }
      grid.addEventListener('pointerdown', function(e) {
        const i = cellAt(e)
        if(i < 0) { return }
        erasing = e.button === 2 || tool === 'erase'
        if(tool === 'fill') {
          fill(i, erasing ? null : color)
        } else {
          painting = true
          last = i
          grid.setPointerCapture(e.pointerId)
          paintLine(i, i)
        }
        changed()
      })
      grid.addEventListener('pointermove', function(e) {
        if(!painting) { return }
        const i = cellAt(e)
        if(i < 0 || i === last) { return }
        paintLine(last, i)
        last = i
        changed()
      })
      grid.addEventListener('pointerup', function() {
        if(!painting) { return }
        painting = false
        paintUsed()
      })
      grid.addEventListener('contextmenu', function(e) { e.preventDefault() })

      const step = function(v) {
        return Math.round(v / 85) * 85
      }
      file.addEventListener('change', function() {
        const picked = file.files[0]
        file.value = ''
        if(!picked) { return }
        const image = new Image()
        image.onload = function() {
          const cv = document.createElement('canvas')
          cv.width = cv.height = size
          const c = cv.getContext('2d'), side = Math.min(image.width, image.height)
          c.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, size, size)
          const data = c.getImageData(0, 0, size, size).data
          for(let i=0;i<size*size;i++) {
            const o = i * 4
            pixels[i] = data[o + 3] < 128 ? null : (step(data[o]) << 16) | (step(data[o + 1]) << 8) | step(data[o + 2])
          }
          URL.revokeObjectURL(image.src)
          changed()
        }
        image.onerror = function() {
          info.textContent = 'That image could not be opened.'
        }
        image.src = URL.createObjectURL(picked)
      })
      sizeSelect.addEventListener('change', function() {
        const next = Number(sizeSelect.value), old = pixels, oldSize = size
        pixels = []
        for(let y=0;y<next;y++) {
          for(let x=0;x<next;x++) {
            pixels.push(old[Math.floor(y * oldSize / next) * oldSize + Math.floor(x * oldSize / next)])
          }
        }
        size = next
        sizeSelect.blur()
        changed()
      })
      colorInput.addEventListener('input', function() {
        color = parseInt(colorInput.value.slice(1), 16)
        paintTools()
      })

      const startEdit = function(index) {
        editing = index
        const skin = saved[index]
        if(skin) {
          size = skin[0]
          pixels = skin[3].map(function(p) { return p > 0 ? skin[2][p - 1] : null })
        } else {
          size = 32
          pixels = new Array(size * size).fill(null)
        }
        sizeSelect.value = String(size)
        root.querySelector('[data-act="delete"]').disabled = index < 0
        root.classList.add('editing')
        paintTools()
        changed()
      }
      const stopEdit = function() {
        root.classList.remove('editing')
        paintList()
      }
      const save = function() {
        const skin = toSkin()
        if(skin[2].length > MAX_COLORS) {
          info.textContent = `Too many colors. A skin can use up to ${MAX_COLORS}.`
          return
        }
        if(editing >= 0) {
          saved[editing] = skin
        } else {
          saved.push(skin)
          editing = saved.length - 1
        }
        choice = 'mine:' + editing
        if(!store()) {
          info.textContent = 'Your browser would not save the skin.'
          return
        }
        stopEdit()
      }
      const remove = function() {
        if(editing < 0) { return stopEdit() }
        saved.splice(editing, 1)
        const at = mine(choice)
        if(at === editing) { choice = '' }
        else if(at > editing) { choice = 'mine:' + (at - 1) }
        store()
        stopEdit()
      }

      let open = false
      const show = function(v) {
        open = v
        root.classList.toggle('open', v)
        if(v) { stopEdit() }
      }
      button.addEventListener('click', function(e) {
        if(!e.isTrusted) { return }
        show(true)
        button.blur()
      })
      root.addEventListener('click', function(e) {
        const swatch = e.target.closest('.skSwatch')
        if(swatch) {
          color = Number(swatch.dataset.color)
          if(color >= 0) { colorInput.value = cssColor(color) }
          if(tool === 'erase') { tool = 'draw' }
          paintTools()
          paintUsed()
          return
        }
        const toolButton = e.target.closest('.skTool')
        if(toolButton) {
          tool = toolButton.dataset.tool
          paintTools()
          return
        }
        const b = e.target.closest('[data-act]')
        if(!b) { return }
        const act = b.dataset.act
        if(act === 'new') { startEdit(-1) }
        else if(act === 'edit' && mine(choice) >= 0) { startEdit(mine(choice)) }
        else if(act === 'close') { show(false) }
        else if(act === 'save') { save() }
        else if(act === 'delete') { remove() }
        else if(act === 'back') { stopEdit() }
        else if(act === 'import') { file.click() }
        else if(act === 'clear') {
          pixels = new Array(size * size).fill(null)
          changed()
        }
        b.blur()
      })
      for(const ev of ['mousedown', 'mouseup', 'wheel', 'touchstart', 'contextmenu', 'keydown']) {
        root.addEventListener(ev, function(e) { e.stopPropagation() })
      }
      window.addEventListener('keydown', function(e) {
        if(open && e.keyCode === 27) {
          if(root.classList.contains('editing')) { stopEdit() } else { show(false) }
        }
      }, true)

      return { chosen: chosen }
    })()
