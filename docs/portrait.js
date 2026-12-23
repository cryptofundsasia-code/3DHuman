// Copyright 2026 Long Ngo. Apache-2.0
// All inputs remain local. Side labels describe where the nose points.
const photos = new Map()
let segmenter,
  portrait = null,
  painted = false,
  viewLoading = 0
function setupPortrait() {
  for (const [key, label] of [
    ['left', 'Trái'],
    ['right', 'Phải'],
    ['rear', 'Sau'],
  ]) {
    const box = document.createElement('div')
    box.innerHTML =
      '<input hidden type="file" accept="image/png,image/jpeg,image/webp"><button><b>+</b><img hidden alt="">' +
      label +
      '</button><button class="remove" hidden aria-label="Bỏ ảnh ' +
      label +
      '">×</button>'
    const [file, pick, remove] = box.children
    function clear() {
      const old = photos.get(key)
      if (old) URL.revokeObjectURL(old.src)
      photos.delete(key)
      file.value = ''
      remove.hidden = pick.lastElementChild.hidden = true
      pick.firstChild.hidden = false
      $('tally').textContent = photos.size + ' / 3'
      if (portrait) msg('Góc ảnh đã thay đổi. Bấm Dựng từ ảnh để cập nhật.')
    }
    pick.onclick = () => {
      if (!pending) file.click()
    }
    remove.onclick = () => {
      if (!pending) clear()
    }
    file.onchange = async () => {
      const f = file.files[0]
      if (!f || pending) return
      if (
        !['image/png', 'image/jpeg', 'image/webp'].includes(f.type) ||
        f.size > 15 * 1024 ** 2
      )
        return msg('Chọn ảnh JPG, PNG hoặc WebP tối đa 15 MB.')
      const im = new Image()
      im.src = URL.createObjectURL(f)
      pick.disabled = true
      remove.disabled = true
      viewLoading++
      try {
        await im.decode()
        if (im.naturalWidth * im.naturalHeight > 40000000) throw Error()
        clear()
        photos.set(key, im)
        pick.lastElementChild.src = im.src
        pick.firstChild.hidden = true
        remove.hidden = pick.lastElementChild.hidden = false
        $('tally').textContent = photos.size + ' / 3'
        $('detailsAI').checked = true
      } catch {
        URL.revokeObjectURL(im.src)
        msg('Không đọc được ảnh phụ.')
      } finally {
        pick.disabled = remove.disabled = false
        viewLoading--
      }
    }
    $('cameras').append(box)
  }
  $('texture').onclick = () => {
    painted = !painted
    renderModel()
  }
  $('engine').onchange = () => {
    const tripo = $('engine').value === 'tripo'
    $('angles').hidden = $('detailLine').hidden = tripo
    msg(
      tripo
        ? 'TripoSR dùng một ảnh. Cắt riêng tượng và giữ đủ vai. Lần chạy đầu có thể mất vài phút.'
        : '',
    )
  }
}
function frameFor(im) {
  const c = document.createElement('canvas'),
    k = Math.min(1, 1200 / Math.max(im.width, im.height))
  c.width = Math.max(1, im.width * k)
  c.height = Math.max(1, im.height * k)
  c.getContext('2d').drawImage(im, 0, 0, c.width, c.height)
  return c
}
async function parsePhoto(c, key, useMask) {
  const w = c.width,
    h = c.height,
    pixels = c.getContext('2d').getImageData(0, 0, w, h).data
  let mask,
    top = h,
    low = 0,
    left = w,
    right = 0
  if (useMask) {
    if (!segmenter) {
      const root =
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304'
      const { ImageSegmenter, FilesetResolver } = await import(
        root + '/vision_bundle.mjs'
      )
      segmenter = await ImageSegmenter.createFromOptions(
        await FilesetResolver.forVisionTasks(root + '/wasm'),
        {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/1/selfie_multiclass_256x256.tflite',
          },
          outputCategoryMask: true,
          outputConfidenceMasks: false,
        },
      )
    }
    const result = segmenter.segment(c)
    try {
      mask = result.categoryMask.getAsUint8Array().slice()
    } finally {
      result.close()
    }
    if (mask.length !== w * h) throw Error('Kích thước mặt nạ không khớp.')
    for (let y = 0; y < h; y += 2)
      for (let x = 0; x < w; x += 2) {
        const id = mask[y * w + x]
        if (id !== 1 && id !== 3) continue
        top = Math.min(top, y)
        low = Math.max(low, y)
        left = Math.min(left, x)
        right = Math.max(right, x)
      }
    if (low - top < 0.1 * h || right - left < 0.08 * w)
      throw Error(
        'AI chưa tách được đầu ở góc ' +
          { front: 'trước', left: 'trái', right: 'phải', rear: 'sau' }[key] +
          '. Đổi ảnh hoặc bỏ góc này.',
      )
  }
  return { key, w, h, pixels, mask, top, low, left, right }
}
// Align the eyes, nose, mouth and chin independently to reduce texture drift.
function projector(m, c) {
  const pt = (i) => [m[i].x * c.width, m[i].y * c.height]
  const [lx, ly] = pt(468),
    [rx, ry] = pt(473)
  const roll = Math.atan2(ry - ly, rx - lx),
    co = Math.cos(roll),
    si = Math.sin(roll)
  const cx = (rx + lx) / 2,
    cy = (ry + ly) / 2
  const loc = (i) => {
    let [x, y] = pt(i)
    return [(x - cx) * co + (y - cy) * si, (y - cy) * co - (x - cx) * si]
  }
  const span = (a, b) => Math.abs(loc(a)[0] - loc(b)[0])
  const k = span(468, 473) / 0.0617
  const rows = [
    [0.187, 152, span(172, 397) / 0.114],
    [0.233, 13, span(61, 291) / 0.05],
    [0.266, 1, span(98, 327) / 0.036],
    [0.303, 168, k],
    [0.358, 10, k],
  ]
  const stops = rows.map(([y, i, s]) => [
    y,
    i === 168 ? 0 : loc(i)[1],
    clamp(s, k * 0.8, k * 1.2),
    i === 168 ? 0 : loc(i)[0],
  ])
  return (x, y) => {
    let a = stops[0],
      b = stops[1]
    for (let i = 1; i < stops.length - 1 && y > stops[i][0]; i++) {
      a = stops[i]
      b = stops[i + 1]
    }
    const t = (y - a[0]) / (b[0] - a[0]),
      r = clamp(t, 0, 1)
    const u = x * (a[2] * (1 - r) + r * b[2]) + a[3] * (1 - r) + r * b[3],
      v = a[1] * (1 - t) + t * b[1]
    return [cx + u * co - v * si, cy + v * co + u * si]
  }
}
function pixel(frame, u, v) {
  const { w, h, mask, pixels } = frame
  if (u < 0 || v < 0 || u >= w || v >= h) return null
  const i = Math.floor(v) * w + Math.floor(u)
  if (mask && !mask[i]) return null
  return [pixels[4 * i], pixels[4 * i + 1], pixels[4 * i + 2], mask?.[i] || 3]
}
// Measure horizontal silhouette bounds in each calibrated view.
function profile(frame) {
  const { w, h, mask, top, low, left, right, key } = frame
  const middle = (left + right) / 2,
    scale = (low - top) / 0.232
  const rows = []
  for (let y = 0; y < h; y++) {
    let l = w,
      r = 0
    for (let x = 0; x < w; x++)
      if (mask[y * w + x]) {
        l = Math.min(l, x)
        r = x
      }
    rows.push([l, r])
  }
  return (x, y, z) => {
    const horizontal =
      key === 'rear' ? -x : (z - 0.035) * (key === 'left' ? -1 : 1)
    const v = top + (0.414 - y) * scale,
      u = middle + horizontal * scale
    const bounds = rows[Math.round(v)]
    if (!bounds || bounds[0] >= bounds[1]) return null
    const side = horizontal > 0 ? 1 : 0
    const edge = bounds[side]
    const q = pixel(frame, clamp(u, bounds[0] + 1, bounds[1] - 1), v)
    return (
      q && {
        q,
        delta: clamp(
          Math.abs(edge - middle) / scale - Math.abs(horizontal),
          -0.009,
          0.016,
        ),
      }
    )
  }
}
async function projectPortrait(c, m, vertices) {
  const useMask = $('detailsAI').checked || photos.size > 0
  const front = await parsePhoto(c, 'front', useMask)
  const camera = projector(m, c),
    extra = [],
    template = decode(GNM_DATA.templateVertices, Float32Array)
  for (const [key, im] of photos) {
    extra.push({
      key,
      project: profile(await parsePhoto(frameFor(im), key, true)),
    })
  }
  const colors = new Float32Array(vertices.length),
    delta = new Float32Array(vertices.length)
  const skin = pixel(front, ...camera(0.038, 0.267)) || [194, 154, 135]
  const brightness = (q) => q[0] * 0.3 + q[1] * 0.6 + q[2] * 0.1
  const smooth = (v) => {
    v = clamp(v, 0, 1)
    return v * v * (3 - 2 * v)
  }
  const profiles = Math.max(1, extra.filter((a) => a.key !== 'rear').length)
  const normals = new T.BufferGeometry()
  normals.setIndex(new T.BufferAttribute(headFaces, 1))
  normals.setAttribute('position', new T.BufferAttribute(vertices, 3))
  normals.computeVertexNormals()
  const n = normals.attributes.normal.array
  const tint = new T.Color()
  for (let i = 0; i < vertices.length; i += 3) {
    const x = vertices[i],
      y = vertices[i + 1],
      z = vertices[i + 2]
    const frontWeight = smooth((z - 0.022) / 0.066)
    const sample = pixel(front, ...camera(template[i], template[i + 1]))
    let rgb = [0, 0, 0],
      sum = 0,
      relief = 0
    function accumulate(q, w) {
      if (!q || !w) return
      for (let j = 0; j < 3; j++) rgb[j] += q[j] * w
      sum += w
      const dark = clamp((brightness(skin) - brightness(q)) / 95, 0, 1)
      const beard =
        y > 0.18 &&
        y < 0.252 &&
        z > 0.098 &&
        !(Math.abs(x) < 0.028 && Math.abs(y - 0.233) < 0.008)
      if (useMask)
        relief +=
          w *
          (q[3] === 1
            ? 0.009 + dark * 0.004
            : q[3] === 4
              ? 0.005 + dark * 0.002
              : beard
                ? dark * 0.005
                : 0)
    }
    accumulate(sample, frontWeight)
    for (const { key, project } of extra) {
      const side =
        key === 'rear'
          ? smooth((0.04 - z) / 0.085)
          : smooth((key === 'left' ? x : -x) / 0.067)
      if (!side) continue
      const p = project(x, y, z)
      if (!p) continue
      accumulate(p.q, side * side * (1 - frontWeight * 0.92))
      const axis = key === 'rear' ? 0 : 2
      const edge = axis === 0 ? x : z - 0.035
      delta[i + axis] +=
        (Math.sign(edge) *
          p.delta *
          0.42 *
          smooth((Math.abs(edge) - 0.04) / 0.035) *
          smooth((y - 0.16) / 0.05)) /
        (axis === 2 ? profiles : 1)
    }
    if (sum < 0.1) {
      const proxy = sample && sample[3] === 1 && y > 0.32 ? sample : skin
      accumulate(proxy, 0.1 - sum)
    }
    tint
      .setRGB(...rgb.map((a) => clamp(a / sum / 255, 0, 1)), T.SRGBColorSpace)
      .toArray(colors, i)
    const amount = relief / sum
    for (let j = 0; j < 3; j++) delta[i + j] += n[i + j] * amount
  }
  normals.dispose()
  // Smooth only the added detail. Preserve the predicted face underneath.
  for (let pass = 0; pass < 3; pass++) {
    const acc = delta.slice(),
      num = new Uint16Array(delta.length / 3).fill(1)
    for (let k = 0; k < headFaces.length; k += 3)
      for (let j = 0; j < 3; j++) {
        const a = headFaces[k + j],
          b = headFaces[k + ((j + 1) % 3)]
        num[a]++
        for (let t = 0; t < 3; t++) acc[3 * a + t] += delta[3 * b + t]
      }
    for (let i = 0; i < delta.length; i++)
      delta[i] = 0.3 * delta[i] + (0.7 * acc[i]) / num[Math.floor(i / 3)]
  }
  return {
    colors,
    delta,
    count: extra.length + 1,
    useMask,
    ...photoMap(front, camera, template, colors),
  }
}
async function postImage(c, path) {
  const r = await fetch('./api/' + path, {
    method: 'POST',
    body: await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.96)),
  })
  if (!r.ok)
    throw Error(
      'Dịch vụ ' + path + ' chưa dựng được ảnh. Kiểm tra nhật ký Python.',
    )
  return r
}
async function requestStatue(c) {
  const buf = await (await postImage(c, 'tripo')).arrayBuffer()
  const [n, f] = new Uint32Array(buf, 0, 2)
  if (!n || !f || 8 + 24 * n + 12 * f !== buf.byteLength)
    throw Error('Dữ liệu tượng không hợp lệ.')
  const vertices = new Float32Array(buf, 8, n * 3),
    colors = new Float32Array(buf, 8 + n * 12, n * 3),
    custom = new Uint32Array(buf, 8 + n * 24, f * 3)
  if (
    !vertices.every(Number.isFinite) ||
    !colors.every(Number.isFinite) ||
    custom.some((i) => i >= n)
  )
    throw Error('Lưới không hợp lệ.')
  return { vertices, colors, custom }
}
// Project only visible facial regions into a cropped texture. Unseen vertices
// sample a white strip and retain their multi-view vertex colors.
function photoMap(frame, camera, reference, colors) {
  const [cx, cy] = camera(0, 0.303)
  const k = Math.abs(camera(0.065, 0.303)[0] - cx) / 0.065
  const side = Math.min(1024, Math.max(256, Math.round(k * 0.27)))
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = side
  const ctx = canvas.getContext('2d')
  const image = ctx.createImageData(side, side),
    bytes = image.data
  bytes.fill(255)
  const scale = side / (k * 0.27)
  const uv = new Float32Array((reference.length / 3) * 2),
    gain = colors.slice()
  for (let i = 0; i < reference.length; i += 3) {
    const x = reference[i],
      y = reference[i + 1],
      z = reference[i + 2]
    const [u, v] = camera(x, y)
    const a = (u - cx) * scale + side * 0.5,
      b = (v - cy) * scale + side * 0.48
    const on =
      z > 0.088 &&
      y > 0.18 &&
      a > 5 &&
      a < side - 5 &&
      b > 5 &&
      b < side - 5 &&
      pixel(frame, u, v)
    const id = i / 3
    uv[2 * id] = (on ? a : 2) / side
    uv[2 * id + 1] = (on ? b : 2) / side
    if (on) gain[i] = gain[i + 1] = gain[i + 2] = 1
  }
  // Mark triangles that have all three corners on the front image.
  ctx.fillStyle = 'white'
  for (let i = 0; i < headFaces.length; i += 3) {
    const a = headFaces[i] * 2,
      b = headFaces[i + 1] * 2,
      c = headFaces[i + 2] * 2
    if (Math.min(uv[a], uv[b], uv[c]) * side < 4) continue
    ctx.beginPath()
    ctx.moveTo(uv[a] * side, uv[a + 1] * side)
    ctx.lineTo(uv[b] * side, uv[b + 1] * side)
    ctx.lineTo(uv[c] * side, uv[c + 1] * side)
    ctx.closePath()
    ctx.fill()
    ctx.lineWidth = 3
    ctx.strokeStyle = '#fff'
    ctx.stroke()
  }
  const coverage = ctx.getImageData(0, 0, side, side).data
  for (let i = 0; i < side * side; i++) {
    if (!coverage[4 * i + 3]) continue
    const q = pixel(
      frame,
      cx + ((i % side) - side * 0.5) / scale,
      cy + (Math.floor(i / side) - side * 0.48) / scale,
    )
    if (q) for (let ch = 0; ch < 3; ch++) bytes[4 * i + ch] = q[ch]
  }
  ctx.putImageData(image, 0, 0)
  const texture = new T.CanvasTexture(canvas)
  texture.flipY = false
  texture.colorSpace = T.SRGBColorSpace
  // Split the texture boundary so no triangle interpolates across the atlas.
  const seams = [],
    lookup = new Map(),
    triangles = headFaces.slice()
  const count = reference.length / 3
  for (let t = 0; t < triangles.length; t += 3) {
    if ([0, 1, 2].every((j) => uv[2 * triangles[t + j]] * side > 4)) continue
    for (let j = 0; j < 3; j++) {
      const id = triangles[t + j]
      if (uv[id * 2] * side <= 4) continue
      if (!lookup.has(id)) {
        lookup.set(id, count + seams.length)
        seams.push(id)
      }
      triangles[t + j] = lookup.get(id)
    }
  }
  function expand(input) {
    const out = new Float32Array(input.length + seams.length * 3)
    out.set(input)
    seams.forEach((id, i) =>
      out.set(input.subarray(3 * id, 3 * id + 3), input.length + 3 * i),
    )
    return out
  }
  const coords = new Float32Array((count + seams.length) * 2).fill(2 / side)
  coords.set(uv)
  const diffuse = expand(colors)
  diffuse.set(gain)
  texture.generateMipmaps = false
  texture.minFilter = T.LinearFilter
  return { texture, uv: coords, gain: diffuse, triangles, expand }
}
