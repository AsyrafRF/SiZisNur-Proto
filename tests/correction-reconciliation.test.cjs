const assert = require('node:assert/strict')
const { createClassList } = require('./helpers/dom.cjs')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const crypto = require('node:crypto')
const { TextEncoder } = require('node:util')
process.env.TZ = 'Asia/Jakarta'

const root = path.join(__dirname, '..')
let source = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8').replace(/\r\n/g, '\n')
source = source.replace(
  'render();\n})();',
  'window.__SiZisNurTest = { html: () => elements.app.innerHTML, modalHtml: () => elements["modal-root"].innerHTML, toastHtml: () => elements["toast-host"].innerHTML };\nrender();\n})();'
)
source += '\n' + fs.readFileSync(path.join(root, 'js/revision-v5.js'), 'utf8')

class MemoryStorage {
  constructor() { this.values = new Map() }
  getItem(key) { return this.values.get(key) || null }
  setItem(key, value) { this.values.set(key, String(value)) }
  removeItem(key) { this.values.delete(key) }
}
class MockFormData {
  constructor(form) { this.values = form.values || {} }
  entries() { return Object.entries(this.values)[Symbol.iterator]() }
}
const localStorage = new MemoryStorage()
const sessionStorage = new MemoryStorage()
const elements = { app: { innerHTML: '' }, 'modal-root': { innerHTML: '' }, 'toast-host': { innerHTML: '' } }
const documentListeners = {}
const windowListeners = {}
const document = {
  body: { classList: createClassList(), appendChild() {} },
  getElementById(id) { return elements[id] || (elements[id] = { innerHTML: '', textContent: '', dataset: {}, value: '' }) },
  addEventListener(type, listener) { (documentListeners[type] ||= []).push(listener) },
  querySelector() { return null },
  querySelectorAll() { return [] },
  createElement(tag) { return { tagName: tag.toUpperCase(), style: {}, click() {}, remove() {} } },
}
const window = {
  localStorage, sessionStorage, crypto: crypto.webcrypto,
  addEventListener(type, listener) { (windowListeners[type] ||= []).push(listener) },
  scrollTo() {}, open() { return null },
}
const context = {
  window, document, elements, localStorage, sessionStorage,
  navigator: { onLine: true, userAgent: 'correction-reconciliation-test' },
  console: { ...console, error() {} }, Date, Math, JSON, Map, Set, Blob, URL,
  FormData: MockFormData, TextEncoder, Uint8Array, DataView,
  setInterval() { return 1 }, clearInterval() {}, Intl, Number, String, Object, Array,
  RegExp, Error, Promise, setTimeout() { return 0 }, clearTimeout() {},
}
vm.createContext(context)
vm.runInContext(source, context, { timeout: 10000 })

const bridge = window.__SiZisNurBridge
const db = bridge.db
const app = window.__SiZisNurTest

function addTransaction(id, money, rice) {
  const tx = {
    id, tenantId: 'TN-ANNUR', periodId: 'PR-1447', serial: `S-${id}`,
    personId: 'PS-01', handledBy: 'US-AML', verifiedBy: 'US-AML',
    status: 'paid', createdAt: '2026-12-10T08:00:00.000Z', shiftId: `SH-${id}`,
    lines: [
      ...(money ? [{ category: 'Zakat Fitrah', type: 'uang', value: money }] : []),
      ...(rice ? [{ category: 'Zakat Fitrah', type: 'beras', value: rice }] : []),
    ],
  }
  db.transactions.push(tx)
  return tx
}
function addDeposit(id, tx, money, rice) {
  const deposit = {
    id, tenantId: tx.tenantId, periodId: tx.periodId, amilId: 'US-AML',
    createdBy: 'US-BEN', shiftId: tx.shiftId, transactionIds: [tx.id],
    declaredMoney: money, declaredRice: rice, actualMoney: null, actualRice: null,
    status: 'menunggu', stage: 1, createdAt: '2026-12-10T09:00:00.000Z',
  }
  db.deposits.push(deposit)
  tx.depositId = id
  return deposit
}
async function submitForm(type, id, values = {}) {
  const form = { dataset: { v5Form: type, id }, values, querySelector() { return null } }
  const target = { closest(selector) { return selector === 'form[data-v5-form]' ? form : null } }
  const event = { target, preventDefault() {} }
  for (const listener of documentListeners.submit || []) await listener(event)
}
async function clickV5(key, id = '') {
  const button = { dataset: { v5Action: key, id }, closest(selector) { return selector === '[data-v5-action]' ? button : null } }
  const event = { target: button, preventDefault() {}, stopPropagation() {} }
  for (const listener of documentListeners.click || []) await listener(event)
}
function journalEntries(reference, code) {
  return db.journalEntries.filter((entry) => entry.tenantId === 'TN-ANNUR' && entry.reference === reference && entry.code === code)
}

