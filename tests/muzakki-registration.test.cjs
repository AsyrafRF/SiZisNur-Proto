const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');

const appPath = path.join(__dirname, '..', 'js', 'app.js');
const revisionPath = path.join(__dirname, '..', 'js', 'revision-v5.js');
let source = fs.readFileSync(appPath, 'utf8').replace(/\r\n/g, '\n');
source = source.replace(
  'render();\n})();',
  'window.__SiZisNurTest={navigateRef:navigate,loginRef:login,html:()=>elements.app.innerHTML};\nrender();\nwindow.__SiZisNurBridge.db = window.__SiZisNurBridge.seedMultiTenant();\nwindow.__SiZisNurBridge.persist();\n})();'
);
source += '\n' + fs.readFileSync(revisionPath, 'utf8');

class MemoryStorage {
  constructor() { this.values = new Map(); }
  getItem(key) { return this.values.get(key) || null; }
  setItem(key, value) { this.values.set(key, String(value)); }
  removeItem(key) { this.values.delete(key); }
}
const localStorage = new MemoryStorage();
const sessionStorage = new MemoryStorage();
const elements = { app: { innerHTML: '' }, 'modal-root': { innerHTML: '' } };
const listeners = {};
const document = {
  body: { classList: { toggle() {} } },
  getElementById(id) { return elements[id] || (elements[id] = { innerHTML: '', textContent: '', dataset: {} }); },
  addEventListener(type, listener) { (listeners[type] ||= []).push(listener); },
  querySelector() { return null; },
  querySelectorAll() { return []; },
  createElement() { return { style: {}, click() {}, remove() {} }; },
};
class MockFormData {
  constructor(form) { this.data = form.data || {}; }
  entries() { return Object.entries(this.data); }
}
const window = { localStorage, sessionStorage, crypto: crypto.webcrypto, addEventListener() {}, scrollTo() {}, open() { return null; } };
const navigator = { onLine: true, userAgent: 'prototype-test' };
const context = {
  window, document, elements, localStorage, sessionStorage, navigator,
  console: { ...console, error() {} }, Date, Math, JSON, Map, Set,
  Blob: function Blob() {}, URL: {}, FormData: MockFormData,
  setInterval() {}, clearInterval() {}, Intl, Number, String, Object, Array,
  RegExp, Error, Promise, setTimeout() { return 0; }, clearTimeout() {},
};
vm.createContext(context);
vm.runInContext(source, context, { timeout: 5000 });

const bridge = window.__SiZisNurBridge;
const app = window.__SiZisNurTest;

function fireClick(action, id = '') {
  const button = { dataset: { v5Action: action, id } };
  const event = { target: { closest(selector) { return selector === '[data-v5-action]' ? button : null; } } };
  for (const listener of listeners.click || []) listener(event);
}
function fireInput(id, value) {
  const field = { id, value, closest() { return null; }, matches() { return false; } };
  for (const listener of listeners.input || []) listener({ target: field });
}
function submitForm(formType, data) {
  const form = { dataset: { v5Form: formType }, data };
  const event = {
    target: { closest(selector) { return selector === 'form[data-v5-form]' ? form : null; } },
    preventDefault() {},
  };
  for (const listener of listeners.submit || []) listener(event);
}

bridge.state.page = 'login';
bridge.render();
fireClick('muzakki-register');

const registrationMarkup = bridge.state.modal.body;
assert.ok(registrationMarkup.includes('Nama lengkap'));
assert.ok(registrationMarkup.includes('Nomor HP'));
assert.ok(registrationMarkup.includes('Email'));
assert.ok(registrationMarkup.includes('Alamat lengkap'));
assert.ok(registrationMarkup.includes('required'));
assert.ok(!registrationMarkup.includes('Lembaga pertama'));
assert.ok(!registrationMarkup.includes('tenantId'));
assert.ok(!registrationMarkup.includes('data-domicile-fields'));
assert.ok(!registrationMarkup.includes('name="consent"'));
assert.ok(!registrationMarkup.includes('Tanggungan keluarga (opsional)'), 'standalone Muzakki account registration keeps using the existing self-service family menu');

const before = {
  users: bridge.db.users.length,
  accounts: bridge.db.accounts.length,
  persons: bridge.db.persons.length,
  muzakki: bridge.db.muzakki.length,
  memberships: bridge.db.muzakkiMemberships.length,
};

