const test = require('node:test')
const assert = require('node:assert')
const path = require('path')
const { root, engine, wait } = require('./helpers.js')

test('tonk is a smasher upgrade with brick stats and one giant barrel', () => {
  const td = require(path.join(root, 'tankData/index.js')).load()
  const body = td.bodies.tonk
  assert.ok(body, 'tonk body is missing')
  assert.ok(td.bodyUpgradeMap.smasher.upgrades.includes('tonk'), 'smasher does not upgrade into tonk')
  assert.ok(td.bodyUpgradeMap.tonk, 'tonk is missing from the body upgrade map')
  assert.strictEqual(body.maxHealth, 3)
  assert.strictEqual(body.movementSpeed, 0.5)
  assert.strictEqual(body.cameraSizeMultiplier, 0.1)
  assert.strictEqual(body.sides, 4)
  assert.strictEqual(body.size, 1.6)
  assert.strictEqual(body.turrets.length, 1)
  const barrels = body.turrets[0].sectionWeapon.barrels
  assert.strictEqual(barrels.length, 1)
  assert.ok(barrels[0].width > 1 && barrels[0].height > 2, 'tonk barrel is not giant')
})

test('a smasher tank can upgrade into tonk and gets the brick body in game', async () => {
  const game = engine(11200 + Math.floor(Math.random() * 90))
  try {
    await wait(700)
    const ws = game.client(9501, 'TonkTester', 'admin')
    ws.join('ffa')
    await wait(700)
    const ffa = game.ffa
    const tank = ffa.tanks.find(t => t.name === 'TonkTester')
    assert.ok(tank, 'tank did not spawn')
    ws.say('chat', '/god me')
    await wait(200)
    ws.say('chat', '/body smasher')
    await wait(300)
    assert.strictEqual(tank.body, 'smasher')
    tank.rScore = tank.score = 6000
    tank.update()
    assert.ok(tank.level >= 15, `level ${tank.level}`)
    ws.say('upgradeBody', 'tonk')
    await wait(300)
    assert.strictEqual(tank.body, 'tonk')
    assert.strictEqual(tank.maxHealthMultiplier, 3)
    assert.strictEqual(tank.bodyCameraSize, 0.1)
    assert.strictEqual(tank.movementSpeed, 0.5)
    assert.strictEqual(tank._turrets.length, 1)
    assert.strictEqual(tank._turrets[0].barrels.length, 1)
    assert.ok(tank._turrets[0].barrels[0].data.width > 1)
    // the /body command paths should also accept tonk
    ws.say('chat', '/body node')
    await wait(300)
    ws.clearNotes()
    ws.chat('/body tonk')
    await wait(300)
    assert.strictEqual(tank.body, 'tonk', ws.notes().join(' | '))
    ws.say('chat', '/body node')
    await wait(300)
    ws.clearNotes()
    ws.chat('/body me tonk')
    await wait(300)
    assert.strictEqual(tank.body, 'tonk', ws.notes().join(' | '))
  } finally {
    game.dimension.stop ? game.dimension.stop() : null
  }
})
