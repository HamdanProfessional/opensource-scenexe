let crypto = require('crypto')

let SIZE = 64
let COLORS = 64
let LIGHT = -1
let DARK = -2

function fromRows(rows, colors) {
  let palette = [], pixels = []
  let keys = Object.keys(colors)
  for(let i=0;i<keys.length;i++) { palette.push(colors[keys[i]]) }
  for(let y=0;y<rows.length;y++) {
    for(let x=0;x<rows[y].length;x++) {
      pixels.push(keys.indexOf(rows[y][x]) + 1)
    }
  }
  return [rows[0].length, rows.length, palette, pixels]
}

let builtIn = {
  camo: {
    name: 'Camo',
    skin: fromRows([
      '..dd....ll...d..',
      '.dddd..llll.ddd.',
      '.ddd...lll..ddd.',
      '..d..dd..l...d..',
      '....dddd...ll...',
      '.ll..ddd..llll..',
      'llll..d....ll.dd',
      '.lll...dd....ddd',
      '..l...dddd...dd.',
      '.....ddd..ll....',
      '.dd...d..llll...',
      'dddd.....lll..l.',
      '.ddd..ll..l..lll',
      '..d..llll....ll.',
      '......ll..dd....',
      '..ll.....dddd...'
    ], { l: LIGHT, d: DARK })
  }
}

function read(value) {
  if(typeof value === 'string') {
    return Object.prototype.hasOwnProperty.call(builtIn, value) ? { key: value, skin: null } : false
  }
  if(!Array.isArray(value) || value.length !== 4) { return false }
  let w = value[0], h = value[1], palette = value[2], pixels = value[3]
  if(!Number.isInteger(w) || !Number.isInteger(h) || w < 1 || h < 1 || w > SIZE || h > SIZE) { return false }
  if(!Array.isArray(palette) || palette.length > COLORS || !Array.isArray(pixels) || pixels.length !== w * h) { return false }
  for(let i=0;i<palette.length;i++) {
    if(!Number.isInteger(palette[i]) || palette[i] < DARK || palette[i] > 0xffffff) { return false }
  }
  for(let i=0;i<pixels.length;i++) {
    if(!Number.isInteger(pixels[i]) || pixels[i] < 0 || pixels[i] > palette.length) { return false }
  }
  let skin = [w, h, palette.slice(), pixels.slice()]
  let key = crypto.createHash('sha1').update(JSON.stringify(skin)).digest('base64url').slice(0, 12)
  return { key: key, skin: skin }
}

module.exports = { SIZE, COLORS, LIGHT, DARK, builtIn, read }
