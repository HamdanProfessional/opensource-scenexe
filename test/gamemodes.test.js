const test = require('node:test')
const assert = require('node:assert')
const { engine, wait } = require('./helpers.js')

let game, dims, koth, gungame, bossrush

test.before(async () => {
  game = engine(10600 + Math.floor(Math.random() * 80), "load('./dims/bossrush.js'); load('./dims/koth.js'); load('./dims/gungame.js')")
  dims = game.data.dimension.dims
  bossrush = dims.bossrush
  koth = dims.koth
  gungame = dims.gungame
  await wait(600)
})

test('the new gamemodes load and can be joined', () => {
  assert.ok(bossrush && bossrush.freeJoin && bossrush.displayName === 'Boss Rush')
  assert.ok(koth && koth.freeJoin && koth.displayName === 'King of the Hill')
  assert.ok(gungame && gungame.freeJoin && gungame.displayName === 'Gun Game')
  const bp = game.client(861, 'BossPlayer', 'player')
  const kp = game.client(862, 'HillPlayer', 'player')
  const gp = game.client(863, 'GunPlayer', 'player')
  bp.join('bossrush')
  kp.join('koth')
  gp.join('gungame')
  return wait(800)
})

test('Boss Rush starts a boss wave', async () => {
  await wait(4000)
  assert.ok(bossrush.bossrush.wave >= 1, String(bossrush.bossrush.wave))
  assert.ok(bossrush.bossrush.bossAlive, 'no boss alive')
  assert.ok(bossrush.tanks.some(t => t.boss === true), 'boss tank missing')
})

test('King of the Hill scores while a team holds the hill', async () => {
  const tank = koth.tanks.find(t => t.name === 'HillPlayer')
  assert.ok(tank)
  tank.x = 0
  tank.y = 0
  await wait(2200)
  assert.ok(koth.koth.scoreA + koth.koth.scoreB > 0, 'no hill score')
})

test('Gun Game advances the weapon on a kill', async () => {
  const tank = gungame.tanks.find(t => t.name === 'GunPlayer')
  assert.ok(tank)
  assert.strictEqual(tank.weapon, 'node')
  tank.kills = 1
  await wait(500)
  assert.strictEqual(tank.weapon, 'mono')
})