;(async () => {
  // Approval before stage 1: deposit expectations refresh from the effective correction.
  const txBefore = addTransaction('TX-CORR-BEFORE', 100000, 2)
  const depositBefore = addDeposit('ST-CORR-BEFORE', txBefore, 100000, 2)
  bridge.login('US-AML')
  await submitForm('correction-request', txBefore.id, { newMoney: '120000', newRice: '2.5', reason: 'Kesalahan input saat penerimaan awal' })
  const beforeRequest = db.corrections.find((item) => item.transactionId === txBefore.id && item.status === 'menunggu')
  assert.ok(beforeRequest, 'Amil dapat mengajukan koreksi atas transaksi yang sudah disahkan')
  assert.equal(db.corrections.filter((item) => item.transactionId === txBefore.id && item.status === 'menunggu').length, 1)
  await submitForm('correction-request', txBefore.id, { newMoney: '125000', newRice: '2.5', reason: 'Pengajuan kedua yang harus ditahan' })
  assert.equal(db.corrections.filter((item) => item.transactionId === txBefore.id).length, 1, 'satu transaksi tidak menerima dua pengajuan aktif yang berkonflik')
  assert.ok(app.toastHtml().includes('masih memiliki pengajuan koreksi'), 'duplicate pending request gives a clear explanation')

  bridge.login('US-BEN')
  await submitForm('correction-review', beforeRequest.id, { decision: 'disetujui', note: 'Bukti setoran dan rincian telah diperiksa' })
  assert.equal(beforeRequest.status, 'disetujui')
  assert.equal(bridge.transactionTotals(txBefore).money, 120000)
  assert.equal(bridge.transactionTotals(txBefore).rice, 2.5)
  assert.equal(depositBefore.declaredMoney, 120000, 'approval updates the deposit expected money')
  assert.equal(depositBefore.declaredRice, 2.5, 'approval updates the deposit expected rice')
  assert.equal(depositBefore.actualMoney, null, 'approval does not fabricate or overwrite physical cash')
  assert.equal(depositBefore.status, 'menunggu')

  await submitForm('deposit-stage1', depositBefore.id, { actualMoney: '120000', actualRice: '2.5', note: '' })
  assert.equal(depositBefore.status, 'kas_diterima', 'stage 1 validates against the corrected effective amount')
  await submitForm('deposit-stage2', depositBefore.id, { bankMoney: '120000', bankRice: '2.5', bankReference: 'BANK-CORR-1', note: '' })
  assert.equal(depositBefore.status, 'terverifikasi')
  assert.equal(journalEntries(depositBefore.id, 'ZIS-IN').length, 1)
  assert.equal(journalEntries(depositBefore.id, 'ZIS-IN')[0].debit, 100000, 'base journal retains immutable source amount')
  assert.equal(journalEntries(beforeRequest.id, 'ADJ+')[0].debit, 20000, 'approved correction is recorded as a separate delta')
  assert.equal(journalEntries(depositBefore.id, 'ZIS-RICE-IN')[0].debit, 2)
  assert.equal(journalEntries(beforeRequest.id, 'ADJ-RICE+')[0].debit, 0.5)
  bridge.login('US-BEN')
  await clickV5('receipt-open', txBefore.id)
  assert.ok(app.modalHtml().includes('Penyesuaian koreksi disetujui'), 'receipt shows the aggregate correction beside the immutable category lines')
  assert.ok(app.modalHtml().includes('tidak dialokasikan per kategori'), 'receipt does not invent a category allocation for a total-only correction')

  // Legacy double-posts from the previous implementation are normalized only
  // when the stored base and matching correction journals prove the duplicate.
  const txLegacy = addTransaction('TX-CORR-LEGACY', 90000, 1)
  const legacyDeposit = addDeposit('ST-CORR-LEGACY', txLegacy, 100000, 1.25)
  const legacyCorrection = {
    id: 'CR-CORR-LEGACY', tenantId: 'TN-ANNUR', transactionId: txLegacy.id,
    status: 'disetujui', deltaMoney: 10000, deltaRice: 0.25,
  }
  db.corrections.push(legacyCorrection)
  legacyDeposit.actualMoney = 100000
  legacyDeposit.actualRice = 1.25
  legacyDeposit.status = 'kas_diterima'
  legacyDeposit.stage = 2
  db.journalEntries.push(
    { id: 'JU-LEGACY-BASE-M', tenantId: 'TN-ANNUR', reference: legacyDeposit.id, code: 'ZIS-IN', unit: 'IDR', debit: 100000, credit: 100000 },
    { id: 'JU-LEGACY-BASE-R', tenantId: 'TN-ANNUR', reference: legacyDeposit.id, code: 'ZIS-RICE-IN', unit: 'kg', debit: 1.25, credit: 1.25 },
    { id: 'JU-LEGACY-ADJ-M', tenantId: 'TN-ANNUR', reference: legacyCorrection.id, code: 'ADJ+', unit: 'IDR', debit: 10000, credit: 10000 },
    { id: 'JU-LEGACY-ADJ-R', tenantId: 'TN-ANNUR', reference: legacyCorrection.id, code: 'ADJ-RICE+', unit: 'kg', debit: 0.25, credit: 0.25 },
  )
  await submitForm('deposit-stage2', legacyDeposit.id, { bankMoney: '100000', bankRice: '1.25', bankReference: 'BANK-LEGACY', note: '' })
  assert.equal(legacyDeposit.status, 'terverifikasi')
  assert.equal(journalEntries(legacyDeposit.id, 'ZIS-IN')[0].debit, 90000, 'legacy corrected base is reset to immutable source amount')
  assert.equal(journalEntries(legacyDeposit.id, 'ZIS-RICE-IN')[0].debit, 1, 'legacy corrected rice base is reset to immutable source amount')
  assert.equal(journalEntries(legacyCorrection.id, 'ADJ+')[0].debit, 10000, 'existing correction journal is retained unchanged')

  // Approval after completed reconciliation reopens only the affected controls and preserves evidence.
  const txAfter = addTransaction('TX-CORR-AFTER', 80000, 1.5)
  const depositAfter = addDeposit('ST-CORR-AFTER', txAfter, 80000, 1.5)
  bridge.login('US-BEN')
  await submitForm('deposit-stage1', depositAfter.id, { actualMoney: '80000', actualRice: '1.5', note: '' })
  await submitForm('deposit-stage2', depositAfter.id, { bankMoney: '80000', bankRice: '1.5', bankReference: 'BANK-CORR-2', note: '' })
  assert.equal(depositAfter.status, 'terverifikasi')
  const baseMoneyJournalCount = journalEntries(depositAfter.id, 'ZIS-IN').length
  const baseRiceJournalCount = journalEntries(depositAfter.id, 'ZIS-RICE-IN').length

  bridge.login('US-AML')
  await submitForm('correction-request', txAfter.id, { newMoney: '70000', newRice: '1.25', reason: 'Koreksi bukti penerimaan yang telah diverifikasi' })
  const afterRequest = db.corrections.find((item) => item.transactionId === txAfter.id && item.status === 'menunggu')
  bridge.login('US-BEN')
  await submitForm('correction-review', afterRequest.id, { decision: 'disetujui', note: 'Koreksi cocok dengan bukti asli' })
  assert.equal(depositAfter.declaredMoney, 70000)
  assert.equal(depositAfter.declaredRice, 1.25)
  assert.equal(depositAfter.actualMoney, 80000, 'recorded physical amount is preserved as historical evidence')
  assert.equal(depositAfter.bankMoney, 80000, 'recorded bank amount is preserved as historical evidence')
  assert.equal(depositAfter.bankReference, 'BANK-CORR-2')
  assert.equal(depositAfter.status, 'selisih', 'changed expected amount reopens physical reconciliation')
  assert.equal(depositAfter.stage, 1)
  assert.equal(txAfter.status, 'disetor')

  await submitForm('deposit-stage1', depositAfter.id, { actualMoney: '70000', actualRice: '1.25', note: 'Kas fisik disesuaikan dengan koreksi yang disetujui' })
  assert.equal(depositAfter.status, 'selisih_bank', 'old bank evidence remains and requires stage 2 again')
  assert.equal(depositAfter.stage, 3)
  await submitForm('deposit-stage2', depositAfter.id, { bankMoney: '70000', bankRice: '1.25', bankReference: 'BANK-CORR-2-REV', note: 'Mutasi rekening setelah koreksi' })
  assert.equal(depositAfter.status, 'terverifikasi')
  assert.equal(journalEntries(depositAfter.id, 'ZIS-IN').length, baseMoneyJournalCount, 're-verification never duplicates base money journal')
  assert.equal(journalEntries(depositAfter.id, 'ZIS-RICE-IN').length, baseRiceJournalCount, 're-verification never duplicates base rice journal')
  assert.equal(journalEntries(afterRequest.id, 'ADJ-')[0].debit, 10000)
  assert.equal(journalEntries(afterRequest.id, 'ADJ-RICE-')[0].debit, 0.25)

  // A requester can withdraw only their own pending request; withdrawal has no financial side effect.
  const txCancel = addTransaction('TX-CORR-CANCEL', 55000, 1)
  bridge.login('US-AML')
  await submitForm('correction-request', txCancel.id, { newMoney: '60000', newRice: '1.2', reason: 'Salah pencatatan' })
  const cancelRequest = db.corrections.find((item) => item.transactionId === txCancel.id && item.status === 'menunggu')
  const journalCountBeforeCancel = db.journalEntries.length
  await clickV5('correction-cancel-open', cancelRequest.id)
  assert.ok(app.modalHtml().includes('Alasan pembatalan (wajib)'))
  await submitForm('correction-cancel', cancelRequest.id, { reason: 'Pengajuan dibuat keliru, ditarik sebelum ditinjau' })
  assert.equal(cancelRequest.status, 'dibatalkan')
  assert.equal(bridge.transactionTotals(txCancel).money, 55000)
  assert.equal(bridge.transactionTotals(txCancel).rice, 1)
  assert.equal(db.journalEntries.length, journalCountBeforeCancel, 'cancelling a pending correction does not create a journal')

  // Rejection leaves the effective amount and deposit ledger untouched.
  const txReject = addTransaction('TX-CORR-REJECT', 40000, 0.75)
  bridge.login('US-AML')
  await submitForm('correction-request', txReject.id, { newMoney: '45000', newRice: '1', reason: 'Permintaan yang tidak didukung bukti' })
  const rejectRequest = db.corrections.find((item) => item.transactionId === txReject.id && item.status === 'menunggu')
  bridge.login('US-BEN')
  const journalCountBeforeReject = db.journalEntries.length
  await submitForm('correction-review', rejectRequest.id, { decision: 'ditolak', note: '' })
  assert.equal(rejectRequest.status, 'menunggu', 'rejection without a reason does not resolve the request')
  assert.ok(app.toastHtml().includes('Catatan alasan penolakan Bendahara wajib diisi'))
  await submitForm('correction-review', rejectRequest.id, { decision: 'ditolak', note: 'Bukti pendukung tidak memadai' })
  assert.equal(rejectRequest.status, 'ditolak')
  assert.equal(bridge.transactionTotals(txReject).money, 40000)
  assert.equal(bridge.transactionTotals(txReject).rice, 0.75)
  assert.equal(db.journalEntries.length, journalCountBeforeReject, 'rejected correction does not post financial adjustments')

  // Only the original requester may cancel their pending correction.
  const txOwner = addTransaction('TX-CORR-OWNER', 25000, 0.5)
  bridge.login('US-AML')
  await submitForm('correction-request', txOwner.id, { newMoney: '26000', newRice: '0.6', reason: 'Koreksi minor' })
  const ownerRequest = db.corrections.find((item) => item.transactionId === txOwner.id && item.status === 'menunggu')
  bridge.login('US-AML2')
  await submitForm('correction-cancel', ownerRequest.id, { reason: 'Percobaan pembatalan bukan pemohon' })
  assert.equal(ownerRequest.status, 'menunggu', 'another amil cannot cancel the request')

  console.log('Correction and reconciliation regression checks passed.')
})().catch((error) => { console.error(error); process.exitCode = 1 })
