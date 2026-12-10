import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';

export function buildUnitScanUrl(unitCode) {
  if (typeof window === 'undefined') {
    return `/?menu=inventaris&unit=${encodeURIComponent(unitCode)}`;
  }
  return `${window.location.origin}/?menu=inventaris&unit=${encodeURIComponent(unitCode)}`;
}

export function buildItemScanUrl(kodeBarang) {
  if (typeof window === 'undefined') {
    return `/?menu=inventaris&item=${encodeURIComponent(kodeBarang)}`;
  }
  return `${window.location.origin}/?menu=inventaris&item=${encodeURIComponent(kodeBarang)}`;
}

export function QrThumbnail({ value, label, size = 44, onClick }) {
  const [src, setSrc] = useState('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, { width: size * 2, margin: 1 })
      .then((url) => {
        if (active) setSrc(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!src) {
    return <span className="qr-placeholder">QR</span>;
  }

  return (
    <button
      type="button"
      className="qr-thumb-btn"
      title={`Lihat QR Code ${label}`}
      onClick={onClick}
    >
      <img src={src} alt={`QR ${label}`} width={size} height={size} />
    </button>
  );
}

function UnitQrCard({ unit, itemName, onSimulateScan }) {
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const unitUrl = buildUnitScanUrl(unit.unitCode);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(unitUrl, { width: 220, margin: 1 })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [unitUrl]);

  function handleDownload() {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `QR-${unit.unitCode}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(unitUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard API may be unavailable in non-HTTPS contexts
    }
  }

  return (
    <article className="unit-qr-card">
      <div className="unit-qr-head">
        <span className="key-pill">{unit.unitCode}</span>
        <span className={`cond-badge cond-${unit.kondisi.replace(/\s+/g, '-')}`}>
          {unit.kondisi}
        </span>
      </div>

      <div className="unit-qr-img-wrap">
        {qrDataUrl ? (
          <img src={qrDataUrl} alt={`QR ${unit.unitCode}`} width={140} height={140} />
        ) : (
          <div className="qr-loading-box">Membuat QR...</div>
        )}
      </div>

      <div className="unit-qr-meta">
        <strong>{itemName}</strong>
        <small>{unit.lokasi || 'Lokasi belum diatur'}</small>
        {unit.serialNumber && <small>SN: {unit.serialNumber}</small>}
      </div>

      <div className="unit-link-box" title={unitUrl}>
        <code>{unitUrl}</code>
      </div>

      <div className="unit-qr-actions">
        <button
          type="button"
          className="btn btn-sm btn-secondary"
          onClick={handleCopy}
        >
          {copied ? 'Tersalin' : 'Salin Link'}
        </button>
        <button
          type="button"
          className="btn btn-sm btn-outline-primary"
          onClick={() => onSimulateScan(unit.unitCode)}
        >
          Scan
        </button>
        <button
          type="button"
          className="btn btn-sm btn-primary"
          onClick={handleDownload}
        >
          PNG
        </button>
      </div>
    </article>
  );
}

export function InventoryQRModal({ item, categoryName, onClose, onSimulateUnitScan, onNotify }) {
  const [unitSearch, setUnitSearch] = useState('');

  useEffect(() => {
    setUnitSearch('');
  }, [item]);

  useEffect(() => {
    if (!item) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [item, onClose]);

  const units = item?.units || [];

  const filteredUnits = useMemo(() => {
    const q = unitSearch.trim().toLowerCase();
    if (!q) return units;
    return units.filter(
      (u) =>
        u.unitCode.toLowerCase().includes(q) ||
        (u.serialNumber || '').toLowerCase().includes(q) ||
        (u.lokasi || '').toLowerCase().includes(q) ||
        (u.pemegang || '').toLowerCase().includes(q)
    );
  }, [units, unitSearch]);

  if (!item) return null;

  async function handleCopyAllLinks() {
    const allLinks = units.map((u) => `${u.unitCode}: ${buildUnitScanUrl(u.unitCode)}`).join('\n');
    try {
      await navigator.clipboard.writeText(allLinks);
      onNotify?.(`${units.length} link QR unik berhasil disalin ke clipboard.`, 'success');
    } catch {
      onNotify?.('Gagal menyalin otomatis. Silakan salin langsung dari kartu unit.', 'error');
    }
  }

  async function handlePrintAllQr() {
    const cardsHtml = await Promise.all(
      units.map(async (u) => {
        const url = buildUnitScanUrl(u.unitCode);
        const dataUrl = await QRCode.toDataURL(url, { width: 180, margin: 1 });
        return `
          <div style="border:1px solid #cbd5e1;border-radius:8px;padding:10px;text-align:center;page-break-inside:avoid;">
            <img src="${dataUrl}" width="130" height="130" alt="${u.unitCode}" />
            <div style="font-family:monospace;font-weight:700;font-size:12px;margin-top:6px;">${u.unitCode}</div>
            <div style="font-size:11px;color:#334155;">${item.namaBarang}</div>
            <div style="font-size:9px;color:#64748b;word-break:break-all;margin-top:3px;">${url}</div>
          </div>
        `;
      })
    );

    const win = window.open('', '_blank', 'width=900,height=700');
    if (!win) return;
    win.document.write(`
      <!doctype html>
      <html>
        <head><title>Label QR - ${item.namaBarang} (${units.length} Unit)</title></head>
        <body style="font-family:sans-serif;padding:20px;">
          <h2 style="margin:0 0 4px;">${item.namaBarang} (${item.kodeBarang})</h2>
          <p style="margin:0 0 16px;color:#475569;">${categoryName} — Total ${units.length} Unit / QR Unik</p>
          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;">
            ${cardsHtml.join('')}
          </div>
          <script>window.onload = () => window.print();</script>
        </body>
      </html>
    `);
    win.document.close();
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
      <div className="modal-card modal-xl">
        <div className="modal-header">
          <div>
            <span className="badge-key">
              {units.length} STOK = {units.length} LINK &amp; QR UNIK
            </span>
            <h3 style={{ marginTop: 4 }}>
              {item.namaBarang} ({item.kodeBarang})
            </h3>
            <small className="field-hint">
              {categoryName} · Setiap unit memiliki link &amp; QR Code unik masing-masing.
            </small>
          </div>
          <button type="button" className="icon-close" onClick={onClose} aria-label="Tutup">
            &times;
          </button>
        </div>

        <div className="toolbar">
          <div className="search-box">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="search"
              value={unitSearch}
              onChange={(e) => setUnitSearch(e.target.value)}
              placeholder={`Cari dari ${units.length} unit (contoh: ${item.kodeBarang}-001)...`}
            />
          </div>

          <div className="header-actions">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={units.length === 0}
              onClick={handleCopyAllLinks}
            >
              Salin Semua Link ({units.length})
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={units.length === 0}
              onClick={handlePrintAllQr}
            >
              Cetak Semua QR ({units.length})
            </button>
          </div>
        </div>

        {filteredUnits.length === 0 ? (
          <div className="empty-cell">
            {units.length === 0
              ? 'Stok barang ini sedang 0 sehingga belum ada unit QR yang dibuat.'
              : 'Tidak ada unit yang cocok dengan pencarian.'}
          </div>
        ) : (
          <div className="unit-qr-grid">
            {filteredUnits.map((unit) => (
              <UnitQrCard
                key={unit.unitCode}
                unit={unit}
                itemName={item.namaBarang}
                onSimulateScan={onSimulateUnitScan}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
