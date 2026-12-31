'use client'
// Interface language. Korean stays the source text and the default. English is
// chosen by ?lang=en, an earlier choice, or a browser that is not set to Korean.
// Stored values that the code compares (stage, mode, the speaker "나") keep
// their Korean form in both languages and are translated only for display.
import { useSyncExternalStore } from 'react'

export type Lang = 'ko' | 'en'
let lang: Lang = 'ko'
let settled = false
const watchers = new Set<() => void>()

function detect(): Lang {
  try {
    const query = new URLSearchParams(location.search)
    const asked = query.get('lang') ?? (query.get('tour') === 'en' ? 'en' : null)
    if (asked === 'en' || asked === 'ko') {
      localStorage.setItem('tao-lang', asked)
      return asked
    }
    const kept = localStorage.getItem('tao-lang')
    if (kept === 'en' || kept === 'ko') return kept
  } catch {}
  return typeof navigator !== 'undefined' && !/^ko\b/i.test(navigator.language || 'ko') ? 'en' : 'ko'
}
// The server renders Korean metadata. The tab follows the chosen language.
function mark() {
  document.documentElement.lang = lang
  document.title = lang === 'en' ? 'TAO Office · AI workspace' : 'TAO Office · AI 워크스페이스'
}
function subscribe(fn: () => void) {
  watchers.add(fn)
  // Settled after hydration, so the first client render matches the Korean server markup.
  if (!settled) {
    settled = true
    lang = detect()
    mark()
  }
  return () => watchers.delete(fn)
}
// Subscribe once near the root. Every component below re-renders with it and reads tr().
export function useLang(): Lang {
  return useSyncExternalStore(
    subscribe,
    () => lang,
    () => 'ko',
  )
}
export function setLang(next: Lang) {
  lang = next
  try {
    localStorage.setItem('tao-lang', next)
  } catch {}
  mark()
  watchers.forEach((fn) => fn())
}
export const english = () => lang === 'en'
export const tr = (ko: string, en: string) => (lang === 'en' ? en : ko)

const stages: Record<string, string> = {
  '진행 중': 'In progress',
  '검토 대기': 'In review',
  '수정 요청': 'Changes requested',
  '승인 완료': 'Approved',
}
export const stageLabel = (stage: string) => (lang === 'en' ? (stages[stage] ?? stage) : stage)

const sync: Record<string, string> = {
  '불러오는 중': 'Loading',
  '연결 오류': 'Connection error',
  '이 기기 저장': 'Saved on this device',
  저장됨: 'Saved',
  '저장 중': 'Saving',
  '저장 실패': 'Save failed',
}
export const syncLabel = (state: string) => (lang === 'en' ? (sync[state] ?? state) : state)

// Mode and call labels are stored in Korean. Longer phrases come first.
const terms: [RegExp, string][] = [
  [/길이 한도로 잘림/g, 'cut at the length limit'],
  [/길이 한도에서 중단/g, 'stopped at the length limit'],
  [/체험 · 예시 보고서/g, 'Demo · sample report'],
  [/예시 업무/g, 'Sample task'],
  [/합성 시연/g, 'Synthetic demo'],
  [/온체인 대조/g, 'On-chain check'],
  [/실시간/g, 'Live'],
  [/체험/g, 'Demo'],
  [/추가 지시/g, 'Follow-up'],
  [/안건/g, 'Agenda'],
  [/검색/g, 'search'],
  [/토큰/g, 'tokens'],
  [/미제공/g, 'n/a'],
]
export const modeLabel = (mode: string) =>
  lang === 'en' ? terms.reduce((text, [from, to]) => text.replace(from, to), mode) : mode
export const whoLabel = (who: string) => (lang === 'en' && who === '나' ? 'You' : who)

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
// Dates are stored as "12월 30일 오후 4:20". English shows "Dec 30, 4:20 PM".
export const showDate = (date: string) =>
  lang === 'en'
    ? date.replace(
        /(\d+)월\s*(\d+)일\s*(오전|오후)\s*(\d+):(\d+)/,
        (_, m, d, half, h, min) =>
          (months[Number(m) - 1] ?? m) +
          ' ' +
          d +
          ', ' +
          h +
          ':' +
          min +
          (half === '오후' ? ' PM' : ' AM'),
      )
    : date

// Rank and personality are stored in Korean, like stage and mode.
const ranks: Record<string, string> = {
  인턴: 'Intern',
  팀원: 'Member',
  매니저: 'Manager',
  팀장: 'Lead',
  임원: 'Executive',
}
const voices: Record<string, string> = {
  전략적인: 'Strategic',
  분석적인: 'Analytical',
  친근한: 'Friendly',
  꼼꼼한: 'Thorough',
  차분한: 'Calm',
  창의적인: 'Creative',
  신중한: 'Careful',
  도전적인: 'Bold',
  간결한: 'Concise',
}
export const rankLabel = (rank: string) => (lang === 'en' ? (ranks[rank] ?? rank) : rank)
export const voiceLabel = (voice: string) => (lang === 'en' ? (voices[voice] ?? voice) : voice)

