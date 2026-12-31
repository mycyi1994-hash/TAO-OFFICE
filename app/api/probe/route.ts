import { json, publicProbeOnly, bounded } from '../../../lib/access'
import { publicProof, Failure } from '../../../lib/providers'

// Opt-in preview without DB bindings or any service credentials.
// Only the fixed public read is supported. The caller cannot supply a URL or transaction.
let nextRead = 0
export async function POST(req: Request) {
  if (!publicProbeOnly()) return json({ error: '사용할 수 없는 경로입니다.' }, 404)
  if (
    req.headers.get('x-tao-office') !== '1' ||
    req.headers.get('sec-fetch-site') !== 'same-origin' ||
    !req.headers.get('content-type')?.startsWith('application/json')
  )
    return json({ error: '잘못된 요청입니다.' }, 403)
  const payload = await bounded(req, 64)
  if (!payload || JSON.stringify(payload) !== '{"publicCheck":true}')
    return json({ error: '공개 검증만 지원합니다.' }, 400)
  const start = Date.now()
  if (start < nextRead) return json({ error: '30초 후에 다시 대조해 주세요.' }, 429)
  nextRead = start + 30_000
  try {
    const result = await publicProof()
    return json({ result, net: 19, time: Date.now() - start, at: new Date().toISOString(), info: {} })
  } catch (err) {
    return json(
      {
        error:
          err instanceof Failure
            ? err.message
            : '공개 거래 대조에 실패했습니다. 잠시 후 다시 시도하세요.',
      },
      502,
    )
  }
}
