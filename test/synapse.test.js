const test = require('node:test')
const assert = require('node:assert')
const path = require('path')
const { root, engine, wait } = require('./helpers.js')

test('synapse is the learned body with a pixel-art hull from tank_nn.py', () => {
  const td = require(path.join(root, 'tankData/index.js')).load()
  const body = td.bodies.synapse
  const generated = require(path.join(root, 'neural/generated_body.json'))
  assert.ok(body, 'synapse body is missing')
  assert.ok(td.bodyUpgradeMap.eclipse && td.bodyUpgradeMap.eclipse.upgrades.includes('synapse'), 'eclipse does not upgrade into synapse')
  assert.strictEqual(td.bodyUpgradeMap.eclipse.level, 60)
  assert.strictEqual(body.sides, 1)
  assert.strictEqual(body.visualElements.length, generated.body.visualElements.length)
  assert.ok(body.visualElements.length > 5, 'learned body has no pixel elements')
  assert.strictEqual(body.maxHealth, generated.stats.maxHealth)
  assert.strictEqual(body.movementSpeed, generated.stats.movementSpeed)
  assert.strictEqual(body.bodyDamage, generated.stats.bodyDamage)
  assert.strictEqual(body.turrets.length, 0)
  assert.strictEqual(body.auras.length, 0)
  assert.ok(body.maxHealth <= 1.85 && body.movementSpeed <= 1.15 && body.bodyDamage <= 2)
})

test('an eclipse tank can upgrade into synapse in game', async () => {
  const game = engine(11600 + Math.floor(Math.random() * 90))
  try {
    await wait(700)
    const ws = game.client(9901, 'SynapseTester', 'admin')
    ws.join('ffa')
    await wait(700)
    const ffa = game.ffa
    const tank = ffa.tanks.find(t => t.name === 'SynapseTester')
    assert.ok(tank, 'tank did not spawn')
    ws.say('chat', '/god me')
    await wait(200)
    ws.say('chat', '/body eclipse')
    await wait(300)
    assert.strictEqual(tank.body, 'eclipse')
    tank.rScore = tank.score = 3e7
    tank.update()
    assert.ok(tank.level >= 60, `level ${tank.level}`)
    ws.say('upgradeBody', 'synapse')
    await wait(300)
    const generated = require(path.join(root, 'neural/generated_body.json'))
    assert.strictEqual(tank.body, 'synapse')
    assert.strictEqual(tank.maxHealthMultiplier, generated.stats.maxHealth)
    assert.strictEqual(tank.movementSpeed, generated.stats.movementSpeed)
    assert.strictEqual(tank.bodyDamage, generated.stats.bodyDamage)
    assert.strictEqual(tank.bodyCameraSize, generated.stats.cameraSizeMultiplier)
    assert.strictEqual(tank.bodyData.visualElements.length, generated.body.visualElements.length)
  } finally {
    game.restoreLog()
  }
})
