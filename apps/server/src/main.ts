import { createServer } from './app.ts'

console.log(await createServer().listen({ host: '127.0.0.1', port: 3100 }))
