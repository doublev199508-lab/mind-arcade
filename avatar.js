const portraits = (() => {
  const designs = [
    ['街机精灵', '#194753', '#62ffd5', alien],
    [
      '橘猫',
      '#58383a',
      '#ffc073',
      [
        '11000000011',
        '11100000111',
        '11111111111',
        '11111111111',
        '11001110011',
        '11001110011',
        '11111011111',
        '01110101110',
        '00111111100',
      ],
    ],
    [
      '小兔',
      '#50334d',
      '#ffb9c5',
      [
        '0110000110',
        '0110000110',
        '0110000110',
        '0111111110',
        '1111111111',
        '1101111011',
        '1101111011',
        '1111001111',
        '0111111110',
        '0011111100',
      ],
    ],
    [
      '机器人',
      '#1c4166',
      '#8bdcff',
      [
        '00000100000',
        '00000100000',
        '01111111110',
        '01000000010',
        '11011011011',
        '11011011011',
        '01000000010',
        '01111111110',
        '00100100100',
      ],
    ],
    [
      '小幽灵',
      '#38425a',
      '#e1f1ff',
      [
        '00011111000',
        '00111111100',
        '01111111110',
        '11111111111',
        '11001110011',
        '11001110011',
        '11111111111',
        '11111111111',
        '11101110111',
        '11000100011',
      ],
    ],
    [
      '小鸭',
      '#504629',
      '#ffdd63',
      [
        '00001111000',
        '00011111100',
        '00011110100',
        '00011111111',
        '10011111100',
        '11111111000',
        '11111111100',
        '01111111100',
        '00111111000',
      ],
    ],
  ]
  let current = null,
    selection,
    source,
    generation = 0
  const editor = document.querySelector('#avatarEditor')
  const preview = document.querySelector('#facePreview')
  const crop = document.createElement('canvas')
  crop.width = crop.height = 288
  const zoom = document.querySelector('#magnify')
  let dx = 0,
    dy = 0,
    drag
  function face(value, name) {
    const node = document.createElement('span')
    node.className = 'face'
    const index = Number(
      value?.match(/^pixel-([0-5])$/)?.[1] ??
        [...name].reduce((sum, x) => sum + x.codePointAt(0), 0) % 6,
    )
    const [, bg, fg, rows] = designs[index]
    node.style.background = bg
    const pixel = document.createElement('canvas')
    pixel.width = pixel.height = 18
    sprite(
      pixel.getContext('2d'),
      Math.floor((18 - rows[0].length) / 2),
      Math.floor((18 - rows.length) / 2),
      rows,
      fg,
    )
    node.append(pixel)
    if (value?.startsWith('data:image/jpeg;base64,')) {
      const img = new Image()
      img.alt = ''
      img.onload = () => node.replaceChildren(img)
      img.src = value
    }
    return node
  }
  function profile(value, name) {
    current = value ?? null
    $('#portrait').replaceChildren(face(current, name))
  }
  function select(value) {
    generation++
    selection = value
    source?.close()
    source = null
    drag = null
    $('#avatarError').textContent = ''
    $('#cropControls').hidden = true
    preview.replaceChildren(face(value, $('#alias').textContent))
    ;[...$('#presets').children].forEach((b, j) =>
      b.setAttribute('aria-pressed', String(value === 'pixel-' + j)),
    )
  }
  function draw() {
    if (!source) return
    const scale =
      (288 / Math.min(source.width, source.height)) * Number(zoom.value)
    const w = source.width * scale,
      h = source.height * scale
    const limit = (x, n) => Math.max(-(n - 288) / 2, Math.min((n - 288) / 2, x))
    dx = limit(dx, w)
    dy = limit(dy, h)
    const ctx = crop.getContext('2d')
    ctx.fillStyle = '#132944'
    ctx.fillRect(0, 0, 288, 288)
    ctx.save()
    ctx.beginPath()
    ctx.arc(144, 144, 144, 0, 2 * Math.PI)
    ctx.clip()
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(source, 144 - w / 2 + dx, 144 - h / 2 + dy, w, h)
    ctx.restore()
  }
  function thumbnail() {
    const out = document.createElement('canvas')
    out.width = out.height = 96
    const ctx = out.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(crop, 0, 0, 96, 96)
    for (const quality of [0.88, 0.76, 0.6, 0.42]) {
      const data = out.toDataURL('image/jpeg', quality)
      if (data.length <= 12000) return data
    }
    throw Error('图片压缩失败')
  }
  async function choose(event) {
    const file = event.target.files[0]
    if (!file) return
    event.target.value = ''
    const id = ++generation
    const error = $('#avatarError')
    if (
      !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
      file.size > 10 * 1024 * 1024
    ) {
      error.textContent = '请选择不超过 10 MB 的 JPG、PNG 或 WebP 图片。'
      return
    }
    try {
      const img = await createImageBitmap(file)
      if (id !== generation) {
        img.close()
        return
      }
      select(null)
      source = img
      zoom.value = '1'
      dx = dy = 0
      preview.replaceChildren(crop)
      $('#cropControls').hidden = false
      draw()
    } catch {
      if (id === generation) error.textContent = '无法打开这张图片，请换一张。'
    }
  }
  function setup(save) {
    $('#cancelAvatar').innerHTML = icon.X
    $('#cancelAvatar').onclick = () => editor.close()
    $('#editAvatar').onclick = () => {
      select(current)
      editor.showModal()
      editor.scrollTop = 0
    }
    editor.onclose = () => {
      generation++
      source?.close()
      source = null
      drag = null
    }
    designs.forEach(([name], i) => {
      const b = document.createElement('button')
      b.ariaLabel = name
      b.append(face('pixel-' + i, name))
      b.onclick = () => select('pixel-' + i)
      $('#presets').append(b)
    })
    $('#uploadFace').onclick = () => $('#faceFile').click()
    $('#faceFile').onchange = choose
    $('#resetFace').onclick = () => select(null)
    zoom.oninput = draw
    crop.onpointerdown = (e) => {
      crop.setPointerCapture(e.pointerId)
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx, dy }
    }
    crop.onpointermove = (e) => {
      if (drag?.id !== e.pointerId) return
      const ratio = 288 / crop.clientWidth
      dx = drag.dx + (e.clientX - drag.x) * ratio
      dy = drag.dy + (e.clientY - drag.y) * ratio
      draw()
    }
    crop.onlostpointercapture = () => (drag = null)
    const submit = $('#saveFace')
    editor.oncancel = (e) => {
      if (submit.disabled) e.preventDefault()
    }
    submit.onclick = async () => {
      generation++
      const fields = editor.querySelectorAll('button,input')
      fields.forEach((b) => (b.disabled = true))
      submit.textContent = '保存中…'
      try {
        await save(source ? thumbnail() : selection)
        editor.close()
      } catch {
        $('#avatarError').textContent = '头像未保存，请重试或换一张图片。'
      } finally {
        fields.forEach((b) => (b.disabled = false))
        submit.textContent = '保存头像'
      }
    }
  }
  return { setup, profile, face }
})()
