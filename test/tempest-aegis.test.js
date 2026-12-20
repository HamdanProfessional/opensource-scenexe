const test = require('node:test')
const assert = require('node:assert')
const path = require('path')
const { root, engine, wait } = require('./helpers.js')

test('tempest is a close-range penta upgrade with five short-lived pellets', () => {
  const td = require(path.join(root, 'tankData/index.js')).load()
  const weapon = td.weapons.tempest
  assert.ok(weapon, 'tempest weapon is missing')
  assert.ok(td.weaponUpgradeMap.penta.upgrades.includes('tempest'), 'penta does not upgrade into tempest')
  assert.strictEqual(weapon.barrels.length, 5)
  for(const barrel of weapon.barrels) {
    assert.strictEqual(barrel.type, 0)
    assert.strictEqual(barrel.damage, 2)
    assert.ok(barrel.time < 1, 'tempest pellets should expire early for a short range')
  }
  assert.strictEqual(new Set(weapon.barrels.map(b => b.d)).size, 5, 'tempest should fan its pellets')
})

test('aegis is a ziggurat upgrade body with a support healing aura', () => {
  const td = require(path.join(root, 'tankData/index.js')).load()
  const body = td.bodies.aegis
  assert.ok(body, 'aegis body is missing')
  assert.ok(td.bodyUpgradeMap.ziggurat.upgrades.includes('aegis'), 'ziggurat does not upgrade into aegis')
  assert.strictEqual(body.maxHealth, 3.5)
  assert.strictEqual(body.movementSpeed, 1)
  assert.strictEqual(body.auras.length, 1)
  assert.strictEqual(body.auras[0].type, 1)
  assert.strictEqual(body.auras[0].healing, 1.05)
  assert.ok(body.maxHealth < td.bodies.ziggurat.maxHealth, 'aegis should trade health for utility')
  assert.ok(body.movementSpeed > td.bodies.ziggurat.movementSpeed, 'aegis should be faster than ziggurat')
})

test('tempest and aegis can be upgraded into in game', async () => {
  const game = engine(11400 + Math.floor(Math.random() * 90))
  try {
    await wait(700)
    const ws = game.client(9701, 'PackTester', 'admin')
    ws.join('ffa')
    await wait(700)
    const ffa = game.ffa
    const tank = ffa.tanks.find(t => t.name === 'PackTester')
    assert.ok(tank, 'tank did not spawn')
    ws.say('chat', '/god me')
    await wait(200)
    ws.say('chat', '/weapon penta')
    ws.say('chat', '/body ziggurat')
    await wait(300)
    assert.strictEqual(tank.weapon, 'penta')
    assert.strictEqual(tank.body, 'ziggurat')
    tank.rScore = tank.score = 3e7
    tank.update()
    assert.ok(tank.level >= 60, `level ${tank.level}`)
    ws.say('upgradeWeapon', 'tempest')
    await wait(300)
    assert.strictEqual(tank.weapon, 'tempest')
    assert.strictEqual(tank._barrels.length, 5)
    ws.say('upgradeBody', 'aegis')
    await wait(300)
    assert.strictEqual(tank.body, 'aegis')
    assert.strictEqual(tank.maxHealthMultiplier, 3.5)
    assert.strictEqual(tank.auras.length, 1)
    assert.strictEqual(tank.auras[0].healing, 1.05)
    ws.say('firing', 1)
    await wait(400)
    const shots = ffa.bullets.filter(b => b.parent === tank && b.barrel.data.damage === 2)
    assert.strictEqual(shots.length, 5, 'expected one full tempest fan to fire')
    ws.say('firing', 0)
  } finally {
    game.restoreLog()
  }
})
