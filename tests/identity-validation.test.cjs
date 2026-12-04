const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const crypto = require('node:crypto')

const root = path.resolve(__dirname, '..')
let source = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8')
source = source.replace('render();\n})();', 'window.__SiZisNurTest={html:()=>elements.app.innerHTML};\nrender();\n})();')
for (const file of ['js/revision-v5.js', 'js/identity-validation.js']) source += `\n;\n${fs.readFileSync(path.join(root, file), 'utf8')}`
class MemoryStorage {
  constructor() { this.values = new Map() }
  getItem(key) { return this.values.get(key) || null }
  setItem(key, value) { this.values.set(key, String(value)) }
  removeItem(key) { this.values.delete(key) }
}
const localStorage = new MemoryStorage()
const sessionStorage = new MemoryStorage()
const elements = { app: { innerHTML: '' }, 'modal-root': { innerHTML: '' }, 'toast-host': { innerHTML: '' } }
const document = {
  body: { classList: { toggle() {} } },
  getElementById(id) { return elements[id] || (elements[id] = { innerHTML: '', textContent: '', hidden: false, dataset: {} }) },
  addEventListener() {}, removeEventListener() {}, querySelector() { return null }, querySelectorAll() { return [] },
  createElement() { return { style: {}, click() {}, remove() {}, setAttribute() {} } },
}
const window = { localStorage, sessionStorage, crypto: crypto.webcrypto, addEventListener() {}, scrollTo() {}, confirm() { return true } }
const context = {
  window, document, elements, localStorage, sessionStorage, navigator: { onLine: true, userAgent: 'prototype-test' },
  console: { ...console, error() {} }, Date, Math, JSON, Map, Set, URL, Blob: function Blob() {}, FormData: class {},
  Intl, Number, String, Object, Array, RegExp, Error, Promise, Uint8Array, Uint32Array,
  setTimeout() { return 0 }, clearTimeout() {}, setInterval() {}, clearInterval() {},
}
vm.createContext(context)
vm.runInContext(source, context, { timeout: 15000 })

const A = window.__SiZisNurBridge
const identity = window.__SIZISNUR_IDENTITY
assert.ok(identity, 'tenant identity helper must load')

const existing = {
  id: 'PS-IDENTITY-1', tenantId: 'TN-ANNUR', name: 'Joko Pratama', callName: 'Jo',
  phone: '081234567890', email: 'joko.pratama@example.invalid',
  address: 'Jl. Mawar Nomor 123, RT 02, RW 04, Yogyakarta',
}
A.db.persons.push(existing)

const fuzzy = identity.findMatches('TN-ANNUR', 'Joko Pratamaa')
assert.equal(fuzzy.length, 1, 'near-identical full names should be detected')
assert.equal(fuzzy[0].id, existing.id)
assert.equal(fuzzy[0].exact, false)
assert.equal(identity.findMatches('TN-ANNUR', 'Joko Adi Pratama').length, 1, 'an added middle-name token should still be treated as a similar full name')
assert.equal(identity.findMatches('TN-ANNUR', 'Warga Publik Nomor Saja').length, 0, 'different names that share a few common words should not be overmatched')
assert.equal(identity.findMatches('TN-ALHIKMAH', 'Joko Pratamaa').length, 0, 'identity lookup must never cross institution boundaries')
assert.equal(identity.findMatches('TN-ANNUR', 'Joko Pratama', { excludePersonId: existing.id }).length, 0, 'editing the same person must exclude their own identity record')

assert.throws(() => identity.validateCallName('TN-ANNUR', 'Joko Pratama', 'Jo'), /sudah dipakai/i, 'same full name cannot reuse another person’s nickname')
assert.equal(identity.validateCallName('TN-ANNUR', 'Joko Pratama', 'Jek'), 'Jek')
assert.equal(identity.validateCallName('TN-ANNUR', 'Jonatan Pratama', 'Jo'), 'Jo', 'different full names may share the same nickname')
assert.equal(identity.validateCallName('TN-ALHIKMAH', 'Joko Pratama', 'Jo'), 'Jo', 'nickname uniqueness is scoped to one institution')
assert.throws(() => identity.validateCallName('TN-ANNUR', 'Joko Pratama', 'Joko Pratama'), /berbeda dari nama lengkap/i)

const maskedPhone = identity.maskPhone(existing.phone)
const maskedEmail = identity.maskEmail(existing.email)
const maskedAddress = identity.maskAddress(existing.address)
assert.notEqual(maskedPhone, existing.phone)
assert.notEqual(maskedEmail, existing.email)
assert.notEqual(maskedAddress, existing.address)
assert.ok(maskedPhone.includes('•') && maskedEmail.includes('•') && maskedAddress.includes('•'), 'contact and address are partially masked')

const staff = { id: 'US-IDENTITY-1', tenantId: 'TN-ANNUR', role: 'Operator', name: 'Budi Santoso', callName: 'Bud', email: 'budi@example.invalid', phone: '081200001111', address: 'Jl. Kenanga Nomor 1' }
A.db.users.push(staff)
const staffMatch = identity.findMatches('TN-ANNUR', 'Budi Santoso')[0]
assert.equal(staffMatch.kind, 'user', 'tenant staff users are included when they do not yet have a person record')
const staffPerson = identity.ensurePersonForMatch(staffMatch, 'TN-ANNUR')
assert.ok(staffPerson && staff.personId === staffPerson.id, 'confirming an existing staff identity creates and links a person record')
assert.equal(identity.findMatches('TN-ANNUR', 'Budi Santoso').length, 1, 'linked staff person is not double-counted as both user and person')

console.log('PASS — pencocokan nama sama/serupa, isolasi tenant, keunikan nama panggilan per nama lengkap dan lembaga, penyamaran data, serta tautan akun Panitia ke person tervalidasi')
