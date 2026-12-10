import React from 'react';
import { formatRupiah, getTodayIsoDate } from '../utils/format';

export default function StatsGrid({ employees, attendance }) {
  const totalEmployees = employees.length;
  const divisions = new Set(employees.map((e) => e.divisi));
  const totalSalary = employees.reduce((sum, e) => sum + Number(e.gaji || 0), 0);
  const totalAllowance = employees.reduce((sum, e) => sum + Number(e.tunjangan || 0), 0);
  const totalLeave = employees.reduce((sum, e) => sum + Number(e.sisaCuti || 0), 0);
  const avgLeave = totalEmployees > 0 ? (totalLeave / totalEmployees).toFixed(1) : '0';

  const today = getTodayIsoDate();
  const todayRecords = attendance.filter((r) => r.tanggal === today);
  const hadirCount = todayRecords.filter((r) => r.status === 'Hadir').length;
  const otherCount = todayRecords.length - hadirCount;

  return (
    <section className="stats-grid" aria-label="Ringkasan Data">
      <article className="stat-card">
        <div className="stat-label">Total Karyawan</div>
        <div className="stat-value">{totalEmployees}</div>
        <div className="stat-sub">{divisions.size} divisi aktif</div>
      </article>

      <article className="stat-card">
        <div className="stat-label">Total Gaji &amp; Tunjangan / Bulan</div>
        <div className="stat-value">{formatRupiah(totalSalary + totalAllowance)}</div>
        <div className="stat-sub">
          Gaji {formatRupiah(totalSalary)} + Tunjangan {formatRupiah(totalAllowance)}
        </div>
      </article>

      <article className="stat-card">
        <div className="stat-label">Total Sisa Cuti</div>
        <div className="stat-value">{totalLeave} Hari</div>
        <div className="stat-sub">Rata-rata {avgLeave} hari / karyawan</div>
      </article>

      <article className="stat-card">
        <div className="stat-label">Absensi Hari Ini</div>
        <div className="stat-value">{todayRecords.length}</div>
        <div className="stat-sub">
          {todayRecords.length > 0
            ? `${hadirCount} Hadir, ${otherCount} Izin/Sakit/Cuti/Alpha`
            : 'Belum ada absensi tercatat hari ini'}
        </div>
      </article>
    </section>
  );
}
