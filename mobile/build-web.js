#!/usr/bin/env node
// Builds a self-contained copy of the game client for the Android app.
// The app does not load the website: it ships index.html, the game script,
// styles and the two protocol libraries inside the APK.
const fs = require('fs')
const path = require('path')

const root = path.resolve(__dirname, '..')
const out = path.join(__dirname, 'web')
const clientDir = path.join(root, 'client')
const cfg = require(path.join(__dirname, 'app.config.json'))
const parts = require(path.join(root, 'lib', 'parts.js'))

const read = function(p) { return fs.readFileSync(p).toString() }
const write = function(name, body) {
  const p = path.join(out, name)
  fs.mkdirSync(path.dirname(p), { recursive: true })
  fs.writeFileSync(p, body)
  console.log('web/' + name)
}

// The wire protocol. Kept in step with server/02-protocol.js.
const receive = {
  ready: 0,
  gameUpdate: 1,
  gameStart: 2,
  announcement: 3,
  death: 4,
  setStats: 5,
  test: 6,
  flag: 7,
  eval: 8,
  waiting: 9
}
const send = {
  joinGame: 0,
  chat: 1,
  typing: 2,
  passive: 3,
  firing: 4,
  controlPosition: 5,
  upgradeStat: 6,
  upgradeWeapon: 7,
  upgradeBody: 8,
  direction: 10,
  d: 11,
  token: 12,
  result: 13,
  ping: 14,
  captcha: 15,
  login: 16,
  createAccount: 17,
  editTank: 18,
  upgradeAbility: 19,
  useAbility: 20,
  deleteAccount: 21
}

const serverProtocol = read(path.join(root, 'server', '02-protocol.js'))
for(const [kind, table] of [['receive', receive], ['send', send]]) {
  for(const name in table) {
    if(!serverProtocol.includes(`${name}: ${table[name]}`)) {
      throw new Error(`protocol code mismatch for ${kind}.${name}; update mobile/build-web.js`)
    }
  }
}

const tankData = require(path.join(root, 'tankData', 'index.js')).load()
const achievements = require(path.join(root, 'shared', 'achievements.js'))
const skins = require(path.join(root, 'shared', 'skins.js'))
const abilities = require(path.join(root, 'shared', 'abilities.js'))

let script = parts.join(clientDir)
script = script.replace(/\bRCODE_([A-Za-z]+)\b/g, function(all, name) {
  if(!(name in receive)) { throw new Error('unknown receive code ' + name) }
  return receive[name]
})
script = script.replace(/\bSCODE_([A-Za-z]+)\b/g, function(all, name) {
  if(!(name in send)) { throw new Error('unknown send code ' + name) }
  return send[name]
})
script = script
  .replace('JSON_tankData', JSON.stringify(tankData))
  .replace('JSON_achievements', () => JSON.stringify(achievements))
  .replace('JSON_skins', () => JSON.stringify(skins.builtIn))
  .replace('JSON_abilities', () => JSON.stringify(abilities))

if(/\b(RCODE|SCODE)_[A-Za-z]/.test(script)) {
  throw new Error('client still contains unreplaced protocol codes')
}

const config = {
  app: true,
  platform: 'android',
  server: cfg.server,
  secure: !!cfg.secure,
  version: cfg.versionName,
  discord: cfg.discord,
  github: cfg.github,
  privacy: String(cfg.server || '').replace(/\/+$/, '') + '/privacy-policy',
  terms: String(cfg.server || '').replace(/\/+$/, '') + '/terms-of-service',
  deleteAccount: String(cfg.server || '').replace(/\/+$/, '') + '/delete-account'
}

let style = read(path.join(root, 'style.css'))
const mobileStyle = path.join(__dirname, 'mobile.css')
if(fs.existsSync(mobileStyle)) { style += '\n' + read(mobileStyle) }

let html = read(path.join(root, 'index.html'))
html = html
  .replace(/<link href="https:\/\/fonts\.googleapis\.com[^>]*>\s*/g, '')
  .replace(/<link rel="preconnect" href="https:\/\/fonts\.gstatic\.com">\s*/g, '')
  .replace(/<script src="https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/msgpack-lite[^>]*><\/script>/, '<script src="vendor/msgpack.min.js"></script>')
  .replace(/<script src="https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/pako[^>]*><\/script>/, '<script src="vendor/pako.min.js"></script>')
  .replace('<style></style>', '<style>' + style.replace(/<\/style/gi, '<\\/style') + '</style>')
  .replace('<script></script>', '<script src="config.js"></script><script src="script.js"></script>')
  .replace('</head>', `  <meta name="theme-color" content="#0b0f14">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
  <meta name="format-detection" content="telephone=no">
</head>`)

fs.rmSync(out, { recursive: true, force: true })
fs.mkdirSync(out, { recursive: true })

const vendor = function(name, candidates) {
  const file = candidates.map(p => path.join(__dirname, p)).find(p => fs.existsSync(p))
  if(!file) { throw new Error('missing ' + name + '; run npm install in mobile/') }
  write('vendor/' + name, read(file))
}
vendor('msgpack.min.js', [
  'node_modules/msgpack-lite/dist/msgpack.min.js',
  'node_modules/msgpack-lite/dist/msgpack.min.js.js'
])
vendor('pako.min.js', [
  'node_modules/pako/dist/pako.min.js'
])

write('config.js', 'window.SCENEXE_CONFIG = ' + JSON.stringify(config, null, 2) + '\n')
write('style.css', style)
write('script.js', `!function(){${script}}();\n`)
write('index.html', html)
write('logo.svg', read(path.join(root, 'logo.svg')))
write('robots.txt', 'User-agent: *\nDisallow: /\n')
console.log('done: ' + out)
