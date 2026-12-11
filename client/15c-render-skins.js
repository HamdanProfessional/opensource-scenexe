      builtInSkins: JSON_skins,
      skins: new Map(),
      showSkins: true,
      skinInset: 0.8,
      addSkin: function(key, skin, trusted) {
        if(typeof key !== 'string' || !Array.isArray(skin) || !Array.isArray(skin[2]) || !skin[3]) { return }
        let w = skin[0], h = skin[1]
        if(!Number.isInteger(w) || !Number.isInteger(h) || w < 1 || h < 1 || w > 64 || h > 64 || skin[3].length !== w * h) { return }
        render.skins.set(key, { skin: skin, canvas: null, trusted: !!trusted })
      },
      findSkin: function(key) {
        let entry = render.skins.get(key)
        if(!entry && Object.prototype.hasOwnProperty.call(render.builtInSkins, key)) {
          entry = { skin: render.builtInSkins[key].skin, canvas: null, trusted: true }
          render.skins.set(key, entry)
        }
        return entry
      },
      paintSkin: function(skin) {
        let w = skin[0], h = skin[1], palette = skin[2], pixels = skin[3]
        let canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        let c = canvas.getContext('2d'), image = c.createImageData(w, h), data = image.data
        for(let i=0,l=w*h;i<l;i++) {
          let p = pixels[i], o = i * 4
          if(!(p > 0)) { continue }
          let color = palette[p - 1]
          if(color === -1) {
            data[o] = data[o + 1] = data[o + 2] = 255
            data[o + 3] = 90
          } else if(color === -2) {
            data[o + 3] = 70
          } else {
            data[o] = (color >> 16) & 255
            data[o + 1] = (color >> 8) & 255
            data[o + 2] = color & 255
            data[o + 3] = 255
          }
        }
        c.putImageData(image, 0, 0)
        return canvas
      },
      drawSkin: function(tank) {
        let entry = render.findSkin(tank.skin)
        if(!entry || (!entry.trusted && !render.showSkins && tank !== gameData.me)) { return }
        if(!entry.canvas) { entry.canvas = render.paintSkin(entry.skin) }
        let sides = tank.sides, r = tank.size * render.skinInset
        ctx.save()
        ctx.beginPath()
        if(sides >= 3) {
          let turn = (sides !== 8 && sides !== 4) ? Math.PI / sides : 0
          for(let k=0;k<sides;k++) {
            let a = 2 * Math.PI * k / sides + turn
            ctx.lineTo(r * Math.sin(a), -r * Math.cos(a))
          }
          ctx.closePath()
        } else {
          ctx.arc(0, 0, r, 0, 2 * Math.PI)
        }
        ctx.clip()
        ctx.rotate(Math.PI)
        ctx.imageSmoothingEnabled = false
        if(tank.damageFlash > 0.05) { ctx.globalAlpha *= 1 - Math.min(tank.damageFlash, 1) * 0.6 }
        let w = entry.skin[0], h = entry.skin[1], scale = 2 * r / Math.max(w, h)
        ctx.drawImage(entry.canvas, -w * scale / 2, -h * scale / 2, w * scale, h * scale)
        ctx.restore()
      },
