import type { ServerResponse } from 'node:http'
import { isActive, type Run, type RunEvent } from '@proofkit/contracts'

export function replay(events: RunEvent[], run: Run, cursor: number) {
  const newer = events.filter(event => event.runId === run.id && event.seq > cursor)
  return Number.isSafeInteger(cursor) && cursor >= 0 && cursor + newer.length === (run.seq ?? 0)
    ? newer : null
}

// Only one run can be active. Older runs always have a durable REST snapshot.
export function runEvents() {
  const history: RunEvent[] = []
  const listeners = new Set<(event?: RunEvent) => void>()
  return {
    resync() {
      for (const send of listeners) send()
    },
    publish(event: RunEvent) {
      if (history[0]?.runId !== event.runId) history.length = 0
      history.push(event)
      if (history.length > 256) history.shift()
      for (const send of listeners) send(event)
    },
    connect(run: Run, cursor: number, response: ServerResponse) {
      response.writeHead(200, {
        'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store, no-transform',
        'X-Accel-Buffering': 'no',
      })
      response.write('retry: 1000\n\n')
      const heartbeat = setInterval(() => response.write(': heartbeat\n\n'), 15000)
      function cleanup() {
        clearInterval(heartbeat)
        listeners.delete(send)
      }
      function send(event?: RunEvent) {
        if (!event) {
          cleanup()
          response.end('event: sync\ndata: {}\n\n')
          return
        }
        if (event.runId !== run.id) return
        const ready = response.write('id: ' + event.seq + '\nevent: ' + event.type +
          '\ndata: ' + JSON.stringify(event) + '\n\n')
        if (!ready || event.type === 'run.completed') {
          cleanup()
          response.end()
        }
      }
      response.once('close', cleanup)
      const missed = replay(history, run, cursor)
      if (missed) {
        for (const event of missed) {
          send(event)
          if (response.writableEnded) return
        }
      } else if (isActive(run)) response.write('event: sync\ndata: {}\n\n')
      if (isActive(run)) listeners.add(send)
      else {
        cleanup()
        response.end('event: sync\ndata: {}\n\n')
      }
    },
  }
}
