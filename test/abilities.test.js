const test = require('node:test')
const assert = require('node:assert')
const abilities = require('../shared/abilities.js')
const { engine, wait } = require('./helpers.js')

let game, ffa, player, viewer, tank

const setScore = function(t, score) {
  t.score = t.rScore = score
  t.update()
}
const ready = function(t, key) {
  t.activeAbility = key
  t.abilityReady = 0
  t.cloakTime = 0
}

test.before(async () => {
  game = engine(10100 + Math.floor(Math.random() * 90))
  ffa = game.ffa
  await wait(1500)
  player = game.client(831, 'Gifted', 'player')
  player.join()
  await wait(600)
  tank = ffa.tanks.find(t => t.name === 'Gifted')
  assert.ok(tank, 'test player did not join')
})

test('every ability has a name and text, and actives have a cooldown', () => {
  for(const group of ['passive', 'active']) {
    for(const key in abilities[group]) {
      const a = abilities[group][key]
      assert.ok(a.name && a.text, key)
      if(group === 'active') { assert.ok(a.cooldown > 0, key) }
    }
  }
  assert.ok(abilities.passiveLevel < abilities.activeLevel)
})

test('a low level tank cannot pick an ability', async () => {
  setScore(tank, 0)
  assert.ok(tank.level < abilities.passiveLevel, String(tank.level))
  player.say('upgradeAbility', 'accelerate')
  await wait(200)
  assert.strictEqual(tank.passiveAbility, '')
})

test('a tank picks one passive and one active ability', async () => {
  setScore(tank, 2e6)
  assert.ok(tank.level >= abilities.activeLevel, String(tank.level))
  player.say('upgradeAbility', 'constructor')
  player.say('upgradeAbility', 'accelerate')
  player.say('upgradeAbility', 'ghost')
  player.say('upgradeAbility', 'heal')
  player.say('upgradeAbility', 'blink')
  await wait(300)
  assert.strictEqual(tank.passiveAbility, 'accelerate')
  assert.strictEqual(tank.activeAbility, 'heal')
})

test('other players see both abilities in the tank list', async () => {
  viewer = game.client(832, 'Watcher', 'player')
  viewer.join()
  await wait(600)
  const start = game.data.game.codes.receive.gameStart
  const rows = viewer.packets.find(p => p[0] === start)[1][0]
  const row = rows.find(r => r[1] === 'Gifted')
  assert.deepStrictEqual(row.slice(10, 12), ['accelerate', 'heal'])
})

test('heal restores health and then waits for its cooldown', async () => {
  const flag = game.data.game.codes.receive.flag
  tank.health = tank.maxHealth * 0.3
  player.say('useAbility', null)
  await wait(200)
  assert.ok(tank.health >= tank.maxHealth * 0.69, String(tank.health / tank.maxHealth))
  const sent = player.packets.filter(p => p[0] === flag && p[1][0] === 'ability')
  assert.deepStrictEqual(sent.map(p => p[1][1]), [abilities.active.heal.cooldown * 1000])
  tank.health = tank.maxHealth * 0.3
  player.say('useAbility', null)
  await wait(200)
  assert.ok(tank.health < tank.maxHealth * 0.5, 'healed again during the cooldown')
})

test('blink moves toward the mouse and stops at a wall', async () => {
  ready(tank, 'blink')
  tank.x = 0
  tank.y = 0
  tank.xv = tank.yv = 0
  player.say('controlPosition', [300, 0])
  await wait(100)
  player.say('useAbility', null)
  await wait(100)
  assert.ok(tank.x > 250, String(tank.x))
  ready(tank, 'blink')
  const gx = ffa.flat(tank.x + 200), gy = ffa.flat(tank.y)
  for(let y=gy-3;y<=gy+3;y++) { ffa.addWall(gx, y) }
  const before = tank.x
  player.say('useAbility', null)
  await wait(100)
  for(let y=gy-3;y<=gy+3;y++) { ffa.removeWall(gx, y) }
  assert.ok(tank.x > before + 20, 'did not move at all')
  assert.ok(tank.x + tank.size <= gx * 50 + 5, `went into the wall: ${tank.x}`)
})

test('cloak hides the tank until it shoots', async () => {
  ready(tank, 'cloak')
  player.say('useAbility', null)
  await wait(300)
  assert.strictEqual(tank.alpha, 0)
  player.say('firing', 1)
  await wait(300)
  player.say('firing', 0)
  assert.strictEqual(tank.cloakTime, 0)
  assert.strictEqual(tank.alpha, 1)
})
