import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

test('goal stage and whole-route meters have a single thickness without merging their colors', () => {
  const css = readFileSync(new URL('../public/style.css', import.meta.url), 'utf8')
  assert.match(css, /\.stage-bar,\.route-summary \.track\{height:10px;border-radius:999px;overflow:hidden\}/)
  assert.match(css, /\.stage-bar i,\.stage-bar em,\.route-summary \.track b\{border-radius:999px\}/)
  assert.doesNotMatch(css, /\.route-summary \.track\{height:5px/)
  assert.match(css, /\.stage-bar em\{background:#ff803d/)
  assert.match(css, /\.track b\{display:block;height:100%;background:var\(--ac\)/)
})
