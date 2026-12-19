const challenge = (() => {
  const dialog = document.querySelector('#shareDialog')
  const poster = document.querySelector('#poster')
  const hint = document.querySelector('#shareHint')
  const actions = document.querySelector('#shareActions')
  const native = document.querySelector('#nativeShare')
  const mint = '#69f7ce',
    gold = '#ffda89',
    white = '#fff9ea',
    muted = '#abc5df'
  let generation = 0
  function drawQR(c, code) {
    if (!/^[A-Za-z0-9_-]{22}$/.test(code)) throw Error('Missing challenge')
    const url = 'https://doublev199508-lab.github.io/mind-arcade/?pk=' + code
    const { size, data } = challengeQR.create(url, {
      errorCorrectionLevel: 'Q',
    }).modules
    const step = Math.floor(339 / (size + 8)),
      left = 680 - 2 * Math.round((size * step) / 4),
      top = 1000 - 2 * Math.round((size * step) / 4)
    c.fillStyle = '#fff'
    c.fillRect(511, 831, 338, 338)
    c.fillStyle = '#071126'
    data.forEach((v, j) => {
      if (v)
        c.fillRect(
          left + (j % size) * step,
          top + Math.floor(j / size) * step,
          step,
          step,
        )
    })
  }
  async function draw(game, score, data) {
    const canvas = document.createElement('canvas')
    canvas.width = 900
    canvas.height = 1200
    const c = canvas.getContext('2d')
    function text(
      value,
      x,
      y,
      size,
      color = white,
      align = 'center',
      width = 800,
    ) {
      c.fillStyle = color
      c.textAlign = align
      c.font = 'bold ' + size + 'px "PingFang SC","Microsoft YaHei",sans-serif'
      c.fillText(String(value), x, y, width)
    }
    function box(x, y, w, h, color, r = 0) {
      c.fillStyle = color
      c.beginPath()
      c.roundRect(x, y, w, h, r)
      c.fill()
    }
    const bg = c.createLinearGradient(0, 0, 0, 1200)
    bg.addColorStop(0, '#080f23')
    bg.addColorStop(0.66, '#173a56')
    bg.addColorStop(1, '#092036')
    box(0, 0, 900, 1200, bg)
    for (let j = 1; j < 260; j++) {
      const x = (j * 473) % 900,
        y = (j * j * 91) % 1153
      box(x, y, 4, 4, '#9edbff70')
      if (j % 13 === 0) {
        box(x - 6, y, 16, 4, mint)
        box(x, y - 6, 4, 16, mint)
      }
    }
    c.save()
    c.scale(5, 5)
    sprite(c, 12, 12, alien, mint)
    c.restore()
    text('脑洞街机', 146, 100, 40, white, 'left')
    text('好友挑战  /  ' + num(game + 1), 836, 98, 30, mint, 'right')
    for (let x = -12; x <= 12; x++)
      for (let y = -12; y <= 12; y++) {
        if (x * x + y * y <= 144 && (x - 5) ** 2 + (y + 5) ** 2 > 122)
          box(790 + 5 * x, 215 + 5 * y, 5, 5, gold)
      }
    for (let k = 0; k < 3; k++)
      for (let x = 0; x < 900; x += 9) {
        const y =
          9 *
          Math.floor(
            (296 +
              55 * k +
              Math.sin(x / 63 + k * 3) * 29 +
              Math.sin(x / 29) * 8) /
              9,
          )
        box(x, y, 9, 1200 - y, ['#225273', '#153450', '#0c1e36'][k])
      }
    text(names[game], 450, 261, 86, white, 'center', 515)
    box(52, 337, 796, 462, '#41637c', 30)
    box(55, 340, 790, 456, '#0b192c', 28)
    const face = portraits.face(data.avatar, data.alias)
    const x = 450,
      y = 356
    const circle = (r, color) => {
      c.beginPath()
      c.arc(x, y, r, 0, Math.PI * 2)
      c.fillStyle = color
      c.fill()
    }
    circle(69, '#0b192c')
    circle(63, mint)
    circle(58, face.style.background)
    c.save()
    c.clip()
    let image = face.firstChild
    if (data.avatar?.startsWith('data:image/jpeg;base64,')) {
      const picture = new Image()
      picture.src = data.avatar
      try {
        await picture.decode()
        image = picture
      } catch {}
    }
    c.imageSmoothingEnabled = image.tagName === 'IMG'
    c.drawImage(image, x - 58, y - 58, 116, 116)
    c.restore()
    text(data.alias, 450, 475, 41, white, 'center', 680)
    text('本局成绩', 450, 535, 29, muted)
    const unit =
      ['颗', '颗', '分', '层', '朵', '条', '排', '颗', '片', '层'][game - 15] ||
      '分'
    text(score + ' ' + unit, 450, 646, 112, mint, 'center', 690)
    box(104, 677, 692, 2, '#29425b')
    text('个人最佳', 267, 723, 27, muted)
    text(data.best + ' ' + unit, 267, 772, 43, white, 'center', 320)
    box(449, 707, 2, 60, '#29425b')
    text('总榜排名', 630, 723, 27, muted)
    text('第 ' + data.rank + ' 名', 630, 772, 43, gold, 'center', 320)
    text('轮到你了！', 70, 933, 58, gold, 'left')
    text('长按识别二维码', 72, 1017, 38, white, 'left')
    text('和我 PK 这一局', 72, 1076, 38, white, 'left')
    text('总榜按个人最佳成绩排名', 72, 1153, 27, muted, 'left', 405)
    drawQR(c, data.code)
    return canvas
  }
  async function open(game, score, submitted, refresh) {
    const id = ++generation
    poster.hidden = true
    actions.hidden = true
    hint.textContent = '正在生成挑战图片…'
    dialog.showModal()
    dialog.scrollTop = 0
    try {
      const recent = await Promise.race([
        refresh().catch(() => null),
        new Promise((resolve) => setTimeout(() => resolve(null), 3000)),
      ])
      if (id !== generation) return
      const data = recent?.rank
        ? { ...recent, code: submitted.code }
        : submitted
      const canvas = await draw(game, score, data)
      const blob = await new Promise((resolve) =>
        canvas.toBlob(resolve, 'image/png'),
      )
      if (id !== generation) return
      if (!blob) throw Error('PNG')
      const filename = '脑洞街机-' + names[game] + '-挑战.png'
      poster.src = canvas.toDataURL('image/png')
      poster.alt =
        names[game] +
        ' · ' +
        data.alias +
        ' · 本局 ' +
        score +
        ' · 总榜第 ' +
        data.rank +
        ' 名'
      poster.hidden = false
      hint.textContent = '发给微信好友，长按识别二维码即可挑战本局成绩。'
      $('#downloadPoster').onclick = () => {
        const a = document.createElement('a')
        a.href = poster.src
        a.download = filename
        document.body.append(a)
        a.click()
        a.remove()
      }
      actions.hidden = false
      native.hidden = true
      if (typeof File === 'function' && navigator.share && navigator.canShare) {
        const files = [new File([blob], filename, { type: 'image/png' })]
        if (navigator.canShare({ files })) {
          native.hidden = false
          native.onclick = async () => {
            try {
              await navigator.share({ files })
            } catch (error) {
              if (error.name !== 'AbortError')
                hint.textContent = '当前浏览器无法直接分享，请保存图片后发送。'
            }
          }
        }
      }
    } catch {
      if (id === generation) hint.textContent = '图片生成失败，请关闭后重试。'
    }
  }
  const close = document.querySelector('#shareClose')
  close.innerHTML = icon.X
  close.onclick = () => dialog.close()
  dialog.onclose = () => {
    generation++
    poster.removeAttribute('src')
    native.onclick = null
    document.querySelector('#downloadPoster').onclick = null
  }
  return {
    open,
    draw,
    get active() {
      return dialog.open
    },
  }
})()
