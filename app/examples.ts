import { team, type Lang, type Workspace, type Job } from './studio'
import { exampleProofEn, exampleRowsEn } from './english.ts'

// Only initialize a new device sandbox. Never merge fixtures into a loaded office.
export function exampleOffice(lang: Lang = 'ko'): Workspace {
  const office = team(0, lang)
  const korean: [string, number[], Job['stage'], string, string][] = [
    [
      'Orbit Days 캠페인 결과 보고서',
      [0, 3],
      '검토 대기',
      '오후 4:20',
      '파트너 검토용 초안\n\n10명에게 각각 10 USDC를 약속했습니다. 전송 합계는 100 USDC이지만, A01에는 20 USDC가 지급됐고 A10은 수령 기록이 없습니다. 약속한 금액 중 확인된 부분은 90 USDC입니다.\n\n전원 지급 안내는 보류하고, 운영팀에서 누락된 수령 기록을 먼저 확인해 주세요. 캠페인 점검에서 주소별 예시를 비교할 수 있습니다.',
    ],
    [
      'Web3 경쟁사 리서치 및 동향 분석',
      [1],
      '진행 중',
      '오후 3:05',
      '조사 범위\n\n커뮤니티 운영 도구와 지급 대조 도구를 구분해 조사합니다. 평가 항목은 중복 감지, 지급 근거 추적, 한국어 공지 지원, 보고서 내보내기입니다.\n\n다음 단계\n공식 문서와 가격표를 확인하고, 각 항목에 확인 날짜와 출처를 붙입니다.',
    ],
    [
      '커뮤니티 FAQ 업데이트',
      [2],
      '검토 대기',
      '오후 1:30',
      'Q. 보상은 어디에서 확인할 수 있나요?\n참여한 지갑의 Base 네트워크에서 USDC 수령 기록을 확인해 주세요.\n\nQ. 내역이 보이지 않으면 어떻게 하나요?\n공식 비공개 문의 채널로 접수해 주세요. 공개 댓글에 지갑 주소나 개인정보를 남기지 마세요.',
    ],
    [
      '주간 마케팅 전략 회의록',
      [4, 0, 2],
      '승인 완료',
      '오전 11:00',
      '결정 사항\n공지 초안과 지급 기록을 분리해서 검토합니다. 캠페인 보고서에는 미확인 건을 별도로 표시합니다.\n\n후속 업무\n루나가 결과 보고서를 작성하고, 민트가 자주 묻는 질문을 정리합니다. 로지는 승인된 두 문서를 보관합니다.',
    ],
    [
      'Base USDC 보상 지급 내역 대조',
      [3],
      '승인 완료',
      '오전 9:45',
      '예시 명단을 기준으로 확정 로그를 검토했습니다. 총액과 별개로 주소별 약속 금액을 확인하고, 같은 증빙을 두 번 입력한 경우에는 한 번만 집계합니다.',
    ],
  ]
  const rows = lang === 'en' ? exampleRowsEn : korean
  office.jobs = rows.map(([title, ids, stage, time, body], i) => ({
    id: 'example-' + i,
    title,
    stage,
    date: '12월 30일 ' + time,
    body,
    ownerId: office.people[ids[0]].id,
    participants: ids.map((id) => office.people[id].id),
    by: ids.map((id) => office.people[id].name).join(', '),
    mode: '예시 업무',
    proof: [
      lang === 'en' ? exampleProofEn : '기능 체험을 위해 준비한 예시 업무입니다. 실제 API를 호출하지 않았습니다.',
    ],
  }))
  return office
}

export function isExample(j: Job) {
  return j.mode === '예시 업무'
}
export function ownsJob(j: Job, id: string) {
  return j.ownerId === id || !!j.participants?.includes(id)
}
export function isLiveJob(j: Job) {
  return j.mode === '실시간' || /^SN64 · /.test(j.mode)
}
