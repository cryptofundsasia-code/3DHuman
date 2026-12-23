// Copyright 2026 Long Ngo. Apache-2.0
const $ = (id) => document.getElementById(id)
const paths = {
  layers: 'M2 7 12 2 22 7 12 12Z M2 12 12 17 22 12 M2 17 12 22 22 17',
  image: 'M3 3H21V21H3Z M3 17 9 11 13 15 17 11 21 15 M15 7a1 1 0 1 0 .1 0',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4 3q-1 1-1 2 M12 17h.1',
  download: 'M12 3V15M7 10 12 15 17 10 M4 15V21H20V15',
  upload: 'M12 16V3M7 8 12 3 17 8 M4 15V21H20V15',
  head: 'M7 21v-4C-1 6 9 0 15 4q3 2 3 5l2 4h-2v4q0 2-5 1v3 M9 12q-2-4 1-3',
  body: 'M14 4a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M3 7Q12 10 21 7 M9 9 10 14 7 22M15 9 14 14 17 22M10 14h4',
  lock: 'M5 10H19V21H5Z M8 10V7a4 4 0 1 1 8 0V10 M12 15v2',
  bulb: 'M9 17q0-2-2-4a7 7 0 1 1 10 0q-2 2-2 4Z M10 21h4',
  close: 'M5 5 19 19 M19 5 5 19',
  undo: 'M3 10a9 9 0 1 1 2 8 M3 4V10H9',
  tune: 'M3 6h6m4 0h8M3 12h11m4 0h3M3 18h4m4 0h10 M13 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M18 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M11 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  spark:
    'M9 4Q10 12 17 13Q10 14 9 22Q8 14 1 13Q8 12 9 4Z M18 2V9M14.5 5.5H21.5',
  mesh: 'M12 2 22 7V17L12 22 2 17V7Z M2 7 12 12 22 7 M12 12V22 M12 2 2 17 22 17Z',
  rotate: 'M5 8a9 6 0 1 0 6-2M10 3 14 6 10 9',
  fit: 'M3 9V4H8 M16 4H21V9 M3 15V20H8 M16 20H21V15 M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  full: 'M4 10V4H10M4 4 10 10M20 14V20H14M20 20 14 14',
  mouse: 'M6 9a6 6 0 0 1 12 0v6a6 6 0 1 1-12 0Z M12 7V10',
  minus: 'M5 12H19',
  plus: 'M5 12H19 M12 5V19',
}
const icon = (d) =>
  '<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="' +
  d +
  '"/></svg>'
document
  .querySelectorAll('[data-i]')
  .forEach((el) =>
    el.insertAdjacentHTML('afterbegin', icon(paths[el.dataset.i])),
  )
const dialog = $('dialog')
function openBox(output) {
  $('instructions').hidden = output
  $('output').hidden = !output
  if (output) $('format').onchange()
  dialog.showModal()
}
$('help').onclick = () => openBox(false)
document.querySelector('.close').onclick = () => dialog.close()
$('export').onclick = () => openBox(true)
$('format').onchange = () => {
  const ext = $('format').value,
    print = ['stl', '3mf'].includes(ext)
  $('trimLine').hidden = !print || body || !!portrait?.custom
  $('note').textContent = print
    ? 'Tự vá lưới theo chiều sâu, giữ khối lớn nhất và kiểm tra cạnh kín. Phần khuất có thể bị lấp. Kiểm tra độ dày trong phần mềm cắt lớp.'
    : (ext === 'glb'
        ? 'GLB dùng mét, trục Y hướng lên. '
        : 'Đơn vị mm, trục Z hướng lên. ') +
      (painted && !body && portrait
        ? 'Kèm màu đỉnh. '
        : 'Màu vật liệu xem trước. ') +
      'Lưới chi tiết có thể hở.'
}
setupPortrait()
const T = window.THREE,
  view = $('viewport')
if (!T)
  $('loading').textContent =
    'Không tải được Three.js. Kiểm tra kết nối rồi tải lại.'
const scene = new T.Scene(),
  camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 50)
camera.position.z = 5
let renderer
try {
  renderer = new T.WebGLRenderer({ antialias: true, alpha: true })
} catch {
  renderer = canvasRenderer()
}

