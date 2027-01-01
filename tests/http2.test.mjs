import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http2'
import { http2Post } from '../scripts/http2-post.mjs'

test('sn13 transport / posts JSON over HTTP/2 and returns status, headers and body', async () => {
  const seen = {}
  const server = createServer()
  server.on('stream', (stream, headers) => {
    let body = ''
    stream.on('data', (c) => (body += c))
    stream.on('end', () => {
      Object.assign(seen, { headers, body })
      stream.respond({ ':status': 200, 'content-type': 'application/json' })
      stream.end('{"data":[{"uri":"x"}]}')
    })
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  try {
    const r = await http2Post(
      'http://127.0.0.1:' + server.address().port + '/sn13/OnDemandData?a=1',
      { Authorization: 'Bearer k', Host: 'wrong', Connection: 'keep-alive' },
      '{"source":"X"}',
    )
    assert.equal(r.status, 200)
    assert.equal(r.headers['content-type'], 'application/json')
    assert.deepEqual(JSON.parse(r.body), { data: [{ uri: 'x' }] })
    assert.equal(seen.headers[':path'], '/sn13/OnDemandData?a=1')
    assert.equal(seen.headers.authorization, 'Bearer k')
    assert.equal(seen.headers.connection, undefined)
    assert.equal(seen.body, '{"source":"X"}')
  } finally {
    server.close()
  }
  await assert.rejects(http2Post('http://127.0.0.1:1/x', {}, '{}'))
})

test('sn13 transport / never goes around a required proxy', async () => {
  const before = process.env.HTTPS_PROXY
  process.env.HTTPS_PROXY = 'http://127.0.0.1:9'
  try {
    await assert.rejects(http2Post('https://example.org/x', {}, '{}'), /network proxy/)
  } finally {
    if (before === undefined) delete process.env.HTTPS_PROXY
    else process.env.HTTPS_PROXY = before
  }
})
