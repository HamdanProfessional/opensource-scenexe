const test = require('node:test')
const assert = require('node:assert')
const path = require('path')
const { root, engine, wait } = require('./helpers.js')

test('executioner is a marksman upgrade with slow reload and one-tap damage', () => {
  const td = require(path.join(root, 'tankData/index.js')).load()
  const weapon = td.weapons.executioner
  assert.ok(weapon, 'executioner weapon is missing')
  assert.ok(td.weaponUpgradeMap.marksman.upgrades.includes('executioner'), 'marksman does not upgrade into executioner')
  assert.strictEqual(weapon.barrels.length, 1)
  const barrel = weapon.barrels[0]
  assert.ok(barrel.damage >= 30, `expected high damage, got ${barrel.damage}`)
  assert.ok(barrel.reload >= 10, `expected slow reload, got ${barrel.reload}`)
  assert.ok(barrel.reload > td.weapons.eradicator.barrels[0].reload, 'executioner should reload slower than eradicator')
  assert.ok(barrel.damage > td.weapons.eradicator.barrels[0].damage, 'executioner should hit harder than eradicator')
  assert.ok(weapon.weaponVisualElements && weapon.weaponVisualElements.length > 0, 'executioner has no visual elements')
})

test('a marksman tank can upgrade into executioner and fire one slow, heavy shot', async () => {
  const game = engine(11300 + Math.floor(Math.random() * 90))
  try {
    await wait(700)
    const ws = game.client(9601, 'OneTapTester', 'admin')
    ws.join('ffa')
    await wait(700)
    const ffa = game.ffa
    const tank = ffa.tanks.find(t => t.name === 'OneTapTester')
    assert.ok(tank, 'tank did not spawn')
    ws.say('chat', '/god me')
    await wait(200)
    ws.say('chat', '/weapon marksman')
    await wait(300)
    assert.strictEqual(tank.weapon, 'marksman')
    tank.rScore = tank.score = 3e7
    tank.update()
    assert.ok(tank.level >= 60, `level ${tank.level}`)
    ws.say('upgradeWeapon', 'executioner')
    await wait(300)
    assert.strictEqual(tank.weapon, 'executioner')
    assert.strictEqual(tank._barrels.length, 1)
    assert.strictEqual(tank._barrels[0].data.damage, 40)
    assert.strictEqual(tank._barrels[0].data.reload, 11)

    ws.say('firing', 1)
    await wait(500)
    const shots = () => ffa.bullets.filter(b => b.parent === tank && b.barrel.data.damage === 40)
    assert.strictEqual(shots().length, 1, 'expected the first shot to fire')
    await wait(900)
    assert.strictEqual(shots().length, 1, 'executioner fired again before its long reload finished')
    ws.say('firing', 0)
  } finally {
    game.restoreLog()
  }
})
