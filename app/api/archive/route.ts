import { access, bounded, reserve, json, sec } from '../../../lib/access'
import { digest, vault, partnerURL } from '../../../lib/vault'
import { z } from 'zod'
const record = z.object({
  title: z.string().min(1).max(1800),
  rule: z.string().max(500),
  body: z.string().max(33000),
  date: z.string().max(72),
  mode: z.string().max(100),
  audit: z
    .object({
      key: z.string().max(42),
      at: z.string().max(50),
      ledger: z.array(z.string().max(160)).max(100),
      summary: z.string().max(6000),
      trace: z.array(z.string().max(800)).max(25),
    })
    .optional(),
})
const archive = z.union([
  z.object({ save: record }),
  z.object({ id: z.string().regex(/^[a-f0-9]{64}$/), partner: z.literal(true).optional() }),
  // The newest approved record that carries a rule, for an office that holds no copy of it.
  z.object({ latest: z.literal(true) }).strict(),
])
export async function POST(req: Request) {
  const user = await access(req)
  if (!user) return json({ error: '로그인하세요.' }, 401)
  const doc = archive.safeParse(await bounded(req, 82000))
  if (!doc.success) return json({ error: '저장할 승인 기록을 확인하세요.' }, 400)
  if (!(await reserve(user, '75', 120))) return json({ error: '요청 한도에 도달했습니다.' }, 429)
  try {
    const s = sec(),
      start = Date.now(),
      d = doc.data
    let id = ''
    if ('latest' in d) {
      // The pointer only names a record. The record itself is still checked against its own hash below.
      const pointer = JSON.parse(await vault(s, user, 'latest')) as { id?: unknown }
      if (typeof pointer.id !== 'string' || !/^[a-f0-9]{64}$/.test(pointer.id)) throw Error('Pointer')
      id = pointer.id
    } else id = 'save' in d ? await digest(JSON.stringify(d.save)) : d.id
    if ('save' in d) await vault(s, user, id, JSON.stringify(d.save))
    const raw = await vault(s, user, id)
    if ((await digest(raw)) !== id) throw Error('Mismatch')
    const approved = record.parse(JSON.parse(raw))
    // A record with a rule becomes the one a later office restores. A failed pointer write loses nothing.
    if ('save' in d && approved.rule.trim())
      await vault(s, user, 'latest', JSON.stringify({ id, at: new Date().toISOString() })).catch(() => {})
    if ('partner' in d && d.partner) {
      if (!approved.audit || approved.mode !== '실시간')
        return json({ error: '대조한 실제 캠페인 기록만 사용할 수 있어요.' }, 400)
      const { summary, ledger, at } = approved.audit
      const url = await partnerURL(s, user, { summary, ledger, checkedAt: at })
      return json({ id, url, time: Date.now() - start })
    }
    return json({ id, record: approved, time: Date.now() - start })
  } catch {
    return json({ error: 'Hippius 기록 확인 실패 · 비공개 버킷과 접근 권한을 점검하세요.' }, 502)
  }
}
