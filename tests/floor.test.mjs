import assert from 'node:assert/strict'
import test from 'node:test'
import { HEIGHT, WIDTH, layout } from '../app/floor/pixels.ts'

const team = Array.from({ length: 10 }, (_, seat) => ({
  id: 'staff-' + seat,
  seat,
  name: '팀원 ' + seat,
  role: '마케터',
  face: seat,
  hair: seat % 6,
  color: '#a68cd4',
}))

test('floor / empty through ten desks stay in frame and leave space for name labels', () => {
  for (let count = 0; count <= team.length; count++) {
    const desks = layout(team.slice(0, count))
    assert.equal(desks.length, count)
    for (const [i, desk] of desks.entries()) {
      const { x, y, width } = desk
      const top = y - (118 * width) / 174
      assert(x - width / 2 > 0 && x + width / 2 < WIDTH)
      assert(top > 0 && y + 32 < HEIGHT)
      for (const previous of desks.slice(0, i)) {
        const clearance = Math.abs(x - previous.x) - (width + previous.width) / 2
        assert(clearance > 0 || top > previous.y + 30)
      }
    }
  }
})

test('floor / changing seats keeps a custom appearance and stable staff ordering', () => {
  const people = team.slice(0, 7)
  const before = layout(people)
  const moved = people.map((p) => ({ ...p, seat: p.seat === 1 ? 5 : p.seat === 5 ? 1 : p.seat }))
  const after = layout(moved)
  assert.deepEqual(moved.map((p) => p.id), people.map((p) => p.id))
  for (const [a, b] of [[1, 5], [5, 1], [3, 3]]) {
    assert.equal(after[a].x, before[a].x)
    assert.equal(after[a].y, before[a].y)
    assert.deepEqual(after[a].person, { ...before[b].person, seat: a })
  }
})