submitForm('muzakki-register', {
  name: 'Muzakki Pendaftar Mandiri',
  phone: '081298765432',
  email: 'muzakki.mandiri@example.invalid',
  address: 'Jl. Contoh Nomor 10, Takokak',
});

const registered = bridge.db.users.find((user) => user.email === 'muzakki.mandiri@example.invalid');
assert.ok(registered, 'new user account is created');
assert.equal(registered.role, 'Muzakki');
assert.equal(registered.phone, '081298765432', 'phone is stored on the login identity as well as the profile account');
assert.equal(registered.emailVerifiedAt, null, 'email starts pending actual verification');
assert.equal(registered.phoneVerifiedAt, null, 'phone starts pending actual verification');
assert.equal(registered.tenantId, null, 'registration must not assign a first tenant');
assert.equal(bridge.db.users.length, before.users + 1);
assert.equal(bridge.db.accounts.length, before.accounts + 1);
assert.equal(bridge.db.persons.length, before.persons, 'registration must not create a tenant person');
assert.equal(bridge.db.muzakki.length, before.muzakki, 'registration must not create a tenant Muzakki card');
assert.equal(bridge.db.muzakkiMemberships.length, before.memberships, 'registration must not create a tenant membership');

const account = bridge.db.accounts.find((item) => item.userId === registered.id);
assert.equal(account.address, 'Jl. Contoh Nomor 10, Takokak');
assert.equal(account.consentAt, null, 'tenant-specific data consent is requested only when joining a lembaga');
const beforeDuplicate = bridge.db.users.length;
submitForm('muzakki-register', { name: 'Muzakki Duplikat', phone: '+62 812 9876 5432', email: 'different@example.invalid', address: 'Alamat lain' });
assert.equal(bridge.db.users.length, beforeDuplicate, 'normalized duplicate phone is rejected even when formatting differs');
assert.equal(bridge.session.userId, registered.id);
assert.equal(bridge.session.tenantId, null);
assert.equal(bridge.tenantId(), null);
assert.equal(bridge.state.page, 'my-zis');
assert.ok(app.html().includes('Belum terhubung'));
assert.ok(app.html().includes('Jl. Contoh Nomor 10, Takokak'));
assert.ok(app.html().includes('Pilih lembaga'));

// Newly registered accounts can open the two dedicated pages before joining a tenant.
app.navigateRef('muzakki-services');
assert.ok(app.html().includes('Layanan Mandiri'));
assert.ok(app.html().includes('Profil akun Anda'));
assert.ok(app.html().includes('Pilih lembaga'));
app.navigateRef('pay-plan');
assert.ok(app.html().includes('Rencana Bayar Zakat'));
assert.ok(app.html().includes('Hubungkan akun ke lembaga terlebih dahulu'));
assert.ok(!app.html().includes('data-v5-action="self-tx-new"'));
app.navigateRef('my-zis');

// A walk-in record with the same contact details must not be silently claimed.
const walkIn = {
  id: 'PS-WALKIN-UNVERIFIED', tenantId: 'TN-ALHIKMAH',
  name: 'Data Walk-in Lama', phone: '081298765432',
  email: 'muzakki.mandiri@example.invalid', address: 'Alamat Walk-in',
  domicileStatus: 'non_daerah',
};
bridge.db.persons.push(walkIn);

fireClick('tenant-join');
const joinMarkup = bridge.state.modal.body;
assert.ok(joinMarkup.includes('Pilih lembaga yang ingin diikuti'));
assert.ok(joinMarkup.includes('ID UNIK LEMBAGA'));
assert.ok(joinMarkup.includes('MAN-06426'));
assert.ok(joinMarkup.includes('AH-6482'), 'the institution selector distinguishes the second similar-name institution by its public code');
assert.ok(joinMarkup.includes('Alamat lengkap lembaga'));
assert.ok(joinMarkup.includes('Perumahan VPA - Marbella 2'));
assert.ok(joinMarkup.includes('PETA SIMULASI'));
assert.ok(joinMarkup.includes('Belum ada foto lembaga'));
assert.ok(joinMarkup.includes('Jl. Contoh Nomor 10, Takokak'));
assert.ok(joinMarkup.includes('Daftar dan hubungkan lembaga'));
assert.ok(joinMarkup.includes('name="consent"'));
assert.ok(joinMarkup.includes('required'));

