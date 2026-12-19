const ranking = (() => {
  const dialog = document.querySelector('#ladder')
  const api =
    location.origin === 'http://127.0.0.1:8093'
      ? 'http://127.0.0.1:8793/rank'
      : document.querySelector('meta[name=rank-api]')?.content
  const key = 'mind-arcade-anonymous-v1'
  let token,
    login,
    seq = 0,
    scope = 2
  const pending = new Map()
  try {
    token = localStorage.getItem(key)
  } catch {}
  async function request(body) {
    if (!api) throw Error('服务未配置')
    const res = await fetch(api, {
      method: 'POST',
      body: JSON.stringify(body),
      credentials: 'omit',
      signal: AbortSignal.timeout(12000),
    })
    if (!res.ok) throw Error(String(res.status))
    return res.json()
  }
  async function rpc(body, retry = true) {
    if (!token) {
      login ??= request({ action: 'login' })
        .then((data) => {
          token = data.token
          try {
            localStorage.setItem(key, token)
          } catch {}
        })
        .finally(() => (login = null))
      await login
    }
    try {
      return await request({ ...body, token })
    } catch (err) {
      if ((err.message === '429' || err.name === 'TypeError' || err.name === 'TimeoutError') && retry) {
        await new Promise((resolve) => setTimeout(resolve, 800))
        return rpc(body, false)
      }
      if (err.message === '401' && retry) {
        token = null
        return rpc(body, false)
      }
      throw err
    }
  }
  function setup() {
    $('#ranks').innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M6 3h12v6a6 6 0 0 1-12 0ZM6 5H2q0 7 5 6m11-6h4q0 7-5 6M12 15v6m-5 0h10"/></svg><span>排行榜</span>'
    $('#ranks').onclick = () => view(current)
    $('#dismiss').innerHTML = icon.X
    $('#dismiss').onclick = () => dialog.close()
    names.forEach((name, i) => {
      if (i < 10 || i >= 15)
        $('#competition').add(
          new Option(
            num(i + 1) + '　' + name + (i < 10 ? ' · 10 题总分' : ''),
            i,
          ),
        )
    })
    $('#competition').onchange = load
    ;[...$('#period').children].forEach(
      (b, j) =>
        (b.onclick = () => {
          scope = j
          load()
        }),
    )
  }
  function view(i) {
    silence()
    $('#competition').value = i >= 10 && i < 15 ? 0 : i
    scope = 2
    dialog.showModal()
    load()
  }
  function render(data) {
    const { alias, rank, total, best, percent, rows } = data
    $('#personal').replaceChildren(
      alias + '　·　共 ' + total + ' 人',
      document.createElement('br'),
      rank
        ? '第 ' +
            rank +
            ' 名 · ' +
            best +
            ' 分' +
            (percent != null ? ' · 超越 ' + percent + '% 的对手' : '')
        : '还没有上榜',
    )
    const list = $('#leaders')
    list.replaceChildren()
    if (!rows.length) list.textContent = '还没有成绩，完成一局就能上榜。'
    let place = 1
    rows.forEach((row, j) => {
      if (j && row.score !== rows[j - 1].score) place = j + 1
      const li = document.createElement('li')
      li.classList.toggle('podium', place <= 3)
      li.classList.toggle('mine', !!row.mine)
      li.innerHTML = '<b></b><span></span><strong></strong>'
      li.firstChild.textContent = '#' + place
      li.children[1].textContent = row.alias + (row.mine ? '（我）' : '')
      li.lastChild.textContent = row.score
      list.append(li)
    })
  }
  async function load() {
    const id = ++seq,
      game = +$('#competition').value
    ;[...$('#period').children].forEach((b, j) =>
      b.classList.toggle('active', scope === j),
    )
    $('#personal').textContent = '正在读取排名…'
    $('#leaders').replaceChildren()
    try {
      await pending.get(game)
      const data = await rpc({ action: 'read', game, scope })
      if (seq === id) {
        render(data)
        const result = main.children[game].querySelector('.myrank[data-score]')
        if (scope === 2 && result && data.rank)
          result.textContent =
            '本局 ' + result.dataset.score + ' · 总榜第 ' + data.rank + ' 名  ›'
      }
    } catch {
      if (seq === id) {
        $('#personal').innerHTML = '暂时无法读取排名 <button>重试</button>'
        $('#personal button').onclick = load
      }
    }
  }
  function submit(game, score, state) {
    const msg = main.children[game].querySelector('.feedback')
    msg.textContent = '本局 ' + score + ' · 正在提交…'
    const task = rpc({ action: 'submit', game, score })
    pending.set(game, task)
    task
      .then((data) => {
        if (states[game] !== state) return
        msg.replaceChildren()
        const link = document.createElement('button')
        link.className = 'myrank'
        link.dataset.score = score
        link.textContent = '本局 ' + score + ' · 总榜第 ' + data.rank + ' 名  ›'
        link.onclick = () => view(game)
        msg.append(link)
      })
      .catch(() => {
        if (states[game] !== state) return
        msg.innerHTML = '<button class="myrank">未提交成功 · 点击重试</button>'
        msg.firstChild.onclick = () => submit(game, score, state)
      })
      .finally(() => {
        if (pending.get(game) === task) pending.delete(game)
      })
  }
  return {
    setup,
    view,
    submit,
    get open() {
      return dialog.open
    },
  }
})()
