// Requests are made by the worker. Browser code never receives service keys.
export type Secrets = Record<string, string | undefined>
// refs are short marks of wallet addresses a post names. The text itself is stored without them.
export type Source = { title: string; url: string; excerpt: string; full?: boolean; at?: string; refs?: string[] }
export type CallInfo = { cost?: number; items?: number; requestId?: string; attempts?: number }
export const redact = (s: string) =>
  s
    .replace(/0x[a-f0-9]{40,}/gi, '[주소]')
    .replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, '[이메일]')
    .replace(/@\w+/g, '[계정]')
    .replace(/(^|\D)(?:\+?82[-. ]?|0)1[016789][-. ]?\d{3,4}[-. ]?\d{4}(?!\d)/g, '$1[연락처]')
function tally(res: Response, info?: CallInfo) {
  if (!info) return
  const cost = res.headers.get('x-desearch-cost-usd')
  if (cost !== null && Number.isFinite(+cost) && +cost >= 0) info.cost = (info.cost || 0) + Number(cost)
  const id = res.headers.get('x-request-id')
  if (id) info.requestId = id.slice(0, 100)
}

type RpcResult = {
  status: string
  blockHash: string
  transactionHash: string
  blockNumber: string
  logs: Array<{ address: string; topics: string[]; data: string; logIndex: string; removed?: boolean }>
}
export const contract = '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913'
const transfer = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'
const base = 'https://rpc-base.blockmachine.io'
export class Failure extends Error {
  status?: number
  // Set when the RPC itself answered with an error.
  code?: number
  detail?: string
}
const transient = (status: number) => [408, 500, 502, 503, 504].includes(status)
async function fetchReadOnly(url: string, init: RequestInit) {
  for (let attempt = 0; ; attempt++) {
    try {
      const r = await fetch(url, init)
      if (attempt >= 2 || !transient(r.status)) return r
      await r.body?.cancel()
    } catch (e) {
      if (attempt >= 2 || init.signal?.aborted) throw e
    }
    await new Promise((resolve) => setTimeout(resolve, 150 * (attempt + 1)))
  }
}
async function call(
  url: string,
  headers: Record<string, string>,
  body: unknown,
  timeout = 20000,
  info?: CallInfo,
) {
  const send = url === base ? fetchReadOnly : fetch
  const res = await send(url, {
    method: 'POST',
    redirect: 'manual',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeout),
  })
  tally(res, info)
  if (!res.ok)
    throw new Failure(
      '제공사 응답 ' +
        res.status +
        ' · ' +
        (res.status === 429
          ? '요청 한도를 확인하세요.'
          : res.status === 402
            ? '크레딧을 확인하세요.'
            : res.status >= 500
              ? '제공사 서버에 오류가 발생했습니다. 잠시 후 다시 시도하세요.'
              : '인증과 입력값을 확인하세요.'),
    )
  return await res.json()
}
export function safeURL(x: unknown) {
  try {
    const u = new URL(String(x))
    return u.protocol === 'https:' &&
      !u.username &&
      !u.password &&
      !u.port &&
      u.href.length <= 1150 &&
      !/^(?:\d+\.|\[|localhost|.*\.(local|internal)$)/i.test(u.hostname)
      ? u.href
      : ''
  } catch {
    return ''
  }
}
// The stretch of a page that most likely states the payout terms: the one with the most amounts and prize words.
// The reviewer and the model both read this stretch, so it must hold the figures, not the first mention.
export function termsWindow(raw: string, size = 1100) {
  return termsPart(raw, size).text
}
// score counts the amounts and prize words inside the chosen stretch: 3 for a figure, 1 for a word.
export function termsPart(raw: string, size = 1100) {
  const marks = [
    ...raw.matchAll(
      /[$＄]\s?\d|\d[\d,.]*\s?(?:USDC|USDT|USD|TAO)\b|\bUSDC\b|\bwinners?\b|\bprizes?\b|\brewards?\b|\b(?:1st|2nd|3rd)\b|당첨|지급|상금|보상/gi,
    ),
  ]
    .slice(0, 600)
    .map((m) => ({ at: m.index, weight: /\d/.test(m[0]) ? 3 : 1 }))
  let start = 0,
    best = 0
  for (const mark of marks) {
    const from = Math.max(0, mark.at - 160)
    const score = marks.reduce((sum, m) => sum + (m.at >= from && m.at < from + size ? m.weight : 0), 0)
    if (score > best) {
      best = score
      start = from
    }
  }
  return { text: raw.slice(start, start + size), score: best }
}
export async function research(
  s: Secrets,
  topic: string,
  domain?: string,
  info?: CallInfo,
  page?: string,
): Promise<Source[]> {
  if (!s.DESEARCH_API_KEY) throw new Failure('SN22 키가 없습니다.')
  const q = domain ? 'site:' + domain + ' ' + topic : topic
  const res = (await call(
    'https://api.desearch.ai/search',
    { Authorization: s.DESEARCH_API_KEY },
    { query: q, count: 10, highlights: true, summary: false },
    17500,
    info,
  )) as {
    results?: Array<{
      url: string
      title: string
      text?: string
      description?: string
      snippet?: string
      content?: string
      passage?: string
      highlights?: string[]
      published_date?: string
    }>
    cost_usd?: number | string
  }
  if (!Array.isArray(res.results)) throw new Failure('검색 응답을 해석할 수 없습니다.')
  // Search reports its price in the body, page extraction in a header that tally() reads.
  const price = Number(res.cost_usd)
  if (info && res.cost_usd != null && Number.isFinite(price) && price >= 0)
    info.cost = (info.cost || 0) + price
  const hits = res.results
    .filter((x) => {
      const u = safeURL(x.url)
      return !!u && (!domain || [domain, 'www.' + domain].includes(new URL(u).hostname))
    })
    .slice(0, 5)
  const found: Source[] = hits.map((x) => ({
    url: safeURL(x.url),
    title: redact(String(x.title || '검색 결과')).slice(0, 120),
    at: x.published_date || '',
    excerpt: redact(
      String(
        x.highlights?.join(' ') || x.text || x.passage || x.snippet || x.description || x.content || '',
      ),
    ).slice(0, 450),
  }))
  // The operator may name the announcement itself. That page is read first, ahead of what the search found.
  const own = page ? safeURL(page) : ''
  const named = !!own && !!domain && [domain, 'www.' + domain].includes(new URL(own).hostname)
  const list: Source[] = named
    ? [
        found.find((x) => x.url === own) || { url: own, title: redact(new URL(own).hostname + new URL(own).pathname).slice(0, 120), excerpt: '' },
        ...found.filter((x) => x.url !== own),
      ].slice(0, 5)
    : found
  if (domain && list.length)
    await Promise.all(
      list.slice(0, 2).map(async (x) => {
        const mine = named && x.url === own
        const read = async () => {
          const addr = new URL('https://api.desearch.ai/web/extract')
          addr.searchParams.set('url', x.url)
          addr.searchParams.set('format', 'text')
          const r = await fetch(addr, {
            redirect: 'manual',
            headers: { Authorization: s.DESEARCH_API_KEY! },
            // The page the operator named is worth a longer wait than a search hit.
            signal: AbortSignal.timeout(mine ? 25000 : 13000),
          })
          tally(r, info)
          if (!r.ok || !r.headers.get('content-type')?.includes('text/plain')) return null
          const raw = redact((await r.text()).slice(0, 100000).replace(/\s+/g, ' ')).trim()
          return raw ? termsPart(raw) : null
        }
        try {
          // The extraction of a page that loads in stages sometimes comes back without its prize table.
          // The named page is therefore read twice at once, and the read with more figures is kept.
          const reads = await Promise.allSettled(mine ? [read(), read()] : [read()])
          let part = reads
            .flatMap((r) => (r.status === 'fulfilled' && r.value ? [r.value] : []))
            .sort((a, b) => b.score - a.score)[0]
          // Still few figures: the page may not have finished loading. Two more tries, a moment apart.
          for (let again = 0; mine && again < 2 && (part?.score ?? 0) < 20; again++) {
            await new Promise((resolve) => setTimeout(resolve, 1200))
            const next = await read().catch(() => null)
            if (next && next.score > (part?.score ?? -1)) part = next
          }
          if (part) {
            x.excerpt = part.text
            x.full = true
          }
        } catch {
          /* retain the original snippet, which cannot attest to official terms */
        }
      }),
    )
  // A named page that could not be read has nothing to show.
  const shown = list.filter((x) => x.excerpt)
  if (info) info.items = shown.length
  return shown
}
// The same mark the browser computes for each roster row (rowMark in app/audit.ts).
export async function walletMark(address: string) {
  const bytes = new TextEncoder().encode('tao-office:' + address.trim().toLowerCase())
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  return [...hash.slice(0, 12)].map((b) => b.toString(16).padStart(2, '0')).join('')
}
export async function community(s: Secrets, topic: string, days = 7, info?: CallInfo): Promise<Source[]> {
  if (!s.MACROCOSMOS_API_KEY) throw new Failure('SN13 키가 없습니다.')
  const until = Date.now()
  const since = until - 86400000 * days
  // Measured on real requests: ten posts for one word arrive in 8 to 14 seconds. A larger count, or a less
  // common word over a week, can go unanswered. So the last day is asked for on its own, and a second
  // request for the chosen days adds older posts when it answers in time.
  const words = topic.split(/[\s,·]+/).filter((w) => w.length > 1)
  const lead = [...words].sort((a, b) => b.length - a.length)[0] || topic
  type Row = {
    uri?: string
    url?: string
    content?: string
    text?: string
    datetime?: string
    tweet?: { text?: string; id?: string; is_retweet?: boolean; isRetweet?: boolean }
    id?: string
    retweet?: boolean
  }
  const ask = async (more: { startDate?: string }, timeout: number) => {
    const res = (await call(
      'https://constellation.api.cloud.macrocosmos.ai/sn13.v1.Sn13Service/OnDemandData',
      { Authorization: 'Bearer ' + s.MACROCOSMOS_API_KEY },
      { source: 'X', keywords: [lead], keywordMode: 'any', limit: 10, ...more },
      timeout,
      info,
    )) as { status?: string; data?: Row[] }
    if (typeof res.status === 'string' && /error|fail/i.test(res.status))
      throw new Failure('SN13에서 게시물을 조회하지 못했어요.')
    if (!Array.isArray(res.data)) throw new Failure('소셜 데이터 응답을 해석할 수 없습니다.')
    return res.data
  }
  const answers = await Promise.allSettled([
    ask({}, 30000),
    ...(days > 1 ? [ask({ startDate: new Date(since).toISOString().slice(0, 10) }, 20000)] : []),
  ])
  const found = answers.flatMap((a) => (a.status === 'fulfilled' ? [a.value] : []))
  if (!found.length) throw (answers[0] as PromiseRejectedResult).reason
  const rows = found.flat().filter((row) => {
    const text = String(row.text || row.content || row.tweet?.text || '').toLowerCase()
    // The search used one word, so a name of several words is checked here.
    return words.length < 2 || words.every((w) => text.includes(w.toLowerCase()))
  })
  const unique = new Map<string, Source>()
  for (const row of rows) {
    if (
      row.retweet ||
      row.tweet?.is_retweet ||
      row.tweet?.isRetweet ||
      /^RT @/i.test(row.text || row.content || row.tweet?.text || '')
    )
      continue
    if (row.datetime) {
      const timestamp = Date.parse(row.datetime)
      if (!Number.isFinite(timestamp) || timestamp < since || timestamp > until + 60000) continue
    }
    const raw = String(row.text || row.content || row.tweet?.text || '')
    const excerpt = redact(raw).trim().slice(0, 350)
    // A wallet named in a post is hidden from the text. Its mark lets the browser find the roster row.
    const wallets = [...new Set(raw.match(/0x[a-f0-9]{40}(?![a-f0-9])/gi)?.map((a) => a.toLowerCase()))]
    const refs = await Promise.all(wallets.slice(0, 4).map(walletMark))
    const url = safeURL(
      row.uri || row.url || (row.tweet?.id ? 'https://x.com/i/status/' + row.tweet.id : ''),
    )
    const postId = url.match(/\/status\/(\d+)/)?.[1] || row.tweet?.id || row.id
    const link = postId && /^\d+$/.test(postId) ? 'https://x.com/i/status/' + postId : ''
    if (excerpt)
      unique.set(postId || excerpt, {
        title: 'X · ' + String(row.datetime || '날짜 미상').slice(0, 10),
        url: link,
        excerpt,
        ...(refs.length ? { refs } : {}),
      })
  }
  if (info) info.items = Math.min(100, unique.size)
  return [...unique.values()].slice(0, 100)
}
// Documents here are plain text, so Markdown and LaTeX marks would be read as typed characters.
// A JSON reply is left alone because its caller parses it.
export function plain(text: string) {
  if (/^\s*(?:```(?:json)?\s*)?(?:\{|\[\s*[{"\]])/.test(text)) return text
  return text
    .replace(/^[ \t]*```[^\n]*$/gm, '')
    .replace(/\$\s*\\(?:long)?rightarrow\s*\$/g, '→')
    .replace(/^[ \t]*(?:-{3,}|\*{3,}|_{3,})[ \t]*$/gm, '')
    .replace(/^[ \t]{0,3}#{1,6}[ \t]+/gm, '')
    .replace(/^[ \t]{0,3}>[ \t]?/gm, '')
    .replace(/^([ \t]*)[*+-][ \t]+/gm, '$1• ')
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/__([^_\n]+)__/g, '$1')
    .replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?:]|$)/gm, '$1$2')
    .replace(/`([^`\n]+)`/g, '$1')
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
export function permittedModels(s: Secrets) {
  return [s.CHUTES_MODEL, ...(s.CHUTES_ALT_MODELS || '').split(',')]
    .map((m) => m?.trim())
    .filter((m): m is string => !!m)
    .slice(0, 8)
}
export async function generate(
  s: Secrets,
  system: string,
  messages: { role: string; content: string }[],
  model?: string,
) {
  const allowed = permittedModels(s)
  if (!s.CHUTES_API_KEY || !allowed.length) throw new Failure('SN64 키 또는 모델이 없습니다.')
  const active = model && allowed.includes(model) ? model : allowed[0]
  const result = (await call(
    'https://llm.chutes.ai/v1/chat/completions',
    { Authorization: 'Bearer ' + s.CHUTES_API_KEY },
    {
      model: active,
      messages: [{ role: 'system', content: system }, ...messages],
      max_tokens: 1400,
      temperature: 0.42,
      stream: false,
    },
    45000,
  )) as {
    id?: string
    choices?: Array<{ message?: { content?: string | null }; finish_reason?: string | null }>
    usage?: { total_tokens: number }
  }
  const choice = result.choices?.[0]
  // A cut-off answer is reported to the reviewer. It is never passed off as complete.
  const truncated = choice?.finish_reason === 'length'
  const txt = plain(choice?.message?.content ?? '').trim()
  if (!txt)
    throw new Failure(
      truncated
        ? 'SN64 모델이 답변을 쓰기 전에 길이 한도에 도달했습니다. 다른 모델을 선택해 주세요.'
        : 'SN64가 빈 응답을 반환했습니다.',
    )
  return {
    text: txt.slice(0, 9600),
    model: active,
    tokens: result.usage?.total_tokens ?? null,
    requestId: result.id || '',
    truncated,
  }
}
async function rpc<T>(s: Secrets, method: string, params: unknown[]): Promise<T> {
  const resp = (await call(
    base,
    s.BLOCKMACHINE_API_KEY ? { Authorization: 'Bearer ' + s.BLOCKMACHINE_API_KEY } : {},
    { jsonrpc: '2.0', method, params, id: 1 },
    12500,
  )) as { result?: T; error?: { code?: number; message?: string } }
  if (resp.error || resp.result === undefined) {
    const failure = new Failure('Base RPC에서 ' + method + ' 조회에 실패했습니다.')
    failure.code = Number(resp.error?.code) || undefined
    failure.detail = String(resp.error?.message || '').slice(0, 200)
    throw failure
  }
  return resp.result
}
export function decode(receipt: RpcResult, hash: string, sender: string) {
  if (
    !Array.isArray(receipt.logs) ||
    receipt.transactionHash.toLowerCase() !== hash.toLowerCase() ||
    receipt.status !== '0x1'
  )
    throw new Failure('성공 거래가 아닙니다.')
  return receipt.logs.flatMap((log) => {
    if (
      log.removed ||
      log.address.toLowerCase() !== contract ||
      log.topics.length !== 3 ||
      log.topics[0].toLowerCase() !== transfer ||
      !/^0x0{24}[a-f0-9]{40}$/i.test(log.topics[1]) ||
      !/^0x0{24}[a-f0-9]{40}$/i.test(log.topics[2]) ||
      ('0x' + log.topics[1].slice(-40)).toLowerCase() !== sender.toLowerCase() ||
      !/^0x[a-f0-9]{64}$/i.test(log.data)
    )
      return []
    if (!/^0x[0-9a-f]+$/i.test(log.logIndex) || !Number.isSafeInteger(Number(log.logIndex)))
      throw new Failure('로그 인덱스 확인 실패')
    const amount = Number(BigInt(log.data))
    if (!Number.isSafeInteger(amount)) throw new Failure('지급액 범위 초과')
    if (amount <= 0) return []
    return [
      {
        key: '8453:' + hash.toLowerCase() + ':' + Number(log.logIndex),
        to: '0x' + log.topics[2].toLowerCase().slice(-40),
        amount,
      },
    ]
  })
}
export async function receipts(
  s: Secrets,
  hashes: string[],
  sender: string,
  from: number,
  until: number,
) {
  if (!hashes.length || hashes.length > 12 || from > until)
    throw new Failure('검증할 거래와 기간을 확인하세요.')
  const net = await rpc<string>(s, 'eth_chainId', [])
  if (Number(net) !== 8453) throw new Failure('Base 메인넷이 아닙니다.')
  const tip = await rpc<{ number: string }>(s, 'eth_getBlockByNumber', ['finalized', false])
  if (!tip?.number || !/^0x[0-9a-f]+$/i.test(tip.number) || !Number.isSafeInteger(Number(tip.number)))
    throw new Failure('확정 블록을 확인할 수 없습니다.')
  const logs: ReturnType<typeof decode> = [],
    issues: string[] = [],
    blocks: number[] = []
  // Without a key the RPC serves block headers for recent blocks only. A receipt of any age is still served,
  // so an older transfer is reconciled and reported as not dated. The period is not checked for it.
  let untimed = 0
  const uniq = [...new Set(hashes.map((h) => h.toLowerCase()))]
  for (let i = 0; i < uniq.length; i += 3)
    await Promise.all(
      uniq.slice(i, i + 3).map(async (h, index) => {
        const label = '거래 ' + (index + i + 1) + ' · '
        try {
          const rec = await rpc<RpcResult | null>(s, 'eth_getTransactionReceipt', [h])
          if (
            !rec ||
            !/^0x[0-9a-f]+$/i.test(rec.blockNumber) ||
            !Number.isSafeInteger(Number(rec.blockNumber)) ||
            Number(rec.blockNumber) > Number(tip.number)
          ) {
            issues.push(label + '확정 대기')
            return
          }
          let b: { hash: string; timestamp: string } | null = null
          let dated = true
          try {
            b = await rpc<{ hash: string; timestamp: string }>(s, 'eth_getBlockByNumber', [rec.blockNumber, false])
          } catch (e) {
            if (!(e instanceof Failure) || !(e.code === -32002 || /keyless|recent \d+ blocks/i.test(e.detail || '')))
              throw e
            dated = false
            untimed++
          }
          if (
            dated &&
            (!b?.hash ||
            !/^0x[0-9a-f]{64}$/i.test(b.hash) ||
            b.hash.toLowerCase() !== rec.blockHash.toLowerCase() ||
            !/^0x[0-9a-f]+$/i.test(b.timestamp) ||
            !Number.isSafeInteger(Number(b.timestamp)) ||
            Number(b.timestamp) < from ||
            Number(b.timestamp) > until)
          ) {
            issues.push(label + '블록 정보 또는 지급 기간 불일치')
            return
          }
          const all = decode(rec, h, sender)
          if (!all.length) {
            issues.push(label + '허용된 지급자의 USDC 로그 없음')
            return
          }
          logs.push(...all)
          blocks.push(Number(rec.blockNumber))
        } catch {
          issues.push(label + '실패 또는 조회 불가')
        }
      }),
    )
  if (logs.length > 256)
    throw new Failure('검토할 지급 이벤트가 너무 많습니다. 256건 이하로 나눠 주세요.')
  return {
    logs: logs.sort((a, b) => a.key.localeCompare(b.key)),
    issues: issues.sort(),
    blocks: blocks.sort((a, b) => a - b),
    duplicates: hashes.length - uniq.length,
    finalized: Number(tip.number),
    untimed,
  }
}

// Read a public, finalized block to prove the adapter works without any wallet data.
// It is an integration check only. The result can never create a campaign approval.
export async function publicProof() {
  const s: Secrets = {}
  const height = await rpc<{ number: string; hash: string; timestamp: string }>(
    s,
    'eth_getBlockByNumber',
    ['finalized', false],
  )
  if (
    !height?.number ||
    !/^0x[0-9a-f]+$/i.test(height.number) ||
    !/^0x[0-9a-f]+$/i.test(height.timestamp)
  )
    throw new Failure('공개 확정 블록을 조회할 수 없어요.')
  const raw = await rpc<Array<RpcResult['logs'][number] & { transactionHash: string }>>(
    s,
    'eth_getLogs',
    [{ address: contract, fromBlock: height.number, toBlock: height.number, topics: [transfer] }],
  )
  const one = raw.find(
    (l) =>
      !l.removed &&
      l.topics?.length === 3 &&
      /^0x0{24}[a-f\d]{40}$/i.test(l.topics[1]) &&
      BigInt(l.topics[1]) > 0 &&
      BigInt(l.topics[2]) > 0 &&
      l.topics[2] !== l.topics[1] &&
      BigInt(l.data) > 0 &&
      BigInt(l.data) <= BigInt(Number.MAX_SAFE_INTEGER),
  )
  if (!one) throw new Failure('해당 블록에서 대조할 전송을 찾지 못했어요. 잠시 후 다시 시도하세요.')
  const sender = '0x' + one.topics[1].slice(26)
  const t = Number(height.timestamp)
  const result = await receipts(s, [one.transactionHash, one.transactionHash], sender, t, t)
  const found = result.logs.find(
    (x) =>
      x.key === '8453:' + one.transactionHash.toLowerCase() + ':' + Number(one.logIndex) &&
      x.amount === Number(BigInt(one.data)) &&
      x.to === '0x' + one.topics[2].slice(26).toLowerCase(),
  )
  if (!found || result.issues.length || !result.blocks.includes(Number(height.number)))
    throw new Failure('영수증과 이벤트를 대조할 수 없어요.')
  return {
    chain: 8453,
    provider: 'Blockmachine',
    block: Number(height.number),
    finalized: result.finalized,
    time: new Date(t * 1000).toISOString(),
    hash: one.transactionHash,
    logIndex: Number(one.logIndex),
    observedMicro: found.amount,
    duplicateInputs: result.duplicates,
    matched: true,
  }
}