submitForm('join-tenant', {
  tenantId: 'TN-ALHIKMAH',
  domicileStatus: 'non_daerah',
  address: 'Jl. Contoh Nomor 10, Takokak',
});
assert.equal(bridge.db.muzakkiMemberships.length, before.memberships, 'membership must not be created without institution-specific consent');

submitForm('join-tenant', {
  tenantId: 'TN-ALHIKMAH',
  domicileStatus: 'non_daerah',
  address: 'Jl. Contoh Nomor 10, Takokak',
  consent: 'yes',
});
assert.equal(bridge.db.muzakkiMemberships.length, before.memberships, 'tenant contact uniqueness rejects a shared phone/email instead of silently claiming another Muzakki record');
assert.ok(!bridge.db.muzakki.some((item) => item.tenantId === 'TN-ALHIKMAH' && item.personId === walkIn.id), 'a legacy walk-in record does not receive the new account membership or card');

// After the old walk-in record is corrected to its own contact, the account can join.
walkIn.phone = '081277773333';
walkIn.email = 'walkin@example.invalid';
submitForm('join-tenant', {
  tenantId: 'TN-ALHIKMAH',
  domicileStatus: 'non_daerah',
  address: 'Jl. Contoh Nomor 10, Takokak',
  consent: 'yes',
});

const membership = bridge.db.muzakkiMemberships.find((item) => item.userId === registered.id);
assert.ok(membership, 'membership is created after the user selects a lembaga');
assert.equal(membership.tenantId, 'TN-ALHIKMAH');
assert.notEqual(membership.personId, walkIn.id, 'unverified walk-in data is not auto-claimed');
const joinedCard = bridge.db.muzakki.find((item) => item.tenantId === 'TN-ALHIKMAH' && item.personId === membership.personId);
assert.ok(joinedCard, 'tenant Muzakki card is created on join');
assert.equal(joinedCard.registrationSource, 'self-service');
assert.ok(joinedCard.deliverySimulationAt, 'first membership prepares a simulated card delivery');
assert.ok(bridge.db.notifications.some((item) => item.personId === membership.personId && item.tenantId === 'TN-ALHIKMAH' && item.status === 'simulasi-terkirim' && item.cardImageMarkup?.includes('muzakki-id-card-qr')), 'simulated contact message contains the QR card image markup');
assert.ok(account.consentAt, 'consent timestamp is recorded after joining the institution');
assert.equal(bridge.tenantId(), 'TN-ALHIKMAH');
assert.equal(bridge.session.tenantId, 'TN-ALHIKMAH');
assert.equal(bridge.state.page, 'my-zis');

console.log('PASS — registrasi Muzakki hanya membuat akun global; lembaga, person, kartu, dan membership baru dibuat setelah dipilih dari dalam akun');

// Institution Admin manages the public profile, full address, map coordinates and photo carousel.
const annur = bridge.db.tenants.find((item) => item.id === 'TN-ANNUR');
const originalPublicCode = annur.publicCode;
bridge.login('US-ADM', false);
app.navigateRef('tenant');
const tenantProfileMarkup = app.html();
assert.ok(tenantProfileMarkup.includes('Kelola Lembaga dan Master Wilayah'));
assert.ok(tenantProfileMarkup.includes('ID Lembaga'));
assert.ok(tenantProfileMarkup.includes(originalPublicCode));
assert.ok(tenantProfileMarkup.includes('galleryUrls'));
assert.ok(tenantProfileMarkup.includes('Latitude (opsional)'));
assert.ok(tenantProfileMarkup.includes('Longitude (opsional)'));
assert.ok(tenantProfileMarkup.includes('Foto lembaga'));

submitForm('tenant-profile', {
  name: 'Masjid An-Nur Utama', daerah: 'Perumahan Contoh', kelurahan: 'Kelurahan Contoh',
  kecamatan: 'Kecamatan Contoh', city: 'Kota Contoh', province: 'Provinsi Contoh', postalCode: '12345',
  phone: '081234567890', email: 'annur@example.invalid', upzType: 'UPZ Masjid', baznasArea: 'BAZNAS Kota Contoh',
  address: 'Jalan Utama Nomor 10, dekat taman warga', latitude: '-1.12345', longitude: '104.12345',
  galleryUrls: 'https://images.example.invalid/annur-depan.jpg | Tampak depan\nhttps://images.example.invalid/annur-dalam.jpg | Ruang utama',
});
assert.equal(annur.name, 'Masjid An-Nur Utama');
assert.equal(annur.publicCode, originalPublicCode, 'public institution ID remains stable after a name change');
assert.equal(annur.city, 'Kota Contoh');
assert.equal(annur.latitude, '-1.12345');
assert.deepEqual(JSON.parse(JSON.stringify(annur.gallery)), [
  { url: 'https://images.example.invalid/annur-depan.jpg', caption: 'Tampak depan' },
  { url: 'https://images.example.invalid/annur-dalam.jpg', caption: 'Ruang utama' },
]);

