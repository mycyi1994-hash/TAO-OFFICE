import { z } from 'zod'
export const staffSchema = z.object({
  id: z.string().regex(/^[a-z0-9_-]{1,42}$/i),
  name: z.string().trim().min(1).max(16),
  role: z.string().trim().min(1).max(32),
  voice: z.string().max(32),
  skill: z.string().max(160),
  color: z.number().int().min(0).max(9),
  portrait: z.number().int().min(0).max(9).optional(),
  hair: z.number().int().min(0).max(5),
  seat: z.number().int().min(0).max(9),
  limit: z.number().int().min(0).max(200),
  instructions: z.string().max(1600),
  tools: z
    .array(
      z
        .number()
        .int()
        .refine((n) => [13, 19, 22, 64, 75].includes(n)),
    )
    .max(5),
  rank: z.string().max(20).optional(),
  model: z.string().max(100).optional(),
  memo: z.string().max(1200).optional(),
})
export const msgSchema = z.object({
  who: z.string().max(30),
  text: z.string().max(12000),
  mode: z.string().max(90),
  speakerId: z.string().max(42).optional(),
  at: z.number().int().nonnegative().optional(),
  proof: z.array(z.string().max(1600)).max(14).optional(),
})
const runSchema = z.object({
  key: z.string().max(42),
  at: z.string().max(50),
  team: z.array(z.number().int()).max(5),
  ledger: z.array(z.string().max(160)).max(100),
  logIds: z.array(z.string().max(120)).max(256),
  official: z.string().max(1800),
  domain: z.string().max(240),
  notes: z.string().max(2400),
  rule: z.string().max(520),
  allocations: z
    .array(
      z.tuple([
        z.number().int().min(0).max(100),
        z.number().int().min(0).max(255),
        z.number().int().safe().min(1),
      ]),
    )
    .max(256)
    .optional(),
  steps: z.array(z.string().max(6000)).max(6),
  report: z.string().max(6000),
  restoredRule: z.boolean().optional(),
  terminal: z.boolean().optional(),
  trace: z.array(z.string().max(800)).max(25).optional(),
  reportHash: z.string().max(70).optional(),
})
const flowSchema = z.object({
  request: z.string().max(1400),
  leadId: z.string().max(42),
  phase: z.enum(['plan', 'work', 'review', 'done']),
  planBy: z.string().max(90).optional(),
  steps: z
    .array(
      z.object({
        id: z.string().max(12),
        ownerId: z.string().max(42),
        task: z.string().max(200),
        tool: z.union([z.literal(13), z.literal(19), z.literal(22)]).optional(),
        query: z.string().max(210).optional(),
        status: z.enum(['대기', '완료', '재작업']),
        output: z.string().max(3400).optional(),
        mode: z.string().max(90).optional(),
        proof: z.array(z.string().max(1600)).max(10).optional(),
        note: z.string().max(400).optional(),
        tries: z.number().int().min(0).max(9),
      }),
    )
    .max(5),
  review: z
    .object({
      verdict: z.enum(['통과', '재작업']),
      note: z.string().max(400),
      target: z.string().max(42).optional(),
      mode: z.string().max(90).optional(),
    })
    .optional(),
  reviews: z.number().int().min(0).max(9),
  error: z.string().max(300).optional(),
  log: z.array(z.string().max(300)).max(30),
  lang: z.literal('en').optional(),
})
const jobSchema = z.object({
  id: z.string().max(42),
  title: z.string().max(1800),
  date: z.string().max(72),
  by: z.string().max(250),
  stage: z.enum(['진행 중', '검토 대기', '수정 요청', '승인 완료']),
  body: z.string().max(33000),
  proof: z.array(z.string().max(4200)).max(32),
  rule: z.string().max(500).optional(),
  archive: z.string().max(200).optional(),
  mode: z.string().max(90),
  revision: z.array(z.string().max(5000)).max(20).optional(),
  ownerId: z.string().max(42).optional(),
  locked: z.boolean().optional(),
  run: runSchema.optional(),
  participants: z.array(z.string().max(42)).max(10).optional(),
  parent: z.string().max(42).optional(),
  flow: flowSchema.optional(),
})
export const officeSchema = z
  .object({
    title: z.string().trim().min(1).max(32),
    people: z.array(staffSchema).max(10),
    jobs: z.array(jobSchema).max(120),
    chats: z.record(z.string().max(48), z.array(msgSchema).max(100)),
    practiceRules: z.array(z.string().max(520)).max(30).optional(),
    rules: z.array(z.string().max(520)).max(30),
    day: z.string().max(28),
    usage: z.record(z.number().int().min(0).max(10000)),
  })
  .superRefine((s, ctx) => {
    for (const k of ['seat', 'id', 'name'] as const)
      if (new Set(s.people.map((t) => t[k])).size !== s.people.length)
        ctx.addIssue({ code: 'custom', message: 'Duplicate seat or ID' })
    if (
      s.people.some(
        (p) =>
          ['나', 'constructor', '__proto__', 'prototype'].includes(p.name) ||
          Object.hasOwn(Object.prototype, p.id) ||
          (s.chats[p.id] && !Array.isArray(s.chats[p.id])),
      ) ||
      new Set(s.jobs.map((j) => j.id)).size !== s.jobs.length
    )
      ctx.addIssue({ code: 'custom', message: 'Invalid roster or repeated job ID' })
  })
export const saveSchema = z.object({ version: z.number().int().min(0), data: officeSchema })
