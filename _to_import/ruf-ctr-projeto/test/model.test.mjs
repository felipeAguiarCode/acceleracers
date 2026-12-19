import { existsSync, readFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { test } from 'node:test'

const artifact = (name) => new URL('../dist/ruf-ctr-1987' + name, import.meta.url)
const html = readFileSync(artifact('.html'), 'utf8')

test('Visualizador offline com doze prévias WebP incorporadas', () => {
  assert.doesNotMatch(
    html,
    /<script\b[^>]+\bsrc\s*=|<link\b[^>]+\bhref\s*=|@(front|rear|profile|top|doors|engine|rexy[\w-]*)@/i,
  )
  const posters = Array.from(
    html.matchAll(/data:image\/webp;base64,([A-Za-z0-9+/]+=*)/g),
    (m) => m[1],
  )
  assert.equal(posters.length, 12)
  assert.equal(new Set(posters).size, 12, 'Há prévias repetidas')
  for (const base64 of posters) {
    const bytes = Buffer.from(base64, 'base64')
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF')
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP')
    assert.equal(bytes.readUInt32LE(4) + 8, bytes.length)
  }
})

test('O RUF CTR Yellowbird de 1987 oferece as versões normal e REXY e o modo exposição', () => {
  assert.match(html, /RUF CTR Yellowbird/i)
  assert.match(html, /1987/)
  assert.match(html, /REXY/)
  const markup = html.slice(0, html.indexOf('<script'))
  const ids = [...markup.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1])
  assert.equal(ids.length, new Set(ids).size, 'IDs de controle duplicados')
  for (const id of [
    'view',
    'street',
    'sport',
    'display',
    'seats',
    'throttle',
    'fog',
    'high',
    'windows',
    'doors',
    'hood',
    'trunk',
    'rims',
    'download',
    'camera',
  ]) {
    assert.ok(ids.includes(id), id)
  }
  assert.ok(!ids.includes('castrol'))
})

// The source package can be built and tested without the optional GLB bundle.
const files = ['.glb', '-rexy.glb', '-exposicao.glb'].map(artifact)
if (files.every((p) => existsSync(p))) await import('./models.mjs')
else
  test(
    'Modelos 3D',
    { skip: 'Para testar os três GLBs, extraia ruf-ctr-modelos.zip na raiz do projeto.' },
    () => {},
  )
