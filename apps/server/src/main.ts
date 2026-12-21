import { createServer } from './app.ts'

const server = createServer()
process.once('SIGTERM', () => void server.close())
process.once('SIGINT', () => void server.close())
console.log(await server.listen({ host: '127.0.0.1', port: 3100 }))
