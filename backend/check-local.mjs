// Run only against the isolated local Wrangler database.
import assert from 'node:assert/strict'
import { periods } from './worker.mjs'
assert.deepEqual(periods(Date.parse('2026-01-04T16:00:00Z')), [
  'd2026-01-05',
  'w2026-01-05',
  'all',
])
assert.deepEqual(periods(Date.parse('2026-01-04T15:59:59Z')), [
  'd2026-01-04',
  'w2025-12-29',
  'all',
])
async function post(body, status = 200) {
  const response = await fetch('http://127.0.0.1:8793/rank', {
    method: 'POST',
    headers: { Origin: 'http://127.0.0.1:8093' },
    body: JSON.stringify(body),
  })
  assert.equal(response.status, status)
  return response.json()
}
const login = async () => (await post({ action: 'login' })).token
const games = Array.from({ length: 25 }, (_, i) => i).filter(
  (i) => i < 10 || i >= 15,
)
const a = await login(),
  b = await login()
for (const game of games) {
  const token = await login()
  const send = (score) => post({ token, action: 'submit', game, score })
  const data = await send(5)
  assert.equal(data.best, 5)
  assert(data.rank > 0)
  const pair = await post({ action: 'duel', code: data.code, token: b })
  assert.equal(pair.rival.game, game)
  assert.equal(pair.rival.score, 5)
  assert.equal(pair.rival.alias, data.alias)
  for (const scope of [0, 1, 2]) {
    const result = await post({ token, game, scope, action: 'read' })
    assert.equal(result.best, 5)
    assert(result.rows.some((x) => x.mine && x.alias === data.alias))
  }
}
for (const game of [10, 11, 12, 13, 14])
  await post({ token: a, action: 'submit', score: 1, game }, 400)
for (const score of [-1, 2.5, 11])
  await post({ token: a, action: 'submit', game: 0, score }, 400)
await post({ token: 'x'.repeat(72), action: 'read', game: 0 }, 401)
const submit = (token, score) =>
  post({ token, action: 'submit', score, game: 17 })
const first = await submit(a, 50)
assert.equal((await submit(b, 50)).rank, first.rank)
await new Promise((resolve) => setTimeout(resolve, 800))
assert.equal((await submit(a, 10)).best, 50)
console.log(
  'PASS: 20 games, three periods, ties, highest score, invalid credentials and scores, calendar boundaries',
)
const rename = (token, alias, status) =>
  post({ token, action: 'rename', alias }, status)
for (const bad of ['  ', '---', '<img>', '0123456789012', [], null])
  await rename(a, bad, 400)
await rename('z'.repeat(72), '游客', 401)
const before = await post({ token: b, action: 'read', game: 17 })
assert.equal((await rename(a, '  云朵_17  ')).alias, '云朵_17')
for (const scope of [0, 1, 2]) {
  const result = await post({ token: a, game: 17, action: 'read', scope })
  assert.equal(result.rank, first.rank)
  assert.equal(result.best, 50)
  assert.equal(result.alias, '云朵_17')
  const other = await post({ token: b, game: 17, action: 'read', scope })
  assert.equal(other.alias, before.alias)
  assert(
    other.rows.some(
      (row) => !row.mine && row.alias === '云朵_17' && row.score === 50,
    ),
  )
}
console.log(
  'PASS: authenticated rename preserves ranks and scores across all periods',
)
const changeAvatar = (avatar, status) =>
  post({ token: a, action: 'avatar', avatar }, status)
for (const bad of [
  'pixel-8',
  'https://example.org',
  'data:image/jpeg;base64,AA==',
  {},
  1,
])
  await changeAvatar(bad, 400)
await changeAvatar('pixel-3')
for (const scope of [0, 1, 2]) {
  const mine = await post({ token: a, action: 'read', game: 17, scope })
  assert.equal(mine.avatar, 'pixel-3')
  assert.equal(mine.rank, first.rank)
  assert.equal(mine.best, 50)
  const other = await post({ token: b, action: 'read', game: 17, scope })
  assert.equal(other.avatar, null)
  assert(
    other.rows.some(
      (row) =>
        row.avatar === 'pixel-3' && row.alias === '云朵_17' && row.score === 50,
    ),
  )
}
await changeAvatar(null)
assert.equal((await post({ token: a, action: 'read', game: 17 })).avatar, null)
console.log('PASS: avatar ownership, shared display, reset, scores and ranks')
await new Promise((resolve) => setTimeout(resolve, 800))
const lower = await submit(a, 8)
const link = { token: b, action: 'duel', code: lower.code }
const duel = await post({ ...link, score: 9999, game: 0 })
assert.equal(duel.rival.score, 8)
assert.equal(duel.rival.game, 17)
assert.equal(duel.rival.alias, '云朵_17')
assert.equal(duel.me.alias, before.alias)
assert.equal(lower.best, 50)
assert.equal((await post({ ...link, code: first.code })).rival.score, 50)
await post({ ...link, code: '!' }, 400)
await post({ ...link, code: 'a'.repeat(22) }, 404)
console.log(
  'PASS: challenge retains exact score, ignores URL overrides and rejects unknown codes',
)
const historyFor = (token, direction, before) =>
  post({ token, action: 'history', direction, before })
assert.deepEqual((await historyFor(a, 'incoming')).matches, [])
const response = {
  action: 'submit',
  token: b,
  game: 17,
  score: 12,
  pk: lower.code,
  attempt: crypto.randomUUID(),
}
await post({ ...response, game: 18 }, 404)
const reply = await post(response)
const outsider = await login()
assert.equal((await historyFor(outsider, 'incoming')).matches.length, 0)
const incoming = (await historyFor(a, 'incoming')).matches[0]
assert.equal(incoming.mine, 8)
assert.equal(incoming.score, 12)
assert.equal(incoming.code, reply.code)
assert.equal(incoming.alias, before.alias)
assert.equal(incoming.game, 17)
assert(incoming.finished > 0)
const outgoing = (await historyFor(b, 'outgoing')).matches[0]
assert.equal(outgoing.mine, 12)
assert.equal(outgoing.score, 8)
assert.equal(outgoing.code, lower.code)
assert.equal(outgoing.finished, incoming.finished)
await new Promise((resolve) => setTimeout(resolve, 800))
await post(response)
assert.equal((await historyFor(a, 'incoming')).matches.length, 1)
await post({
  ...response,
  token: a,
  score: 15,
  pk: reply.code,
  attempt: crypto.randomUUID(),
})
assert.equal((await historyFor(b, 'incoming')).matches[0].score, 15)
assert.equal((await historyFor(a, 'outgoing')).matches[0].score, 12)
await Promise.all(
  Array.from({ length: 10 }, async () => {
    const token = await login()
    await post({ ...response, token, attempt: crypto.randomUUID() })
  }),
)
const part = await historyFor(a, 'incoming')
assert.equal(part.matches.length, 10)
const lastPage = await historyFor(a, 'incoming', part.next)
assert.equal(lastPage.matches.length, 1)
assert.equal(lastPage.matches[0].id, incoming.id)
assert.equal(lastPage.next, null)
console.log(
  'PASS: PK history, authorization, retry deduplication, rematch scores and pagination',
)
