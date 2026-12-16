/* SiZisNur verification-message simulator.
 * Temporary browser-only message previews for OTP email and WhatsApp Tap-to-Verify.
 * No email provider, FlowKirim endpoint, SMS gateway, OAuth service or PocketBase call is made.
 */
(function () {
  'use strict'

  const DISPLAY_MS = 20000
  let activeHost = null
  let dismissTimer = null

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (character) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[character])
  }

  function close() {
    if (dismissTimer) window.clearTimeout?.(dismissTimer)
    dismissTimer = null
    if (activeHost?.parentNode) activeHost.parentNode.removeChild(activeHost)
    activeHost = null
  }

  async function copyCode(code) {
    const value = String(code || '')
    if (!/^\d{6}$/.test(value)) throw new Error('Kode demo tidak tersedia untuk disalin.')
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value)
    } else {
      const input = document.createElement('textarea')
      input.value = value
      input.setAttribute?.('readonly', '')
      input.style.position = 'fixed'
      input.style.opacity = '0'
      document.body.appendChild(input)
      input.select?.()
      const copied = document.execCommand?.('copy')
      input.remove?.()
      if (!copied) throw new Error('Browser tidak mengizinkan penyalinan. Catat kode yang terlihat pada pesan demo.')
    }
    window.__SiZisNurBridge?.toast?.('Kode verifikasi berhasil disalin.', 'success')
  }

  function renderMessage({ channel, destination, code, onVerify }) {
    close()
    if (!document.body?.appendChild) return null
    const isEmail = channel === 'email'
    const contact = escapeHtml(destination || '')
    const content = isEmail
      ? `<div class="vs-message-meta"><span class="vs-message-icon">✉</span><div><b>SiZisNur</b><small>Kepada: ${contact} · pesan simulasi</small></div></div>
        <p class="vs-message-greeting">Halo,</p><p>Gunakan kode berikut untuk menyelesaikan verifikasi akun SiZisNur Anda.</p>
        <div class="vs-code-panel"><span>KODE VERIFIKASI</span><strong>${escapeHtml(code)}</strong><button type="button" class="btn primary" data-vs-copy>Salin kode</button></div>
        <p class="vs-message-foot">Kode berlaku 5 menit. Jangan bagikan kode ini kepada orang lain.</p>`
      : `<div class="vs-message-meta"><span class="vs-message-icon is-whatsapp">◉</span><div><b>FlowKirim Verify</b><small>WhatsApp · Tap-to-Verify simulasi</small></div></div>
        <p>Permintaan verifikasi SiZisNur untuk nomor WhatsApp <b>${contact}</b>.</p>
        <p>Konfirmasikan bahwa Anda sedang mencoba melanjutkan proses ini. Tidak perlu mengetik atau menyalin kode OTP.</p>
        <div class="vs-code-panel vs-tap-panel"><span>VERIFIKASI SEKALI SENTUH</span><button type="button" class="btn primary" data-vs-verify>Tap-to-Verify</button></div>
        <p class="vs-message-foot">Simulasi FlowKirim Verify. Tidak ada pesan WhatsApp sungguhan yang dikirim.</p>`
    const host = document.createElement('div')
    host.className = 'vs-message-overlay'
    host.innerHTML = `<section class="vs-message-window" role="dialog" aria-modal="true" aria-labelledby="vs-message-title">
      <div class="vs-message-window-head"><span id="vs-message-title">${isEmail ? 'Kotak pesan · SiZisNur' : 'WhatsApp · FlowKirim Verify'}</span><button type="button" class="vs-message-close" data-vs-close aria-label="Tutup pesan">×</button></div>
      <div class="vs-message-window-body">${content}</div>
      <div class="vs-message-window-foot"><span>Pesan demo ini tertutup otomatis dalam 20 detik.</span><button type="button" class="btn ghost sm" data-vs-close>Tutup</button></div>
    </section>`
    document.body.appendChild(host)
    activeHost = host
    host.querySelectorAll?.('[data-vs-close]')?.forEach((button) => { button.addEventListener('click', close) })
    host.querySelector?.('[data-vs-copy]')?.addEventListener('click', () => {
      copyCode(code).catch((error) => window.__SiZisNurBridge?.toast?.(error.message || String(error), 'error'))
    })
    host.querySelector?.('[data-vs-verify]')?.addEventListener('click', () => {
      close()
      if (typeof onVerify === 'function') onVerify()
    })
    dismissTimer = window.setTimeout?.(close, DISPLAY_MS) || null
    return host
  }

  window.__SIZISNUR_VERIFICATION_SIMULATION = {
    showEmailMessage(options = {}) {
      return renderMessage({ ...options, channel: 'email' })
    },
    showWhatsAppMessage(options = {}) {
      return renderMessage({ ...options, channel: 'whatsapp' })
    },
    close,
    displayMs: DISPLAY_MS,
  }
})()
