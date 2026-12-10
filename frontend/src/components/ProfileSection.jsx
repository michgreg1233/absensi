import React, { useEffect, useState } from 'react';

export default function ProfileSection({
  profile,
  employeesCount,
  inventoryCount,
  onSaveProfile,
}) {
  const [form, setForm] = useState({
    namaLengkap: '',
    email: '',
    nomorKaryawan: '',
    jabatan: '',
    divisi: '',
    perusahaan: '',
    telepon: '',
    alamat: '',
    bio: '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setForm({
        namaLengkap: profile.namaLengkap || '',
        email: profile.email || '',
        nomorKaryawan: profile.nomorKaryawan || '',
        jabatan: profile.jabatan || '',
        divisi: profile.divisi || '',
        perusahaan: profile.perusahaan || '',
        telepon: profile.telepon || '',
        alamat: profile.alamat || '',
        bio: profile.bio || '',
      });
    }
  }, [profile]);

  const initials = (form.namaLengkap || 'AD')
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveProfile(form);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="profile-layout">
      <aside className="panel-card profile-summary-card">
        <div className="profile-avatar-wrap">
          <div className="profile-avatar">{initials || 'AD'}</div>
          <div>
            <h2 className="profile-name">{form.namaLengkap || 'Admin'}</h2>
            <p className="profile-role">{form.jabatan || '-'}</p>
            <span className="division-pill">{form.divisi || '-'}</span>
          </div>
        </div>

        <div className="profile-meta-list">
          <div className="meta-row">
            <span>Perusahaan</span>
            <strong>{form.perusahaan || '-'}</strong>
          </div>
          <div className="meta-row">
            <span>Nomor Karyawan</span>
            <span className="key-pill">{form.nomorKaryawan || '-'}</span>
          </div>
          <div className="meta-row">
            <span>Email</span>
            <strong>{form.email || '-'}</strong>
          </div>
          <div className="meta-row">
            <span>Telepon</span>
            <strong>{form.telepon || '-'}</strong>
          </div>
        </div>

        <div className="profile-stats-mini">
          <div className="mini-box">
            <span>Karyawan Dikelola</span>
            <strong>{employeesCount}</strong>
          </div>
          <div className="mini-box">
            <span>Item Inventaris</span>
            <strong>{inventoryCount}</strong>
          </div>
        </div>
      </aside>

      <section className="panel-card">
        <div className="panel-header">
          <div>
            <h2>Pengaturan Profile</h2>
            <p className="panel-desc">
              Perbarui informasi akun pengelola sistem Absensi &amp; Inventaris CBD.
            </p>
          </div>
        </div>

        <form className="stack-form" onSubmit={handleSubmit}>
          <div className="form-row-2">
            <div className="form-field">
              <label htmlFor="profName">Nama Lengkap</label>
              <input
                id="profName"
                type="text"
                required
                value={form.namaLengkap}
                onChange={(e) => updateField('namaLengkap', e.target.value)}
              />
            </div>

            <div className="form-field">
              <label htmlFor="profEmail">Email</label>
              <input
                id="profEmail"
                type="email"
                required
                value={form.email}
                onChange={(e) => updateField('email', e.target.value)}
              />
            </div>
          </div>

          <div className="form-row-3">
            <div className="form-field">
              <label htmlFor="profEmpId">Nomor Karyawan</label>
              <input
                id="profEmpId"
                type="text"
                value={form.nomorKaryawan}
                onChange={(e) => updateField('nomorKaryawan', e.target.value)}
                placeholder="CBD-002"
              />
            </div>

            <div className="form-field">
              <label htmlFor="profRole">Jabatan</label>
              <input
                id="profRole"
                type="text"
                required
                value={form.jabatan}
                onChange={(e) => updateField('jabatan', e.target.value)}
              />
            </div>

            <div className="form-field">
              <label htmlFor="profDiv">Divisi</label>
              <input
                id="profDiv"
                type="text"
                required
                value={form.divisi}
                onChange={(e) => updateField('divisi', e.target.value)}
              />
            </div>
          </div>

          <div className="form-row-2">
            <div className="form-field">
              <label htmlFor="profCompany">Perusahaan</label>
              <input
                id="profCompany"
                type="text"
                required
                value={form.perusahaan}
                onChange={(e) => updateField('perusahaan', e.target.value)}
              />
            </div>

            <div className="form-field">
              <label htmlFor="profPhone">Nomor Telepon</label>
              <input
                id="profPhone"
                type="text"
                value={form.telepon}
                onChange={(e) => updateField('telepon', e.target.value)}
              />
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="profAddress">Alamat Kantor</label>
            <input
              id="profAddress"
              type="text"
              value={form.alamat}
              onChange={(e) => updateField('alamat', e.target.value)}
            />
          </div>

          <div className="form-field">
            <label htmlFor="profBio">Bio / Catatan</label>
            <textarea
              id="profBio"
              rows={3}
              value={form.bio}
              onChange={(e) => updateField('bio', e.target.value)}
            />
          </div>

          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Menyimpan...' : 'Simpan Perubahan Profile'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
