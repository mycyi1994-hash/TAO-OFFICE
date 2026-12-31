import type { Secrets } from './providers'
// S3 Signature V4 via the Worker Web Crypto implementation. Only fixed paths and user-scoped keys are accepted.
const bytes = (s: string) => new TextEncoder().encode(s)
const hex = (b: ArrayBuffer) =>
  Array.from(new Uint8Array(b), (n) => n.toString(16).padStart(2, '0')).join('')
export const digest = async (s: string) => hex(await crypto.subtle.digest('SHA-256', bytes(s)))
async function sign(key: Uint8Array, s: string) {
  const k = await crypto.subtle.importKey(
    'raw',
    key as BufferSource,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  return await crypto.subtle.sign('HMAC', k, bytes(s))
}
export async function vault(s: Secrets, owner: string, id: string, body?: string) {
  const bucket = s.HIPPIUS_BUCKET,
    access = s.HIPPIUS_ACCESS_KEY,
    secret = s.HIPPIUS_SECRET_KEY
  if (
    !bucket ||
    !access ||
    !secret ||
    !/^[a-z0-9.-]{3,63}$/.test(bucket) ||
    !/^[a-z0-9_-]{3,90}$/i.test(id)
  )
    throw Error('Storage config')
  const host = 's3.hippius.com',
    region = 'decentralized',
    method = body !== undefined ? 'PUT' : 'GET'
  const uri = '/' + bucket + '/office/' + (await digest(owner)) + '/' + id + '.json'
  const time = new Date().toISOString().replace(/[:-]|\.\d{3}/g, ''),
    day = time.slice(0, 8)
  const hash = await digest(body || '')
  const fields = 'host;x-amz-content-sha256;x-amz-date'
  const canonical = [
    method,
    uri,
    '',
    'host:' + host + '\nx-amz-content-sha256:' + hash + '\nx-amz-date:' + time + '\n',
    fields,
    hash,
  ].join('\n')
  const scope = day + '/' + region + '/s3/aws4_request'
  let key: Uint8Array = bytes('AWS4' + secret)
  for (const item of [day, region, 's3', 'aws4_request']) key = new Uint8Array(await sign(key, item))
  const signature = hex(
    await sign(key, ['AWS4-HMAC-SHA256', time, scope, await digest(canonical)].join('\n')),
  )
  const r = await fetch('https://' + host + uri, {
    method,
    headers: {
      'x-amz-date': time,
      'x-amz-content-sha256': hash,
      Authorization:
        'AWS4-HMAC-SHA256 Credential=' +
        access +
        '/' +
        scope +
        ', SignedHeaders=' +
        fields +
        ', Signature=' +
        signature,
    },
    body,
    redirect: 'manual',
    signal: AbortSignal.timeout(16000),
  })
  if (!r.ok) throw Error('Storage request failed')
  return await r.text()
}

// Signed GET only for the separate partner object. The approval, rules and staff notes stay private.
export async function partnerURL(
  s: Secrets,
  owner: string,
  report: { summary: string; ledger: string[]; checkedAt: string },
) {
  const safe = JSON.stringify({ format: 'TAO Office / partner summary v1', ...report }, null, 2)
  if (
    /0x[a-f\d]{40,}|\S+@\S+\.\w+|https?:\/\/|(?:\+?82[-. ]?|0)1[016789][-. ]?\d{3,4}[-. ]?\d{4}/i.test(
      safe,
    )
  )
    throw Error('Private data')
  const id = 'report-' + (await digest(safe))
  await vault(s, owner, id, safe)
  if ((await vault(s, owner, id)) !== safe) throw Error('Readback')
  const host = 's3.hippius.com',
    region = 'decentralized',
    uri = '/' + s.HIPPIUS_BUCKET + '/office/' + (await digest(owner)) + '/' + id + '.json'
  const time = new Date().toISOString().replace(/[:-]|\.\d{3}/g, ''),
    day = time.slice(0, 8)
  const scope = day + '/' + region + '/s3/aws4_request'
  const query =
    'X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=' +
    encodeURIComponent(s.HIPPIUS_ACCESS_KEY + '/' + scope) +
    '&X-Amz-Date=' +
    time +
    '&X-Amz-Expires=900&X-Amz-SignedHeaders=host'
  const canonical = ['GET', uri, query, 'host:' + host + '\n', 'host', 'UNSIGNED-PAYLOAD'].join('\n')
  let key: Uint8Array = bytes('AWS4' + s.HIPPIUS_SECRET_KEY)
  for (const part of [day, region, 's3', 'aws4_request']) key = new Uint8Array(await sign(key, part))
  const sig = hex(await sign(key, ['AWS4-HMAC-SHA256', time, scope, await digest(canonical)].join('\n')))
  return 'https://' + host + uri + '?' + query + '&X-Amz-Signature=' + sig
}