// CPU fallback for browsers without WebGL. Rasterize the same indexed
// triangles used by the OBJ exporter, with an orthographic depth buffer.
function canvasRenderer() {
  const canvas = document.createElement('canvas'),
    ctx = canvas.getContext('2d')
  let frame, depth
  function setSize(w, h) {
    const ratio = Math.min(1, 960 / Math.max(w, h))
    w = Math.max(1, Math.round(w * ratio))
    h = Math.max(1, Math.round(h * ratio))
    if (frame && canvas.width === w && canvas.height === h) return
    canvas.width = w
    canvas.height = h
    frame = ctx.createImageData(w, h)
    depth = new Float32Array(w * h)
  }
  function render(scene, camera) {
    const g = mesh.geometry
    if (!g.index) return
    const w = canvas.width,
      h = canvas.height,
      scale = h / (2 * camera.top)
    const rgb = material.color.clone().convertLinearToSRGB()
    const pos = g.attributes.position,
      normal = g.attributes.normal,
      index = g.index.array
    const screen = new Float32Array(pos.count * 4)
    const vec = new T.Vector3()
    for (let i = 0; i < pos.count; i++) {
      vec.fromBufferAttribute(pos, i).applyQuaternion(mesh.quaternion)
      screen[4 * i] = w / 2 + vec.x * scale
      screen[4 * i + 1] = h / 2 - vec.y * scale
      screen[4 * i + 2] = vec.z
      vec.fromBufferAttribute(normal, i).applyQuaternion(mesh.quaternion)
      const key = Math.max(0, -0.48 * vec.x + 0.72 * vec.y + 0.5 * vec.z)
      const rim = Math.max(0, 0.84 * vec.x + 0.45 * vec.y - 0.33 * vec.z)
      screen[4 * i + 3] = 0.49 + 0.53 * key + 0.57 * rim + 0.08 * vec.y
    }
    const shades = g.attributes.color?.array
    const srgb = shades?.map((x) =>
      x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055,
    )
    const pixels = frame.data
    pixels.fill(0)
    depth.fill(-Infinity)
    for (let j = 0; j < index.length; j += 3) {
      const a = index[j] * 4,
        b = index[j + 1] * 4,
        c = index[j + 2] * 4
      const x = screen[a],
        y = screen[a + 1],
        x1 = screen[b],
        y1 = screen[b + 1],
        x2 = screen[c],
        y2 = screen[c + 1]
      const det = (x1 - x) * (y2 - y) - (x2 - x) * (y1 - y)
      if (Math.abs(det) < 1e-7) continue
      const left = Math.max(0, Math.ceil(Math.min(x, x1, x2))),
        right = Math.min(w - 1, Math.max(x, x1, x2))
      const top = Math.max(0, Math.ceil(Math.min(y, y1, y2))),
        bottom = Math.min(h - 1, Math.max(y, y1, y2))
      for (let py = top; py <= bottom; py++)
        for (let px = left; px <= right; px++) {
          const u = ((px - x) * (y2 - y) - (py - y) * (x2 - x)) / det
          const v = ((py - y) * (x1 - x) - (px - x) * (y1 - y)) / det
          const t = 1 - u - v
          if (u < 0 || v < 0 || t < 0) continue
          const k = py * w + px,
            z = t * screen[a + 2] + u * screen[b + 2] + v * screen[c + 2]
          if (z <= depth[k]) continue
          depth[k] = z
          let light = t * screen[a + 3] + u * screen[b + 3] + v * screen[c + 3]
          if (material.wireframe && Math.min(t, u, v) < 0.065) light *= 0.24
          if (srgb) {
            for (let ch = 0; ch < 3; ch++)
              pixels[4 * k + ch] =
                255 *
                light *
                (t * srgb[(a / 4) * 3 + ch] +
                  u * srgb[(b / 4) * 3 + ch] +
                  v * srgb[(c / 4) * 3 + ch])
          } else {
            pixels[4 * k] = 255 * light * rgb.r
            pixels[4 * k + 1] = 255 * light * rgb.g
            pixels[4 * k + 2] = 255 * light * rgb.b
          }
          pixels[4 * k + 3] = 255
        }
    }
    ctx.putImageData(frame, 0, 0)
  }
  return { domElement: canvas, setPixelRatio() {}, setSize, render }
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
view.append(renderer.domElement)
const material = new T.MeshStandardMaterial({
  roughness: 0.68,
  side: T.DoubleSide,
})
const mesh = new T.Mesh(new T.BufferGeometry(), material)
scene.add(mesh, new T.HemisphereLight(0xfff6ef, 0x787f91, 1.15))
function light(color, power, ...xyz) {
  const l = new T.DirectionalLight(color, power)
  l.position.set(...xyz)
  scene.add(l)
}
light(0xffede0, 2.05, -4, 6, 4)
light(0xb8ddff, 2.8, 3, 2, -3)
light(0xd3e6ff, 0.43, 4, 1, 2)
let body = false,
  base,
  faces,
  solver,
  photo,
  source = 'Mô hình mẫu',
  params = {},
  pending = false,
  scale = 1,
  spin = false
function draw() {
  const w = view.clientWidth,
    h = view.clientHeight
  if (!w || !h) return
  const extent = Math.max(1.49, (1.2 * h) / w) / scale
  camera.top = extent / 2
  camera.bottom = -camera.top
  camera.right = (camera.top * w) / h
  camera.left = -camera.right
  camera.updateProjectionMatrix()
  renderer.setSize(w, h, false)
  renderer.domElement.style.cssText = 'width:100%;height:100%'
  renderer.render(scene, camera)
  $('zoom').textContent = Math.round(scale * 100) + '%'
}
new ResizeObserver(draw).observe(view)
function toggleSpin(on) {
  spin = on
  $('spin').classList.toggle('active', on)
}
function fit() {
  toggleSpin(false)
  mesh.rotation.set(0.045, body ? -0.16 : -0.46, 0, 'YXZ')
  scale = 1
  draw()
}
$('fit').onclick = fit
$('wire').onclick = () => {
  $('wire').classList.toggle(
    'active',
    (material.wireframe = !material.wireframe),
  )
  draw()
}
$('full').onclick = () => $('stage').classList.toggle('expanded')
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') $('stage').classList.remove('expanded')
})
$('spin').onclick = () => {
  toggleSpin(!spin)
  if (spin) requestAnimationFrame(rotate)
}
function rotate() {
  if (spin) {
    mesh.rotation.y += 0.009
    draw()
    requestAnimationFrame(rotate)
  }
}
const clamp = (x, min, max) => Math.max(min, Math.min(max, x))
function zoomBy(n) {
  scale = clamp(scale * n, 0.5, 5)
  draw()
}
$('plus').onclick = () => zoomBy(1.15)
$('minus').onclick = () => zoomBy(1 / 1.15)
view.onwheel = (e) => {
  e.preventDefault()
  zoomBy(Math.exp(-e.deltaY * 0.001))
}
const pointers = new Map()
function distance() {
  let [a, b] = pointers.values()
  return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
}
view.onpointerdown = (e) => {
  toggleSpin(false)
  view.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId, e)
}
view.onlostpointercapture = (e) => pointers.delete(e.pointerId)
view.onpointermove = (e) => {
  const old = pointers.get(e.pointerId)
  if (!old) return
  const d = pointers.size === 2 && distance()
  pointers.set(e.pointerId, e)
  if (d) return zoomBy(distance() / d)
  mesh.rotation.y += (e.clientX - old.clientX) * 0.009
  mesh.rotation.x = clamp(
    mesh.rotation.x + (e.clientY - old.clientY) * 0.009,
    -1.55,
    1.55,
  )
  draw()
}
for (const [name, color] of Object.entries({
  'Thạch cao': '#e0ddd5',
  'Đất nung': '#cb8665',
  Đồng: '#be9454',
  Ngọc: '#7cbcaa',
  'Than chì': '#606978',
})) {
  const b = document.createElement('button')
  b.title = name
  b.setAttribute('aria-label', name)
  b.style.backgroundColor = color
  b.onclick = () => {
    for (let el of $('colors').children) el.classList.toggle('active', el === b)
    painted = false
    material.userData.swatch = color
    material.color.set(color)
    material.metalness = name === 'Đồng' ? 0.55 : 0.04
    if (base) renderModel()
    else draw()
  }
  $('colors').append(b)
}
$('colors').firstChild.click()
function decode(s, type = Uint16Array) {
  return new type(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer)
}
function loadModel(isBody) {
  if (isBody ? window.GNM_BODY_DATA : window.GNM_DATA) return Promise.resolve()
  return new Promise((ok, fail) => {
    const s = document.createElement('script')
    s.crossOrigin = 'anonymous'
    s.integrity =
      'sha384-' +
      (isBody
        ? 'SPOHoz4/WPeukEObLTOnJx0aHDwzUziLTssZ73ynIK3mXsjDDaKsk8YKAwbFV6Lo'
        : 'rkbj0V9l/EyyPe8Nj2LZWWFd0OBZCXIjdgM6a5rYjiKc2jl0oAjamcGQWMxTViOY')
    s.src =
      'https://google.github.io/GNM/' +
      (isBody
        ? 'body/assets/model/gnm_body_data.js'
        : 'head/assets/model/gnm_data.js')
    s.onload = ok
    s.onerror = fail
    document.head.append(s)
  })
}
function busy(on, msg = '') {
  pending = on
  for (let id of ['head', 'body', 'drop', 'clear', 'reset', 'engine'])
    $(id).disabled = on || (!base && !['head', 'body'].includes(id))
  $('build').disabled = on || !photo || !base
  $('export').disabled = on || !base
  $('loading').hidden = !msg
  $('loading').textContent = msg
}
let headBase, headFaces
async function changeMode(next) {
  if (pending) return
  busy(true, 'Đang tải GNM ' + (next ? 'Body…' : 'Head…'))
  try {
    await loadModel(next)
    body = next
    if (body) {
      solver ??= new GNMBodyDemo.GNMBodySolver(GNM_BODY_DATA)
      faces = solver.visibleTriangles
      base = solver.templateVertices
    } else {
      headBase ??= decode(GNM_DATA.templateVertices, Float32Array)
      if (!headFaces) {
        const all = decode(GNM_DATA.triangles)
        headFaces = new Uint16Array(
          [...decode(GNM_DATA.partTriangles.visible)].flatMap((i) => [
            all[i * 3],
            all[i * 3 + 1],
            all[i * 3 + 2],
          ]),
        )
      }
      base = headBase
      faces = portrait?.custom || headFaces
    }
    $('head').classList.toggle('active', !body)
    $('body').classList.toggle('active', body)
    $('photo').hidden = body
    $('bodyInfo').hidden = !body
    $('title').textContent = body ? 'GNM Body' : 'GNM Head'
    $('origin').textContent = body ? 'Bản xem trước' : source
    $('status').textContent = ''
    reset()
    fit()
    busy(false)
  } catch (e) {
    console.error(e)
    busy(false, 'Không tải được GNM. Kiểm tra mạng rồi chọn lại mô hình.')
  }
}
$('head').onclick = () => changeMode(false)
$('body').onclick = () => changeMode(true)
function reset() {
  params = {}
  $('params').replaceChildren()
  function group(label) {
    const s = document.createElement('section')
    s.innerHTML = '<h3>' + label + '</h3>'
    $('params').append(s)
    return s
  }
  function slider(parent, key, label, min = -50, max = 50, unit = '%') {
    const el = document.createElement('label')
    el.innerHTML =
      label +
      '<output></output><input aria-label="' +
      label +
      '" type="range" min="' +
      min +
      '" max="' +
      max +
      '" value="0">'
    const input = el.lastChild
    function update() {
      params[key] = +input.value
      el.firstElementChild.textContent = input.value + unit
      input.style.setProperty(
        '--p',
        (100 * (input.value - min)) / (max - min) + '%',
      )
    }
    input.oninput = () => {
      update()
      renderModel()
    }
    update()
    parent.append(el)
  }
  if (!body && portrait?.custom) {
    const g = group('Tượng TripoSR')
    slider(g, 'width', 'Độ rộng', -30, 30)
    slider(g, 'depth', 'Chiều sâu', -30, 30)
    slider(g, 'tilt', 'Xoay trục ngang', -180, 180, '°')
  } else if (body) {
    let g = group('Tư thế')
    slider(g, 'turn', 'Xoay đầu', -55, 55, '°')
    slider(g, 'bend', 'Nghiêng thân', -20, 30, '°')
    slider(g, 'arms', 'Nâng hai tay', -35, 85, '°')
    slider(g, 'elbow', 'Gập khuỷu tay', 0, 115, '°')
    slider(g, 'grip', 'Co bốn ngón tay', 0, 70, '°')
    g = group('Tỉ lệ xương')
    ;[
      'Cột sống',
      'Cổ',
      'Rộng vai',
      'Cánh tay',
      'Cẳng tay',
      'Rộng hông',
      'Đùi',
      'Cẳng chân',
    ].forEach((label, i) => slider(g, i, label, -30, 30, ''))
  } else {
    const g = group('Biểu cảm'),
      row = document.createElement('div')
    row.id = 'faces'
    g.append(row)
    ;['Tự nhiên', 'Vui', 'Ngạc nhiên'].forEach((name, i) => {
      const b = document.createElement('button')
      b.innerHTML =
        icon(
          'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M8 9v1 M16 9v1 ' +
            [
              'M9 15h6',
              'M8 14Q12 19 16 14',
              'M14 15a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
            ][i],
        ) + name
      b.classList.toggle('active', !i)
      b.onclick = () => {
        for (let el of row.children) el.classList.toggle('active', el === b)
        params.face = i
        renderModel()
      }
      row.append(b)
    })
    slider(g, 'power', 'Cường độ', 0, 100)
    const intensity = g.querySelector('input')
    intensity.value = 75
    params.power = 75
    intensity.style.setProperty('--p', '75%')
    intensity.previousElementSibling.textContent = '75%'
    if (portrait?.useMask) {
      const d = group('Chi tiết từ ảnh')
      slider(d, 'detail', 'Độ nổi', 0, 150)
      const input = d.querySelector('input')
      input.value = 100
      params.detail = 100
      input.style.setProperty('--p', '66.7%')
      input.previousElementSibling.textContent = '100%'
    }
    const shape = group(portrait ? 'Chỉnh thêm trên kết quả' : 'Hình dáng')
    for (const [key, label] of Object.entries({
      width: 'Độ rộng mặt',
      jaw: 'Độ rộng hàm',
      nose: 'Độ cao mũi',
      eyes: 'Khoảng cách mắt',
      lips: 'Độ rộng miệng',
    }))
      slider(shape, key, label)
  }
  renderModel()
}
$('reset').onclick = reset
function pose() {
  const id = new Float32Array(solver.numIdentity),
    r = new Float32Array(solver.numControlJoints * 3)
  for (let i = 0; i < 8; i++) id[i + 8] = params[i] / 10
  const set = (name, axis, v) =>
    (r[solver.jointMap[name] * 3 + axis] = (v * Math.PI) / 180)
  set('head', 2, params.turn)
  for (let j = 1; j <= 3; j++) set('spine_' + j, 1, params.bend / 3)
  for (let side of ['left_', 'right_']) {
    set(side + 'arm', 0, -params.arms * 0.85)
    set(side + 'shoulder', 0, -params.arms * 0.15)
    set(side + 'elbow', 1, params.elbow)
    for (let finger of ['index', 'middle', 'ring', 'pinky'])
      for (let j = 1; j <= 3; j++)
        set(side + 'hand_' + finger + '_' + j, 1, params.grip)
  }
  return solver.evaluate(id, null, r, new Float32Array(3)).slice()
}
// Smooth local deformations in GNM's neutral, metre-based coordinate system.
function sculpt(v, p) {
  const strength = p.power / 100,
    smile = p.face === 1 ? strength : 0,
    wow = p.face === 2 ? strength : 0
  for (let i = 0; i < v.length; i += 3) {
    const x = v[i],
      y = v[i + 1],
      z = v[i + 2],
      a = Math.abs(x)
    const bell = (u, w) => Math.exp(-((u / w) ** 2))
    const front = clamp((z - 0.045) / 0.05, 0, 1)
    const mouth = front * bell(y - 0.233, 0.021) * bell(x, 0.038)
    const eye = front * bell(y - 0.298, 0.024) * bell(a - 0.032, 0.023)
    v[i] +=
      x *
        (p.width * 0.0028 * bell(y - 0.289, 0.103) +
          p.jaw * 0.004 * bell(y - 0.218, 0.035) +
          mouth * (p.lips * 0.006 + smile * 0.28 - wow * 0.16)) +
      Math.sign(x) * eye * p.eyes * 0.00013
    v[i + 1] +=
      mouth *
        (smile * 0.014 * bell(a - 0.027, 0.015) +
          wow * clamp((y - 0.235) * 0.75, -0.012, 0.004)) +
      eye * wow * (y - 0.296) * 0.36 -
      wow * 0.009 * bell(y - 0.201, 0.026) * front
    v[i + 2] +=
      front * p.nose * 0.00021 * bell(x, 0.016) * bell(y - 0.27, 0.024)
  }
  return v
}
function renderModel() {
  const custom = !body && portrait?.custom
  const v = body ? pose() : custom ? base.slice() : sculpt(base.slice(), params)
  if (!body && portrait?.delta && params.detail)
    for (let i = 0; i < v.length; i++)
      v[i] += (portrait.delta[i] * params.detail) / 100
  $('texture').hidden = body || !portrait?.colors
  const show = !!(painted && portrait && !body)
  $('texture').classList.toggle('active', show)
  $('texture').setAttribute('aria-pressed', String(show))
  material.vertexColors = show
  material.color.set(show ? '#ffffff' : material.userData.swatch)
  material.needsUpdate = true
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(v, 3))
  if (custom) {
    g.scale(1 + params.width / 100, 1, 1 + params.depth / 100)
    g.rotateX((params.tilt * Math.PI) / 180)
  }
  material.map =
    show && renderer.isWebGLRenderer && portrait.texture
      ? portrait.texture
      : null
  if (material.map) g.setAttribute('uv', new T.BufferAttribute(portrait.uv, 2))
  if (show)
    g.setAttribute(
      'color',
      new T.BufferAttribute(material.map ? portrait.gain : portrait.colors, 3),
    )
  g.setIndex(new T.BufferAttribute(faces, 1))
  g.computeVertexNormals()
  g.computeBoundingBox()
  const c = g.boundingBox.getCenter(new T.Vector3()),
    h = g.boundingBox.max.y - g.boundingBox.min.y
  if (!Number.isFinite(h) || h < 1e-7)
    throw Error('Chiều cao lưới không hợp lệ.')
  g.translate(-c.x, -c.y, -c.z)
  g.scale(1 / h, 1 / h, 1 / h)
  if (material.map) {
    for (const name of ['position', 'normal'])
      g.setAttribute(
        name,
        new T.BufferAttribute(portrait.expand(g.attributes[name].array), 3),
      )
    g.setIndex(new T.BufferAttribute(portrait.triangles, 1))
  }
  mesh.geometry.dispose()
  mesh.geometry = g
  draw()
}
let landmarker
const msg = (t) => ($('status').textContent = t)
function restore() {
  portrait?.texture?.dispose()
  portrait = null
  painted = false
  faces = headFaces
  headBase = decode(GNM_DATA.templateVertices, Float32Array)
  source = 'Mô hình mẫu'
  $('origin').textContent = source
  base = headBase
  reset()
}
function clearFile(all = true) {
  if (all && viewLoading) return
  if (all)
    for (const b of document.querySelectorAll('#cameras .remove')) b.click()
  if (photo) URL.revokeObjectURL(photo.src)
  $('preview').removeAttribute('src')
  photo = null
  $('file').value = ''
  $('preview').hidden = $('fileline').hidden = true
  $('empty').hidden = false
  msg('')
  restore()
  busy(false)
}
$('clear').onclick = clearFile
async function choose(f) {
  if (!f || pending || body || !base) return
  if (
    !['image/png', 'image/jpeg', 'image/webp'].includes(f.type) ||
    f.size > 15 * 1024 ** 2
  )
    return msg('Chọn tệp JPG, PNG hoặc WebP tối đa 15 MB.')
  busy(true)
  const im = new Image()
  im.src = URL.createObjectURL(f)
  try {
    await im.decode()
    if (im.naturalWidth * im.naturalHeight > 40000000) throw Error()
    clearFile(false)
    photo = im
    $('preview').src = im.src
    $('filename').textContent = f.name
    $('empty').hidden = true
    $('preview').hidden = $('fileline').hidden = false
  } catch {
    URL.revokeObjectURL(im.src)
    msg('Không đọc được ảnh hoặc ảnh vượt 40 megapixel.')
  }
  busy(false)
}
$('drop').onclick = () => $('file').click()
$('file').onchange = (e) => choose(e.target.files[0])
$('drop').ondragover = (e) => e.preventDefault()
$('drop').ondrop = (e) => {
  e.preventDefault()
  choose(e.dataTransfer.files[0])
}
async function localFit(img) {
  if (!landmarker) {
    const url =
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304'
    const { FaceLandmarker, FilesetResolver } = await import(
      url + '/vision_bundle.mjs'
    )
    landmarker = await FaceLandmarker.createFromOptions(
      await FilesetResolver.forVisionTasks(url + '/wasm'),
      {
        baseOptions: {
          modelAssetPath:
            'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
        },
        numFaces: 2,
      },
    )
  }
  const result = landmarker.detect(img).faceLandmarks
  if (result.length !== 1)
    throw Error('Cần đúng một khuôn mặt rõ nét trong ảnh.')
  const m = result[0]
  const d = (a, b) =>
    Math.hypot((m[a].x - m[b].x) * img.width, (m[a].y - m[b].y) * img.height)
  const w = d(234, 454),
    h = d(10, 152)
  const factor = (x, t) => clamp((x / t - 1) * 210, -45, 45)
  const v = sculpt(decode(GNM_DATA.templateVertices, Float32Array), {
    width: factor(w / h, 0.81),
    jaw: factor(d(172, 397) / w, 0.8),
    eyes: factor(d(468, 473) / w, 0.46),
    lips: factor(d(61, 291) / w, 0.36),
    nose: factor(d(168, 2) / h, 0.26),
    power: 0,
  })
  for (let i = 0; i < v.length; i += 3) {
    const x = v[i],
      y = v[i + 1],
      z = v[i + 2]
    const weight = (a, b) =>
      Math.exp(-((x / a) ** 2) - ((y - b) / 0.022) ** 2) *
      clamp((z - 0.055) / 0.04, 0, 1)
    v[i + 1] +=
      clamp((d(13, 152) / h - 0.2) * 0.1, -0.008, 0.008) *
        weight(0.042, 0.233) +
      clamp((d(168, 152) / h - 0.59) * 0.12, -0.008, 0.008) *
        weight(0.065, 0.298)
    v[i] += x * clamp(d(98, 327) / w - 0.25, -0.08, 0.08) * weight(0.02, 0.265)
  }
  return { v, m }
}
if (
  ['localhost', '127.0.0.1'].includes(location.hostname) &&
  location.port === '8765'
)
  fetch('./api/gnm')
    .then((r) => r.json())
    .then((r) => {
      $('engine').hidden = !r.ready
      if (r.tripo)
        $('engine').add(new Option('TripoSR · Tượng từ một ảnh', 'tripo'))
      if (r.ready) $('engine').value = 'gnm'
    })
    .catch(() => {})