const savedGallery = JSON.stringify(annur.gallery);
submitForm('tenant-profile', {
  name: annur.name, daerah: annur.daerah, city: annur.city, province: annur.province, address: annur.address,
  latitude: '', longitude: '', galleryUrls: 'javascript:alert(1)',
});
assert.equal(JSON.stringify(annur.gallery), savedGallery, 'unsafe gallery URLs are rejected without replacing saved photos');

console.log('PASS — pilihan lembaga menampilkan ID unik, alamat, daerah, peta simulasi dan galeri; Admin dapat mengelola lokasi serta carousel secara aman');


// Counter operator keeps the existing-record / new-record selector and gains search + QR lookup.
if (!bridge.db.periods.some((item) => item.tenantId === 'TN-ANNUR' && item.status === 'aktif')) bridge.db.periods.push({ id: 'PR-CARD-TEST', tenantId: 'TN-ANNUR', name: 'Periode uji kartu', status: 'aktif' });
bridge.login('US-OPR', false);
app.navigateRef('transactions');
fireClick('operator-new');
const counterMarkup = bridge.state.modal.body;
assert.equal(bridge.state.modal.title, 'Input transaksi konter');
assert.ok(counterMarkup.includes('counter-muzakki-search'));
assert.ok(counterMarkup.includes('Nama · No. HP · Email · Kode / ID identitas'));
assert.ok(counterMarkup.includes('counter-muzakki-qr-token'));
assert.ok(counterMarkup.includes('muzakki-camera-start'));
assert.ok(counterMarkup.includes('Input data baru'));
assert.ok(counterMarkup.includes('Identitas terdaftar (opsional)'));
fireInput('counter-muzakki-search', '+62 812-0000-0101');
assert.ok(elements['counter-muzakki-search-results'].innerHTML.includes('Muzakki Demo 01'), 'formatted phone searches resolve to the same registered person');
fireInput('counter-muzakki-search', 'muzakki02@demo.invalid');
assert.ok(elements['counter-muzakki-search-results'].innerHTML.includes('Muzakki Demo 02'), 'email search resolves a registered person');

// Tenant-scoped counter registration and counter transaction both support named or count-only dependents.
fireClick('operator-person-new');
assert.ok(bridge.state.modal.body.includes('Tanggungan keluarga (opsional)'));
assert.ok(bridge.state.modal.body.includes('Isi jumlah saja (privasi nama keluarga)'));
assert.ok(bridge.state.modal.body.indexOf('name=\"domicileStatus\"') < bridge.state.modal.body.indexOf('name=\"address\"'), 'the live counter identity form places the domicile controls before the complete address');
submitForm('operator-person', {
  name: 'Kepala Keluarga Privat', phone: '081290000010', email: 'privat.family@example.invalid',
  address: 'Alamat keluarga privat', domicileStatus: 'non_daerah',
  dependentMode: 'count', dependentCount: '4',
});
const privateFamilyPerson = bridge.db.persons.find((person) => person.tenantId === 'TN-ANNUR' && person.name === 'Kepala Keluarga Privat');
assert.deepEqual(JSON.parse(JSON.stringify(privateFamilyPerson.familyDependents)), { mode: 'count', count: 4, members: [] });

