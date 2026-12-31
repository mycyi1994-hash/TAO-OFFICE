'use client'
import { useState } from 'react'
import { Check, Plus, UserRoundPlus, Settings2, Trash2, Download, LayoutGrid, Save } from 'lucide-react'
import { colors, catalog, nets, templates, team, person, specialty, Staff, uid, today } from './studio'
import { Portrait, PixelPortrait } from './room'
import { Sheet, Field, DD, Notice, Desk, fileDownload } from './common'

export function Hire({ d, initial, onClose }: { d: Desk; initial?: Staff; onClose: () => void }) {
  const { data, models, working } = d
  const idx =
    Array.from({ length: 10 }, (_, i) => i).find((i) => !data.people.some((t) => t.seat === i)) ?? 0
  const [s, set] = useState<Staff>(() =>
    initial ? { ...initial } : { ...person('기획자', idx, uid()), skill: '', voice: '전략적인' },
  )
  const [del, ask] = useState(false),
    [msg, warn] = useState(''),
    [tab, t] = useState(0)
  const patch = (f: Partial<Staff>) => set((x) => ({ ...x, ...f })),
    props = (field: keyof Staff, len: number, ph: string) => ({
      placeholder: ph,
      maxLength: len,
      value: String(s[field] || ''),
      onChange: (e: { target: { value: string } }) => patch({ [field]: e.target.value }),
    })
  const name = s.name.trim()
  const duplicate = data.people.some((q) => q.id !== s.id && q.name === name)
  const nameError = !name
    ? '직원 이름을 입력하세요.'
    : duplicate
      ? '이미 사용하는 이름입니다.'
      : ['나', 'constructor', '__proto__', 'prototype'].includes(name)
        ? '다른 이름을 사용하세요.'
        : ''
  const roleError = !s.role.trim() ? '직무를 입력하세요.' : ''
  const suggestion = specialty(s.role.trim())
  const canSuggest = !s.skill.trim() && suggestion !== s.role.trim()
  function save() {
    if (nameError || roleError) {
      t(0)
      return
    }
    if (!initial && data.people.length >= 10) {
      warn('최대 10명까지 채용할 수 있습니다.')
      return
    }
    const emp = {
      ...s,
      name: s.name.trim(),
      role: s.role.trim(),
      skill: s.skill.trim() || s.role.trim(),
      limit: Math.min(200, Math.max(0, Math.round(s.limit))),
    }
    d.update((db) => ({
      ...db,
      people: initial ? db.people.map((p) => (p.id === emp.id ? emp : p)) : [...db.people, emp],
    }))
    d.notify(emp.name + (initial ? ' 설정을 저장했어요.' : ' 님이 합류했어요.'))
    onClose()
  }
  function remove() {
    d.keepTeam()
    d.update((db) => ({
      ...db,
      people: db.people.filter((p) => p.id !== s.id).map((p, i) => ({ ...p, seat: i })),
    }))
    d.notify('직원을 팀에서 제외했어요. 업무 기록은 유지됩니다.')
    onClose()
  }
  return (
    <Sheet
      title={initial ? '직원 설정' : '새 직원 채용'}
      subtitle={'현재 ' + data.people.length + '명 · 최대 10명'}
      onClose={onClose}
      icon={<span className="symbol">{initial ? <Settings2 /> : <UserRoundPlus />}</span>}
    >
      <div className="sheetBody hireDetails">
        <div className="profileLine">
          <button
            type="button"
            className="portraitEdit"
            aria-label="프로필 외형 변경"
            onClick={() => t(1)}
          >
            <Portrait p={s} size={60} />
            <Settings2 />
          </button>
          <div className="grow">
            <h3>{s.name || '이름 미정'}</h3>
            <p>
              {s.rank || '팀원'} · {s.voice} 성격
            </p>
          </div>
          {tab === 1 ? (
            <div className="seatPreview">
              <PixelPortrait p={s} size={58} />
              <small>좌석</small>
            </div>
          ) : (
            <button className="toolCount" onClick={() => t(2)}>
              서브넷 {s.tools.length}개<Settings2 />
            </button>
          )}
        </div>
        <div className="seg">
          {['기본 정보', '외형', 'AI 설정'].map((l, i) => (
            <button
              key={l}
              aria-pressed={tab === i}
              className={tab === i ? 'selected' : ''}
              onClick={() => t(i)}
            >
              {l}
            </button>
          ))}
        </div>
        {tab === 0 ? (
          <>
            <div className="pair">
              <Field title="직원 이름">
                <input
                  {...props('name', 16, '직원 이름')}
                  aria-label="직원 이름"
                  aria-invalid={!!nameError}
                  aria-describedby={nameError ? 'invalidStaffName' : undefined}
                />
                {nameError && (
                  <small role="alert" id="invalidStaffName">
                    {nameError}
                  </small>
                )}
              </Field>
              <Field title="직급">
                <DD
                  label="직급"
                  value={s.rank || '팀원'}
                  options={['인턴', '팀원', '매니저', '팀장', '임원']}
                  onChange={(rank) => patch({ rank })}
                />
              </Field>
            </div>
            <Field title="직무">
              <input
                {...props('role', 32, '예: 콘텐츠 디자이너')}
                aria-label="직무"
                aria-invalid={!!roleError}
                aria-describedby={roleError ? 'invalidStaffRole' : undefined}
              />
              {roleError && (
                <small role="alert" id="invalidStaffRole">
                  {roleError}
                </small>
              )}
            </Field>
            <Field title="전문 분야">
              <input
                {...props(
                  'skill',
                  160,
                  canSuggest
                    ? '직접 입력하거나 아래 제안을 적용하세요'
                    : '팀원에게 맡길 구체적인 업무를 입력하세요',
                )}
              />
            </Field>
            {canSuggest && (
              <button
                type="button"
                className="suggestSkill"
                onClick={() => patch({ skill: suggestion })}
              >
                <Plus /> 제안 적용 <span>{suggestion}</span>
              </button>
            )}
            <Field title="성격">
              <DD
                label="성격"
                value={s.voice}
                options={[
                  '전략적인',
                  '분석적인',
                  '친근한',
                  '꼼꼼한',
                  '차분한',
                  '창의적인',
                  '신중한',
                  '도전적인',
                ]}
                onChange={(voice) => patch({ voice })}
              />
            </Field>
            {initial && (
              <div className="spacer">
                {del ? (
                  <div className="note">
                    <p>팀에서 제외하면 이 직원의 대화창을 다시 열 수 없어요. 이전 업무 결과는 남아요.</p>
                    <div className="flex">
                      <button className="danger" onClick={remove}>
                        제외 확정
                      </button>
                      <button className="soft" onClick={() => ask(false)}>
                        취소
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    className="textBtn dangerText"
                    disabled={working.length > 0}
                    onClick={() => ask(true)}
                  >
                    <Trash2 /> 팀에서 제외
                  </button>
                )}
              </div>
            )}
          </>
        ) : tab === 1 ? (
          <>
            <h4>프로필 사진</h4>
            <div className="facegrid headshots">
              {Array.from({ length: 10 }, (_, i) => (
                <button
                  key={i}
                  type="button"
                  className={(s.portrait ?? s.color) === i ? 'picked' : ''}
                  aria-pressed={(s.portrait ?? s.color) === i}
                  aria-label={'프로필 ' + (i + 1)}
                  onClick={() => patch({ portrait: i })}
                >
                  <Portrait p={{ ...s, portrait: i }} size={52} />
                </button>
              ))}
            </div>
            <h4>픽셀 오피스 · 헤어스타일</h4>
            <div className="facegrid">
              {Array.from({ length: 6 }, (_, i) => (
                <button
                  key={i}
                  className={s.hair === i ? 'picked' : ''}
                  onClick={() => patch({ hair: i })}
                  aria-pressed={s.hair === i}
                  aria-label={'헤어스타일 ' + (i + 1)}
                >
                  <PixelPortrait p={{ ...s, hair: i }} size={54} />
                </button>
              ))}
            </div>
            <h4>픽셀 오피스 · 테마 컬러</h4>
            <div className="colors">
              {colors.map((c, i) => (
                <button
                  aria-pressed={s.color === i}
                  aria-label={'색상 ' + (i + 1)}
                  key={c}
                  style={{ background: c }}
                  className={s.color === i ? 'checked' : ''}
                  onClick={() => patch({ color: i, portrait: s.portrait ?? s.color })}
                >
                  {s.color === i && <Check size={18} />}
                </button>
              ))}
            </div>
            <p className="hint">프로필 사진과 픽셀 오피스의 캐릭터를 따로 설정할 수 있습니다.</p>
          </>
        ) : (
          <>
            <Field title="행동 지침">
              <textarea
                rows={3}
                {...props(
                  'instructions',
                  1600,
                  '예: 결론을 먼저 제시하고 모든 수치에 출처를 첨부해 줘.',
                )}
              />
            </Field>
            <Field title="직원별 기억">
              <textarea rows={2} {...props('memo', 1200, '이 직원에게만 알려줄 배경과 업무 방식')} />
            </Field>
            <div className="pair">
              <Field title="추론 모델">
                <DD
                  label="추론 모델"
                  options={['기본 모델', ...models]}
                  value={s.model || '기본 모델'}
                  onChange={(m) => patch({ model: m === '기본 모델' ? '' : m })}
                />
              </Field>
              <Field title="하루 AI 요청 한도">
                <input
                  type="number"
                  min="0"
                  max="200"
                  value={s.limit}
                  onChange={(e) => patch({ limit: Number(e.target.value) })}
                />
              </Field>
            </div>
            <h4>사용할 서브넷</h4>
            <div className="toolcheck">
              {nets.map((n, i) => (
                <label key={n}>
                  <input
                    type="checkbox"
                    checked={s.tools.includes(n)}
                    onChange={() =>
                      patch({
                        tools: s.tools.includes(n) ? s.tools.filter((q) => q !== n) : [...s.tools, n],
                      })
                    }
                  />
                  <span>
                    SN{n} · {catalog[i][0]} <small>{catalog[i][1]}</small>
                  </span>
                </label>
              ))}
            </div>
            <p className="hint">
              {!s.tools.includes(64) && <b role="status">SN64를 켜야 실시간 대화가 가능합니다. </b>}
              실시간 요청 사용량 · 오늘 {(data.day === today() && data.usage[s.id]) || 0}회.
            </p>
          </>
        )}
        <Notice message={msg} />
      </div>
      <div className="foot">
        <button className="soft" onClick={onClose}>
          취소
        </button>
        <button className="primary" disabled={tab === 0 && !!(nameError || roleError)} onClick={save}>
          {initial ? <Save /> : <Plus />}
          {initial ? '저장' : '채용하기'}
        </button>
      </div>
    </Sheet>
  )
}
export function Template({ d, onClose }: { d: Desk; onClose: () => void }) {
  const [idx, pick] = useState<number | null>(null),
    [conf, ask] = useState(false)
  const preview = team(idx ?? 0)
  function apply() {
    if (idx === null) return
    if (!conf) {
      ask(true)
      return
    }
    d.keepTeam()
    const n = team(idx)
    d.update((db) => ({ ...db, title: n.title, people: n.people.map((x) => ({ ...x, id: uid() })) }))
    onClose()
    d.notify('새 팀을 구성했어요.')
  }
  return (
    <Sheet
      title="조직 템플릿"
      wide
      subtitle={
        idx === null
          ? '현재 팀과 새 조직을 비교한 뒤 적용하세요.'
          : !preview.people.length
            ? '직원과 대화창이 없는 팀으로 시작합니다. 업무 기록과 회사 규칙은 남습니다.'
            : d.data.people.length
              ? '이름이 같아도 모든 직원과 대화창이 교체됩니다. 업무 기록과 회사 규칙은 남습니다.'
              : '새 직원과 대화창을 만듭니다. 업무 기록과 회사 규칙은 남습니다.'
      }
      icon={
        <span className="symbol">
          <LayoutGrid />
        </span>
      }
      onClose={onClose}
    >
      <div className="sheetBody orgSetup">
        <div className="templateGrid">
          {templates.map((x, i) => (
            <button
              key={x.title}
              className={'template ' + (idx === i ? 'picked' : '')}
              aria-pressed={idx === i}
              onClick={() => {
                pick(i)
                ask(false)
              }}
            >
              <span>
                <b>{x.title}</b>
                <small>{x.desc}</small>
              </span>
              <span>{x.roles.length}명</span>
            </button>
          ))}
        </div>
        <div className="templateDetails" aria-live="polite">
          <h3>
            {idx === null ? '현재 팀' : preview.title}
            <small>
              {idx === null
                ? d.data.people.length + '명'
                : d.data.people.length + '명 → ' + preview.people.length + '명'}
            </small>
          </h3>
          {(idx === null ? d.data.people : preview.people).map((p) => (
            <div className="rolePreview" key={p.id}>
              <Portrait p={p} size={31} />
              <b>{p.name}</b>
              <span>{p.role}</span>
              <small title={p.tools.map((n) => 'SN' + n).join(' · ')}>도구 {p.tools.length}개</small>
            </div>
          ))}
          {!(idx === null ? d.data.people : preview.people).length && (
            <p>직원이 없는 오피스입니다. 직접 팀원을 채용할 수 있습니다.</p>
          )}
        </div>
      </div>
      {conf && (
        <div className="orgConfirm" role="status">
          <p>기존 팀과 대화를 보관하려면 교체 전에 백업하세요.</p>
          <button
            className="textBtn"
            onClick={() => fileDownload('TAO-Backup.json', JSON.stringify(d.data), 'application/json')}
          >
            <Download /> 현재 팀 백업
          </button>
        </div>
      )}
      <div className="foot">
        <button className="soft" onClick={onClose}>
          취소
        </button>
        <button className="primary" disabled={idx === null || d.working.length > 0} onClick={apply}>
          {conf ? '직원 교체 확정' : '템플릿 적용'}
        </button>
      </div>
    </Sheet>
  )
}
