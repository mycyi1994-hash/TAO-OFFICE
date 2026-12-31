import { permittedModels } from '../../../lib/providers'
import { env } from 'cloudflare:workers'
import { access, publicProbeOnly, sec, capabilities, json, bounded } from '../../../lib/access'
import { saveSchema } from '../../models'
export const dynamic = 'force-dynamic'
export async function GET(req: Request) {
  const owner = await access(req, false)
  if (!owner || !env.DB) return json({ local: true, tools: {}, ...(publicProbeOnly()?{probe:true}:{}) })
  const row = await env.DB.prepare('SELECT revision,payload FROM offices WHERE owner=?')
    .bind(owner)
    .first<{ revision: number; payload: string }>()
  return json({
    data: row ? JSON.parse(row.payload) : null,
    version: row?.revision ?? 0,
    tools: capabilities(),
    models: permittedModels(sec()),
  })
}
export async function POST(req: Request) {
  const owner = await access(req)
  if (!owner || !env.DB) return json({ error: '로그인이 필요합니다.' }, 401)
  const v = saveSchema.safeParse(await bounded(req, 1500000))
  if (!v.success)
    return json(
      { error: '저장 가능한 데이터 범위를 벗어났어요. 기록을 백업한 후 다시 확인해 주세요.' },
      400,
    )
  const { data, version } = v.data,
    payload = JSON.stringify(data)
  if (new TextEncoder().encode(payload).length > 1500000)
    return json({ error: '저장 한도를 초과했어요. 이전 대화나 업무를 백업한 뒤 정리해 주세요.' }, 413)
  const stmt =
    version === 0
      ? env.DB.prepare(
          'INSERT INTO offices(owner,revision,payload,modified) VALUES(?,1,?,?) ON CONFLICT(owner) DO NOTHING RETURNING revision',
        ).bind(owner, payload, Date.now())
      : env.DB.prepare(
          'UPDATE offices SET payload=?,modified=?,revision=revision+1 WHERE owner=? AND revision=? RETURNING revision',
        ).bind(payload, Date.now(), owner, version)
  const res = await stmt.first<{ revision: number }>()
  return res
    ? json({ version: res.revision })
    : json({ error: '다른 창에서 변경했어요. 백업하고 새로고침하세요.' }, 409)
}
