const test = require('node:test')
const assert = require('node:assert')
const abilities = require('../shared/abilities.js')
const { engine, wait } = require('./helpers.js')

let game, ffa, player, tank

const setScore = function(t, score) {
  t.score = t.rScore = score
  t.update()
}

test.before(async () => {
  game = engine(10400 + Math.floor(Math.random() * 90))
  ffa = game.ffa
  await wait(1200)
  player = game.client(841, 'Branching', 'player')
  player.join()
  await wait(600)
  tank = ffa.tanks.find(t => t.name === 'Branching')
  assert.ok(tank, 'test player did not join')
})

test('heal has adrenaline and barrier upgrade paths', () => {
  assert.deepStrictEqual(abilities.active.heal.upgrades, ['adrenaline', 'barrier'])
  for(const key of ['adrenaline', 'barrier']) {
    const a = abilities.active[key]
    assert.strictEqual(a.parent, 'heal')
    assert.ok(a.level > abilities.activeLevel)
    assert.ok(a.name && a.text && a.cooldown > 0)
  }
})

test('a level 60 tank can upgrade heal into adrenaline only', async () => {
  setScore(tank, 1e9)
  assert.ok(tank.level >= 60, String(tank.level))
  player.say('upgradeAbility', 'heal')
  await wait(200)
  assert.strictEqual(tank.activeAbility, 'heal')
  player.say('upgradeAbility', 'adrenaline')
  await wait(200)
  assert.strictEqual(tank.activeAbility, 'adrenaline')
  player.say('upgradeAbility', 'barrier')
  await wait(200)
  assert.strictEqual(tank.activeAbility, 'adrenaline')
  tank.abilityReady = 0
  tank.health = tank.maxHealth * 0.5
  player.say('useAbility', null)
  await wait(200)
  assert.ok(tank.health >= tank.maxHealth * 0.79, String(tank.health / tank.maxHealth))
  assert.ok(tank.adrenalineTime > performance.now(), 'adrenaline speed boost was not applied')
})

test('barrier heals a little and absorbs damage first', async () => {
  tank.activeAbility = 'heal'
  tank.abilityReady = 0
  tank.adrenalineTime = 0
  tank.shield = 0
  tank.shieldTime = 0
  player.say('upgradeAbility', 'barrier')
  await wait(200)
  assert.strictEqual(tank.activeAbility, 'barrier')
  tank.health = tank.maxHealth * 0.5
  tank.abilityReady = 0
  player.say('useAbility', null)
  await wait(200)
  assert.ok(tank.health >= tank.maxHealth * 0.64 && tank.health <= tank.maxHealth * 0.66, String(tank.health / tank.maxHealth))
  assert.ok(tank.shield >= tank.maxHealth * 0.39 && tank.shield <= tank.maxHealth * 0.41, String(tank.shield / tank.maxHealth))
  const health = tank.health, shield = tank.shield
  tank.damage(tank.maxHealth * 0.15, { id: 991 }, 'tanks')
  assert.strictEqual(tank.health, health)
  assert.ok(tank.shield <= shield - tank.maxHealth * 0.14, String(tank.shield))
  tank.damage(tank.maxHealth * 0.35, { id: 992 }, 'tanks')
  assert.strictEqual(tank.shield, 0)
  assert.ok(tank.health < health - tank.maxHealth * 0.09, String(tank.health / tank.maxHealth))
})

test('adrenaline and barrier need the level 60 upgrade tier', async () => {
  tank.activeAbility = 'heal'
  tank.abilityReady = 0
  tank.adrenalineTime = 0
  tank.shield = 0
  tank.shieldTime = 0
  setScore(tank, 2e6)
  assert.ok(tank.level >= abilities.activeLevel && tank.level < 60, String(tank.level))
  player.say('upgradeAbility', 'adrenaline')
  await wait(200)
  assert.strictEqual(tank.activeAbility, 'heal')
  player.say('upgradeAbility', 'barrier')
  await wait(200)
  assert.strictEqual(tank.activeAbility, 'heal')
})
