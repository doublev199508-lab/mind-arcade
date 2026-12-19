// A challenge is scoped to one game. Switching games never compares unrelated scores.
const duel = (() => {
  const dialog = document.querySelector('#duel')
  let rival,
    me,
    banner,
    match,
    code,
    request = 0
  function unit() {
    return (
      ['颗', '颗', '分', '层', '朵', '条', '排', '颗', '片', '层'][
        rival.game - 15
      ] || '分'
    )
  }
  function button(label, fn, primary = false) {
    const b = document.createElement('button')
    b.textContent = label
    b.onclick = fn
    if (primary) b.className = 'pkPrimary'
    $('#pkActions').append(b)
    return b
  }
  function prepare(title, note) {
    $('#pkTitle').textContent = title
    $('#pkNote').textContent = note
    $('#pkFaces').replaceChildren()
    $('#pkActions').replaceChildren()
    if (!dialog.open) dialog.showModal()
    dialog.scrollTop = 0
  }
  function player(info, role, score, winner) {
    const cell = document.createElement('div')
    cell.className = 'competitor' + (winner ? ' winner' : '')
    cell.innerHTML = '<small></small><b></b><output></output>'
    cell.firstChild.textContent = role
    cell.children[1].textContent = info.alias
    cell.children[1].before(portraits.face(info.avatar, info.alias))
    cell.lastChild.textContent = score == null ? '待挑战' : score + ' ' + unit()
    $('#pkFaces').append(cell)
  }
  function versus(myScore) {
    player(me, '你', myScore, myScore > rival.score)
    const vs = document.createElement('em')
    vs.textContent = 'VS'
    $('#pkFaces').append(vs)
    player(rival, '好友', rival.score, myScore != null && myScore < rival.score)
  }
  function leave() {
    request++
    dialog.close()
    banner?.remove()
    if (rival) main.children[rival.game].classList.remove('inDuel')
    match = rival = banner = null
    const url = new URL(location.href)
    url.searchParams.delete('pk')
    url.hash = 'game-' + (current + 1)
    history.replaceState(null, '', url)
  }
  function begin() {
    const i = rival.game
    dialog.close()
    main.children[i].scrollIntoView({ behavior: 'instant' })
    activate(i)
    init(i)
    if (i >= 15) states[i].play()
  }
  function invitation() {
    prepare(
      names[rival.game],
      '超过好友的 ' + rival.score + ' ' + unit() + ' 就能获胜，同分为平局。',
    )
    versus()
    button('退出 PK', leave)
    button(
      '开始挑战',
      () => {
        unlock()
        begin()
      },
      true,
    )
  }
  function restart(game) {
    if (!rival || game !== rival.game) return
    match = null
    banner.textContent =
      '好友 PK　·　目标 ' + rival.score + ' ' + unit() + '　›'
    banner.onclick = invitation
  }
  function result() {
    const { score, share } = match
    const diff = score - rival.score
    prepare(
      diff === 0 ? '平局！' : diff > 0 ? '你赢了！' : '好友获胜！',
      names[rival.game] +
        '　·　' +
        (diff === 0
          ? '双方成绩相同'
          : (diff > 0 ? '领先 ' : '落后 ') + Math.abs(diff) + ' ' + unit()),
    )
    versus(score)
    button(
      '再战一局',
      () => {
        unlock()
        begin()
      },
      true,
    )
    const send = button('分享我的成绩', () => {
      dialog.close()
      share.click()
    })
    send.disabled = share.disabled
    send.id = 'pkSend'
    if (send.disabled) send.textContent = match.error ? '请重试提交' : '提交中…'
    button('退出 PK', leave).classList.add('pkLeave')
  }
  function finish(game, score, state, share) {
    if (!rival || game !== rival.game) return
    state.duelRound ??= { pk: code, attempt: crypto.randomUUID() }
    match = { score, state, share }
    banner.textContent = '查看 PK 结果　›'
    banner.onclick = result
    if (current === game) result()
  }
  function synced(state, data) {
    if (!match || match.state !== state) return
    me = data
    if (dialog.open && $('#pkSend')) result()
  }
  function failed(state) {
    if (match?.state !== state) return
    match.error = true
    if (dialog.open && $('#pkSend')) {
      $('#pkNote').textContent = '成绩未上传，关闭后可重试提交。'
      $('#pkSend').textContent = '暂不可分享'
    }
  }
  function mount(data) {
    rival = data.rival
    me = data.me
    const panel = main.children[rival.game]
    panel.classList.add('inDuel')
    banner = document.createElement('button')
    banner.className = 'pkBanner'
    panel.querySelector('.category').after(banner)
    restart(rival.game)
    panel.scrollIntoView({ behavior: 'instant' })
    activate(rival.game)
  }
  function rematch(opponent, profile) {
    unlock()
    leave()
    code = opponent.code
    const url = new URL(location.href)
    url.hash = ''
    url.searchParams.set('pk', code)
    history.replaceState(null, '', url)
    mount({ rival: opponent, me: profile })
    begin()
  }
  async function load() {
    const id = ++request
    prepare('好友挑战', '正在读取好友成绩…')
    try {
      const data = await ranking.opponent(code)
      if (request !== id) return
      mount(data)
      invitation()
    } catch (error) {
      if (id !== request) return
      const missing = ['400', '404'].includes(error.message)
      prepare(
        '好友挑战',
        missing
          ? '找不到这场挑战，请好友重新分享。'
          : '无法读取挑战，请检查网络后重试。',
      )
      button('自由游玩', leave)
      if (!missing) button('重新加载', load, true)
    }
  }
  function setup() {
    code = new URLSearchParams(location.search).get('pk')
    $('#pkClose').innerHTML = icon.X
    $('#pkClose').onclick = () => (match ? dialog.close() : leave())
    dialog.oncancel = (e) => {
      e.preventDefault()
      $('#pkClose').click()
    }
    if (code !== null) load()
  }
  return {
    rematch,
    setup,
    finish,
    synced,
    failed,
    restart,
    get active() {
      return dialog.open
    },
  }
})()
