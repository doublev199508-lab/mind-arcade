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
// Existing databases are upgraded on the first authenticated request.
const ready = new WeakSet()
async function ensureTables(db) {
  if (ready.has(db)) return
  await db
    .prepare(
      'CREATE TABLE IF NOT EXISTS avatars (player INTEGER PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE, image TEXT NOT NULL)',
    )
    .run()
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS challenges (
    code TEXT PRIMARY KEY, player INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
    game INTEGER NOT NULL, score INTEGER NOT NULL, UNIQUE(player,game,score))`,
    )
    .run()
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS duels (
 id INTEGER PRIMARY KEY,
 host INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
 guest INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
 target TEXT NOT NULL REFERENCES challenges(code) ON DELETE CASCADE,
 reply TEXT NOT NULL REFERENCES challenges(code) ON DELETE CASCADE,
 attempt TEXT NOT NULL,
 finished INTEGER NOT NULL,
 UNIQUE(guest,attempt),
 CHECK(host<>guest)
)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS duels_host ON duels(host,id DESC)`),
    db.prepare(
      `CREATE INDEX IF NOT EXISTS duels_guest ON duels(guest,id DESC)`,
    ),
  ])
  ready.add(db)
}
function validPortrait(value) {
  if (typeof value !== 'string') return false
  if (/^pixel-[0-5]$/.test(value)) return true
  if (
    value.length > 12000 ||
    !/^data:image\/jpeg;base64,[a-zA-Z0-9+/]+={0,2}$/.test(value)
  )
    return false
  let bytes
  try {
    bytes = atob(value.slice(23))
  } catch {
    return false
  }
  if (!bytes.startsWith('\xff\xd8') || !bytes.endsWith('\xff\xd9')) return false
  const word = (i) => bytes.charCodeAt(i) * 256 + bytes.charCodeAt(i + 1)
  let frame = false
  for (let i = 2; i + 4 < bytes.length; ) {
    if (bytes.charCodeAt(i) !== 255) return false
    const marker = bytes.charCodeAt(i + 1),
      size = word(i + 2)
    if (size < 2 || i + 2 + size > bytes.length) return false
    if (marker === 0xda) return frame
    if (marker === 0xc0 || marker === 0xc2) {
      if (frame || size < 8 || word(i + 5) !== 96 || word(i + 7) !== 96)
        return false
      frame = true
    } else if (![0xe0, 0xe2, 0xdb, 0xc4, 0xdd, 0xee].includes(marker))
      return false
    i += 2 + size
  }
  return false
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
    if (Number(request.headers.get('content-length') || 13000) > 12500)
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
    await ensureTables(db)
    const user = await db
      .prepare(
        'SELECT id,alias,a.image AS avatar FROM players LEFT JOIN avatars a ON a.player=players.id WHERE credential=?',
      )
      .bind(await digest(token))
      .first()
    if (!user) return send({}, 401)
    if (action === 'history') {
      const { direction, before = Number.MAX_SAFE_INTEGER } = body
      if (
        !['incoming', 'outgoing'].includes(direction) ||
        !Number.isSafeInteger(before) ||
        before <= 0
      )
        return send({}, 400)
      const incoming = direction === 'incoming'
      const mine = incoming ? 'target' : 'reply',
        theirs = incoming ? 'reply' : 'target'
      const rows = await db
        .prepare(
          `SELECT d.id,d.finished,m.game,m.score AS mine,
        r.score AS score,r.code AS code,p.alias,a.image AS avatar
        FROM duels d JOIN challenges m ON m.code=d.${mine}
        JOIN challenges r ON r.code=d.${theirs}
        JOIN players p ON p.id=r.player LEFT JOIN avatars a ON a.player=p.id
        WHERE d.${incoming ? 'host' : 'guest'}=? AND d.id<? ORDER BY d.id DESC LIMIT 11`,
        )
        .bind(user.id, before)
        .all()
      return send({
        me: { alias: user.alias, avatar: user.avatar },
        matches: rows.results.slice(0, 10),
        next: rows.results.length > 10 ? rows.results[9].id : null,
      })
    }
    if (action === 'duel') {
      if (
        typeof body.code !== 'string' ||
        !/^[A-Za-z0-9_-]{22}$/.test(body.code)
      )
        return send({}, 400)
      const rival = await db
        .prepare(
          `SELECT c.game,c.score,p.alias,a.image AS avatar
        FROM challenges c JOIN players p ON p.id=c.player LEFT JOIN avatars a ON a.player=p.id
        WHERE c.code=?`,
        )
        .bind(body.code)
        .first()
      if (!rival) return send({}, 404)
      return send({ rival, me: { alias: user.alias, avatar: user.avatar } })
    }
    if (action === 'avatar') {
      const { avatar } = body
      if (avatar === null) {
        await db
          .prepare('DELETE FROM avatars WHERE player=?')
          .bind(user.id)
          .run()
      } else {
        if (!validPortrait(avatar)) return send({}, 400)
        await db
          .prepare(
            'INSERT INTO avatars(player,image) VALUES (?,?) ON CONFLICT(player) DO UPDATE SET image=excluded.image',
          )
          .bind(user.id, avatar)
          .run()
      }
      return send({ saved: true })
    }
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
    let code
    if (action === 'submit') {
      if (!Number.isInteger(score) || score < 0 || score > caps[game])
        return send({}, 400)
      const records = []
      if (body.pk !== undefined) {
        const { pk, attempt } = body
        if (
          typeof pk !== 'string' ||
          !/^[A-Za-z0-9_-]{22}$/.test(pk) ||
          typeof attempt !== 'string' ||
          !/^[a-f0-9-]{36}$/.test(attempt)
        )
          return send({}, 400)
        const host = await db
          .prepare('SELECT player FROM challenges WHERE code=? AND game=?')
          .bind(pk, game)
          .first()
        if (!host) return send({}, 404)
        // Only completed rounds against another player belong in PK history.
        if (host.player !== user.id)
          records.push(
            db
              .prepare(
                `INSERT INTO duels(host,guest,target,reply,attempt,finished)
          SELECT ?,?,?,code,?,? FROM challenges WHERE player=? AND game=? AND score=?
          ON CONFLICT(guest,attempt) DO NOTHING`,
              )
              .bind(
                host.player,
                user.id,
                pk,
                attempt,
                now,
                user.id,
                game,
                score,
              ),
          )
      }
      const ok = await db
        .prepare(
          'UPDATE players SET last_submit=? WHERE id=? AND last_submit<=?',
        )
        .bind(now, user.id, now - 700)
        .run()
      if (!ok.meta.changes) return send({}, 429)
      // Preserve the submitted round independently of the player's personal best.
      const candidate = btoa(
        String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))),
      )
        .replaceAll('+', '-')
        .replaceAll('/', '_')
        .slice(0, 22)
      const saved = await db.batch([
        ...keys.map((key) =>
          db
            .prepare(
              `INSERT INTO results(game,period,player,score,achieved)
 VALUES(?,?,?,?,?) ON CONFLICT(game,period,player) DO UPDATE SET score=excluded.score,achieved=excluded.achieved
 WHERE excluded.score>results.score`,
            )
            .bind(game, key, user.id, score, now),
        ),
        db
          .prepare(
            'INSERT INTO challenges(code,player,game,score) VALUES(?,?,?,?) ON CONFLICT(player,game,score) DO NOTHING',
          )
          .bind(candidate, user.id, game, score),
        ...records,
        db
          .prepare(
            'SELECT code FROM challenges WHERE player=? AND game=? AND score=?',
          )
          .bind(user.id, game, score),
      ])
      code = saved.at(-1).results[0].code
    } else if (action !== 'read') return send({}, 400)
    const key = keys[scope]
    const [top, mine] = await db.batch([
      db
        .prepare(
          `SELECT p.alias,a.image AS avatar,r.score,r.player=? AS mine FROM results r JOIN players p ON p.id=r.player LEFT JOIN avatars a ON a.player=r.player
 WHERE game=? AND period=? ORDER BY score DESC, achieved, r.player LIMIT 50`,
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
      code,
      alias: user.alias,
      avatar: user.avatar,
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
