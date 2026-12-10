import React, { useEffect, useState } from 'react';
import { formatDisplayDate } from '../utils/format';

export default function DeleteConfirmModal({ target, onClose, onConfirm }) {
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!target) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [target, onClose]);

  if (!target) return null;

  async function handleConfirm() {
    setDeleting(true);
    try {
      await onConfirm();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="deleteModalTitle"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card modal-sm">
        <div className="modal-header">
          <h3 id="deleteModalTitle">Konfirmasi Hapus</h3>
          <button type="button" className="icon-close" onClick={onClose} aria-label="Tutup">
            &times;
          </button>
        </div>

        <div className="modal-body">
          {target.type === 'employee' && (
            <p>
              Yakin ingin menghapus data karyawan <strong>{target.item.namaKaryawan}</strong> (Nomor
              Karyawan: <span className="key-pill">{target.item.nomorKaryawan}</span>)? Riwayat
              absensi karyawan ini juga akan ikut terhapus.
            </p>
          )}
          {target.type === 'attendance' && (
            <p>
              Yakin ingin menghapus catatan absensi{' '}
              <strong>
                {target.item.namaKaryawan} ({formatDisplayDate(target.item.tanggal)} -{' '}
                {target.item.status})
              </strong>
              ? Jika berstatus Cuti, sisa cuti karyawan akan dikembalikan.
            </p>
          )}
          {target.type === 'inventoryItem' && (
            <p>
              Yakin ingin menghapus barang <strong>{target.item.namaBarang}</strong> (Kode QR:{' '}
              <span className="key-pill">{target.item.kodeBarang}</span>) dari inventaris?
            </p>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Batal
          </button>
          <button
            type="button"
            className="btn btn-danger"
            disabled={deleting}
            onClick={handleConfirm}
          >
            {deleting ? 'Menghapus...' : 'Ya, Hapus'}
          </button>
        </div>
      </div>
    </div>
  );
}