$('build').onclick = async () => {
  if (!photo || pending) return
  if (viewLoading) return msg('Vui lòng chờ tải xong các góc ảnh.')
  const engine = $('engine').value
  busy(
    true,
    engine === 'tripo' ? 'TripoSR đang dựng tượng…' : 'Đang khớp khuôn mặt…',
  )
  msg('')
  try {
    const c = frameFor(photo)
    let v, next, label
    if (engine === 'tripo') {
      next = await requestStatue(c)
      v = next.vertices
      label = 'TripoSR · 1 ảnh'
    } else {
      let fitResult
      if (engine === 'gnm') {
        busy(true, 'Đang chạy GNM Head Prediction v4…')
        const r = await postImage(c, 'gnm')
        v = new Float32Array(await r.arrayBuffer())
      }
      try {
        fitResult = await localFit(c)
      } catch (error) {
        if (engine !== 'gnm' || photos.size || error.message.startsWith('Cần'))
          throw error
      }
      if (engine !== 'gnm') v = fitResult.v
      if (v.length !== GNM_DATA.numVertices * 3 || !v.every(Number.isFinite))
        throw Error('Lưới trả về không tương thích.')
      busy(true, 'Đang ghép đường viền và màu ảnh…')
      next = fitResult ? await projectPortrait(c, fitResult.m, v) : { count: 1 }
      label =
        (engine === 'gnm' ? 'GNM v4' : 'MediaPipe') +
        ' · ' +
        next.count +
        ' góc'
    }
    portrait?.texture?.dispose()
    headBase = base = v
    portrait = next
    painted = !!next.colors
    faces = next.custom || headFaces
    $('origin').textContent = source = label
    reset()
    fit()
    mesh.rotation.y = 0
    draw()
    msg(
      'Đã dựng ' +
        label +
        (painted
          ? '. Tắt Màu từ ảnh để xem riêng bề mặt.'
          : '. Không khớp được màu ảnh.'),
    )
    $('stage').scrollIntoView({ block: 'nearest' })
  } catch (e) {
    console.error(e)
    msg(
      (/[À-ỹ]/.test(e.message)
        ? e.message
        : 'Không tải được bộ AI. Kiểm tra kết nối hoặc bỏ tách tóc và thử lại.') +
        ' Mô hình chưa cập nhật.',
    )
  } finally {
    busy(false)
  }
}
changeMode(false)
// Orthographic depth envelope. Fill the gap between the outermost two
// surfaces, retaining the silhouette and bridging undercuts along Z.
function solid(v, f, isBody) {
  const n = isBody ? 440 : 300
  let xmin = Infinity,
    xmax = -Infinity
  for (let i = 0; i < v.length; i += 3) {
    xmin = Math.min(xmin, v[i])
    xmax = Math.max(xmax, v[i])
  }
  if (!Number.isFinite(xmax - xmin) || xmax - xmin > 6)
    throw Error('Kiểm tra hướng và chiều cao mô hình.')
  const w = Math.ceil((xmax - xmin) * n) + 5,
    size = w * (n + 5)
  const lo = new Float32Array(size).fill(Infinity),
    hi = new Float32Array(size).fill(-Infinity)
  const xy = v.map((x, i) =>
    i % 3 === 2 ? x : (x + (i % 3 ? 0.5 : -xmin)) * n + 2,
  )
  for (let t = 0; t < f.length; t += 3) {
    const a = f[t] * 3,
      b = f[t + 1] * 3,
      c = f[t + 2] * 3
    const ax = xy[a],
      ay = xy[a + 1],
      bx = xy[b],
      by = xy[b + 1],
      cx = xy[c],
      cy = xy[c + 1]
    const det = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
    if (Math.abs(det) < 1e-8) continue
    const right = Math.max(ax, bx, cx),
      top = Math.max(ay, by, cy)
    for (let y = Math.ceil(Math.min(ay, by, cy)); y <= top; y++)
      for (let x = Math.ceil(Math.min(ax, bx, cx)); x <= right; x++) {
        const u = ((x - ax) * (cy - ay) - (y - ay) * (cx - ax)) / det,
          s = ((y - ay) * (bx - ax) - (x - ax) * (by - ay)) / det
        if (u < 0 || s < 0 || s + u > 1) continue
        const i = y * w + x,
          z = v[a + 2] * (1 - u - s) + v[b + 2] * u + v[c + 2] * s
        lo[i] = Math.min(lo[i], z)
        hi[i] = Math.max(hi[i], z)
      }
  }
  if (!isBody && !portrait?.custom && $('trim').checked) {
    // Cut through the neck above the open shoulder boundary.
    const y0 = Math.round(n * 0.245) + 2
    for (let i = 0; i < y0 * w; i++) {
      lo[i] = Infinity
      hi[i] = -Infinity
    }
  }
  if (!isBody && !portrait?.custom && !$('trim').checked) {
    // Continue the open shoulder rim down to the lowest horizontal plane.
    for (let x = 2; x < w - 2; x++) {
      let y = 2
      while (y < n * 0.23 && lo[y * w + x] === Infinity) y++
      if (y >= n * 0.23) continue
      const j = y * w + x
      for (let row = 2; row < y; row++) {
        const i = row * w + x
        lo[i] = Math.min(lo[j], -0.018)
        hi[i] = Math.max(hi[j], 0.018)
      }
    }
  }
  const cell = new Uint8Array(size)
  for (let i = w; i < size - w; i++)
    cell[i] = Number(
      [i, i + 1, i + w, i + w + 1].every((k) => lo[k] < Infinity),
    )
  // Remove diagonal-only contacts so every vertical edge has two faces.
  let changed
  do {
    changed = false
    for (let i = w; i < size - w; i++) {
      if (
        cell[i] === cell[i + w + 1] &&
        cell[i + 1] === cell[i + w] &&
        cell[i] !== cell[i + 1]
      ) {
        cell[cell[i] ? i : i + 1] = 0
        changed = true
      }
    }
  } while (changed)
  largestComponent(cell, w)
  let bottom = size,
    top = 0,
    count = 0
  for (let i = 0; i < size; i++)
    if (cell[i]) {
      bottom = Math.min(bottom, Math.floor(i / w))
      top = Math.max(top, Math.floor(i / w) + 1)
      count += 4
      for (let j of [i - w, i + 1, i + w, i - 1]) if (!cell[j]) count += 2
    }
  if (!count) throw Error('empty')
  const buf = new ArrayBuffer(84 + 50 * count),
    data = new DataView(buf)
  data.setUint32(80, count, true)
  let off = 84
  const k = +$('height').value / (top - bottom)
  function point(i, front) {
    const mid = (hi[i] + lo[i]) * 0.5,
      half = Math.max(0.65 / n, (hi[i] - lo[i]) * 0.5)
    return [
      ((i % w) - w / 2) * k,
      -(mid + (front ? half : -half)) * n * k,
      (Math.floor(i / w) - bottom) * k,
    ]
  }
  const normal = new T.Vector3(),
    ab = new T.Vector3(),
    ac = new T.Vector3()
  function tri(a, b, c) {
    ab.fromArray(b).sub(normal.fromArray(a))
    ac.fromArray(c).sub(normal)
    normal.crossVectors(ab, ac).normalize()
    for (const vec of [normal.toArray(), a, b, c])
      for (const x of vec) {
        data.setFloat32(off, x, true)
        off += 4
      }
    off += 2
  }
  for (let i = 0; i < size; i++)
    if (cell[i]) {
      const ids = [i, i + 1, i + w + 1, i + w],
        front = ids.map((j) => point(j, true)),
        back = ids.map((j) => point(j, false))
      tri(front[0], front[1], front[2])
      tri(front[0], front[2], front[3])
      tri(back[0], back[2], back[1])
      tri(back[0], back[3], back[2])
      ;[i - w, i + 1, i + w, i - 1].forEach((j, a) => {
        if (cell[j]) return
        const b = (a + 1) % 4
        tri(front[b], front[a], back[a])
        tri(front[b], back[a], back[b])
      })
    }
  return buf
}
$('output').onsubmit = async (e) => {
  e.preventDefault()
  $('save').disabled = true
  await new Promise((ok) => setTimeout(ok, 30))
  try {
    const ext = $('format').value,
      v = mesh.geometry.attributes.position.array.subarray(0, base.length)
    const content = await exportMesh(ext, v, faces, +$('height').value)
    const a = document.createElement('a')
    a.href = URL.createObjectURL(
      new Blob([content], { type: 'application/octet-stream' }),
    )
    a.download =
      '3DHuman-' +
      (body ? 'Body' : 'Head') +
      '-' +
      $('height').value +
      'mm.' +
      ext
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 30000)
    dialog.close()
  } catch (e) {
    console.error(e)
    $('note').textContent = 'Không xuất được tệp. ' + e.message
  } finally {
    $('save').disabled = false
  }
}
