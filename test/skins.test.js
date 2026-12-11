const test = require('node:test')
const assert = require('node:assert')
const { pack } = require('msgpackr')
const skins = require('../shared/skins.js')
const { engine, wait } = require('./helpers.js')

const full = function() {
  const palette = [], pixels = []
  for(let i=0;i<64;i++) { palette.push(i * 0x040404) }
  for(let i=0;i<64*64;i++) { pixels.push(1 + (i % 64)) }
  return [64, 64, palette, pixels]
}

test('the built in camo skin only uses team shades', () => {
  const camo = skins.builtIn.camo.skin
  assert.deepStrictEqual(camo[2], [skins.LIGHT, skins.DARK])
  assert.strictEqual(camo[3].length, camo[0] * camo[1])
  assert.ok(skins.read(camo), 'camo does not pass its own checks')
})

test('read takes built in names and checks player skins', () => {
  assert.deepStrictEqual(skins.read('camo'), { key: 'camo', skin: null })
  for(const bad of [undefined, null, '', 'nope', 'constructor', '__proto__', 5, {}, [1, 1, [], []]]) {
    assert.strictEqual(skins.read(bad), false, JSON.stringify(bad))
  }
  const big = full()
  assert.ok(skins.read(big))
  assert.strictEqual(skins.read([65, 1, [0], new Array(65).fill(1)]), false)
  assert.strictEqual(skins.read([2, 2, big[2].concat([0]), [1, 1, 1, 1]]), false)
  assert.strictEqual(skins.read([2, 2, [0xff0000], [0, 1, 2, 1]]), false)
  assert.strictEqual(skins.read([2, 2, [0x1000000], [0, 1, 1, 1]]), false)
  assert.strictEqual(skins.read([2, 2, [-3], [0, 1, 1, 1]]), false)
  assert.strictEqual(skins.read([2, 2, [0xff0000], [0, 1, 1.5, 1]]), false)
  assert.strictEqual(skins.read([2, 2, [0xff0000], [0, 1, 1]]), false)
})

test('the same skin always gets the same key', () => {
  const a = skins.read([2, 2, [0xff0000, -1], [0, 1, 2, 1]])
  const b = skins.read([2, 2, [0xff0000, -1], [0, 1, 2, 1]])
  const c = skins.read([2, 2, [0xff0000, -1], [0, 2, 2, 1]])
  assert.strictEqual(a.key, b.key)
  assert.notStrictEqual(a.key, c.key)
})

test('the biggest skin fits in a join packet', () => {
  const size = pack([0, ['x'.repeat(50), 'ffa', 'arras', full()]]).length
  assert.ok(size < 8192, String(size))
})

let game, ffa, painter, viewer, mod, skin

test.before(async () => {
  game = engine(10000 + Math.floor(Math.random() * 90))
  ffa = game.ffa
  await wait(1500)
  skin = skins.read([4, 4, [0xff0000, skins.DARK], [1, 1, 2, 2, 1, 0, 0, 2, 1, 0, 0, 2, 1, 1, 2, 2]])
  painter = game.client(821, 'Painter', 'player')
  painter.say('joinGame', ['Painter', 'ffa', [skin.key, skin.skin], [false, 0], { role: 'player' }, ''])
  await wait(600)
})

test('a player who joins with a skin wears it', () => {
  const tank = ffa.tanks.find(t => t.name === 'Painter')
  assert.ok(tank, 'painter did not join')
  assert.strictEqual(tank.skin, skin.key)
})

test('other players get the skin once with the tank list', async () => {
  viewer = game.client(822, 'Viewer', 'player')
  viewer.join()
  await wait(600)
  const flag = game.data.game.codes.receive.flag, start = game.data.game.codes.receive.gameStart
  const sent = viewer.packets.filter(p => p[0] === flag && p[1][0] === 'skin')
  assert.strictEqual(sent.length, 1)
  assert.deepStrictEqual(sent[0][1].slice(1), [skin.key, skin.skin])
  const rows = viewer.packets.find(p => p[0] === start)[1][0]
  assert.strictEqual(rows.find(r => r[1] === 'Painter')[9], skin.key)
  assert.strictEqual(rows.find(r => r[1] === 'Viewer')[9], '')
})

test('a moderator can take a skin away', async () => {
  mod = game.client(823, 'Mod', 'mod')
  mod.join()
  await wait(600)
  painter.clearNotes()
  mod.chat('/removeskin Painter')
  await wait(1200)
  assert.ok(mod.notes().join(' | ').includes('Removed 1 skin.'), mod.notes().join(' | '))
  assert.ok(painter.notes().join(' | ').includes('A moderator removed your skin.'))
  assert.strictEqual(ffa.tanks.find(t => t.name === 'Painter').skin, '')
})
