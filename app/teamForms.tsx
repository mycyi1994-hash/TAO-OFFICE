'use client'
import { useState } from 'react'
import { Check, Plus, UserRoundPlus, Settings2, Trash2, Download, LayoutGrid, Save } from 'lucide-react'
import { colors, catalog, nets, templates, team, person, specialty, Staff, uid, today } from './studio'
import { Portrait, PixelPortrait } from './room'
import { Sheet, Field, DD, Notice, Desk, fileDownload } from './common'
import { tr, english, rankLabel, voiceLabel } from './lang'
import { catalogEn, templatesEn } from './english'

const unit = (n: number, word: string) => ' ' + word + (n === 1 ? '' : 's')

export function Hire({ d, initial, onClose }: { d: Desk; initial?: Staff; onClose: () => void }) {
  const { data, models, working } = d
  const idx =
    Array.from({ length: 10 }, (_, i) => i).find((i) => !data.people.some((t) => t.seat === i)) ?? 0
  const [s, set] = useState<Staff>(() =>
    initial
      ? { ...initial }
      : { ...person(tr('기획자', 'Planner'), idx, uid(), d.lang), skill: '', voice: '전략적인' },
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
    ? tr('직원 이름을 입력하세요.', 'Enter a name.')
    : duplicate
      ? tr('이미 사용하는 이름입니다.', 'That name is already in use.')
      : ['나', 'You', 'constructor', '__proto__', 'prototype'].includes(name)
        ? tr('다른 이름을 사용하세요.', 'Use a different name.')
        : ''
  const roleError = !s.role.trim() ? tr('직무를 입력하세요.', 'Enter a role.') : ''
  const suggestion = specialty(s.role.trim())
  const canSuggest = !s.skill.trim() && suggestion !== s.role.trim()
  function save() {
    if (nameError || roleError) {
      t(0)
      return
    }
    if (!initial && data.people.length >= 10) {
      warn(tr('최대 10명까지 채용할 수 있습니다.', 'You can add up to 10 teammates.'))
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
    d.notify(
      tr(
        emp.name + (initial ? ' 설정을 저장했어요.' : ' 님이 합류했어요.'),
        initial ? 'Saved settings for ' + emp.name + '.' : emp.name + ' joined the team.',
      ),
    )
    onClose()
  }
  function remove() {
    d.keepTeam()
    d.update((db) => ({
      ...db,
      people: db.people.filter((p) => p.id !== s.id).map((p, i) => ({ ...p, seat: i })),
    }))
    d.notify(
      tr(
        '직원을 팀에서 제외했어요. 업무 기록은 유지됩니다.',
        'Removed the teammate from the team. Task records are kept.',
      ),
    )
    onClose()
  }
  return (
    <Sheet
      title={initial ? tr('직원 설정', 'Edit teammate') : tr('새 직원 채용', 'Add member')}
      subtitle={tr(
        '현재 ' + data.people.length + '명 · 최대 10명',
        data.people.length + ' of 10 seats filled',
      )}
      onClose={onClose}
      icon={<span className="symbol">{initial ? <Settings2 /> : <UserRoundPlus />}</span>}
    >
      <div className="sheetBody hireDetails">
        <div className="profileLine">
          <button
            type="button"
            className="portraitEdit"
            aria-label={tr('프로필 외형 변경', 'Change profile appearance')}
            onClick={() => t(1)}
          >
            <Portrait p={s} size={60} />
            <Settings2 />
          </button>
          <div className="grow">
            <h3>{s.name || tr('이름 미정', 'No name yet')}</h3>
            <p>
              {rankLabel(s.rank || '팀원')} · {voiceLabel(s.voice)}
              {tr(' 성격', ' personality')}
            </p>
          </div>
          {tab === 1 ? (
            <div className="seatPreview">
              <PixelPortrait p={s} size={58} />
              <small>{tr('좌석', 'Seat')}</small>
            </div>
          ) : (
            <button className="toolCount" onClick={() => t(2)}>
              {tr('서브넷 ', '')}
              {s.tools.length}
              {tr('개', unit(s.tools.length, 'subnet'))}
              <Settings2 />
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
              {tr(l, ['Basics', 'Appearance', 'AI settings'][i])}
            </button>
          ))}
        </div>
        {tab === 0 ? (
          <>
            <div className="pair">
              <Field title={tr('직원 이름', 'Teammate name')}>
                <input
                  {...props('name', 16, tr('직원 이름', 'Teammate name'))}
                  aria-label={tr('직원 이름', 'Teammate name')}
                  aria-invalid={!!nameError}
                  aria-describedby={nameError ? 'invalidStaffName' : undefined}
                />
                {nameError && (
                  <small role="alert" id="invalidStaffName">
                    {nameError}
                  </small>
                )}
              </Field>
              <Field title={tr('직급', 'Rank')}>
                <DD
                  label={tr('직급', 'Rank')}
                  value={s.rank || '팀원'}
                  options={['인턴', '팀원', '매니저', '팀장', '임원']}
                  show={rankLabel}
                  onChange={(rank) => patch({ rank })}
                />
              </Field>
            </div>
            <Field title={tr('직무', 'Role')}>
              <input
                {...props('role', 32, tr('예: 콘텐츠 디자이너', 'e.g. Content designer'))}
                aria-label={tr('직무', 'Role')}
                aria-invalid={!!roleError}
                aria-describedby={roleError ? 'invalidStaffRole' : undefined}
              />
              {roleError && (
                <small role="alert" id="invalidStaffRole">
                  {roleError}
                </small>
              )}
            </Field>
            <Field title={tr('전문 분야', 'Specialty')}>
              <input
                {...props(
                  'skill',
                  160,
                  canSuggest
                    ? tr(
                        '직접 입력하거나 아래 제안을 적용하세요',
                        'Type your own or apply the suggestion below',
                      )
                    : tr(
                        '팀원에게 맡길 구체적인 업무를 입력하세요',
                        'Describe the work this teammate will handle',
                      ),
                )}
              />
            </Field>
            {canSuggest && (
              <button
                type="button"
                className="suggestSkill"
                onClick={() => patch({ skill: suggestion })}
              >
                <Plus />
                {tr(' 제안 적용 ', ' Apply suggestion ')}
                <span>{suggestion}</span>
              </button>
            )}
            <Field title={tr('성격', 'Personality')}>
              <DD
                label={tr('성격', 'Personality')}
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
                show={voiceLabel}
                onChange={(voice) => patch({ voice })}
              />
            </Field>
            {initial && (
              <div className="spacer">
                {del ? (
                  <div className="note">
                    <p>
                      {tr(
                        '팀에서 제외하면 이 직원의 대화창을 다시 열 수 없어요. 이전 업무 결과는 남아요.',
                        'After removal you cannot reopen the chat with this teammate. ' +
                          'Earlier task results stay.',
                      )}
                    </p>
                    <div className="flex">
                      <button className="danger" onClick={remove}>
                        {tr('제외 확정', 'Confirm removal')}
                      </button>
                      <button className="soft" onClick={() => ask(false)}>
                        {tr('취소', 'Cancel')}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    className="textBtn dangerText"
                    disabled={working.length > 0}
                    onClick={() => ask(true)}
                  >
                    <Trash2 />
                    {tr(' 팀에서 제외', ' Remove from team')}
                  </button>
                )}
              </div>
            )}
          </>
        ) : tab === 1 ? (
          <>
            <h4 aria-level={3}>{tr('프로필 사진', 'Profile photo')}</h4>
            <div className="facegrid headshots">
              {Array.from({ length: 10 }, (_, i) => (
                <button
                  key={i}
                  type="button"
                  className={(s.portrait ?? s.color) === i ? 'picked' : ''}
                  aria-pressed={(s.portrait ?? s.color) === i}
                  aria-label={tr('프로필 ' + (i + 1), 'Profile ' + (i + 1))}
                  onClick={() => patch({ portrait: i })}
                >
                  <Portrait p={{ ...s, portrait: i }} size={52} />
                </button>
              ))}
            </div>
            <h4 aria-level={3}>{tr('픽셀 오피스 · 헤어스타일', 'Pixel office · Hairstyle')}</h4>
            <div className="facegrid">
              {Array.from({ length: 6 }, (_, i) => (
                <button
                  key={i}
                  className={s.hair === i ? 'picked' : ''}
                  onClick={() => patch({ hair: i })}
                  aria-pressed={s.hair === i}
                  aria-label={tr('헤어스타일 ' + (i + 1), 'Hairstyle ' + (i + 1))}
                >
                  <PixelPortrait p={{ ...s, hair: i }} size={54} />
                </button>
              ))}
            </div>
            <h4 aria-level={3}>{tr('픽셀 오피스 · 테마 컬러', 'Pixel office · Theme color')}</h4>
            <div className="colors">
              {colors.map((c, i) => (
                <button
                  aria-pressed={s.color === i}
                  aria-label={tr('색상 ' + (i + 1), 'Color ' + (i + 1))}
                  key={c}
                  style={{ background: c }}
                  className={s.color === i ? 'checked' : ''}
                  onClick={() => patch({ color: i, portrait: s.portrait ?? s.color })}
                >
                  {s.color === i && <Check size={18} />}
                </button>
              ))}
            </div>
            <p className="hint">
              {tr(
                '프로필 사진과 픽셀 오피스의 캐릭터를 따로 설정할 수 있습니다.',
                'The profile photo and the pixel office character are set separately.',
              )}
            </p>
          </>
        ) : (
          <>
            <Field title={tr('행동 지침', 'Instructions')}>
              <textarea
                rows={3}
                {...props(
                  'instructions',
                  1600,
                  tr(
                    '예: 결론을 먼저 제시하고 모든 수치에 출처를 첨부해 줘.',
                    'e.g. Lead with the conclusion and cite a source for every figure.',
                  ),
                )}
              />
            </Field>
            <Field title={tr('직원별 기억', 'Teammate memory')}>
              <textarea
                rows={2}
                {...props(
                  'memo',
                  1200,
                  tr(
                    '이 직원에게만 알려줄 배경과 업무 방식',
                    'Background and ways of working only this teammate should know',
                  ),
                )}
              />
            </Field>
            <div className="pair">
              <Field title={tr('추론 모델', 'Inference model')}>
                <DD
                  label={tr('추론 모델', 'Inference model')}
                  options={['기본 모델', ...models]}
                  value={s.model || '기본 모델'}
                  show={(m) => (m === '기본 모델' ? tr('기본 모델', 'Default model') : m)}
                  onChange={(m) => patch({ model: m === '기본 모델' ? '' : m })}
                />
              </Field>
              <Field title={tr('하루 AI 요청 한도', 'Daily AI request limit')}>
                <input
                  type="number"
                  min="0"
                  max="200"
                  value={s.limit}
                  onChange={(e) => patch({ limit: Number(e.target.value) })}
                />
              </Field>
            </div>
            <h4 aria-level={3}>{tr('사용할 서브넷', 'Subnets to use')}</h4>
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
                    SN{n} · {catalog[i][0]} <small>{(english() ? catalogEn : catalog)[i][1]}</small>
                  </span>
                </label>
              ))}
            </div>
            <p className="hint">
              {!s.tools.includes(64) && (
                <b role="status">
                  {tr('SN64를 켜야 실시간 대화가 가능합니다. ', 'Turn on SN64 to chat in live mode. ')}
                </b>
              )}
              {tr('실시간 요청 사용량 · 오늘 ', 'Live requests used today · ')}
              {(data.day === today() && data.usage[s.id]) || 0}
              {tr('회.', '.')}
            </p>
          </>
        )}
        <Notice message={msg} />
      </div>
      <div className="foot">
        <button className="soft" onClick={onClose}>
          {tr('취소', 'Cancel')}
        </button>
        <button className="primary" disabled={tab === 0 && !!(nameError || roleError)} onClick={save}>
          {initial ? <Save /> : <Plus />}
          {initial ? tr('저장', 'Save') : tr('채용하기', 'Add member')}
        </button>
      </div>
    </Sheet>
  )
}
export function Template({ d, onClose }: { d: Desk; onClose: () => void }) {
  const [idx, pick] = useState<number | null>(null),
    [conf, ask] = useState(false)
  const preview = team(idx ?? 0, d.lang)
  function apply() {
    if (idx === null) return
    if (!conf) {
      ask(true)
      return
    }
    d.keepTeam()
    const n = team(idx, d.lang)
    d.update((db) => ({ ...db, title: n.title, people: n.people.map((x) => ({ ...x, id: uid() })) }))
    onClose()
    d.notify(tr('새 팀을 구성했어요.', 'Set up the new team.'))
  }
  return (
    <Sheet
      title={tr('조직 템플릿', 'Team templates')}
      wide
      subtitle={
        idx === null
          ? tr(
              '현재 팀과 새 조직을 비교한 뒤 적용하세요.',
              'Compare your current team with a new one, then apply it.',
            )
          : !preview.people.length
            ? tr(
                '직원과 대화창이 없는 팀으로 시작합니다. 업무 기록과 회사 규칙은 남습니다.',
                'Starts a team with no teammates or chats. Task records and company rules stay.',
              )
            : d.data.people.length
              ? tr(
                  '이름이 같아도 모든 직원과 대화창이 교체됩니다. 업무 기록과 회사 규칙은 남습니다.',
                  'Replaces every teammate and chat, even those with the same name. ' +
                    'Task records and company rules stay.',
                )
              : tr(
                  '새 직원과 대화창을 만듭니다. 업무 기록과 회사 규칙은 남습니다.',
                  'Creates new teammates and chats. Task records and company rules stay.',
                )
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
          {(english() ? templatesEn : templates).map((x, i) => (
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
              <span>
                {x.roles.length}
                {tr('명', unit(x.roles.length, 'teammate'))}
              </span>
            </button>
          ))}
        </div>
        <div className="templateDetails" aria-live="polite">
          <h3>
            {idx === null ? tr('현재 팀', 'Current team') : preview.title}
            <small>
              {idx === null
                ? tr(
                    d.data.people.length + '명',
                    d.data.people.length + unit(d.data.people.length, 'teammate'),
                  )
                : tr(
                    d.data.people.length + '명 → ' + preview.people.length + '명',
                    d.data.people.length +
                      ' → ' +
                      preview.people.length +
                      unit(preview.people.length, 'teammate'),
                  )}
            </small>
          </h3>
          {(idx === null ? d.data.people : preview.people).map((p) => (
            <div className="rolePreview" key={p.id}>
              <Portrait p={p} size={31} />
              <b>{p.name}</b>
              <span>{p.role}</span>
              <small title={p.tools.map((n) => 'SN' + n).join(' · ')}>
                {tr('도구 ', '')}
                {p.tools.length}
                {tr('개', unit(p.tools.length, 'tool'))}
              </small>
            </div>
          ))}
          {!(idx === null ? d.data.people : preview.people).length && (
            <p>
              {tr(
                '직원이 없는 오피스입니다. 직접 팀원을 채용할 수 있습니다.',
                'This office has no teammates. You can add members yourself.',
              )}
            </p>
          )}
        </div>
      </div>
      {conf && (
        <div className="orgConfirm" role="status">
          <p>
            {tr(
              '기존 팀과 대화를 보관하려면 교체 전에 백업하세요.',
              'To keep the current team and chats, back up before replacing.',
            )}
          </p>
          <button
            className="textBtn"
            onClick={() => fileDownload('TAO-Backup.json', JSON.stringify(d.data), 'application/json')}
          >
            <Download />
            {tr(' 현재 팀 백업', ' Back up current team')}
          </button>
        </div>
      )}
      <div className="foot">
        <button className="soft" onClick={onClose}>
          {tr('취소', 'Cancel')}
        </button>
        <button className="primary" disabled={idx === null || d.working.length > 0} onClick={apply}>
          {conf ? tr('직원 교체 확정', 'Confirm replacement') : tr('템플릿 적용', 'Apply template')}
        </button>
      </div>
    </Sheet>
  )
}
