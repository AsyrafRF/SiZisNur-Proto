/* SiZisNur — local QR image reader shared by all scan entry points.
 * Image bytes remain in the browser. Decoded values must still pass each
 * feature's existing tenant/ownership/status/OTP/business-rule validation.
 */
(function () {
  'use strict'

  const MAX_FILE_BYTES = 10 * 1024 * 1024
  const MAX_IMAGE_EDGE = 8192
  const MAX_IMAGE_PIXELS = 24_000_000
  const MAX_QR_TEXT_LENGTH = 2048
  const ALLOWED_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/avif'])

  function imageDimensions(source) {
    return {
      width: Number(source?.width || source?.naturalWidth || 0),
      height: Number(source?.height || source?.naturalHeight || 0),
    }
  }

  async function openImage(file) {
    if (typeof window.createImageBitmap === 'function') {
      const bitmap = await window.createImageBitmap(file)
      return { source: bitmap, cleanup: () => bitmap.close?.() }
    }

    const ImageConstructor = window.Image
    const urlApi = window.URL
    if (!ImageConstructor || !urlApi?.createObjectURL || !urlApi?.revokeObjectURL) {
      throw new Error('Browser tidak mendukung pembacaan gambar lokal. Gunakan browser modern atau masukkan token secara manual.')
    }

    const objectUrl = urlApi.createObjectURL(file)
    const image = new ImageConstructor()
    try {
      image.src = objectUrl
      if (typeof image.decode === 'function') await image.decode()
      else await new Promise((resolve, reject) => {
        image.onload = resolve
        image.onerror = () => reject(new Error('File gambar tidak dapat dibuka.'))
      })
      return { source: image, cleanup: () => { image.src = ''; urlApi.revokeObjectURL(objectUrl) } }
    } catch (error) {
      urlApi.revokeObjectURL(objectUrl)
      throw error
    }
  }

  async function decode(file) {
    if (!file || typeof file.size !== 'number' || typeof file.type !== 'string') {
      throw new Error('Pilih satu file gambar QR terlebih dahulu.')
    }
    if (!ALLOWED_TYPES.has(file.type.toLowerCase())) {
      throw new Error('Format gambar harus PNG, JPG/JPEG, WebP, atau AVIF.')
    }
    if (file.size <= 0) throw new Error('File gambar kosong atau tidak dapat dibaca.')
    if (file.size > MAX_FILE_BYTES) throw new Error('Ukuran gambar melebihi batas 10 MB.')
    if (typeof window.BarcodeDetector !== 'function') {
      throw new Error('Browser ini belum mendukung pembacaan QR dari gambar. Gunakan Chrome/Edge versi terbaru atau masukkan token secara manual.')
    }

    let image
    try {
      image = await openImage(file)
      const { width, height } = imageDimensions(image.source)
      if (!width || !height || !Number.isFinite(width) || !Number.isFinite(height)) {
        throw new Error('Dimensi gambar tidak valid atau file bukan gambar yang didukung.')
      }
      if (width > MAX_IMAGE_EDGE || height > MAX_IMAGE_EDGE || width * height > MAX_IMAGE_PIXELS) {
        throw new Error('Resolusi gambar terlalu besar. Gunakan gambar maksimal 8192 px per sisi dan 24 megapiksel.')
      }

      let detector
      try {
        detector = new window.BarcodeDetector({ formats: ['qr_code'] })
      } catch (_) {
        throw new Error('Browser tidak dapat mengaktifkan pembaca QR. Gunakan browser modern atau masukkan token secara manual.')
      }
      const codes = await detector.detect(image.source)
      if (!Array.isArray(codes) || codes.length === 0) {
        throw new Error('QR tidak ditemukan pada gambar. Pastikan QR terlihat utuh, fokus, dan tidak tertutup.')
      }
      if (codes.length > 1) {
        throw new Error('Ditemukan lebih dari satu QR. Unggah gambar yang hanya memuat satu QR agar tidak salah memilih data.')
      }
      const value = String(codes[0]?.rawValue || '').trim()
      if (!value) throw new Error('QR pada gambar tidak memiliki isi yang dapat dibaca.')
      if (value.length > MAX_QR_TEXT_LENGTH) throw new Error('Isi QR terlalu panjang dan ditolak oleh validasi frontend.')
      return value
    } catch (error) {
      if (error instanceof Error) throw error
      throw new Error('Gambar QR tidak dapat diproses. Coba gambar lain atau masukkan token secara manual.')
    } finally {
      image?.cleanup?.()
    }
  }

  // Reusable trigger: buttons reference the hidden file input by element ID.
  if (window.document?.addEventListener) {
    window.document.addEventListener('click', (event) => {
      const trigger = event.target?.closest?.('[data-qr-image-trigger]')
      if (!trigger) return
      const input = window.document.getElementById(trigger.dataset.qrImageTrigger)
      if (input) input.click()
    })
  }

  window.SiZisNurQRImage = Object.freeze({ decode, limits: Object.freeze({ maxFileBytes: MAX_FILE_BYTES, maxImageEdge: MAX_IMAGE_EDGE, maxImagePixels: MAX_IMAGE_PIXELS }) })
})()
