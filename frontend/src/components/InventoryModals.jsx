import React, { useEffect, useRef, useState } from 'react';
import { QrThumbnail, buildItemScanUrl, buildUnitScanUrl } from './InventoryQRModal';

export function CategoryModal({ isOpen, onClose, onSubmit }) {
  const [nama, setNama] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setNama('');
    setDeskripsi('');
  }, [isOpen]);

  if (!isOpen) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onSubmit({ nama: nama.trim(), deskripsi: deskripsi.trim() });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card modal-sm">
        <div className="modal-header">
          <h3>Tambah Jenis Item Baru</h3>
          <button type="button" className="icon-close" onClick={onClose} aria-label="Tutup">
            &times;
          </button>
        </div>

        <form className="stack-form" onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="catNama">Nama Jenis Item</label>
            <input
              id="catNama"
              type="text"
              required
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="Contoh: Keamanan & Akses"
              autoFocus
            />
          </div>

          <div className="form-field">
            <label htmlFor="catDesc">Deskripsi (Opsional)</label>
            <textarea
              id="catDesc"
              rows={2}
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              placeholder="Contoh: CCTV, kartu akses, dan smart lock"
            />
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Batal
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Menyimpan...' : 'Simpan Jenis Item'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ItemFormModal({
  isOpen,
  categories,
  defaultCategoryId,
  initialItem,
  onClose,
  onSubmit,
}) {
  const [form, setForm] = useState({
    kodeBarang: '',
    categoryId: '',
    namaBarang: '',
    stok: '1',
    satuan: 'Unit',
    kondisi: 'Baik',
    lokasi: '',
    penanggungJawab: '',
    keterangan: '',
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (initialItem) {
      setForm({
        kodeBarang: initialItem.kodeBarang,
        categoryId: initialItem.categoryId,
        namaBarang: initialItem.namaBarang,
        stok: String(initialItem.stok),
        satuan: initialItem.satuan,
        kondisi: initialItem.kondisi,
        lokasi: initialItem.lokasi || '',
        penanggungJawab: initialItem.penanggungJawab || '',
        keterangan: initialItem.keterangan || '',
      });
    } else {
      setForm({
        kodeBarang: '',
        categoryId: defaultCategoryId || categories[0]?.id || '',
        namaBarang: '',
        stok: '1',
        satuan: 'Unit',
        kondisi: 'Baik',
        lokasi: '',
        penanggungJawab: '',
        keterangan: '',
      });
    }
  }, [isOpen, initialItem, defaultCategoryId, categories]);

  if (!isOpen) return null;

  const isEditing = Boolean(initialItem);

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onSubmit(
        {
          kodeBarang: form.kodeBarang.trim(),
          categoryId: form.categoryId,
          namaBarang: form.namaBarang.trim(),
          stok: Number(form.stok),
          satuan: form.satuan.trim(),
          kondisi: form.kondisi,
          lokasi: form.lokasi.trim(),
          penanggungJawab: form.penanggungJawab.trim(),
          keterangan: form.keterangan.trim(),
        },
        initialItem?.kodeBarang || null
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card">
        <div className="modal-header">
          <h3>
            {isEditing ? `Edit Barang (${initialItem.kodeBarang})` : 'Input Barang Baru'}
          </h3>
          <button type="button" className="icon-close" onClick={onClose} aria-label="Tutup">
            &times;
          </button>
        </div>

        <form className="stack-form" onSubmit={handleSubmit}>
          <div className="form-row-2">
            <div className="form-field">
              <label htmlFor="itemCode">
                Kode Barang / QR Key <span className="badge-key">UNIK</span>
              </label>
              <input
                id="itemCode"
                type="text"
                maxLength={50}
                value={form.kodeBarang}
                onChange={(e) => updateField('kodeBarang', e.target.value)}
                placeholder="Kosongkan untuk generate otomatis"
              />
              <small className="field-hint">
                Digunakan sebagai identitas QR unik barang ini.
              </small>
            </div>

            <div className="form-field">
              <label htmlFor="itemCategory">Jenis Item</label>
              <select
                id="itemCategory"
                required
                value={form.categoryId}
                onChange={(e) => updateField('categoryId', e.target.value)}
              >
                <option value="">-- Pilih Jenis Item --</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nama}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="itemName">Nama Barang</label>
            <input
              id="itemName"
              type="text"
              required
              value={form.namaBarang}
              onChange={(e) => updateField('namaBarang', e.target.value)}
              placeholder="Contoh: MacBook Pro M3 14 Inch"
              autoFocus
            />
          </div>

          <div className="form-row-3">
            <div className="form-field">
              <label htmlFor="itemStock">Stok</label>
              <input
                id="itemStock"
                type="number"
                min="0"
                step="1"
                required
                value={form.stok}
                onChange={(e) => updateField('stok', e.target.value)}
              />
            </div>

            <div className="form-field">
              <label htmlFor="itemUnit">Satuan</label>
              <input
                id="itemUnit"
                type="text"
                required
                value={form.satuan}
                onChange={(e) => updateField('satuan', e.target.value)}
                placeholder="Unit / Pcs / Rim"
              />
            </div>

            <div className="form-field">
              <label htmlFor="itemCondition">Kondisi</label>
              <select
                id="itemCondition"
                required
                value={form.kondisi}
                onChange={(e) => updateField('kondisi', e.target.value)}
              >
                <option value="Baik">Baik</option>
                <option value="Perlu Perbaikan">Perlu Perbaikan</option>
                <option value="Rusak">Rusak</option>
              </select>
            </div>
          </div>

          <div className="form-row-2">
            <div className="form-field">
              <label htmlFor="itemLocation">Lokasi Penyimpanan / Pakai</label>
              <input
                id="itemLocation"
                type="text"
                value={form.lokasi}
                onChange={(e) => updateField('lokasi', e.target.value)}
                placeholder="Contoh: Ruang IT Lt. 3"
              />
            </div>

            <div className="form-field">
              <label htmlFor="itemPic">Penanggung Jawab</label>
              <input
                id="itemPic"
                type="text"
                value={form.penanggungJawab}
                onChange={(e) => updateField('penanggungJawab', e.target.value)}
                placeholder="Contoh: Budi Santoso"
              />
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="itemNote">Keterangan (Opsional)</label>
            <textarea
              id="itemNote"
              rows={2}
              value={form.keterangan}
              onChange={(e) => updateField('keterangan', e.target.value)}
            />
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Batal
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Menyimpan...' : isEditing ? 'Simpan Perubahan' : 'Simpan Barang Baru'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function RestockModal({ isOpen, items, initialItem, onClose, onSubmit }) {
  const [selectedCode, setSelectedCode] = useState('');
  const [jumlah, setJumlah] = useState('1');
  const [kondisi, setKondisi] = useState('');
  const [lokasi, setLokasi] = useState('');
  const [keterangan, setKeterangan] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const chosen = initialItem || items[0] || null;
    if (chosen) {
      setSelectedCode(chosen.kodeBarang);
      setKondisi(chosen.kondisi);
      setLokasi(chosen.lokasi || '');
      setKeterangan('');
    } else {
      setSelectedCode('');
    }
    setJumlah('1');
  }, [isOpen, initialItem, items]);

  if (!isOpen) return null;

  const currentItem = items.find((i) => i.kodeBarang === selectedCode) || null;

  function handleSelectChange(code) {
    setSelectedCode(code);
    const found = items.find((i) => i.kodeBarang === code);
    if (found) {
      setKondisi(found.kondisi);
      setLokasi(found.lokasi || '');
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!selectedCode) return;
    setSubmitting(true);
    try {
      await onSubmit(selectedCode, {
        jumlah: Number(jumlah),
        kondisi,
        lokasi: lokasi.trim(),
        keterangan: keterangan.trim(),
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card modal-sm">
        <div className="modal-header">
          <h3>Tambah Stok Barang yang Sudah Ada</h3>
          <button type="button" className="icon-close" onClick={onClose} aria-label="Tutup">
            &times;
          </button>
        </div>

        <form className="stack-form" onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="restockItem">Pilih Barang</label>
            <select
              id="restockItem"
              required
              value={selectedCode}
              onChange={(e) => handleSelectChange(e.target.value)}
            >
              <option value="">-- Pilih Barang --</option>
              {items.map((item) => (
                <option key={item.kodeBarang} value={item.kodeBarang}>
                  {item.kodeBarang} — {item.namaBarang} (Stok: {item.stok} {item.satuan})
                </option>
              ))}
            </select>
          </div>

          {currentItem && (
            <div className="compensation-summary">
              <span>Stok Saat Ini:</span>
              <strong>
                {currentItem.stok} {currentItem.satuan} →{' '}
                {currentItem.stok + (Number(jumlah) || 0)} {currentItem.satuan}
              </strong>
            </div>
          )}

          <div className="form-row-2">
            <div className="form-field">
              <label htmlFor="restockQty">Jumlah Masuk (+)</label>
              <input
                id="restockQty"
                type="number"
                min="1"
                step="1"
                required
                value={jumlah}
                onChange={(e) => setJumlah(e.target.value)}
                autoFocus
              />
            </div>

            <div className="form-field">
              <label htmlFor="restockCond">Update Kondisi</label>
              <select
                id="restockCond"
                value={kondisi}
                onChange={(e) => setKondisi(e.target.value)}
              >
                <option value="Baik">Baik</option>
                <option value="Perlu Perbaikan">Perlu Perbaikan</option>
                <option value="Rusak">Rusak</option>
              </select>
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="restockLoc">Lokasi</label>
            <input
              id="restockLoc"
              type="text"
              value={lokasi}
              onChange={(e) => setLokasi(e.target.value)}
            />
          </div>

          <div className="form-field">
            <label htmlFor="restockNote">Catatan Barang Masuk (Opsional)</label>
            <input
              id="restockNote"
              type="text"
              value={keterangan}
              onChange={(e) => setKeterangan(e.target.value)}
              placeholder="Contoh: Restock pengadaan Q4"
            />
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Batal
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting || !selectedCode}>
              {submitting ? 'Menyimpan...' : 'Tambahkan Stok'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ItemDetailModal({ item, categoryName, onClose, onRestock, onEdit, onShowQR }) {
  if (!item) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <span className="badge-key">HASIL SCAN QR · 1 ITEM UNIK</span>
            <h3 style={{ marginTop: 4 }}>{item.namaBarang}</h3>
          </div>
          <button type="button" className="icon-close" onClick={onClose} aria-label="Tutup">
            &times;
          </button>
        </div>

        <div className="scanned-item-grid">
          <div className="scanned-qr-col">
            <QrThumbnail
              value={buildItemScanUrl(item.kodeBarang)}
              label={item.kodeBarang}
              size={130}
              onClick={() => onShowQR(item)}
            />
            <span className="key-pill">{item.kodeBarang}</span>
            <small className="field-hint" style={{ wordBreak: 'break-all', textAlign: 'center' }}>
              {buildItemScanUrl(item.kodeBarang)}
            </small>
          </div>

          <div className="scanned-info-col">
            <div className="meta-row">
              <span>Jenis Item</span>
              <strong>{categoryName}</strong>
            </div>
            <div className="meta-row">
              <span>Stok Tersedia</span>
              <strong>
                {item.stok} {item.satuan}
              </strong>
            </div>
            <div className="meta-row">
              <span>Kondisi</span>
              <span className={`cond-badge cond-${item.kondisi.replace(/\s+/g, '-')}`}>
                {item.kondisi}
              </span>
            </div>
            <div className="meta-row">
              <span>Lokasi</span>
              <strong>{item.lokasi || '-'}</strong>
            </div>
            <div className="meta-row">
              <span>Penanggung Jawab</span>
              <strong>{item.penanggungJawab || '-'}</strong>
            </div>
            <div className="meta-row">
              <span>Keterangan</span>
              <strong>{item.keterangan || '-'}</strong>
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={() => onShowQR(item)}>
            Lihat / Download QR
          </button>
          <button type="button" className="btn btn-outline-primary" onClick={() => onEdit(item)}>
            Edit Item
          </button>
          <button type="button" className="btn btn-primary" onClick={() => onRestock(item)}>
            + Tambah Stok
          </button>
        </div>
      </div>
    </div>
  );
}

export function UnitDetailModal({
  unitDetail,
  onClose,
  onSaveUnit,
  onShowAllItemQRs,
}) {
  const [form, setForm] = useState({
    serialNumber: '',
    kondisi: 'Baik',
    lokasi: '',
    pemegang: '',
    catatan: '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!unitDetail?.unit) return;
    setForm({
      serialNumber: unitDetail.unit.serialNumber || '',
      kondisi: unitDetail.unit.kondisi || 'Baik',
      lokasi: unitDetail.unit.lokasi || '',
      pemegang: unitDetail.unit.pemegang || '',
      catatan: unitDetail.unit.catatan || '',
    });
  }, [unitDetail]);

  if (!unitDetail) return null;

  const { unit, item, category } = unitDetail;
  const unitUrl = buildUnitScanUrl(unit.unitCode);

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveUnit(unit.unitCode, {
        serialNumber: form.serialNumber.trim(),
        kondisi: form.kondisi,
        lokasi: form.lokasi.trim(),
        pemegang: form.pemegang.trim(),
        catatan: form.catatan.trim(),
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <span className="badge-key">HASIL SCAN QR UNIT · 1 UNIT SPESIFIK</span>
            <h3 style={{ marginTop: 4 }}>
              {item.namaBarang} — <span className="key-pill">{unit.unitCode}</span>
            </h3>
            <small className="field-hint">
              {category?.nama || item.categoryId} · Total stok item: {item.stok} {item.satuan}
            </small>
          </div>
          <button type="button" className="icon-close" onClick={onClose} aria-label="Tutup">
            &times;
          </button>
        </div>

        <div className="scanned-item-grid">
          <div className="scanned-qr-col">
            <QrThumbnail
              value={unitUrl}
              label={unit.unitCode}
              size={140}
              onClick={() => onShowAllItemQRs(item)}
            />
            <span className="key-pill">{unit.unitCode}</span>
            <small className="field-hint" style={{ wordBreak: 'break-all', textAlign: 'center' }}>
              {unitUrl}
            </small>
          </div>

          <form className="stack-form" onSubmit={handleSubmit}>
            <div className="form-row-2">
              <div className="form-field">
                <label htmlFor="unitSerial">Serial Number / Label</label>
                <input
                  id="unitSerial"
                  type="text"
                  value={form.serialNumber}
                  onChange={(e) => setForm((p) => ({ ...p, serialNumber: e.target.value }))}
                  placeholder="Contoh: SN-DELL-007"
                />
              </div>

              <div className="form-field">
                <label htmlFor="unitCond">Kondisi Unit</label>
                <select
                  id="unitCond"
                  value={form.kondisi}
                  onChange={(e) => setForm((p) => ({ ...p, kondisi: e.target.value }))}
                >
                  <option value="Baik">Baik</option>
                  <option value="Perlu Perbaikan">Perlu Perbaikan</option>
                  <option value="Rusak">Rusak</option>
                </select>
              </div>
            </div>

            <div className="form-row-2">
              <div className="form-field">
                <label htmlFor="unitLoc">Lokasi Unit Ini</label>
                <input
                  id="unitLoc"
                  type="text"
                  value={form.lokasi}
                  onChange={(e) => setForm((p) => ({ ...p, lokasi: e.target.value }))}
                  placeholder="Contoh: Meja Kerja Lt. 2"
                />
              </div>

              <div className="form-field">
                <label htmlFor="unitHolder">Pemegang / PIC</label>
                <input
                  id="unitHolder"
                  type="text"
                  value={form.pemegang}
                  onChange={(e) => setForm((p) => ({ ...p, pemegang: e.target.value }))}
                  placeholder="Contoh: Andi Wijaya"
                />
              </div>
            </div>

            <div className="form-field">
              <label htmlFor="unitNote">Catatan Unit</label>
              <textarea
                id="unitNote"
                rows={2}
                value={form.catatan}
                onChange={(e) => setForm((p) => ({ ...p, catatan: e.target.value }))}
                placeholder="Catatan kondisi atau riwayat unit ini..."
              />
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => onShowAllItemQRs(item)}
              >
                Lihat Semua QR ({item.stok})
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Menyimpan...' : 'Simpan Info Unit'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export function ScanQRModal({ isOpen, onClose, onResolveTarget }) {
  const [rawInput, setRawInput] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      setRawInput('');
      setCameraError('');
    }
  }, [isOpen]);

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }

  function extractScanTarget(input) {
    const trimmed = input.trim();
    if (!trimmed) return null;
    try {
      const url = new URL(trimmed);
      const unitParam = url.searchParams.get('unit');
      if (unitParam) return { type: 'unit', code: unitParam.trim() };
      const itemParam = url.searchParams.get('item');
      if (itemParam) return { type: 'item', code: itemParam.trim() };
    } catch {
      // Not a URL; detect automatically by lookup
    }
    return { type: 'auto', code: trimmed };
  }

  async function startCameraScan() {
    setCameraError('');
    if (!('BarcodeDetector' in window) || !navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        'Browser ini tidak mendukung scan kamera langsung. Silakan tempel URL QR atau ketik Kode Unit / Barang di bawah.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }

      const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
      const scanLoop = async () => {
        if (!streamRef.current || !videoRef.current) return;
        try {
          const codes = await detector.detect(videoRef.current);
          if (codes.length > 0 && codes[0].rawValue) {
            const target = extractScanTarget(codes[0].rawValue);
            stopCamera();
            if (target) onResolveTarget(target);
            return;
          }
        } catch {
          // Ignore single frame detection failures
        }
        if (streamRef.current) {
          requestAnimationFrame(scanLoop);
        }
      };
      requestAnimationFrame(scanLoop);
    } catch {
      setCameraError('Tidak dapat mengakses kamera. Gunakan input manual Kode Unit / URL QR.');
      stopCamera();
    }
  }

  if (!isOpen) return null;

  function handleSubmit(e) {
    e.preventDefault();
    const target = extractScanTarget(rawInput);
    if (target) {
      onResolveTarget(target);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card modal-sm">
        <div className="modal-header">
          <h3>Scan / Cari QR Unit Barang</h3>
          <button type="button" className="icon-close" onClick={onClose} aria-label="Tutup">
            &times;
          </button>
        </div>

        <div className="stack-form">
          {!cameraActive ? (
            <button type="button" className="btn btn-secondary" onClick={startCameraScan}>
              Aktifkan Kamera Scanner QR
            </button>
          ) : (
            <div className="camera-box">
              <video ref={videoRef} autoPlay playsInline muted />
              <button type="button" className="btn btn-sm btn-danger" onClick={stopCamera}>
                Hentikan Kamera
              </button>
            </div>
          )}

          {cameraError && <small className="error-text">{cameraError}</small>}

          <form className="stack-form" onSubmit={handleSubmit}>
            <div className="form-field">
              <label htmlFor="scanInput">Atau Tempel URL QR / Kode Unit</label>
              <input
                id="scanInput"
                type="text"
                required
                value={rawInput}
                onChange={(e) => setRawInput(e.target.value)}
                placeholder="Contoh: INV-ELK-002-001 atau URL QR unit"
                autoFocus
              />
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                Batal
              </button>
              <button type="submit" className="btn btn-primary">
                Buka Unit
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
