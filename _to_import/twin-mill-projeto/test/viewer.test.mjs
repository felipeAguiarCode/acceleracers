import { readFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { test } from 'node:test'

const html = readFileSync(new URL('../dist/twin-mill.html', import.meta.url), 'utf8')
const markup = html.slice(0, html.indexOf('<script'))
test('O visualizador incorpora o JavaScript, o CSS e as 18 vistas sem WebGL', () => {
  assert.doesNotMatch(
    html,
    /<script\b[^>]+\bsrc\s*=|<link\b[^>]+\bhref\s*=|@(front|rear|profile|top|doors|engine|(?:teku|metal)[\w-]*)@/i,
  )
  const gallery = Array.from(
    html.matchAll(/data:image\/webp;base64,([A-Za-z0-9+/]+=*)/g),
    (m) => m[1],
  )
  assert.equal(gallery.length, 18)
  assert.equal(new Set(gallery).size, 18)
  for (const source of gallery) {
    const bytes = Buffer.from(source, 'base64')
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF')
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP')
    assert.equal(bytes.readUInt32LE(4) + 8, bytes.length)
  }
})
test('As versões e os controles correspondem à cabine basculante e aos V8', () => {
  const ids = Array.from(markup.matchAll(/\bid="([^"]+)"/g), (m) => m[1])
  assert.equal(ids.length, new Set(ids).size)
  assert.match(markup, /Twin Mill/i)
  assert.match(markup, /1969/)
  assert.match(markup, /borboletas/i)
  assert.match(markup, /cobertura da cabine/i)
  assert.doesNotMatch(markup, /Power Rage|Tide|Blaze|capô|duas portas/i)
  for (const [id, label] of Object.entries({ street: 'Normal', sport: 'Teku', silk: 'Maniacs' })) {
    const button = new RegExp('<button[^>]*id="' + id + '"[^>]*>([^<]*)</button>').exec(markup)
    assert.equal(button?.[1], label)
  }
  for (const id of [
    'view',
    'throttle',
    'rims',
    'display',
    'hood',
    'doors',
    'windows',
    'trunk',
    'brakes',
    'bulbs',
    'high',
    'fog',
    'camera',
    'download',
    'still',
    'full',
    'night',
    'studio',
    'dial',
    'boardsCam',
    'wingCam',
  ]) {
    assert.ok(ids.includes(id), id)
  }
  assert.equal(Array.from(markup.matchAll(/data-shot=/g)).length, 6)
})
