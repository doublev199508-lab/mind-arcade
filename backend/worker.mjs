const caps = [
  10, 10, 1000, 10, 10, 10, 10, 1000, 100, 10, 0, 0, 0, 0, 0, 172, 300, 1000000,
  10000, 220, 54, 10000, 10000, 10000, 10000,
]
const allowed = 'https://doublev199508-lab.github.io'
const encode = new TextEncoder()
async function digest(token) {
  const hash = await crypto.subtle.digest('SHA-256', encode.encode(token))
  return Array.from(new Uint8Array(hash), (n) =>
    n.toString(16).padStart(2, '0'),
  ).join('')
}
export function periods(now) {
  const d = new Date(now + 8 * 3600000)
  const key = () => d.toISOString().slice(0, 10)
  const day = key()
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
  return ['d' + day, 'w' + key(), 'all']
}
export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get('Origin')
    if (
      origin !== allowed &&
      !(env.LOCAL === 'yes' && origin === 'http://127.0.0.1:8093')
    )
      return new Response(null, { status: 403 })
    const headers = {
      'Access-Control-Allow-Origin': origin,
      'Cache-Control': 'no-store',
      Vary: 'Origin',
    }
    const send = (value, status = 200) =>
      Response.json(value, { status, headers })
    if (request.method !== 'POST') return send({}, 405)
    if (Number(request.headers.get('content-length') || 9999) > 600)
      return send({}, 413)
    const body = await request.json().catch(() => null)
    if (!body) return send({}, 400)
    const db = env.DB,
      now = Date.now()
    if (body.action === 'login') {
      const token = crypto.randomUUID() + crypto.randomUUID()
      const hash = await digest(token)
      const alias =
        ['星河', '月光', '晨雾', '薄荷', '橘子', '晚风', '海盐', '银河'][
          parseInt(hash[0], 16) % 8
        ] +
        ['水獭', '小熊', '松鼠', '鲸鱼', '海豚', '企鹅', '狐狸', '熊猫'][
          parseInt(hash[1], 16) % 8
        ] +
        '·' +
        hash.slice(2, 7).toUpperCase()
      await db
        .prepare('INSERT INTO players(credential,alias,created) VALUES (?,?,?)')
        .bind(hash, alias, now)
        .run()
      if (ctx && Math.random() < 0.02) ctx.waitUntil(this.cleanup(db, now))
      return send({ token })
    }
    const { token, game, action, score, scope = 2 } = body
    if (typeof token !== 'string' || token.length !== 72) return send({}, 401)
    const user = await db
      .prepare('SELECT id,alias FROM players WHERE credential=?')
      .bind(await digest(token))
      .first()
    if (!user) return send({}, 401)
    if (action === 'rename') {
      const alias =
        typeof body.alias === 'string' ? body.alias.normalize('NFC').trim() : ''
      if (
        !/^[\p{L}\p{N} ·_-]{1,12}$/u.test(alias) ||
        !/[\p{L}\p{N}]/u.test(alias)
      )
        return send({}, 400)
      if (alias !== user.alias)
        await db
          .prepare('UPDATE players SET alias=? WHERE id=?')
          .bind(alias, user.id)
          .run()
      return send({ alias })
    }
    if (!Number.isInteger(game) || !caps[game] || ![0, 1, 2].includes(scope))
      return send({}, 400)
    const keys = periods(now)
    if (action === 'submit') {
      if (!Number.isInteger(score) || score < 0 || score > caps[game])
        return send({}, 400)
      const ok = await db
        .prepare(
          'UPDATE players SET last_submit=? WHERE id=? AND last_submit<=?',
        )
        .bind(now, user.id, now - 700)
        .run()
      if (!ok.meta.changes) return send({}, 429)
      await db.batch(
        keys.map((key) =>
          db
            .prepare(
              `INSERT INTO results(game,period,player,score,achieved)
 VALUES(?,?,?,?,?) ON CONFLICT(game,period,player) DO UPDATE SET score=excluded.score,achieved=excluded.achieved
 WHERE excluded.score>results.score`,
            )
            .bind(game, key, user.id, score, now),
        ),
      )
    } else if (action !== 'read') return send({}, 400)
    const key = keys[scope]
    const [top, mine] = await db.batch([
      db
        .prepare(
          `SELECT p.alias,r.score,r.player=? AS mine FROM results r JOIN players p ON p.id=r.player
 WHERE game=? AND period=? ORDER BY score DESC, achieved, player LIMIT 50`,
        )
        .bind(user.id, game, key),
      db
        .prepare(
          `SELECT COUNT(*) AS total, SUM(score>self.best) AS ahead,SUM(score<self.best) AS behind,MAX(self.best) AS best
 FROM results CROSS JOIN (SELECT MAX(score) AS best FROM results WHERE game=? AND period=? AND player=?) AS self
 WHERE game=? AND period=?`,
        )
        .bind(game, key, user.id, game, key),
    ])
    const { total, ahead, behind, best } = mine.results[0]
    return send({
      alias: user.alias,
      total,
      best,
      rank: best == null ? null : 1 + ahead,
      percent: total > 1 ? Math.floor((100 * behind) / (total - 1)) : null,
      rows: top.results,
    })
  },
  async cleanup(db, now) {
    const [day, week] = periods(now)
    await db
      .prepare("DELETE FROM results WHERE period NOT IN ('all',?,?)")
      .bind(day, week)
      .run()
    await db
      .prepare(
        'DELETE FROM players WHERE created<? AND NOT EXISTS (SELECT 1 FROM results WHERE player=players.id)',
      )
      .bind(now - 30 * 86400000)
      .run()
  },
}
