// Tiny static server used to test the bundled web app locally.
const http = require('http')
const fs = require('fs')
const path = require('path')

const root = path.resolve(__dirname, '..', 'web')
const port = Number(process.env.PORT || 8123)
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json'
}

http.createServer(function(req, res) {
  let p = decodeURIComponent(req.url.split('?')[0])
  if(p === '/') { p = '/index.html' }
  const file = path.join(root, p)
  if(!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain' })
    return res.end('not found')
  }
  res.writeHead(200, {
    'Content-Type': types[path.extname(file)] || 'application/octet-stream',
    'Cache-Control': 'no-store'
  })
  res.end(fs.readFileSync(file))
}).listen(port, '127.0.0.1', function() {
  console.log('serving ' + root + ' on http://127.0.0.1:' + port)
})
