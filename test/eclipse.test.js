const test = require('node:test')
const assert = require('node:assert')
const path = require('path')
const { root, engine, wait } = require('./helpers.js')

test('eclipse is a thorn upgrade body with a golden triangle visual', () => {
  const td = require(path.join(root, 'tankData/index.js')).load()
  const body = td.bodies.eclipse
  assert.ok(body, 'eclipse body is missing')
  assert.ok(td.bodyUpgradeMap.thorn.upgrades.includes('eclipse'), 'thorn does not upgrade into eclipse')
  assert.strictEqual(td.bodyUpgradeMap.thorn.level, 45)
  assert.strictEqual(body.sides, 1)
  assert.deepStrictEqual(body.color, { r: 222, g: 196, b: 77 })
  assert.strictEqual(body.maxHealth, 1.9)
  assert.strictEqual(body.movementSpeed, 1.05)
  assert.strictEqual(body.bodyDamage, 2)
  assert.strictEqual(body.cameraSizeMultiplier, 1.08)
  const visuals = body.visualElements
  const plates = visuals.filter(e => e.paths)
  const triangles = visuals.filter(e => e.sides === 3)
  assert.strictEqual(plates.length, 0, 'weapon parts must not be part of the body')
  assert.strictEqual(visuals.length, 13)
  assert.ok(triangles.length === 13, 'eclipse is missing its layered triangles')
  assert.ok(triangles.some(e => e.noStroke && e.color && e.color.r > 200 && e.color.b < 100), 'gold layer missing')
  assert.ok(triangles.some(e => e.color && e.color.r > 150 && e.color.g < 120 && e.color.b < 120), 'red core missing')
})

test('a thorn tank can upgrade into eclipse in game', async () => {
  const game = engine(11500 + Math.floor(Math.random() * 90))
  try {
    await wait(700)
    const ws = game.client(9801, 'EclipseTester', 'admin')
    ws.join('ffa')
    await wait(700)
    const ffa = game.ffa
    const tank = ffa.tanks.find(t => t.name === 'EclipseTester')
    assert.ok(tank, 'tank did not spawn')
    ws.say('chat', '/god me')
    await wait(200)
    ws.say('chat', '/body thorn')
    await wait(300)
    assert.strictEqual(tank.body, 'thorn')
    tank.rScore = tank.score = 3e7
    tank.update()
    assert.ok(tank.level >= 45, `level ${tank.level}`)
    ws.say('upgradeBody', 'eclipse')
    await wait(300)
    assert.strictEqual(tank.body, 'eclipse')
    assert.strictEqual(tank.maxHealthMultiplier, 1.9)
    assert.strictEqual(tank.movementSpeed, 1.05)
    assert.strictEqual(tank.bodyDamage, 2)
    assert.strictEqual(tank.bodyCameraSize, 1.08)
    assert.strictEqual(tank.bodyData.visualElements.length, 13)
  } finally {
    game.restoreLog()
  }
})
