const test = require('node:test')
const assert = require('node:assert')
const { engine, wait } = require('./helpers.js')

let game, ffa, admin, player, guest, me, other

const say = async function(ws, text) {
  ws.clearNotes()
  ws.chat(text)
  await wait(500)
  return ws.notes().join(' | ')
}

test.before(async () => {
  game = engine(9600 + Math.floor(Math.random() * 80))
  ffa = game.ffa
  await wait(700)
  admin = game.client(9101, 'Admin', 'admin')
  player = game.client(9102, 'Plain', 'player')
  admin.join()
  player.join()
  await wait(700)
  me = ffa.tanks.find(t => t.name === 'Admin')
  other = ffa.tanks.find(t => t.name === 'Plain')
  assert.ok(me && other, 'players did not join')
  await say(admin, '/god me')
})

test('/freeze also stops child drones and minions', async () => {
  await say(admin, '/weapon director')
  admin.say('firing', 1)
  admin.say('direction', 100)
  await wait(1200)
  const kids = ffa.bullets.filter(b => b.parent === me)
  assert.ok(kids.length > 0, 'no child bullets were created')
  await say(admin, '/freeze me')
  const snapshot = kids.map(b => [b.id, b.x, b.y])
  await wait(350)
  for(const s of snapshot) {
    const b = ffa.bullets.find(b => b.id === s[0])
    if(!b) { continue }
    assert.strictEqual(b.x, s[1])
    assert.strictEqual(b.y, s[2])
    assert.strictEqual(b.xv, 0)
    assert.strictEqual(b.yv, 0)
  }
  await say(admin, '/freeze me off')
  admin.say('firing', 0)
  await say(admin, '/weapon node')
})

test('/summon spawns the named bosses and AIs', async () => {
  let notes = await say(admin, '/summon AbyssGuardian')
  assert.ok(notes.includes('Summoned Abyss Guardian.'), notes)
  notes = await say(admin, '/summon Abyssling')
  assert.ok(notes.includes('Summoned Abyssling.'), notes)
  notes = await say(admin, '/summon Peacekeeper 1')
  assert.ok(notes.includes('Summoned Peacekeeper 1.'), notes)
  notes = await say(admin, '/summon frost titan')
  assert.match(notes, /Summoned Frost Titan\./)
  const guardian = ffa.tanks.find(t => t.weapon === 'abyssGuardian' && t.alive)
  const abyssling = ffa.tanks.find(t => t.weapon === 'abyssling' && t.alive)
  const peacekeeper = ffa.tanks.find(t => t.weapon === 'peacekeeper1' && t.alive)
  const boss = ffa.tanks.find(t => t.boss === true && t.alive)
  assert.ok(guardian && guardian.body === 'abyssGuardian')
  assert.ok(abyssling && abyssling.body === 'abyssling')
  assert.ok(peacekeeper && peacekeeper.body === 'peacekeeper1' && peacekeeper.ai === 'peacekeeper')
  assert.ok(boss)
  notes = await say(admin, '/summon nothinglikethis')
  assert.ok(notes.includes("There is no boss or AI called 'nothinglikethis'"), notes)
})

test('/freeze stops a tank and /freeze off lets it go', async () => {
  const target = ffa.tanks.find(t => t.weapon === 'abyssling' && t.alive)
  assert.ok(target)
  await wait(300)
  let notes = await say(admin, '/freeze t' + target.id)
  assert.ok(notes.includes('Frozen 1 tank.'), notes)
  const x = target.x, y = target.y
  await wait(350)
  assert.strictEqual(target.frozen, true)
  assert.strictEqual(target.x, x)
  assert.strictEqual(target.y, y)
  assert.strictEqual(target.xv, 0)
  assert.strictEqual(target.yv, 0)
  assert.strictEqual(target.firing, false)
  notes = await say(admin, '/freeze t' + target.id + ' off')
  assert.ok(notes.includes('Unfrozen 1 tank.'), notes)
  assert.strictEqual(target.frozen, false)
  await wait(350)
  assert.ok(target.x !== x || target.y !== y || target.firing, 'unfrozen tank did not act again')
})

test('/fallen turns a player into an AI controlled Fallen', async () => {
  let notes = await say(admin, '/fallen Plain')
  assert.ok(notes.includes('Fallen'), notes)
  assert.strictEqual(other.ai, 'fallen')
  assert.strictEqual(other.team, 7)
  assert.ok(other.name.startsWith('Fallen '))
  assert.strictEqual(other.ws.data.isPlayer, false)
  assert.strictEqual(player.data.tank, false)
  await wait(500)
  assert.ok(other.alive)
})

test('commands can be chained with a semicolon', async () => {
  await say(admin, '/level me 55; maxstats me')
  assert.strictEqual(me.level, 55)
  assert.deepStrictEqual(me.upgrades, [15, 15, 15, 15, 15, 15, 15, 15])
})

test('players cannot use the new staff commands', async () => {
  guest = game.client(9103, 'Guest', 'player')
  guest.join()
  await wait(600)
  let notes = await say(guest, '/summon Abyssling')
  assert.ok(notes.includes("You can't use /summon."), notes)
  notes = await say(guest, '/freeze Admin')
  assert.ok(notes.includes("You can't use /freeze."), notes)
  notes = await say(guest, '/fallen Admin')
  assert.ok(notes.includes("You can't use /fallen."), notes)
})
