// The SN13 gateway answers HTTP/2 only. Node's fetch speaks HTTP/1.1 and gets a 464 from its load balancer.
import { connect } from 'node:http2'
export function http2Post(url, headers, body, { timeout = 30000, ca } = {}) {
  const target = new URL(url)
  return new Promise((done, fail) => {
    const session = connect(target.origin, ca ? { ca } : {})
    const stop = (error) => {
      session.destroy()
      fail(error)
    }
    session.on('error', stop)
    const hop = ['host', 'connection', 'content-length', 'transfer-encoding', 'keep-alive', 'upgrade']
    const clean = Object.fromEntries(
      Object.entries(headers)
        .map(([k, v]) => [k.toLowerCase(), v])
        .filter(([k]) => !hop.includes(k)),
    )
    const stream = session.request({ ':method': 'POST', ':path': target.pathname + target.search, ...clean })
    stream.setTimeout(timeout, () => stop(new Error('SN13 timed out')))
    stream.on('error', stop)
    let answer = {}
    const chunks = []
    stream.on('response', (h) => (answer = h))
    stream.on('data', (c) => chunks.push(c))
    stream.on('end', () => {
      session.close()
      done({
        status: Number(answer[':status']),
        headers: Object.fromEntries(Object.entries(answer).filter(([k]) => !k.startsWith(':'))),
        body: Buffer.concat(chunks),
      })
    })
    stream.end(body)
  })
}
