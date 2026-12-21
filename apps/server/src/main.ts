import { createServer } from './app.ts'

import { openAIGenerator } from './scenarios/generation.openai.ts'

const server = createServer(undefined, undefined, undefined, openAIGenerator())
process.once('SIGTERM', () => void server.close())
process.once('SIGINT', () => void server.close())
console.log(await server.listen({ host: '127.0.0.1', port: 3100 }))
