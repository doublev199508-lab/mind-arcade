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
