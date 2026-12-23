// Copyright 2026 Long Ngo. Apache-2.0
function largestComponent(cell, width) {
  const seen = new Uint8Array(cell.length),
    queue = new Int32Array(cell.length)
  let best = []
  for (let i = 0; i < cell.length; i++) {
    if (!cell[i] || seen[i]) continue
    let end = 1
    queue[0] = i
    seen[i] = 1
    for (let k = 0; k < end; k++) {
      const j = queue[k]
      for (const x of [j - 1, j + 1, j - width, j + width])
        if (cell[x] && !seen[x]) {
          queue[end++] = x
          seen[x] = 1
        }
    }
    if (end > best.length) best = queue.slice(0, end)
  }
  cell.fill(0)
  for (const j of best) cell[j] = 1
}
// Weld identical STL vertices and verify opposite directed edge pairs.
function checkSolid(buf) {
  const d = new DataView(buf),
    n = d.getUint32(80, true),
    xyz = [],
    idx = [],
    map = new Map(),
    edges = new Map()
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < 3; j++) {
      const off = 96 + i * 50 + 12 * j
      const v = [0, 4, 8].map((k) => d.getFloat32(off + k, true))
      if (!v.every(Number.isFinite)) throw Error('Tọa độ không hợp lệ.')
      const key = v.join(',')
      if (!map.has(key)) {
        map.set(key, xyz.length)
        xyz.push(v)
      }
      idx.push(map.get(key))
    }
    for (let j = 0; j < 3; j++) {
      const a = idx[3 * i + j],
        b = idx[3 * i + ((j + 1) % 3)],
        key = Math.min(a, b) * 10000000 + Math.max(a, b)
      const prev = edges.get(key),
        sign = a < b ? 1 : -1
      if (a === b || (prev !== undefined && prev !== -sign))
        throw Error('Cạnh trùng hoặc ngược hướng.')
      edges.set(key, prev === undefined ? sign : 0)
    }
  }
  for (const val of edges.values()) if (val) throw Error('Còn cạnh hở.')
  return { xyz, idx }
}
async function exportMesh(ext, v, f, h) {
  if (ext === 'stl' || ext === '3mf') {
    const stl = solid(v, f, body),
      checked = checkSolid(stl)
    return ext === 'stl' ? stl : threeMF(checked)
  }
  const colors = painted && !body ? portrait?.colors : null
  const rgb = colors || new Float32Array(v.length)
  if (!colors)
    for (let i = 0; i < v.length; i += 3) material.color.toArray(rgb, i)
  if (ext === 'glb') return glb(v, f, rgb, h)
  const ply = ext === 'ply',
    lines = ply
      ? [
          'ply',
          'format ascii 1.0',
          'comment 3DHuman mm Z-up',
          'element vertex ' + v.length / 3,
          'property float x',
          'property float y',
          'property float z',
          'property uchar red',
          'property uchar green',
          'property uchar blue',
          'element face ' + f.length / 3,
          'property list uchar int vertex_indices',
          'end_header',
        ]
      : ['# 3DHuman | Long Ngo | mm Z-up | sRGB vertex colors']
  const color = new T.Color()
  for (let i = 0; i < v.length; i += 3) {
    const pos = [v[i] * h, -v[i + 2] * h, (v[i + 1] + 0.5) * h].map((n) =>
      n.toFixed(6),
    )
    const c = color
      .fromArray(rgb, i)
      .convertLinearToSRGB()
      .toArray()
      .map((n) => (ply ? Math.round(n * 255) : n.toFixed(5)))
    lines.push((ply ? '' : 'v ') + pos.concat(c).join(' '))
  }
  const offset = ply ? 0 : 1
  for (let i = 0; i < f.length; i += 3)
    lines.push(
      (ply ? '3 ' : 'f ') +
        (f[i] + offset) +
        ' ' +
        (f[i + 1] + offset) +
        ' ' +
        (f[i + 2] + offset),
    )
  return lines.join('\n') + '\n'
}
const bytes = (s) => new TextEncoder().encode(s)
async function glb(v, f, color, h) {
  const photo = !body && painted && portrait?.texture
  let normals = mesh.geometry.attributes.normal.array.subarray(0, v.length)
  if (photo) {
    color = portrait.gain
    f = portrait.triangles
    v = portrait.expand(v)
    normals = portrait.expand(normals)
  }
  const pos = v.map((x, i) => ((x + (i % 3 === 1 ? 0.5 : 0)) * h) / 1000)
  const arrays = [pos, normals, color, new Uint32Array(f)]
  if (photo) arrays.push(portrait.uv)
  let length = 0
  const bufferViews = arrays.map((a, i) => {
    const b = {
      buffer: 0,
      byteOffset: length,
      byteLength: a.byteLength,
      target: i === 3 ? 34963 : 34962,
    }
    length += a.byteLength
    return b
  })
  const accessors = arrays.map((a, i) => ({
    bufferView: i,
    componentType: i === 3 ? 5125 : 5126,
    count: i === 3 ? a.length : a.length / 3,
    type: i === 3 ? 'SCALAR' : 'VEC3',
  }))
  const extras = {}
  const attributes = { POSITION: 0, NORMAL: 1, COLOR_0: 2 }
  const pbr = { metallicFactor: 0, roughnessFactor: 0.72 }
  if (photo) {
    const png = new Uint8Array(
      await (
        await new Promise((resolve) => photo.image.toBlob(resolve, 'image/png'))
      ).arrayBuffer(),
    )
    const padding = (4 - (png.length % 4)) % 4
    bufferViews.push({ buffer: 0, byteOffset: length, byteLength: png.length })
    arrays.push(png, new Uint8Array(padding))
    length += png.length + padding
    accessors[4].count = pos.length / 3
    accessors[4].type = 'VEC2'
    attributes.TEXCOORD_0 = 4
    extras.images = [{ bufferView: 5, mimeType: 'image/png' }]
    extras.textures = [{ source: 0 }]
    pbr.baseColorTexture = { index: 0 }
  }
  const bounds = new T.Box3().setFromArray(pos)
  Object.assign(accessors[0], {
    min: bounds.min.toArray(),
    max: bounds.max.toArray(),
  })
  const json = bytes(
    JSON.stringify({
      asset: { version: '2.0', generator: '3DHuman / Long Ngo' },
      scene: 0,
      scenes: [{ nodes: [0] }],
      nodes: [{ mesh: 0 }],
      meshes: [{ primitives: [{ attributes, indices: 3, material: 0 }] }],
      ...extras,
      materials: [{ doubleSided: true, pbrMetallicRoughness: pbr }],
      buffers: [{ byteLength: length }],
      bufferViews,
      accessors,
    }),
  )
  const pad = (4 - (json.length % 4)) % 4
  return new Blob([
    new Uint32Array([
      0x46546c67,
      2,
      28 + json.length + pad + length,
      json.length + pad,
      0x4e4f534a,
    ]),
    json,
    bytes(' '.repeat(pad)),
    new Uint32Array([length, 0x004e4942]),
    ...arrays,
  ])
}
// Minimal OPC package. Store UTF-8 XML parts with ZIP CRC-32, no network dependencies.
function threeMF({ xyz, idx }) {
  const model = [
    '<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xml:lang="vi-VN" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><object id="1" type="model"><mesh><vertices>',
  ]
  for (const [x, y, z] of xyz)
    model.push('<vertex x="' + x + '" y="' + y + '" z="' + z + '"/>')
  model.push('</vertices><triangles>')
  for (let i = 0; i < idx.length; i += 3)
    model.push(
      '<triangle v1="' +
        idx[i] +
        '" v2="' +
        idx[i + 1] +
        '" v3="' +
        idx[i + 2] +
        '"/>',
    )
  model.push(
    '</triangles></mesh></object></resources><build><item objectid="1"/></build></model>',
  )
  const files = {
    '[Content_Types].xml':
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>',
    '_rels/.rels':
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel" Target="/3D/3dmodel.model"/></Relationships>',
    '3D/3dmodel.model': model.join(''),
  }
  const parts = [],
    central = []
  let off = 0,
    total = 0
  const table = Uint32Array.from({ length: 256 }, (_, i) => {
    for (let j = 0; j < 8; j++) i = (i >>> 1) ^ (i & 1 ? 0xedb88320 : 0)
    return i
  })
  for (const [name, xml] of Object.entries(files)) {
    const path = bytes(name),
      payload = bytes(xml)
    let crc = -1
    for (const b of payload) crc = (crc >>> 8) ^ table[(crc ^ b) & 255]
    const fields = new Uint16Array([20, 0, 0, 0, 33]),
      sizes = new Uint32Array([~crc, payload.length, payload.length]),
      names = new Uint16Array([path.length, 0])
    parts.push(
      new Uint32Array([0x04034b50]),
      fields,
      sizes,
      names,
      path,
      payload,
    )
    central.push(
      new Uint32Array([0x02014b50]),
      new Uint16Array([20]),
      fields,
      sizes,
      names,
      new Uint16Array(5),
      new Uint32Array([off]),
      path,
    )
    off += 30 + path.length + payload.length
    total += 46 + path.length
  }
  return new Blob([
    ...parts,
    ...central,
    new Uint32Array([0x06054b50]),
    new Uint16Array([0, 0, 3, 3]),
    new Uint32Array([total, off]),
    new Uint16Array([0]),
  ])
}
