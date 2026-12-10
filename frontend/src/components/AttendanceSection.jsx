import React, { useEffect, useMemo, useState } from 'react';
import { formatDisplayDate, getTodayIsoDate } from '../utils/format';

function createDefaultForm(preselectedKey = '') {
  return {
    id: null,
    nomorKaryawan: preselectedKey,
    tanggal: getTodayIsoDate(),
    status: 'Hadir',
    jamMasuk: '08:30',
    jamPulang: '17:30',
    keterangan: '',
  };
}

export default function AttendanceSection({
  employees,
  attendance,
  preselectedEmployeeKey,
  onSaveAttendance,
  onDeleteAttendance,
}) {
  const [form, setForm] = useState(() => createDefaultForm(preselectedEmployeeKey));
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  useEffect(() => {
    if (preselectedEmployeeKey) {
      setForm(createDefaultForm(preselectedEmployeeKey));
    }
  }, [preselectedEmployeeKey]);

  const sortedEmployees = useMemo(() => {
    return [...employees].sort((a, b) => a.nomorKaryawan.localeCompare(b.nomorKaryawan, 'id'));
  }, [employees]);

  const selectedEmployee = useMemo(() => {
    return employees.find((e) => e.nomorKaryawan === form.nomorKaryawan) || null;
  }, [employees, form.nomorKaryawan]);

  const filteredAttendance = useMemo(() => {
    const query = search.trim().toLowerCase();
    return attendance.filter((rec) => {
      if (dateFilter && rec.tanggal !== dateFilter) return false;
      if (statusFilter && rec.status !== statusFilter) return false;
      if (!query) return true;
      return (
        rec.nomorKaryawan.toLowerCase().includes(query) ||
        rec.namaKaryawan.toLowerCase().includes(query) ||
        (rec.keterangan || '').toLowerCase().includes(query)
      );
    });
  }, [attendance, search, dateFilter, statusFilter]);

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function handleEditRecord(rec) {
    setForm({
      id: rec.id,
      nomorKaryawan: rec.nomorKaryawan,
      tanggal: rec.tanggal,
      status: rec.status,
      jamMasuk: rec.jamMasuk || '',
      jamPulang: rec.jamPulang || '',
      keterangan: rec.keterangan || '',
    });
  }

  function handleReset() {
    setForm(createDefaultForm(''));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const ok = await onSaveAttendance(
        {
          nomorKaryawan: form.nomorKaryawan,
          tanggal: form.tanggal,
          status: form.status,
          jamMasuk: form.jamMasuk,
          jamPulang: form.jamPulang,
          keterangan: form.keterangan.trim(),
        },
        form.id
      );
      if (ok) {
        handleReset();
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="attendance-layout">
      <section className="panel-card">
        <div className="panel-header">
          <div>
            <h2>{form.id ? 'Edit Catatan Absensi' : 'Input Absensi Karyawan'}</h2>
            <p className="panel-desc">
              Catat kehadiran harian. Status <strong>Cuti</strong> otomatis mengurangi Sisa Cuti
              karyawan.
            </p>
          </div>
        </div>

        <form className="stack-form" onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="attEmployee">Karyawan (Nomor Karyawan - Nama)</label>
            <select
              id="attEmployee"
              required
              value={form.nomorKaryawan}
              onChange={(e) => updateField('nomorKaryawan', e.target.value)}
            >
              <option value="">-- Pilih Karyawan --</option>
              {sortedEmployees.map((emp) => (
                <option key={emp.nomorKaryawan} value={emp.nomorKaryawan}>
                  {emp.nomorKaryawan} — {emp.namaKaryawan} (Cuti: {emp.sisaCuti} hr)
                </option>
              ))}
            </select>
            {selectedEmployee && (
              <small className="field-hint">
                {selectedEmployee.jabatan} · {selectedEmployee.divisi} · Sisa cuti:{' '}
                {selectedEmployee.sisaCuti} hari
              </small>
            )}
          </div>

          <div className="form-row-2">
            <div className="form-field">
              <label htmlFor="attDate">Tanggal</label>
              <input
                id="attDate"
                type="date"
                required
                value={form.tanggal}
                onChange={(e) => updateField('tanggal', e.target.value)}
              />
            </div>

            <div className="form-field">
              <label htmlFor="attStatus">Status Kehadiran</label>
              <select
                id="attStatus"
                required
                value={form.status}
                onChange={(e) => updateField('status', e.target.value)}
              >
                <option value="Hadir">Hadir</option>
                <option value="Izin">Izin</option>
                <option value="Sakit">Sakit</option>
                <option value="Cuti">Cuti (Potong Sisa Cuti)</option>
                <option value="Alpha">Alpha</option>
              </select>
            </div>
          </div>

          <div className="form-row-2">
            <div className="form-field">
              <label htmlFor="attJamMasuk">Jam Masuk</label>
              <input
                id="attJamMasuk"
                type="time"
                value={form.jamMasuk}
                onChange={(e) => updateField('jamMasuk', e.target.value)}
              />
            </div>

            <div className="form-field">
              <label htmlFor="attJamPulang">Jam Pulang</label>
              <input
                id="attJamPulang"
                type="time"
                value={form.jamPulang}
                onChange={(e) => updateField('jamPulang', e.target.value)}
              />
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="attNote">Keterangan (Opsional)</label>
            <textarea
              id="attNote"
              rows={2}
              value={form.keterangan}
              onChange={(e) => updateField('keterangan', e.target.value)}
              placeholder="Contoh: WFO tepat waktu, keperluan keluarga, dll."
            />
          </div>

          <div className="form-actions">
            {form.id && (
              <button type="button" className="btn btn-secondary" onClick={handleReset}>
                Batal Edit
              </button>
            )}
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Menyimpan...' : form.id ? 'Perbarui Absensi' : 'Simpan Absensi'}
            </button>
          </div>
        </form>
      </section>

      <section className="panel-card">
        <div className="panel-header">
          <div>
            <h2>Riwayat Absensi</h2>
            <p className="panel-desc">Daftar catatan absensi karyawan yang tersimpan di server Go.</p>
          </div>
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
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari Nomor Karyawan, Nama, atau Keterangan..."
              aria-label="Cari absensi"
            />
          </div>

          <div className="filter-group">
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              aria-label="Filter Tanggal"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter Status"
            >
              <option value="">Semua Status</option>
              <option value="Hadir">Hadir</option>
              <option value="Izin">Izin</option>
              <option value="Sakit">Sakit</option>
              <option value="Cuti">Cuti</option>
              <option value="Alpha">Alpha</option>
            </select>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Karyawan</th>
                <th>Status</th>
                <th>Jam</th>
                <th>Keterangan</th>
                <th className="text-center">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filteredAttendance.length === 0 ? (
                <tr>
                  <td colSpan={6} className="empty-cell">
                    Belum ada catatan absensi yang sesuai.
                  </td>
                </tr>
              ) : (
                filteredAttendance.map((rec) => {
                  const jamText =
                    rec.jamMasuk || rec.jamPulang
                      ? `${rec.jamMasuk || '--:--'} - ${rec.jamPulang || '--:--'}`
                      : '-';

                  return (
                    <tr key={rec.id}>
                      <td>{formatDisplayDate(rec.tanggal)}</td>
                      <td>
                        <div className="emp-name">{rec.namaKaryawan}</div>
                        <div>
                          <span className="key-pill">{rec.nomorKaryawan}</span>
                        </div>
                      </td>
                      <td>
                        <span className={`status-badge status-${rec.status}`}>{rec.status}</span>
                        {typeof rec.jarakMeter === 'number' && (
                          <div style={{ marginTop: 4 }}>
                            <span className="gps-chip">GPS {rec.jarakMeter.toFixed(1)} m</span>
                          </div>
                        )}
                      </td>
                      <td>{jamText}</td>
                      <td>
                        <div className="att-note-cell">
                          {rec.fotoWajah && (
                            <img
                              src={rec.fotoWajah}
                              alt={`Selfie ${rec.namaKaryawan}`}
                              className="att-selfie-thumb"
                            />
                          )}
                          <span>{rec.keterangan || '-'}</span>
                        </div>
                      </td>
                      <td className="text-center">
                        <div className="action-group">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary"
                            onClick={() => handleEditRecord(rec)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger"
                            onClick={() => onDeleteAttendance(rec)}
                          >
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