submitForm('operator-transaction', {
  personId: privateFamilyPerson.id, name: privateFamilyPerson.name, phone: privateFamilyPerson.phone,
  email: privateFamilyPerson.email, address: privateFamilyPerson.address, domicileStatus: 'non_daerah',
  dependentMode: 'count', dependentCount: '4',
  'lines[0][category]': 'Zakat Fitrah', 'lines[0][type]': 'uang', 'lines[0][jiwa]': '1', 'lines[0][value]': '180000',
  note: 'Uji sinkronisasi jumlah privat',
});
const privateFamilyTx = bridge.db.transactions.find((tx) => tx.personId === privateFamilyPerson.id && tx.source === 'counter');
assert.ok(privateFamilyTx, 'counter transaction should be created for the selected registered Muzakki');
assert.equal(privateFamilyTx.jiwa, 4, 'count-only family size becomes the Fitrah transaction jiwa total');
assert.equal(privateFamilyTx.lines.filter((line) => line.category === 'Zakat Fitrah').reduce((total, line) => total + line.quantity, 0), 4);

submitForm('operator-transaction', {
  name: 'Kepala Keluarga Bernama', phone: '081290000011', email: 'named.family@example.invalid',
  address: 'Alamat keluarga bernama', domicileStatus: 'non_daerah',
  dependentMode: 'named',
  'dependentMembers[0][name]': 'Anggota Bernama Satu', 'dependentMembers[0][relationship]': 'Anak',
  'dependentMembers[1][name]': 'Anggota Bernama Dua', 'dependentMembers[1][relationship]': 'Pasangan',
  'lines[0][category]': 'Zakat Fitrah', 'lines[0][type]': 'uang', 'lines[0][jiwa]': '1', 'lines[0][value]': '90000',
  note: 'Uji sinkronisasi anggota bernama',
});
const namedFamilyPerson = bridge.db.persons.find((person) => person.tenantId === 'TN-ANNUR' && person.name === 'Kepala Keluarga Bernama');
assert.deepEqual(JSON.parse(JSON.stringify(namedFamilyPerson.familyDependents)), {
  mode: 'named', count: 2, members: [
    { name: 'Anggota Bernama Satu', relationship: 'Anak' },
    { name: 'Anggota Bernama Dua', relationship: 'Pasangan' },
  ],
});
const namedFamilyTx = bridge.db.transactions.find((tx) => tx.personId === namedFamilyPerson.id && tx.source === 'counter');
assert.equal(namedFamilyTx.jiwa, 2, 'named dependents become the total Fitrah transaction jiwa');
assert.equal(namedFamilyTx.lines.filter((line) => line.category === 'Zakat Fitrah').reduce((total, line) => total + line.quantity, 0), 2);

// Verified Mustahik identities are treated as recipients, not zakat payers.
const counterPolicy = window.__SIZISNUR_COUNTER_TRANSACTION_POLICY;
assert.deepEqual(JSON.parse(JSON.stringify(counterPolicy.allowedCategories('PS-04'))), ['Fidyah', 'Kafarat', 'Infak/Sedekah']);
assert.deepEqual(JSON.parse(JSON.stringify(counterPolicy.allowedCategories('PS-01'))), ['Zakat Fitrah', 'Zakat Maal', 'Zakat Profesi', 'Fidyah', 'Kafarat', 'Infak/Sedekah']);
assert.throws(() => counterPolicy.validateCategories('PS-04', { 'lines[0][category]': 'Zakat Fitrah' }), /terdaftar sebagai Mustahik/);
assert.throws(() => counterPolicy.validateCategories('PS-04', { 'lines[0][category]': 'Zakat Maal' }), /Zakat Fitrah, Zakat Maal, dan Zakat Profesi tidak diperbolehkan/);
assert.throws(() => counterPolicy.validateCategories('PS-04', { 'lines[0][category]': 'Zakat Profesi' }), /Zakat Fitrah, Zakat Maal, dan Zakat Profesi tidak diperbolehkan/);
assert.equal(counterPolicy.validateCategories('PS-04', { 'lines[0][category]': 'Fidyah' }), true);
assert.equal(counterPolicy.payerType({ lines: [{ category: 'Fidyah' }] }), 'mufdi_munfiq');
assert.equal(counterPolicy.payerType({ lines: [{ category: 'Zakat Fitrah' }, { category: 'Infak/Sedekah' }] }), 'muzakki');
assert.equal(counterPolicy.quantitySummary({ lines: [{ quantity: 2, unitLabel: 'hari' }, { quantity: 3, unitLabel: 'kasus' }] }), '2 hari · 3 kasus');
assert.equal(counterPolicy.quantitySummary({ lines: [{ category: 'Infak/Sedekah', quantity: null, unitLabel: '' }], jiwa: 1 }), '—', 'donations do not display a misleading people count');
assert.equal(counterPolicy.fitrahQuantity({ lines: [{ category: 'Fidyah', quantity: 4, unitLabel: 'hari' }], jiwa: 4 }), 0, 'Fidyah days are excluded from Zakat Fitrah headcount');
assert.equal(counterPolicy.fitrahQuantity({ lines: [{ category: 'Zakat Fitrah', quantity: 2, unitLabel: 'jiwa' }, { category: 'Kafarat', quantity: 3, unitLabel: 'kasus' }], jiwa: 5 }), 2, 'only Fitrah line quantities contribute to the headcount');
assert.equal(counterPolicy.fitrahQuantity({ jiwa: 4 }), 4, 'legacy line-less records preserve their historic Fitrah headcount');

