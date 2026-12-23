import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
const host = process.argv[2] || '127.0.0.1'
const types = {
  '.js': 'text/javascript',
  '.html': 'text/html',
  '.css': 'text/css',
}
http
  .createServer((req, res) => {
    const name = req.url.split('?')[0]
    const file = name === '/' ? 'index.html' : name.slice(1)
    if (
      !/^[\w./-]+$/.test(file) ||
      file.includes('..') ||
      !types[path.extname(file)]
    )
      return res.writeHead(404).end()
    fs.readFile(file, (err, data) =>
      err
        ? res.writeHead(404).end()
        : res
            .writeHead(200, { 'Content-Type': types[path.extname(file)] })
            .end(data),
    )
  })
  .listen(5173, host, () => console.log(`http://${host}:5173`))
