const records = (() => {
  const dialog = document.querySelector('#records')
  let read,
    direction,
    next,
    sequence = 0

  function competitor(profile, score, unit, own) {
    const cell = document.createElement('div')
    cell.className = 'recordPlayer'
    const name = document.createElement('span')
    name.textContent = profile.alias
    const points = document.createElement('b')
    points.textContent = score + ' ' + unit
    cell.append(portraits.face(profile.avatar, profile.alias), name, points)
    if (own) cell.setAttribute('aria-label', '我 · ' + profile.alias)
    return cell
  }

  function card(item, me) {
    const el = document.createElement('li')
    const diff = item.mine - item.score
    const unit =
      ['颗', '颗', '分', '层', '朵', '条', '排', '颗', '片', '层'][
        item.game - 15
      ] || '分'
    el.innerHTML =
      '<div class="row"><b></b><time></time></div><div class="recordPair"><div class="verdict"></div></div><button>一键再战</button>'
    el.querySelector('b').textContent = names[item.game]
    const time = el.querySelector('time')
    time.dateTime = new Date(item.finished).toISOString()
    time.textContent = new Date(item.finished + 8 * 3600000)
      .toISOString()
      .slice(0, 19)
      .replace('T', ' ')
    const verdict = el.querySelector('.verdict')
    verdict.textContent = diff > 0 ? '胜' : diff < 0 ? '负' : '平'
    verdict.classList.add(diff > 0 ? 'won' : diff < 0 ? 'lost' : 'tied')
    verdict.before(competitor(me, item.mine, unit, true))
    verdict.after(competitor(item, item.score, unit, false))
    el.querySelector('button').onclick = () => {
      dialog.close()
      $('#ladder').close()
      duel.rematch(item, me)
    }
    return el
  }
  async function load(more = false) {
    const id = ++sequence
    const notice = $('#recordNotice'),
      list = $('#recordList'),
      action = $('#moreRecords')
    if (!more) {
      list.replaceChildren()
      next = undefined
      dialog.scrollTop = 0
    }
    action.hidden = true
    notice.textContent = '正在读取战绩…'
    try {
      const data = await read(direction, next)
      if (id !== sequence) return
      for (const match of data.matches) list.append(card(match, data.me))
      next = data.next
      notice.textContent = list.childElementCount
        ? ''
        : direction === 'incoming'
          ? '还没有好友完成挑战。游戏结束后，把成绩图发给好友试试！'
          : '暂无挑战记录。识别好友成绩图上的二维码，完成一局 PK 即可。'
      action.textContent = '加载更多'
      action.hidden = !next
    } catch {
      if (id !== sequence) return
      notice.textContent = '无法读取战绩，请检查网络后重试。'
      action.textContent = '重试'
      action.hidden = false
    }
  }
  function select(index) {
    direction = index ? 'outgoing' : 'incoming'
    ;[...$('#recordTabs').children].forEach((b, i) =>
      b.setAttribute('aria-pressed', i === index),
    )
    load()
  }
  function setup(fetchHistory) {
    read = fetchHistory
    $('#openRecords').onclick = () => {
      dialog.showModal()
      select(0)
    }
    $('#closeRecords').innerHTML = icon.X
    $('#closeRecords').onclick = () => dialog.close()
    dialog.onclose = () => sequence++
    ;[...$('#recordTabs').children].forEach(
      (b, i) => (b.onclick = () => select(i)),
    )
    $('#moreRecords').onclick = () => load(true)
  }
  return {
    setup,
    get active() {
      return dialog.open
    },
  }
})()