const transactionsBeforeMustahik = bridge.db.transactions.length;
submitForm('operator-transaction', {
  personId: 'PS-04', name: 'Fatimah (Demo Mustahik)', phone: '080000000104', email: '', address: 'VPA RT 04, Batam', domicileStatus: 'non_daerah',
  'lines[0][category]': 'Zakat Fitrah', 'lines[0][type]': 'uang', 'lines[0][jiwa]': '1', 'lines[0][value]': '45000',
});
assert.equal(bridge.db.transactions.length, transactionsBeforeMustahik, 'a Mustahik Zakat transaction is rejected before a record is created');
submitForm('operator-transaction', {
  personId: 'PS-04', name: 'Fatimah (Demo Mustahik)', phone: '080000000104', email: '', address: 'VPA RT 04, Batam', domicileStatus: 'non_daerah',
  'lines[0][category]': 'Fidyah', 'lines[0][type]': 'uang', 'lines[0][jiwa]': '2', 'lines[0][value]': '130000',
  note: 'Uji pembayaran Mustahik',
});
const mustahikPaymentTx = bridge.db.transactions.find((tx) => tx.personId === 'PS-04' && tx.source === 'counter');
assert.ok(mustahikPaymentTx, 'a permitted Fidyah transaction is recorded for a verified Mustahik');
assert.equal(mustahikPaymentTx.payerType, 'mufdi_munfiq');
assert.deepEqual(JSON.parse(JSON.stringify(mustahikPaymentTx.lines.map((line) => line.category))), ['Fidyah']);
assert.equal(mustahikPaymentTx.muzakkiCardId, null, 'a non-zakat Mustahik payment does not issue or attach a Muzakki card');
assert.match(bridge.state.modal.body, /Mufdi\/Munfiq/);
const splitTransactionMarkup = bridge.transactionsPage();
assert.match(splitTransactionMarkup, /Daftar transaksi Muzakki/);
assert.match(splitTransactionMarkup, /Daftar transaksi Mufdi\/Munfiq/);

// Institution Admin can still issue a QR card for an existing membership migrated without a card row.
bridge.login('US-ADM', false);
bridge.db.persons.push({
  id: 'PS-LEGACY-NOCARD', tenantId: 'TN-ANNUR', name: 'Muzakki Legacy Tanpa Kartu',
  phone: '081299991234', email: 'legacy.nocard@example.invalid', address: 'Alamat uji', domicileStatus: 'non_daerah',
});
bridge.db.muzakkiMemberships.push({
  id: 'MBR-LEGACY-NOCARD', userId: 'US-LEGACY-MZK', tenantId: 'TN-ANNUR',
  personId: 'PS-LEGACY-NOCARD', joinedAt: '2026-12-01', consentAt: '2026-12-01',
});
app.navigateRef('muzakki');
assert.ok(app.html().includes('Muzakki Legacy Tanpa Kartu'));
assert.ok(app.html().includes('Belum ada kartu'));
fireClick('muzakki-card-view', 'PS-LEGACY-NOCARD');
assert.ok(bridge.db.muzakki.some((item) => item.tenantId === 'TN-ANNUR' && item.personId === 'PS-LEGACY-NOCARD'));
assert.ok(bridge.state.modal.body.includes('muzakki-id-card-qr'));
assert.ok(bridge.db.notifications.some((item) => item.personId === 'PS-LEGACY-NOCARD' && item.status === 'simulasi-terkirim'));

console.log('PASS — konter menyediakan pencarian + input QR di samping selector lama; Admin dapat menerbitkan kartu bagi membership legacy yang belum memiliki kartu');
