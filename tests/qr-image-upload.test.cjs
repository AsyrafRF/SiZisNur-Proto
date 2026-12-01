const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const root = path.resolve(__dirname, '..')
const helperSource = fs.readFileSync(path.join(root, 'js/qr-image.js'), 'utf8')

function createHarness({ codes = [{ rawValue: 'SIZISNUR|TN-ANNUR|TR-001|AM-000001' }], width = 1200, height = 900, barcode = true } = {}) {
  const listeners = {}
  let bitmapClosed = false
  let detectorOptions = null
  let bitmapCreated = 0
  let inputClicked = 0
  const hiddenInput = { click() { inputClicked += 1 } }
  const document = {
    addEventListener(type, listener) { (listeners[type] ||= []).push(listener) },
    getElementById(id) { return id === 'qr-file' ? hiddenInput : null },
  }
  const window = {
    document,
    createImageBitmap: async () => {
      bitmapCreated += 1
      return { width, height, close() { bitmapClosed = true } }
    },
  }
  if (barcode) {
    window.BarcodeDetector = class {
      constructor(options) { detectorOptions = options }
      async detect() { return codes }
    }
  }
  const context = { window, Error, Set, Number, String, Array, Object, Promise }
  vm.createContext(context)
  vm.runInContext(helperSource, context, { timeout: 5000 })
  return {
    api: window.SiZisNurQRImage,
    listeners,
    get bitmapClosed() { return bitmapClosed },
    get detectorOptions() { return detectorOptions },
    get bitmapCreated() { return bitmapCreated },
    get inputClicked() { return inputClicked },
  }
}

async function run() {
  {
    const harness = createHarness()
    const token = await harness.api.decode({ type: 'image/png', size: 2048 })
    assert.equal(token, 'SIZISNUR|TN-ANNUR|TR-001|AM-000001')
    assert.deepEqual(JSON.parse(JSON.stringify(harness.detectorOptions)), { formats: ['qr_code'] })
    assert.equal(harness.bitmapClosed, true, 'decoded bitmap is released from memory')
  }
  {
    const harness = createHarness()
    await assert.rejects(harness.api.decode({ type: 'image/svg+xml', size: 1000 }), /Format gambar harus/)
    await assert.rejects(harness.api.decode({ type: 'image/png', size: 10 * 1024 * 1024 + 1 }), /melebihi batas 10 MB/)
    assert.equal(harness.bitmapCreated, 0, 'invalid uploads are rejected before image decoding')
  }
  {
    const harness = createHarness({ barcode: false })
    await assert.rejects(harness.api.decode({ type: 'image/jpeg', size: 1000 }), /belum mendukung pembacaan QR/)
    assert.equal(harness.bitmapCreated, 0)
  }
  {
    const harness = createHarness({ codes: [] })
    await assert.rejects(harness.api.decode({ type: 'image/jpeg', size: 1000 }), /QR tidak ditemukan/)
    assert.equal(harness.bitmapClosed, true, 'bitmap is also released after failed decode')
  }
  {
    const harness = createHarness({ codes: [{ rawValue: 'QR-1' }, { rawValue: 'QR-2' }] })
    await assert.rejects(harness.api.decode({ type: 'image/webp', size: 1000 }), /lebih dari satu QR/)
    assert.equal(harness.bitmapClosed, true)
  }
  {
    const harness = createHarness({ width: 9000, height: 9000 })
    await assert.rejects(harness.api.decode({ type: 'image/avif', size: 1000 }), /Resolusi gambar terlalu besar/)
    assert.equal(harness.bitmapClosed, true)
  }
  {
    const harness = createHarness()
    const trigger = { dataset: { qrImageTrigger: 'qr-file' } }
    for (const listener of harness.listeners.click || []) {
      listener({ target: { closest(selector) { return selector === '[data-qr-image-trigger]' ? trigger : null } } })
    }
    assert.equal(harness.inputClicked, 1, 'shared upload trigger opens the matching file picker')
  }

  // All camera-based QR entry points expose the same image upload affordance.
  const portal = fs.readFileSync(path.join(root, 'js/public-portal.js'), 'utf8')
  const intake = fs.readFileSync(path.join(root, 'js/public-intake.js'), 'utf8')
  const revision = fs.readFileSync(path.join(root, 'js/revision-v5.js'), 'utf8')
  for (const [source, kind] of [
    [portal, 'public-portal'], [intake, 'public-card'], [revision, 'amil'],
    [revision, 'volunteer'], [revision, 'muzakki-card'],
  ]) {
    assert.ok(source.includes(`data-qr-image-scan="${kind}"`), `${kind} scanner exposes image upload`)
    assert.ok(source.includes('data-qr-image-trigger='), `${kind} scanner has a file picker trigger`)
  }
  assert.ok(portal.includes("document.addEventListener('change', onPublicChange)"), 'public portal routes decoded text through its existing verifier')
  assert.ok(intake.includes("document.addEventListener('change', onChange)"), 'public intake routes decoded text through tenant-bound card lookup and OTP flow')
  assert.ok(revision.includes("if (field?.dataset?.qrImageScan) { handleQrImageUpload(field); return }") , 'Amil, Volunteer, and counter scans use their existing validation paths')
  assert.doesNotMatch(helperSource, /fetch\s*\(|XMLHttpRequest|localStorage/, 'image bytes are neither uploaded nor persisted by the shared helper')

  console.log('PASS — pembaca QR gambar lokal, batas tipe/ukuran/resolusi/jumlah QR/payload, pelepasan bitmap, pemilih file, dan kelima titik scan kamera')
}

run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
