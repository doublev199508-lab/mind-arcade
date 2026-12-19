// Each game owns its moving objects. Time is the active page's clock.
function arcade({ i, s, box, bar, msg, button, show }) {
  const id = i - 15,
    timed = [0, 1, 4, 5].includes(id),
    lives = [0, 1, 2, 5, 7, 8].includes(id)
  const units = [
    '入瓶',
    '完整仁',
    '得分',
    '层数',
    '完美花',
    '钓获',
    '连锁',
    '最长串',
    '连切',
    '层数',
  ]
  const actions = [
    '拖动珠子入瓶',
    '按住蓄力',
    '拖动准星投圈',
    '放下纸杯',
    '点击水面',
    '提竿',
    '点击摆牌',
    '穿珠',
    '切糖',
    '松开吊钩',
  ]
  const mint = '#57f4c4',
    gold = '#ffd37f',
    red = '#ff8774',
    blue = '#70bdff',
    white = '#f4fbff',
    dark = '#102039'
  const colors = [mint, red, blue, gold],
    { sin, cos, abs, PI, hypot } = Math,
    TAU = PI * 2
  const clamp = (x, l = 0, h = 1) => Math.max(l, Math.min(x, h)),
    rare = () => rnd(100) < 2
  show('<canvas class="board" width="1200" height="640"></canvas>')
  box.closest('section').classList.add('arcade')
  const el = box.firstChild,
    c = el.getContext('2d')
  c.scale(2, 2)
  el.ariaLabel = names[i]
  el.oncontextmenu = (e) => e.preventDefault()
  const action = button('开始挑战', () => {}, 'primary')
  let playing = false,
    ended = false,
    t = 0,
    begin = 0,
    points = 0,
    count = 0,
    chain = 0,
    miss = 0,
    until = 0,
    reason = '',
    best = 0,
    active = null
  const key = 'arcade-record-' + id
  try {
    best = Number(localStorage.getItem(key)) || 0
  } catch {}
  function path(fill, stroke, width = 2) {
    if (fill) {
      c.fillStyle = fill
      c.fill()
    }
    if (stroke) {
      c.lineWidth = width
      c.strokeStyle = stroke
      c.stroke()
    }
  }
  function oval(x, y, r, h, col, stroke, w) {
    c.beginPath()
    c.ellipse(x, y, r, h, 0, 0, TAU)
    path(col, stroke, w)
  }
  function rect(x, y, w, h, col, r = 0, stroke) {
    c.beginPath()
    c.roundRect(x, y, w, h, r)
    path(col, stroke)
  }
  function line(x, y, a, b, col, w = 3) {
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(a, b)
    path(null, col, w)
  }
  function poly(a, col, stroke) {
    c.beginPath()
    a.forEach(([x, y]) => c.lineTo(x, y))
    c.closePath()
    path(col, stroke)
  }
  function text(v, x, y, col = white, size = 22) {
    c.fillStyle = col
    c.textAlign = 'center'
    c.font = 'bold ' + size + 'px "PingFang SC","Microsoft YaHei",sans-serif'
    c.fillText(v, x, y)
  }
  function ball(x, y, r, col, glow = false) {
    let grad = c.createRadialGradient(x - r * 0.35, y - r * 0.45, 1, x, y, r)
    grad.addColorStop(0, white)
    grad.addColorStop(0.32, col)
    grad.addColorStop(1, '#214367')
    c.save()
    if (glow) {
      c.shadowBlur = 26
      c.shadowColor = col
    }
    oval(x, y, r, r, grad, col)
    oval(x - r * 0.3, y - r * 0.42, r * 0.2, r * 0.12, white)
    c.restore()
  }
  function hint(v, ok = true, d = 850) {
    msg.textContent = v
    msg.style.color = ok ? mint : red
    until = t + d
  }
  function done(v) {
    if (ended) return
    playing = false
    ended = true
    reason = v
    active = null
    action.disabled = false
    action.textContent = '再来一局'
    if (count > best) {
      best = count
      try {
        localStorage.setItem(key, best)
      } catch {}
    }
    hint('本局' + units[id] + ' ' + count + '　·　最佳 ' + best, true, Infinity)
    ranking.submit(i, count, s)
    tone(220, 0.45)
  }
  function win(n = 1, p = n) {
    chain += n
    count = [7, 8].includes(id) ? Math.max(count, chain) : count + n
    points += p
    tone(560 + Math.min(chain, 10) * 30, 0.13)
    tone(990, 0.14, 0, 0.07, 0.04)
  }
  function fail(v) {
    chain = 0
    miss++
    tone(165, 0.25)
    hint(v, false)
    if (miss >= 3) done(v + ' · 失误三次')
  }
  function status() {
    let labels = [[units[id], count]]
    if (timed)
      labels.push(['剩余', Math.max(0, Math.ceil((60000 - t) / 1000)) + 's'])
    if (lives) labels.push(['失误', miss + '/3'])
    if ([3, 4, 5, 7, 8, 9].includes(id)) labels.push(['积分', points])
    let html = labels
      .map(([l, v]) => '<span>' + l + '<b>' + v + '</b></span>')
      .join('')
    if (html !== bar.dataset.last) {
      bar.dataset.last = html
      bar.innerHTML = html
      button(icon.RotateCcw, () => init(i), '', bar).title = '重置'
    }
  }
  bar.dataset.last = ''
  const game = [
    marbles,
    seeds,
    rings,
    () => tower(true),
    ink,
    fish,
    domino,
    thread,
    candy,
    () => tower(false),
  ][id]()
  function frame() {
    if (playing) t = s.time - begin
    if (timed && t >= 60000) done('时间到')
    c.clearRect(0, 0, 600, 320)
    c.lineCap = 'round'
    for (let j = 0; j < 600; j += 25)
      for (let y = 0; y < 320; y += 25) oval(j, y, 1, 1, '#34506a')
    if (!ended) game.draw()
    status()
    if (ended) {
      rect(0, 0, 600, 320, '#051123d9')
      text(reason, 300, 125, gold, 30)
      text(units[id] + ' ' + count + '   /   最佳 ' + best, 300, 192, white, 34)
      s.tick = null
    } else if (t >= until) {
      msg.textContent = playing
        ? game.tip()
        : (timed ? '限时 60 秒' : '自由挑战') + '　·　最佳 ' + best
      msg.style.color = mint
    }
  }
  function start() {
    unlock()
    if (ended) {
      init(i)
      states[i].play()
      return
    }
    playing = true
    begin = s.time
    action.disabled = [0, 2, 4, 6].includes(id)
    action.textContent = actions[id]
    s.tick = frame
    frame()
  }
  s.play = start
  let suppress = false
  action.onclick = (e) => {
    if (suppress && e.detail) {
      suppress = false
      return
    }
    if (!playing) start()
    else if (e.detail === 0) {
      game.down?.(300, 160)
      game.up?.(300, 160)
    }
  }
  s.leave = () => {
    active = null
    game.cancel?.()
  }
  if ([0, 2].includes(id)) el.style.touchAction = 'none'
  function coords(e, b) {
    let r = el.getBoundingClientRect()
    return b === el
      ? [
          ((e.clientX - r.left) * 600) / r.width,
          ((e.clientY - r.top) * 320) / r.height,
        ]
      : [300, 160]
  }
  for (let b of [el, action]) {
    b.onpointerdown = (e) => {
      if (b === action) suppress = playing
      if (!playing || active !== null || current !== i || e.button !== 0) return
      if (b === action && action.disabled) return
      active = e.pointerId
      b.setPointerCapture(active)
      game.down?.(...coords(e, b))
    }
    b.onpointermove = (e) => {
      if (active === e.pointerId) game.move?.(...coords(e, b))
    }
    b.onpointercancel = () => {
      active = null
      game.cancel?.()
    }
    b.onpointerup = (e) => {
      if (active !== e.pointerId) return
      active = null
      if (playing && current === i) game.up?.(...coords(e, b))
    }
  }
  frame()
  function marbles() {
    let balls = [],
      held,
      grab,
      drop
    const types = ['普通珠', '大圆珠', '迷你珠', '夜光珠', '跳珠']
    for (let j = 0; j < 18; j++) balls.push(make(j))
    function make(j) {
      let k = rare() ? 4 : rnd(4)
      return {
        x: 67 + (j % 6) * 39 + (j % 2) * 2,
        y: 147 + Math.floor(j / 6) * 38,
        k,
        r: [17, 21, 12, 17, 16][k],
        col: colors[k % 4],
      }
    }
    const radius = () => [65, 44, 32][Math.min(2, Math.floor(count / 5))]
    function move(x, y) {
      if (held) {
        held.x = x
        held.y = y - 30
      }
    }
    function jump() {
      return held?.k === 4 ? 25 * sin(PI * clamp((t - grab) / 520)) : 0
    }
    return {
      tip: () =>
        ['广口瓶', '细口瓶', '窄口瓶'][Math.min(2, Math.floor(count / 5))] +
        ' · ' +
        (held ? types[held.k] : '每入瓶 5 颗缩小瓶口'),
      down(x, y) {
        if (drop) return
        held = balls
          .slice()
          .reverse()
          .find((b) => hypot(b.x - x, b.y - y) < b.r + 10)
        grab = t
        move(x, y)
      },
      move,
      cancel() {
        if (held) {
          Object.assign(held, make(balls.indexOf(held)))
          held = null
        }
      },
      up(x, y) {
        if (!held) return
        move(x, y)
        held.y -= jump()
        drop = {
          b: held,
          start: t,
          y: held.y,
          ok: abs(x - 456) + held.r <= radius() && held.y <= 145,
        }
        held = null
      },
      draw() {
        let r = radius()
        oval(165, 228, 140, 56, '#265571', blue)
        oval(165, 186, 141, 73, '#143451', blue, 5)
        poly(
          [
            [456 - r, 124],
            [456 + r, 124],
            [456 + r, 161],
            [535, 188],
            [535, 272],
            [377, 272],
            [377, 188],
            [456 - r, 161],
          ],
          '#204652',
          mint,
        )
        oval(456, 124, r, 12, dark, mint, 5)
        line(391, 198, 391, 255, '#85ffdb77', 7)
        for (let j = 0; j < Math.min(count, 12); j++)
          ball(
            411 + (j % 4) * 30,
            255 - Math.floor(j / 4) * 28,
            13,
            colors[j % 4],
          )
        for (let b of balls)
          if (b !== held && b !== drop?.b) ball(b.x, b.y, b.r, b.col, b.k === 3)
        let b = held || (!drop && balls[2])
        if (b) {
          let y = b.y - jump()
          for (let a of [-1, 1])
            line(b.x + a * b.r, y, b.x + 68 + a * 36, y - 145, gold, 7)
          ball(b.x, y, b.r, b.col, b.k === 3)
        }
        if (drop) {
          let u = clamp((t - drop.start) / 350),
            d = drop.b
          ball(
            d.x,
            drop.y + ((drop.ok ? 245 : 350) - drop.y) * u * u,
            d.r,
            d.col,
          )
          if (u === 1) {
            balls[balls.indexOf(d)] = make(balls.indexOf(d))
            if (drop.ok) {
              win()
              hint('入瓶 +1')
            } else fail('掉落了')
            drop = null
          }
        }
      },
    }
  }
  function seeds() {
    let next = () => (rare() ? 4 : rnd(4)),
      queue = [0, next(), next(), next(), next()],
      press = null,
      open = false
    const power = () =>
        press === null ? 0 : abs((((t - press) / 900 + 1) % 2) - 1),
      target = () => [0.6, 0.72, 0.4, 0.54, 0.62][queue[0]]
    function advance() {
      queue.shift()
      queue.push(next())
      open = false
      press = null
      action.textContent = actions[id]
    }
    return {
      tip: () =>
        open
          ? '点击取出完整的仁'
          : ['葵花籽', '南瓜籽', '西瓜子', '双仁瓜子', '葵花籽'][queue[0]] +
            ' · 绿区松手',
      down() {
        if (open) {
          win(queue[0] === 3 ? 2 : 1)
          hint(queue[0] === 3 ? '双仁 +2' : '完整仁 +1')
          advance()
        } else press = t
      },
      cancel() {
        press = null
      },
      up() {
        if (press === null) return
        let d = power() - target()
        press = null
        tone(0, 0.1, 0, 0, 0.22)
        if (d > 0.13) {
          advance()
          fail('力气太大，碎了')
        } else if (d < -0.13) hint('再用力一点', false)
        else if (queue[0] === 4) {
          advance()
          hint('空壳，再来一颗')
        } else {
          open = true
          action.textContent = '取出果仁'
        }
      },
      draw() {
        queue.forEach((k, j) => {
          let x = 84 + j * 110,
            y = 138,
            w = [31, 39, 43, 34, 31][k],
            col = ['#29384c', '#fce2a4', '#10111a', '#694a37', '#29384c'][k]
          if (!j) rect(x - 52, 44, 104, 182, '#123b41', 20, mint)
          for (let a of [-1, 1]) {
            let dx = x + (!j && open ? a * 30 : 0)
            c.beginPath()
            c.moveTo(dx, y - 66)
            c.bezierCurveTo(
              dx + a * w * 1.6,
              y - 5,
              dx + a * w,
              y + 61,
              dx,
              y + 61,
            )
            path(col, '#ccbb95', 3)
            line(dx + a * 6, y - 35, dx + a * 11, y + 39, '#ffe4ae88', 3)
          }
          if (!j && open)
            for (let a of k === 3 ? [-1, 1] : [0])
              oval(x + a * 13, y, 12, 41, '#ffdf93', white)
        })
        rect(55, 264, 490, 14, '#37516b', 7)
        rect(55 + 490 * (target() - 0.13), 264, 127, 14, mint, 6)
        oval(55 + 490 * power(), 271, 12, 12, white)
      },
    }
  }
  function rings() {
    let x = 300,
      y = 250,
      aim = false,
      shot = null,
      k = 0
    let posts = [
      { x: 300, y: 86 },
      { x: 145, y: 161 },
      { x: 450, y: 223 },
    ]
    function setup() {
      k = rnd(3)
      posts.forEach((p) => (p.swing = rare()))
    }
    const px = (p) => p.x + (p.swing ? sin(t / 400) * 38 : 0),
      radius = () => [38, 54, 28][k]
    function move(a, b) {
      if (aim) {
        x = clamp(a, 30, 570)
        y = clamp(b, 40, 270)
      }
    }
    return {
      tip: () => ['普通圈 ×1', '大圈 ×0.5', '小圈 ×1.5'][k] + ' · 摆动柱双倍',
      down(a, b) {
        if (!shot) {
          aim = true
          move(a, b)
        }
      },
      move,
      cancel() {
        aim = false
      },
      up(a, b) {
        if (aim) {
          move(a, b)
          aim = false
          shot = { start: t, x, y }
        }
      },
      draw() {
        posts.forEach((p, j) => {
          let a = px(p),
            b = p.y,
            col = colors[j]
          oval(a, b, 64, 27, col + '30', col)
          rect(a - 9, b - 50, 18, 52, col, 7)
          oval(a, b - 47, 9, 5, white)
          text((3 - j) * 10 + (p.swing ? ' ×2' : ''), a, b + 52, col)
        })
        let u = shot ? clamp((t - shot.start) / 650) : 1
        let a = shot ? 300 + (x - 300) * u : aim ? x : 300,
          b = shot ? 290 + (y - 290) * u - 112 * sin(PI * u) : aim ? y : 289
        if (aim || shot) {
          line(x - 13, y, x + 13, y, white)
          line(x, y - 13, x, y + 13, white)
        }
        oval(a, b, radius(), radius() * 0.56, null, gold, 7)
        if (shot && u === 1) {
          let j = posts.findIndex(
            (p) => hypot(px(p) - x, (p.y - y) * 1.6) < radius() - 8,
          )
          if (j < 0) fail('套空了')
          else {
            let v = (3 - j) * [10, 5, 15][k] * (posts[j].swing ? 2 : 1)
            win(v)
            hint('套中 +' + v)
          }
          shot = null
          setup()
        }
      },
    }
  }
  function tower(cup) {
    const labels = cup
      ? ['普通纸杯', '彩色杯', '加厚杯', '超薄杯', '防滑杯']
      : ['正方体', '长方体', '圆柱块', '异形块', '配重块']
    let stack = [],
      k = 0,
      fall = null,
      tilt = 0,
      collapse = null
    const width = () => (cup ? 102 : [60, 104, 74, 86, 88][k]),
      top = () => stack.at(-1) || { x: 300, w: 148 }
    const pos = () =>
      300 +
      sin(t / (cup ? 560 : 660) + count * 1.8) * (cup ? 177 : 200) +
      (cup && k === 3 ? sin(t / 98) * 14 : 0)
    function drawItem(x, y, w, k, n) {
      let col = k === 4 ? gold : cup && k === 0 ? white : colors[n % 4]
      if (cup) {
        poly(
          [
            [x - w / 2, y],
            [x + w / 2, y],
            [x + w * 0.38, y + 51],
            [x - w * 0.38, y + 51],
          ],
          col,
          '#38506a',
        )
        rect(x - w / 2 - 3, y - 4, w + 6, k === 2 ? 10 : 6, white, 3)
        line(
          x - w * 0.38,
          y + 30,
          x + w * 0.38,
          y + 30,
          k === 1 ? gold : '#4298a8',
          8,
        )
      } else {
        if (k === 3)
          poly(
            [
              [x - w / 2, y + 50],
              [x - w / 2, y],
              [x + 8, y],
              [x + 8, y + 22],
              [x + w / 2, y + 22],
              [x + w / 2, y + 50],
            ],
            col,
          )
        else {
          rect(x - w / 2, y, w, 50, col, 4)
          if (k === 2) oval(x, y, w / 2, 8, white)
        }
        line(x - w / 2 + 6, y + 43, x + w / 2 - 6, y + 43, '#10203955', 5)
      }
    }
    return {
      tip: () =>
        labels[k] + ' · ' + (cup ? '正中落杯得 3 分' : '重心偏离会倒塌'),
      down() {
        if (!fall && collapse === null) fall = { start: t, x: pos() }
      },
      draw() {
        let step = cup ? 27 : 51,
          limit = cup ? 6 : 3,
          y = 260 - Math.min(limit, stack.length) * step
        if (collapse !== null) {
          let u = clamp((t - collapse) / 650)
          c.save()
          c.translate(300, 300)
          c.rotate(u * u * 1.4)
          c.translate(-300, -300)
          if (u === 1) done('塔倒了')
        }
        rect(214, 310, 172, 10, '#51708a', 5)
        c.setLineDash([4, 9])
        line(top().x, 90, top().x, y - 5, '#57f4c477', 2)
        c.setLineDash([])
        stack
          .slice(-limit)
          .forEach((a, j, z) =>
            drawItem(a.x, y + (z.length - j) * step, a.w, a.k, a.n),
          )
        let x = fall ? fall.x : pos(),
          u = fall ? clamp((t - fall.start) / 310) : 0
        if (!cup && !fall) {
          line(300, -90, x, 35, gold, 4)
          oval(x, 35, 8, 8, null, gold, 4)
        }
        if (collapse !== null) {
          c.restore()
          return
        }
        drawItem(x, 36 + (y - 36) * u * u, width(), k, count)
        if (u === 1) {
          let d = x - top().x
          if (k === 4) {
            x = top().x
            d = 0
            tilt = 0
          }
          tilt = tilt * 0.72 + d
          let bad =
            abs(d) >
              Math.min(width(), top().w) *
                (cup ? [0.34, 0.34, 0.46, 0.27, 0.5][k] : 0.51) ||
            abs(tilt) > (cup ? 47 : 50)
          stack.push({ x, w: width(), k, n: count })
          fall = null
          if (bad) {
            collapse = t
            return
          }
          let p = abs(d) < 9 ? 3 : abs(d) < 20 ? 2 : 1
          win(1, p)
          hint((p === 3 ? '正中！' : '稳住了') + ' +' + p)
          k = rare() ? 4 : rnd(4)
        }
      },
    }
  }
  function ink() {
    let x = 300,
      y = 165,
      k = 0,
      twin = false,
      flowers = [],
      last = -1000
    const palette = ['#173243', '#b83648', '#2366ac', '#db9a21'],
      phase = () => abs(sin(t / 505))
    return {
      tip: () => ['黑墨', '红墨', '蓝墨', '金墨'][k] + ' · 光环变绿时点圆心',
      down(a, b) {
        if (t - last < 550) return
        let quality = clamp(1 - hypot(a - x, b - y) / 110 - phase() * 0.48),
          p = Math.round(quality * 100),
          n = twin ? 2 : 1
        last = t
        flowers.push({ x: a, y: b, start: t, col: palette[k], quality, n })
        if (quality >= 0.68) win(n, p * n)
        else {
          points += p * n
          tone(330)
        }
        hint(
          (twin ? '双生花 · ' : '') +
            (quality >= 0.68 ? '完美开花' : '圆度 ' + p + '%') +
            ' +' +
            p * n,
          quality >= 0.68,
        )
        x = 105 + rnd(390)
        y = 85 + rnd(150)
        k = rnd(4)
        twin = rare()
      },
      draw() {
        rect(0, 0, 600, 320, '#bcdedb')
        for (let f of flowers) {
          if (t - f.start < 160) {
            oval(f.x, f.y - 60 + 60 * ((t - f.start) / 160) ** 2, 7, 11, f.col)
            continue
          }
          let u = clamp((t - f.start - 160) / 1600)
          c.save()
          c.globalAlpha = 1 - clamp((t - f.start - 1600) / 3000)
          for (let offset of f.n === 2 ? [-46, 46] : [0]) {
            for (let j = 0; j < 14; j++) {
              let a = (TAU * j) / 14,
                r = (1 - (1 - u) ** 4) * 52 * (1 + (1 - f.quality) * sin(j * 5))
              c.save()
              c.translate(f.x + offset, f.y)
              c.rotate(a + u * 0.3)
              oval(r * 0.69, 0, r * 0.66, r * 0.29, f.col + '78', f.col + 'aa')
              if (f.col === palette[3]) oval(r * 1.45, 0, 3, 3, white)
              c.restore()
            }
            oval(f.x + offset, f.y, 12, 12, f.col)
          }
          c.restore()
        }
        flowers = flowers.filter((f) => t - f.start < 4600)
        let r = 23 + phase() * 48
        oval(x, y, r, r, null, phase() < 0.32 ? '#007356' : '#467888', 4)
        oval(x, y, 21, 21, null, '#426c70')
        line(x, y - 74, x, y - 30, '#465763', 12)
        line(x, y - 56, x, y - 29, palette[k], 7)
        oval(x, y, 8, 10, palette[k])
      },
    }
  }
  function fish() {
    const labels = ['小鲫鱼', '麦穗鱼', '大鲤鱼', '小虾米', '小螃蟹']
    let k = 0,
      bite = 1800,
      reel = false,
      caught = -5000,
      kind
    const window = () => [740, 560, 810, 360, 660][k]
    function reset() {
      k = rare() ? 4 : rnd(4)
      reel = false
      bite = t + 1350 + rnd(2100)
    }
    return {
      tip: () =>
        reel ? '大鲤鱼！再沉一次时提竿' : labels[k] + ' · 等红色漂尖完全入水',
      down() {
        if (t - caught < 700) return
        if (t < bite || t > bite + window()) {
          fail('提空了')
          reset()
          return
        }
        if (k === 2 && !reel) {
          reel = true
          bite = t + 980
          hint('先溜鱼，等再次下沉')
          return
        }
        kind = k
        caught = t
        win(1, k === 4 ? 3 : 1)
        hint('钓到' + labels[k] + (k === 4 ? ' +3' : ' +1'))
        reset()
      },
      draw() {
        if (t > bite + window()) bite = t + 1150 + rnd(1700)
        let sun = gold
        oval(450, 81, 47, 47, sun)
        poly(
          [
            [0, 89],
            [86, 42],
            [230, 129],
            [380, 83],
            [520, 118],
            [600, 56],
            [600, 180],
            [0, 180],
          ],
          '#21515c',
        )
        rect(0, 148, 600, 172, '#176078')
        for (let j = 0; j < 40; j++)
          line(
            (j * 87) % 580,
            152 + j * 4,
            ((j * 87) % 580) + 22 + 12 * sin(t / 560 + j),
            152 + j * 4,
            '#82dbdb66',
            3,
          )
        let y = t >= bite ? 220 : 141 + sin(t / 245) * 7 + sin(t / 102) * 3
        line(10, 0, 300, y - 54, '#b1d8cf', 1.6)
        rect(294, y - 56, 12, 78, red, 6)
        rect(294, y - 36, 12, 14, white)
        oval(300, y, 19, 27, gold)
        rect(0, 149, 600, 171, '#166380bb')
        oval(300, 150, 45 + sin(t / 220) * 10, 10, null, '#a9f0df')
        if (t - caught < 700) {
          let u = (t - caught) / 700,
            x = kind === 4 ? 80 + 450 * u : 300,
            y = 150 - 100 * sin(PI * u)
          if (kind === 4) {
            for (let a of [-1, 1])
              for (let j = 0; j < 4; j++)
                line(x, y, x + a * 46, y - 23 + j * 17, red, 5)
          } else
            poly(
              [
                [x - 24, y],
                [x - 56, y - 21],
                [x - 56, y + 21],
              ],
              gold,
            )
          oval(x, y, kind === 3 ? 18 : 34, 21, kind === 4 ? red : gold)
          oval(x + 12, y - 6, 4, 4, dark)
        }
      },
    }
  }
  function domino() {
    let tiles = [],
      turn = false,
      start = null,
      stop = 0,
      k = 0
    const target = (j) => [
      62 + 67 * j,
      turn && j > 3 ? 236 - 35 * (j - 3) : 236,
    ]
    function push() {
      start = t
      stop = tiles.length
      for (let j = 1; j < tiles.length; j++) {
        let a = tiles[j - 1],
          b = tiles[j],
          dy = target(j)[1] - target(j - 1)[1]
        if (abs(b.x - a.x - 67) > 24 || abs(b.y - a.y - dy) > 26) {
          stop = j
          break
        }
      }
    }
    return {
      tip: () =>
        tiles.length === 8
          ? '点击推倒，看看能否全连锁'
          : tiles.length +
            1 +
            '/8 · ' +
            ['木质牌', '塑料牌', '彩色牌', '夜光牌', '转向牌'][k],
      down(x, y) {
        if (start !== null) return
        if (tiles.length === 8) {
          push()
          return
        }
        let [a, b] = target(tiles.length)
        if (hypot(a - x, b - y) > 49) {
          hint('点亮圈中心摆牌', false)
          return
        }
        tiles.push({ x, y, k })
        tone(380, 0.09)
        if (k === 4) turn = true
        k = tiles.length === 3 && rare() ? 4 : rnd(4)
        if (tiles.length === 8) {
          action.textContent = '推倒'
          action.disabled = false
        }
      },
      draw() {
        if (tiles.length < 8) {
          for (let j = 1; j < 8; j++) {
            let [x, y] = target(j),
              [a, b] = target(j - 1)
            c.setLineDash([5, 6])
            line(a + 24, b, x - 24, y, '#6190ab', 2)
            c.setLineDash([])
          }
          let [x, y] = target(tiles.length)
          rect(x - 13, y - 89, 26, 80, '#57f4c42a', 4, mint)
          line(x - 10, y - 48, x + 10, y - 48, mint)
        }
        if (tiles.length < 8)
          for (let j = tiles.length; j < 8; j++) {
            let [x, y] = target(j)
            oval(
              x,
              y,
              23,
              14,
              '#214256',
              j === tiles.length ? mint : '#456883',
              3,
            )
            text(j + 1, x, y + 7, j === tiles.length ? mint : blue, 18)
          }
        tiles.forEach(({ x, y, k }, j) => {
          let u =
            start !== null && j < stop ? clamp((t - start - j * 145) / 240) : 0
          if (u > 0 && u < 1 && !tiles[j].played) {
            tone(460 + j * 54, 0.14)
            tiles[j].played = true
          }
          c.save()
          c.translate(x, y)
          c.rotate(u * (turn && j >= 3 ? 1.1 : 1.49))
          if (k === 3) {
            c.shadowBlur = 20
            c.shadowColor = mint
          }
          rect(
            -13,
            -89,
            26,
            90,
            [gold, white, colors[j % 4], mint, red][k],
            4,
            dark,
          )
          line(-10, -44, 10, -44, dark, 2)
          for (let h of [-68, -23]) oval(0, h, 4, 4, dark)
          c.restore()
        })
        if (start !== null && t - start > stop * 145 + 420) {
          if (stop < 8) {
            done('连锁中断')
            return
          }
          win()
          hint('全连锁 +1')
          tiles = []
          turn = false
          start = null
          action.disabled = true
          action.textContent = actions[id]
        }
      },
    }
  }
  function thread() {
    let k = 0,
      begin = 0,
      strand = [],
      spin = -999
    const pos = () => [
      530 - 450 * clamp((t - begin) / 2150),
      160 + 52 * sin((t - begin) / 365),
    ]
    function reset() {
      begin = t
      k = rare() ? 4 : rnd(4)
    }
    function bead(x, y, j, spin = 0) {
      let r = j === 3 ? 22 : 34
      ball(x, y, r, ['#dc935d', blue, mint, red, gold][j], j === 4)
      let h = [12, 12, 19, 8, 14][j]
      oval(x, y, h, h, dark, white)
      oval(x + cos(spin) * r * 0.77, y + sin(spin) * r * 0.77, 3, 3, white)
    }
    return {
      tip: () =>
        ['木珠', '玻璃珠', '大孔珠', '迷你细孔珠', '转运珠'][k] +
        ' · 当前连续 ' +
        chain,
      down() {
        let [x, y] = pos()
        if (hypot(x - 290, y - 160) < [19, 19, 27, 13, 21][k]) {
          win(1, k === 4 ? 2 : 1)
          strand.push(k)
          if (k === 4) spin = t
          hint(k === 4 ? '转运珠 +2' : '穿入 +1')
        } else {
          fail('穿歪了')
          strand = []
        }
        reset()
      },
      draw() {
        if (t - begin > 2150) reset()
        let [x, y] = pos()
        line(0, 160, 290, 160, gold, 4)
        strand
          .slice(-4)
          .reverse()
          .forEach((v, j) =>
            bead(
              213 - j * 68,
              160,
              v,
              j === 0 ? clamp((t - spin) / 600) * TAU : 0,
            ),
          )
        bead(x, y, k)
        line(255, 160, 290, 160, white, 3)
        oval(290, 160, 5, 5, gold)
      },
    }
  }
  function candy() {
    let k = 0,
      cut = -900,
      old = 0,
      sliver = 0
    const blade = () => 378 + 47 * sin((t - cut - 500) / 426)
    return {
      tip: () =>
        ['水果糖', '奶糖', '硬糖', '夹心糖', '糖纸'][k] +
        ' · 当前连续 ' +
        chain,
      down() {
        if (t - cut < 520) return
        sliver = blade()
        old = k
        cut = t
        k = rare() ? 4 : rnd(4)
        let d = abs(sliver - 395)
        tone(0, 0.115, 0, 0, 0.2)
        if (d < 12) {
          let p = Math.round(100 - d * 3)
          win(1, p)
          hint('完美薄片 +' + p)
        } else if (sliver > 410) {
          fail('糖片碎了')
        } else {
          points += 10
          chain = 0
          hint('太厚了 +10', false)
        }
      },
      draw() {
        let u = clamp((t - cut) / 510),
          x = u < 1 ? sliver : blade(),
          col = [red, white, blue, gold, mint][u < 1 ? old : k]
        rect(46, 245, 500, 19, '#734d40', 8)
        rect(86, 125, 337, 118, col, 14)
        c.save()
        c.beginPath()
        c.rect(86, 125, 337, 118)
        c.clip()
        for (let j = -3; j < 11; j++)
          line(
            50 + j * 53 + ((t / 15) % 53),
            120,
            107 + j * 53 + ((t / 15) % 53),
            '#ffffff80',
            17,
          )
        c.restore()
        oval(423, 184, 24, 59, col, white)
        if ((u < 1 ? old : k) === 3) oval(423, 184, 12, 34, red)
        rect(383, 94, 24, 161, '#44ff9980', 4, mint)
        let y = 18 + 125 * sin(u * PI)
        poly(
          [
            [x - 45, y],
            [x + 6, y],
            [x + 6, y + 86],
            [x - 45, y + 52],
          ],
          '#c7e0e6',
          white,
        )
        rect(x - 15, y - 17, 21, 40, dark, 6, blue)
        line(x + 5, 100, x + 5, 250, white, 2)
        if (u < 1) {
          oval(425 + 115 * u, 184 + 86 * u * u, 13, 48, col, white)
          if (old >= 3 || sliver > 410)
            for (let j = 0; j < 16; j++)
              rect(
                428 + u * 140 * cos(j),
                174 + u * 110 * sin(j) + 70 * u * u,
                9,
                9,
                old === 3 ? red : colors[j % 4],
                3,
              )
        }
      },
    }
  }
}
