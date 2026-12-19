import { existsSync, readFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { test } from 'node:test'

const artifact = (name) => new URL('../dist/honda-s2000-ap1' + name, import.meta.url)
const html = readFileSync(artifact('.html'), 'utf8')

test('Visualizador offline com dezoito prévias WebP incorporadas', () => {
  assert.doesNotMatch(
    html,
    /<script\b[^>]+\bsrc\s*=|<link\b[^>]+\bhref\s*=|@(front|rear|profile|top|doors|engine|gulf[\w-]*|spoon[\w-]*)@/i,
  )
  const posters = Array.from(
    html.matchAll(/data:image\/webp;base64,([A-Za-z0-9+/]+=*)/g),
    (m) => m[1],
  )
  assert.equal(posters.length, 18)
  assert.equal(new Set(posters).size, 18, 'Há prévias repetidas')
  for (const base64 of posters) {
    const bytes = Buffer.from(base64, 'base64')
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF')
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP')
    assert.equal(bytes.readUInt32LE(4) + 8, bytes.length)
  }
})

test('O Honda S2000 AP1 de 2002 oferece as versões normal, Gulf e Spoon e o modo exposição', () => {
  assert.match(html, /Honda S2000 AP1/i)
  assert.match(html, /2002/)
  assert.match(html, /Gulf/)
  assert.match(html, /Spoon/)
  const markup = html.slice(0, html.indexOf('<script'))
  const ids = [...markup.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1])
  assert.equal(ids.length, new Set(ids).size, 'IDs de controle duplicados')
  for (const id of [
    'view',
    'street',
    'sport',
    'arcade',
    'roof',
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
  assert.ok(!ids.includes('pop'))
  assert.equal((markup.match(/data-shot=/g) ?? []).length, 6)
})

// The source package can be built and tested without the optional GLB bundle.
const files = ['.glb', '-gulf.glb', '-spoon.glb', '-exposicao.glb'].map(artifact)
if (files.every((p) => existsSync(p))) await import('./models.mjs')
else
  test(
    'Modelos 3D',
    { skip: 'Para testar os quatro GLBs, extraia honda-s2000-modelos.zip na raiz do projeto.' },
    () => {},
  )
