import React, { useMemo, useState } from 'react';
import { formatRupiah, getTodayIsoDate } from '../utils/format';

export default function EmployeeSection({
  employees,
  loading,
  onAddClick,
  onEditClick,
  onDeleteClick,
  onQuickAttendance,
  onNotify,
}) {
  const [search, setSearch] = useState('');
  const [divisionFilter, setDivisionFilter] = useState('');
  const [sortBy, setSortBy] = useState('key-asc');

  const divisions = useMemo(() => {
    return Array.from(new Set(employees.map((e) => e.divisi))).sort((a, b) =>
      a.localeCompare(b, 'id')
    );
  }, [employees]);

  const filteredEmployees = useMemo(() => {
    const query = search.trim().toLowerCase();
    const list = employees.filter((emp) => {
      if (divisionFilter && emp.divisi !== divisionFilter) return false;
      if (!query) return true;
      return (
        emp.nomorKaryawan.toLowerCase().includes(query) ||
        emp.namaKaryawan.toLowerCase().includes(query) ||
        emp.jabatan.toLowerCase().includes(query) ||
        emp.divisi.toLowerCase().includes(query)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'name-asc') return a.namaKaryawan.localeCompare(b.namaKaryawan, 'id');
      if (sortBy === 'salary-desc') return b.gaji + b.tunjangan - (a.gaji + a.tunjangan);
      if (sortBy === 'leave-asc') return a.sisaCuti - b.sisaCuti;
      return a.nomorKaryawan.localeCompare(b.nomorKaryawan, 'id');
    });
  }, [employees, search, divisionFilter, sortBy]);

  function handleExportCsv() {
    if (filteredEmployees.length === 0) {
      onNotify('Tidak ada data karyawan untuk diexport.', 'error');
      return;
    }

    const headers = [
      'Nomor Karyawan',
      'Nama Karyawan',
      'Jabatan',
      'Divisi',
      'Gaji',
      'Tunjangan',
      'Sisa Cuti',
    ];
    const csvEscape = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const lines = [
      headers.map(csvEscape).join(','),
      ...filteredEmployees.map((e) =>
        [
          e.nomorKaryawan,
          e.namaKaryawan,
          e.jabatan,
          e.divisi,
          e.gaji,
          e.tunjangan,
          e.sisaCuti,
        ]
          .map(csvEscape)
          .join(',')
      ),
    ];

    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `data-karyawan-cbd-${getTodayIsoDate()}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    onNotify('File CSV berhasil diunduh.', 'success');
  }

  return (
    <section className="panel-card">
      <div className="panel-header">
        <div>
          <h2>Daftar Data Karyawan</h2>
          <p className="panel-desc">
            Kelola data karyawan: Nomor Karyawan (key), Nama Karyawan, Jabatan, Divisi, Gaji,
            Tunjangan, dan Sisa Cuti.
          </p>
        </div>
        <div className="header-actions">
          <button type="button" className="btn btn-secondary" onClick={handleExportCsv}>
            Export CSV
          </button>
          <button type="button" className="btn btn-primary" onClick={onAddClick}>
            + Tambah Karyawan
          </button>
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
            placeholder="Cari Nomor Karyawan, Nama, Jabatan, atau Divisi..."
            aria-label="Cari karyawan"
          />
        </div>

        <div className="filter-group">
          <select
            value={divisionFilter}
            onChange={(e) => setDivisionFilter(e.target.value)}
            aria-label="Filter Divisi"
          >
            <option value="">Semua Divisi</option>
            {divisions.map((div) => (
              <option key={div} value={div}>
                {div}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            aria-label="Urutkan Data"
          >
            <option value="key-asc">Urut: Nomor Karyawan (A-Z)</option>
            <option value="name-asc">Urut: Nama (A-Z)</option>
            <option value="salary-desc">Urut: Gaji Tertinggi</option>
            <option value="leave-asc">Urut: Sisa Cuti Terendah</option>
          </select>
        </div>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Nomor Karyawan (Key)</th>
              <th>Nama Karyawan</th>
              <th>Jabatan</th>
              <th>Divisi</th>
              <th className="text-right">Gaji</th>
              <th className="text-right">Tunjangan</th>
              <th className="text-center">Sisa Cuti</th>
              <th className="text-center">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} className="empty-cell">
                  Memuat data karyawan...
                </td>
              </tr>
            ) : filteredEmployees.length === 0 ? (
              <tr>
                <td colSpan={8} className="empty-cell">
                  Tidak ada data karyawan yang sesuai.
                </td>
              </tr>
            ) : (
              filteredEmployees.map((emp) => {
                const leaveClass =
                  emp.sisaCuti === 0
                    ? 'leave-empty'
                    : emp.sisaCuti <= 3
                    ? 'leave-low'
                    : 'leave-ok';

                return (
                  <tr key={emp.nomorKaryawan}>
                    <td>
                      <span className="key-pill">{emp.nomorKaryawan}</span>
                    </td>
                    <td>
                      <div className="emp-name">{emp.namaKaryawan}</div>
                      {(emp.tanggalLahir || emp.nomorHp) && (
                        <small className="field-hint">
                          {emp.tanggalLahir ? `Lahir: ${emp.tanggalLahir}` : ''}
                          {emp.tanggalLahir && emp.nomorHp ? ' · ' : ''}
                          {emp.nomorHp ? `HP: ${emp.nomorHp}` : ''}
                        </small>
                      )}
                    </td>
                    <td>{emp.jabatan}</td>
                    <td>
                      <span className="division-pill">{emp.divisi}</span>
                    </td>
                    <td className="text-right">{formatRupiah(emp.gaji)}</td>
                    <td className="text-right">{formatRupiah(emp.tunjangan)}</td>
                    <td className="text-center">
                      <span className={`leave-badge ${leaveClass}`}>{emp.sisaCuti} Hari</span>
                    </td>
                    <td className="text-center">
                      <div className="action-group">
                        <button
                          type="button"
                          className="btn btn-sm btn-secondary"
                          onClick={() => onQuickAttendance(emp.nomorKaryawan)}
                        >
                          Absen
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-primary"
                          onClick={() => onEditClick(emp)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger"
                          onClick={() => onDeleteClick(emp)}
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
  );
}
