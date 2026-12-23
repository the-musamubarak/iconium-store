// Startup file for cPanel "Setup Node.js App" (Phusion Passenger) hosts such as NairaHost, or any VPS.
// Build first (npm run build), then point the Node.js app's "Application startup file" at server.cjs.
process.env.NODE_ENV = 'production'
const { createServer } = require('node:http')
const next = require('next')

const port = Number(process.env.PORT || 3000)
const app = next({ dev: false, dir: __dirname })
const handle = app.getRequestHandler()

app.prepare().then(() => {
    createServer((req, res) => handle(req, res)).listen(port, () => console.log(`ICONIUM running on port ${port}`))
}).catch((err) => { console.error(err); process.exit(1) })
