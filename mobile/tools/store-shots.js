// Captures 16:9 phone screenshots for the Play Store listing.
const { chromium } = require('playwright')
const path = require('path')
const fs = require('fs')

const out = path.resolve(__dirname, '..', 'store', 'screenshots')
fs.mkdirSync(out, { recursive: true })

;(async function() {
  const browser = await chromium.launch({ args: ['--disable-gpu'] })
  const context = await browser.newContext({
    viewport: { width: 960, height: 540 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36'
  })
  const page = await context.newPage()
  page.on('pageerror', e => console.log('PAGEERROR', e.message))
  await page.goto('http://127.0.0.1:8123/', { waitUntil: 'load' })
  await page.waitForTimeout(9000)
  await page.screenshot({ path: path.join(out, 'phone-1-menu.png') })

  await page.fill('#name', 'ArenaAce')
  await page.click('#playButton')
  await page.waitForTimeout(9000)
  for(let i=0;i<2;i++) {
    const ability = page.locator('.abilityUpgrades:not([style*="-260"]) .upgradeBox').first()
    if(await ability.count()) {
      await ability.click()
      await page.waitForTimeout(1500)
    }
  }
  await page.evaluate(() => {
    document.querySelectorAll('.abilityUpgrades').forEach(e => e.remove())
  })
  await page.waitForTimeout(700)
  await page.screenshot({ path: path.join(out, 'phone-2-game.png') })

  await page.click('#mobileMenuBtn')
  await page.waitForTimeout(400)
  await page.screenshot({ path: path.join(out, 'phone-3-menu.png') })

  await page.click('#mobileMenuCard [data-act="resume"]')
  await page.waitForTimeout(500)
  await page.evaluate(() => {
    const t = document.getElementById('tankName')
    if(t) { t.textContent = 'ArenaAce' }
  })
  await page.screenshot({ path: path.join(out, 'phone-4-arena.png') })

  console.log('store screenshots written')
  await browser.close()
})().catch(e => { console.error(e); process.exit(1) })
