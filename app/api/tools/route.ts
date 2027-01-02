import { access, sec, bounded, reserve, json } from '../../../lib/access'
import { research, community, Failure, receipts, publicProof } from '../../../lib/providers'
import { z } from 'zod'
const text = z.string().trim().min(1).max(150)
const schema = z
  .discriminatedUnion('net', [
    z.object({
      net: z.literal(13),
      query: text,
      days: z.union([z.literal(1), z.literal(3), z.literal(7)]).default(7),
    }),
    z.object({
      net: z.literal(22),
      query: text,
      domain: z
        .string()
        .trim()
        .toLowerCase()
        .regex(/^[a-z0-9][a-z0-9.-]+\.[a-z]{2,}$/)
        .max(170)
        .optional(),
      page: z.string().trim().url().max(400).optional(),
    }),
    z.object({
      net: z.literal(19),
      hashes: z
        .array(z.string().regex(/^0x[a-f0-9]{64}$/i))
        .min(1)
        .max(12),
      sender: z.string().regex(/^0x[a-f0-9]{40}$/i),
      from: z.number().int().nonnegative(),
      until: z.number().int().positive(),
    }),
  ])
  .or(z.object({ net: z.literal(19), publicCheck: z.literal(true) }).strict())
export async function POST(req: Request) {
  const user = await access(req)
  if (!user) return json({ error: '로그인이 필요합니다.' }, 401)
  const a = schema.safeParse(await bounded(req))
  if (!a.success) return json({ error: '검색어나 입력한 지급 자료를 다시 확인하세요.' }, 400)
  const data = a.data,
    s = sec(),
    start = Date.now()
  if (!(await reserve(user, String(data.net), 100)))
    return json({ error: '오늘의 서비스별 요청 한도에 도달했어요.' }, 429)
  try {
    const info = {}
    const result =
      data.net === 13
        ? await community(s, data.query, data.days, info)
        : data.net === 22
          ? await research(s, data.query, data.domain, info, data.page)
          : 'publicCheck' in data
            ? await publicProof()
            : await receipts(s, data.hashes, data.sender, data.from, data.until)
    return json({ result, info, net: data.net, time: Date.now() - start, at: new Date().toISOString() })
  } catch (e) {
    return json(
      {
        error: e instanceof Failure ? e.message : '서비스에 연결하지 못했어요. 잠시 후 다시 시도하세요.',
      },
      502,
    )
  }
}
