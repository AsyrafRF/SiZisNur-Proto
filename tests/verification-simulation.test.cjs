const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const source = fs.readFileSync(path.join(__dirname, '..', 'js/verification-simulation.js'), 'utf8')
const copied = []
const timers = []
const body = {
  children: [],
  appendChild(node) { node.parentNode = this; this.children.push(node); return node },
  removeChild(node) { this.children = this.children.filter((item) => item !== node); node.parentNode = null; return node },
}
class FakeElement {
  constructor(tag) { this.tagName = tag; this.style = {}; this.listeners = {}; this.parentNode = null; this.innerHTML = ''; this.value = '' }
  setAttribute() {}
  select() {}
  remove() { this.parentNode?.removeChild(this) }
  addEventListener(type, fn) { this.listeners[type] = fn }
  click() { this.listeners.click?.() }
  querySelector(selector) {
    this.buttons ||= new Map()
    if (!this.buttons.has(selector)) this.buttons.set(selector, new FakeElement('button'))
    return this.buttons.get(selector)
  }
}
const document = {
  body,
  createElement(tag) { return new FakeElement(tag) },
  execCommand() { return true },
}
const window = {
  __SiZisNurBridge: { toast(message, type) { window.lastToast = { message, type } } },
  setTimeout(fn, ms) { const timer = { fn, ms, cleared: false }; timers.push(timer); return timer },
  clearTimeout(timer) { if (timer) timer.cleared = true },
}
const navigator = { clipboard: { async writeText(value) { copied.push(value) } } }
vm.runInNewContext(source, { window, document, navigator })
const simulator = window.__SIZISNUR_VERIFICATION_SIMULATION
assert.ok(simulator, 'the verification simulator is exposed')

;(async () => {
  const emailHost = simulator.showEmailMessage({ destination: 'demo@example.test', code: '123456' })
  assert.equal(body.children.length, 1)
  assert.match(emailHost.innerHTML, /demo@example\.test/)
  assert.match(emailHost.innerHTML, /123456/)
  assert.match(emailHost.innerHTML, /Salin kode/)
  assert.match(emailHost.innerHTML, /tertutup otomatis dalam 20 detik/)
  const emailTimer = timers.at(-1)
  assert.equal(emailTimer.ms, 20000)
  emailHost.querySelector('[data-vs-copy]').click()
  await new Promise((resolve) => setImmediate(resolve))
  assert.deepEqual(copied, ['123456'])
  assert.equal(window.lastToast.type, 'success')
  emailTimer.fn()
  assert.equal(body.children.length, 0, 'email message closes automatically')

  let verified = 0
  const waHost = simulator.showWhatsAppMessage({ destination: '+6281234567890', onVerify() { verified += 1 } })
  assert.match(waHost.innerHTML, /FlowKirim Verify/)
  assert.match(waHost.innerHTML, /Tap-to-Verify/)
  assert.match(waHost.innerHTML, /Tidak perlu mengetik atau menyalin kode OTP/)
  assert.doesNotMatch(waHost.innerHTML, /data-vs-copy|Salin kode|<input/i)
  waHost.querySelector('[data-vs-verify]').click()
  assert.equal(verified, 1, 'Tap-to-Verify calls the supplied completion callback once')
  assert.equal(body.children.length, 0, 'WhatsApp message closes after verification')

  simulator.showEmailMessage({ destination: 'again@example.test', code: '654321' })
  const latestTimer = timers.at(-1)
  simulator.close()
  assert.equal(body.children.length, 0)
  assert.equal(latestTimer.cleared, true, 'manual close cancels the dismissal timer')
  console.log('PASS verification-simulation: email popup/copy/auto-dismiss, WhatsApp Tap-to-Verify and manual close')
})().catch((error) => { console.error(error); process.exitCode = 1 })
