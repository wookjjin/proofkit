import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export function demoServer() {
  const html = readFileSync(new URL('index.html', import.meta.url))
  return createServer((req, res) => {
    if (req.url === '/diagnostics') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
        .end(readFileSync(new URL('diagnostics.html', import.meta.url)))
      return
    }
    if (req.url === '/unavailable') { res.writeHead(500).end(); return }
    if (req.url === '/disconnect') { res.destroy(); return }
    if (!['/', '/login', '/dashboard'].includes(req.url ?? '')) {
      res.writeHead(404).end()
      return
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(html)
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  demoServer().listen(3900, '127.0.0.1', () => console.log('http://127.0.0.1:3900'))
}
