const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const root = path.resolve(__dirname, '..')
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8')
const html = read('index.html')
const enhancer = read('js/ui-enhancements.js')
const landing = read('js/revision-v5.js')
const styles = read('css/ui-enhancements.css')
const serviceWorker = read('service-worker.js')

test('Iconify mapping covers the interface glyphs and dynamically rendered views', () => {
  const glyphs = [
    '◫', '⌂', '♙', '▦', '⚙', '◷', '♧', '▤', '▣', '⇥', '▥', '▧', '✉', '⊙', '◈', '◎', '◇',
    '☰', '◐', '◉', '?', '✓', '↗', '→', '↓', '←', '↻', '↺', '⬇', '⬆', '⌫', '✎', '✦', '⌁', '⌄',
    '⇄', '⌘', '●', '💵', '🍚', '👤', '👪', '🤝', '☪', '۞', '…', '×', '＋',
  ]
  for (const glyph of glyphs) {
    assert.ok(enhancer.includes(`'${glyph}'`), `Iconify map must include ${glyph}`)
  }
  assert.match(enhancer, /MutationObserver/)
  assert.match(enhancer, /characterData:\s*true/)
  assert.match(enhancer, /node\.nodeType\s*===\s*3/)
  assert.match(enhancer, /https:\/\/code\.iconify\.design\/iconify-icon/)
  assert.match(html, /css\/ui-enhancements\.css/)
  assert.match(html, /js\/ui-enhancements\.js/)
})

test('Landing page has AOS reveals, floating hero preview, and an interactive looping demo', () => {
  for (const stage of [0, 1, 2, 3]) {
    assert.ok(landing.includes(`data-demo-stage="${stage}"`), `demo stage ${stage} must exist`)
  }
  assert.match(landing, /class="lp-product-visual" data-aos="fade"/)
  assert.match(landing, /data-lp-demo-toggle/)
  assert.match(enhancer, /window\.setInterval\([\s\S]*?1900/)
  assert.match(enhancer, /% steps\.length/)
  assert.match(styles, /@keyframes sn-hero-float/)
  assert.match(styles, /prefers-reduced-motion:\s*reduce/)
  assert.match(enhancer, /IntersectionObserver/)
})

test('New UI assets are included in the versioned offline application shell', () => {
  assert.match(serviceWorker, /sizisnur-shell-v21-20261207-mustahik-registration-card/)
  assert.match(serviceWorker, /\.\/css\/ui-enhancements\.css/)
  assert.match(serviceWorker, /\.\/js\/ui-enhancements\.js/)
})
