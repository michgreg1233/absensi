import React, { useEffect, useState } from 'react';
import { formatRupiah } from '../utils/format';

const EMPTY_FORM = {
  nomorKaryawan: '',
  namaKaryawan: '',
  jabatan: '',
  divisi: '',
  gaji: '',
  tunjangan: '',
  sisaCuti: '12',
  tanggalLahir: '',
  nomorHp: '',
};

function formatDobPreview(isoDate) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return '-';
  const [y, m, d] = isoDate.split('-');
  return `${d}${m}${y}`;
}

export default function EmployeeModal({ isOpen, initialEmployee, onClose, onSubmit }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (initialEmployee) {
      setForm({
        nomorKaryawan: initialEmployee.nomorKaryawan,
        namaKaryawan: initialEmployee.namaKaryawan,
        jabatan: initialEmployee.jabatan,
        divisi: initialEmployee.divisi,
        gaji: String(initialEmployee.gaji),
        tunjangan: String(initialEmployee.tunjangan),
        sisaCuti: String(initialEmployee.sisaCuti),
        tanggalLahir: initialEmployee.tanggalLahir || '',
        nomorHp: initialEmployee.nomorHp || '',
      });
    } else {
      setForm(EMPTY_FORM);
    }
  }, [isOpen, initialEmployee]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const gajiNum = Number(form.gaji) || 0;
  const tunjanganNum = Number(form.tunjangan) || 0;
  const isEditing = Boolean(initialEmployee);

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onSubmit(
        {
          nomorKaryawan: form.nomorKaryawan.trim(),
          namaKaryawan: form.namaKaryawan.trim(),
          jabatan: form.jabatan.trim(),
          divisi: form.divisi.trim(),
          gaji: Number(form.gaji),
          tunjangan: Number(form.tunjangan),
          sisaCuti: Number(form.sisaCuti),
          tanggalLahir: form.tanggalLahir,
          nomorHp: form.nomorHp.trim(),
        },
        initialEmployee?.nomorKaryawan || null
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
      aria-labelledby="employeeModalTitle"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card">
        <div className="modal-header">
          <h3 id="employeeModalTitle">
            {isEditing
              ? `Edit Data Karyawan (${initialEmployee.nomorKaryawan})`
              : 'Tambah Karyawan Baru'}
          </h3>
          <button type="button" className="icon-close" onClick={onClose} aria-label="Tutup">
            &times;
          </button>
        </div>

        <form className="stack-form" onSubmit={handleSubmit}>
          <div className="form-row-2">
            <div className="form-field">
              <label htmlFor="empKey">
                Nomor Karyawan <span className="badge-key">KEY</span>
              </label>
              <input
                id="empKey"
                type="text"
                required
                maxLength={50}
                value={form.nomorKaryawan}
                onChange={(e) => updateField('nomorKaryawan', e.target.value)}
                placeholder="Contoh: CBD-006"
                autoFocus
              />
              <small className="field-hint">ID unik untuk setiap karyawan.</small>
            </div>

            <div className="form-field">
              <label htmlFor="empName">Nama Karyawan</label>
              <input
                id="empName"
                type="text"
                required
                value={form.namaKaryawan}
                onChange={(e) => updateField('namaKaryawan', e.target.value)}
                placeholder="Contoh: Ahmad Fauzi"
              />
            </div>
          </div>

          <div className="form-row-2">
            <div className="form-field">
              <label htmlFor="empRole">Jabatan</label>
              <input
                id="empRole"
                type="text"
                required
                value={form.jabatan}
                onChange={(e) => updateField('jabatan', e.target.value)}
                placeholder="Contoh: Product Manager"
              />
            </div>

            <div className="form-field">
              <label htmlFor="empDivision">Divisi</label>
              <input
                id="empDivision"
                type="text"
                list="divisionSuggestions"
                required
                value={form.divisi}
                onChange={(e) => updateField('divisi', e.target.value)}
                placeholder="Contoh: IT & Engineering"
              />
              <datalist id="divisionSuggestions">
                <option value="IT & Engineering" />
                <option value="HRD" />
                <option value="Finance" />
                <option value="Marketing" />
                <option value="Operasional" />
                <option value="Sales" />
                <option value="Produk" />
              </datalist>
            </div>
          </div>

          <div className="form-row-2">
            <div className="form-field">
              <label htmlFor="empDob">Tanggal Lahir (Username Absensi)</label>
              <input
                id="empDob"
                type="date"
                required
                value={form.tanggalLahir}
                onChange={(e) => updateField('tanggalLahir', e.target.value)}
              />
              <small className="field-hint">
                Username login: <strong>{formatDobPreview(form.tanggalLahir)}</strong> (DDMMYYYY)
              </small>
            </div>

            <div className="form-field">
              <label htmlFor="empPhone">Nomor Handphone (Password Absensi)</label>
              <input
                id="empPhone"
                type="tel"
                required
                value={form.nomorHp}
                onChange={(e) => updateField('nomorHp', e.target.value)}
                placeholder="Contoh: 081234567890"
              />
              <small className="field-hint">Digunakan sebagai password login absensi GPS.</small>
            </div>
          </div>

          <div className="form-row-3">
            <div className="form-field">
              <label htmlFor="empSalary">Gaji Pokok (Rp)</label>
              <input
                id="empSalary"
                type="number"
                min="0"
                step="50000"
                required
                value={form.gaji}
                onChange={(e) => updateField('gaji', e.target.value)}
                placeholder="8000000"
              />
              <small className="currency-preview">{formatRupiah(gajiNum)}</small>
            </div>

            <div className="form-field">
              <label htmlFor="empAllowance">Tunjangan (Rp)</label>
              <input
                id="empAllowance"
                type="number"
                min="0"
                step="50000"
                required
                value={form.tunjangan}
                onChange={(e) => updateField('tunjangan', e.target.value)}
                placeholder="1500000"
              />
              <small className="currency-preview">{formatRupiah(tunjanganNum)}</small>
            </div>

            <div className="form-field">
              <label htmlFor="empLeave">Sisa Cuti (Hari)</label>
              <input
                id="empLeave"
                type="number"
                min="0"
                step="1"
                required
                value={form.sisaCuti}
                onChange={(e) => updateField('sisaCuti', e.target.value)}
                placeholder="12"
              />
              <small className="field-hint">Jumlah hari cuti tersedia.</small>
            </div>
          </div>

          <div className="compensation-summary">
            <span>Estimasi Total Gaji + Tunjangan:</span>
            <strong>{formatRupiah(gajiNum + tunjanganNum)}</strong>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Batal
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting
                ? 'Menyimpan...'
                : isEditing
                ? 'Simpan Perubahan'
                : 'Tambah Karyawan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
