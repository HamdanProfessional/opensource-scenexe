const test = require('node:test')
const assert = require('node:assert')
const { engine, wait } = require('./helpers.js')

let game, ffa, admin, tank

const say = async function(ws, text) {
  ws.clearNotes()
  ws.chat(text)
  await wait(1200)
  return ws.notes().join(' | ')
}

test.before(async () => {
  game = engine(10900 + Math.floor(Math.random() * 60))
  ffa = game.ffa
  await wait(1500)
  admin = game.client(841, 'ArrasTester', 'admin')
  admin.say('joinGame', ['ArrasTester', 'ffa', [], [false, 0], { role: 'admin' }, 'arras'])
  await wait(700)
  tank = ffa.tanks.find(t => t.name === 'ArrasTester')
  assert.ok(tank, 'arras test tank did not join')
})

test('arras tanks, weapons and bodies use own entity types and classes', () => {
  assert.strictEqual(tank.weapon, 'arras:basic')
  assert.strictEqual(tank.physics, 'arras')
  assert.strictEqual(tank.weaponData.arrasType, 'arras:weapon')
  assert.strictEqual(tank.bodyData.arrasType, 'arras:body')
  assert.strictEqual(tank.arrasType, 'arras:tank')
  assert.strictEqual(tank.bodyData.isArrasBody, true)
  assert.strictEqual(tank.bodyData.arrasClass, 'basic')
})

test('arras turrets use the own Arras turret class and type', async () => {
  const notes = await say(admin, '/weapon arras:mechanic')
  assert.ok(!notes.includes('There is no weapon'), notes)
  const bodyNotes = await say(admin, '/body arras:mechanic')
  assert.ok(!bodyNotes.includes('There is no body'), bodyNotes)
  const turret = tank.turrets[0] || tank.weaponTurrets[0]
  assert.ok(turret, 'mechanic turret missing')
  assert.strictEqual(tank.bodyData.arrasClass, 'mechanic')
  assert.strictEqual(turret.arrasType, 'arras:turret')
  assert.strictEqual(turret.arrasClass, 'autoTurret')
  assert.strictEqual(typeof turret.arrasUpdate, 'function')
})

test('spawner uses own ArrasMinion projectile class and source stats', async () => {
  await say(admin, '/weapon arras:productionist')
  tank.firing = true
  await wait(800)
  tank.firing = false
  const tiny = ffa.bullets.find(b => b.parent === tank && b.arrasClass === 'tinyMinion')
  assert.ok(tiny, 'tinyMinion projectile missing')
  assert.strictEqual(tiny.arrasType, 'arras:projectile')
  assert.strictEqual(tiny.arrasClass, 'tinyMinion')
  assert.strictEqual(tiny.arrasKind, 'minion')
  assert.strictEqual(tiny.constructor.name, 'ArrasMinion')
  assert.strictEqual(typeof tiny.arrasTick, 'function')
  assert.strictEqual(tiny.arrasDieAtRange, true)
  assert.strictEqual(tiny.arrasOwnDrag, true)
  assert.ok(Math.abs(tiny.arrasBodySpeed - 1.8) < 0.0001, String(tiny.arrasBodySpeed))
  assert.ok(Math.abs(tiny.arrasBodyAccel - 3) < 0.0001, String(tiny.arrasBodyAccel))
  assert.ok(Math.abs(tiny.arrasSpeedFactor - 4 / 3) < 0.0001, String(tiny.arrasSpeedFactor))
  assert.ok(Math.abs(tiny.maxHealth - 21 * tank.levelMultiplier) < 0.0001, String(tiny.maxHealth))
  assert.ok(tiny._barrels[0], 'minion gun missing')
  assert.ok(Math.abs(tiny._barrels[0].data.damage - 0.3) < 0.0001, String(tiny._barrels[0].data.damage))
  assert.ok(Math.abs(tiny.arrasStats.health - 0.035) < 0.0001, String(tiny.arrasStats.health))
  assert.ok(Math.abs(tiny.arrasStats.damage - 1.875) < 0.0001, String(tiny.arrasStats.damage))
})

test('spawner minions use Arras body health and damage without the old gun penalty', async () => {
  await say(admin, '/weapon arras:productionist')
  const swarmGuns = tank._barrels.filter(b => b.data.arras && b.data.arras.family === 'minion')
  assert.ok(swarmGuns.length > 0, 'productionist minion guns missing')
  for(const gun of swarmGuns) {
    assert.strictEqual(gun.data.arras.motion, 'swarm')
    assert.strictEqual(gun.data.noDroneLimit, true)
  }
  await say(admin, '/weapon arras:megaSpawner')
  assert.ok(tank._barrels.some(b => b.data.type === 4 && !b.data.noDroneLimit), 'limited minion barrels should stay limited')
  tank.firing = true
  tank.controlPosition = [500, 300]
  await wait(800)
  const mega = ffa.bullets.find(b => b.parent === tank && b.arrasClass === 'megaMinion')
  tank.firing = false
  tank.controlPosition = [0, 0]
  assert.ok(mega, 'megaMinion projectile missing')
  assert.strictEqual(mega.constructor.name, 'ArrasMinion')
  assert.ok(Math.abs(mega.maxHealth - 400 * tank.levelMultiplier) < 0.0001, String(mega.maxHealth))
  assert.ok(Math.abs(mega.arrasBodySpeed - 3) < 0.0001, String(mega.arrasBodySpeed))
  assert.ok(Math.abs(mega.arrasBodyAccel - 0.7) < 0.0001, String(mega.arrasBodyAccel))
  assert.ok(mega._barrels[0], 'megaMinion gun missing')
  assert.ok(Math.abs(mega._barrels[0].data.damage - 1.2) < 0.0001, String(mega._barrels[0].data.damage))
  await wait(400)
  assert.ok(Math.hypot(mega.xv, mega.yv) <= 7, 'megaMinion speed is not capped: ' + Math.hypot(mega.xv, mega.yv))
})

test('top banana and foundry/stocker minions are resized', () => {
  const td = require('../tankData/index.js').load()
  const sizes = function(key) {
    return td.weapons[key].barrels.filter(b => b.arras && b.arras.family === 'minion').map(b => b.size)
  }
  assert.deepStrictEqual(sizes('arras:topBanana'), [0.98])
  assert.deepStrictEqual(sizes('arras:foundry'), [0.6825])
  assert.deepStrictEqual(sizes('arras:stocker'), [0.6825, 0.6825])
})

test('pillboxes use own projectile and mounted turret classes', async () => {
  await say(admin, '/weapon arras:engineer')
  tank.firing = true
  await wait(800)
  tank.firing = false
  const pill = ffa.bullets.find(b => b.parent === tank && b.arrasClass === 'pillbox')
  assert.ok(pill, 'pillbox projectile missing')
  assert.strictEqual(pill.arrasType, 'arras:projectile')
  assert.strictEqual(pill.arrasKind, 'pillbox')
  assert.strictEqual(pill.constructor.name, 'ArrasPillbox')
  assert.ok(pill.turrets && pill.turrets[0], 'pillbox turret missing')
  assert.strictEqual(pill.turrets[0].arrasType, 'arras:turret')
  assert.strictEqual(pill.turrets[0].arrasClass, 'pillboxTurret')
})
