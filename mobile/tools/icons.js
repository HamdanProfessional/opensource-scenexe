// Builds the source images used by @capacitor/assets and the Play listing.
const fs = require('fs')
const path = require('path')
const sharp = require('sharp')

const root = path.resolve(__dirname, '..')
const repo = path.resolve(root, '..')
const assets = path.join(root, 'assets')
const store = path.join(root, 'store')
fs.mkdirSync(assets, { recursive: true })
fs.mkdirSync(store, { recursive: true })

const svg = fs.readFileSync(path.join(repo, 'logo.svg'))
const dark = '#0b0f14'

const logo = async function(size) {
  return sharp(svg, { density: 1200 }).resize(size, size, { fit: 'contain' }).png().toBuffer()
}

;(async function() {
  const full = await logo(820)
  const fg = await logo(600)

  const icon = await sharp({ create: { width: 1024, height: 1024, channels: 4, background: dark } })
    .composite([{ input: full, gravity: 'center' }])
    .png()
    .toBuffer()
  fs.writeFileSync(path.join(assets, 'icon.png'), icon)
  fs.writeFileSync(path.join(assets, 'icon-only.png'), icon)

  fs.writeFileSync(path.join(assets, 'icon-foreground.png'), fg)
  await sharp({ create: { width: 1024, height: 1024, channels: 4, background: dark } })
    .png()
    .toFile(path.join(assets, 'icon-background.png'))

  const splashLogo = await logo(760)
  const splash = await sharp({ create: { width: 2732, height: 2732, channels: 4, background: dark } })
    .composite([{ input: splashLogo, gravity: 'center' }])
    .png()
    .toBuffer()
  fs.writeFileSync(path.join(assets, 'splash.png'), splash)
  fs.writeFileSync(path.join(assets, 'splash-dark.png'), splash)

  await sharp(icon).resize(512, 512).png().toFile(path.join(store, 'icon-512.png'))

  const feature = await sharp({ create: { width: 1024, height: 500, channels: 4, background: dark } })
    .composite([
      { input: await logo(330), left: 100, top: 85 },
      {
        input: Buffer.from(`<svg width="1024" height="500" xmlns="http://www.w3.org/2000/svg">
          <text x="450" y="228" fill="#ffffff" font-family="Arial, Helvetica, sans-serif" font-size="76" font-weight="900" letter-spacing="1">SCENEXE</text>
          <text x="452" y="288" fill="#9fd8ea" font-family="Arial, Helvetica, sans-serif" font-size="28" font-weight="700">Shoot shapes. Level up.</text>
          <text x="452" y="326" fill="#9fd8ea" font-family="Arial, Helvetica, sans-serif" font-size="28" font-weight="700">Take the arena.</text>
        </svg>`),
        left: 0,
        top: 0
      }
    ])
    .png()
    .toFile(path.join(store, 'feature-graphic.png'))

  console.log('icons and store art written')
})().catch(e => { console.error(e); process.exit(1) })
