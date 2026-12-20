// Capture phone-sized screenshots of the bundled game for design checks
// and for the Play Store listing.
const { chromium } = require('playwright')
const path = require('path')
const fs = require('fs')

const out = path.resolve(__dirname, '..', 'store', 'screenshots')
fs.mkdirSync(out, { recursive: true })

const shot = async function(page, name) {
  const file = path.join(out, name + '.png')
  await page.screenshot({ path: file })
  console.log(file)
}

;(async function() {
  const browser = await chromium.launch({ args: ['--disable-gpu'] })
  const context = await browser.newContext({
    viewport: { width: 844, height: 390 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36'
  })
  const page = await context.newPage()
  page.on('pageerror', e => console.log('PAGEERROR', e.message))
  page.on('console', m => {
    if(m.type() === 'error' || m.type() === 'warning') { console.log('CONSOLE', m.type(), m.text()) }
  })
  await page.goto('http://127.0.0.1:8123/', { waitUntil: 'load' })
  await page.waitForTimeout(2500)
  await shot(page, 'menu')
  await page.fill('#name', 'MobileTest')
  await page.click('#playButton')
  await page.waitForTimeout(9000)
  for(let i=0;i<2;i++) {
    const ability = page.locator('.abilityUpgrades:not([style*="-260"]) .upgradeBox').first()
    if(await ability.count()) {
      await ability.click()
      await page.waitForTimeout(1500)
    }
  }
  await shot(page, 'game')
  console.log(await page.evaluate(() => ({
    overlay: window.page.overlay,
    me: !!window.scenexeDebug.gameData.me,
    dead: window.scenexeDebug.game.dead,
    abilityMenu: !!document.querySelector('.abilityUpgrades'),
    bar: document.getElementById('mobileBar').className,
    barDisplay: getComputedStyle(document.getElementById('mobileBar')).display
  })))
  await page.click('#mobileMenuBtn')
  await page.waitForTimeout(400)
  await shot(page, 'game-menu')
  await page.click('#mobileMenuCard [data-act="settings"]')
  await page.waitForTimeout(500)
  await shot(page, 'settings')
  const state = await page.evaluate(() => ({
    overlay: window.page && page.overlay,
    server: window.scenexeApp && window.scenexeApp.server,
    mobileBar: document.getElementById('mobileBar').className,
    mobileMenu: document.getElementById('mobileMenu').className,
    settings: document.getElementById('clientSettings').className,
    tankName: document.getElementById('tankName').textContent
  }))
  console.log(JSON.stringify(state, null, 2))
  await browser.close()
})().catch(e => { console.error(e); process.exit(1) })
