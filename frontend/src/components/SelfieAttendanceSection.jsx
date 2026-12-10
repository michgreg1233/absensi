import React, { useEffect, useMemo, useRef, useState } from 'react';
import { formatDisplayDate } from '../utils/format';

function haversineMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export default function SelfieAttendanceSection({
  officeConfig,
  attendance,
  onLoginEmployee,
  onSubmitSelfie,
  onUpdateOfficeConfig,
  onNotify,
}) {
  const [loggedEmployee, setLoggedEmployee] = useState(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  // Office coordinate settings panel
  const [showOfficePanel, setShowOfficePanel] = useState(false);
  const [officeForm, setOfficeForm] = useState({
    namaKantor: '',
    latitude: '',
    longitude: '',
    maxRadiusMeters: '20',
  });
  const [savingOffice, setSavingOffice] = useState(false);

  // Selfie camera & photo
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [fotoWajah, setFotoWajah] = useState('');

  // GPS state
  const [gpsCoords, setGpsCoords] = useState(null); // { latitude, longitude, accuracy }
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState('');

  // Check-in form
  const [tipeAbsen, setTipeAbsen] = useState('Masuk');
  const [keterangan, setKeterangan] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (officeConfig) {
      setOfficeForm({
        namaKantor: officeConfig.namaKantor || '',
        latitude: String(officeConfig.latitude ?? ''),
        longitude: String(officeConfig.longitude ?? ''),
        maxRadiusMeters: String(officeConfig.maxRadiusMeters ?? 20),
      });
    }
  }, [officeConfig]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOn(false);
  }

  async function startCamera() {
    setCameraError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Browser tidak mendukung kamera langsung. Gunakan unggah foto wajah di bawah.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
      });
      streamRef.current = stream;
      setCameraOn(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 50);
    } catch {
      setCameraError(
        'Izin kamera ditolak atau kamera tidak ditemukan. Gunakan tombol Unggah Foto Wajah.'
      );
      stopCamera();
    }
  }

  function captureSnapshot() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) {
      onNotify('Kamera belum siap. Tunggu sebentar lalu coba lagi.', 'error');
      return;
    }
    const maxWidth = 480;
    const scale = Math.min(1, maxWidth / video.videoWidth);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
    setFotoWajah(dataUrl);
    stopCamera();
  }

  function handleFileFallback(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxWidth = 480;
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        setFotoWajah(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  }

  function requestGPS(onSuccessCallback = null) {
    setGpsError('');
    if (!navigator.geolocation) {
      setGpsError('Browser tidak mendukung GPS / Geolocation.');
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        };
        setGpsCoords(coords);
        setGpsLoading(false);
        if (onSuccessCallback) onSuccessCallback(coords);
      },
      (err) => {
        setGpsLoading(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGpsError('Izin lokasi GPS ditolak. Izinkan akses lokasi di browser Anda.');
        } else {
          setGpsError('Gagal membaca lokasi GPS. Pastikan layanan lokasi aktif.');
        }
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  }

  async function handleLogin(e) {
    e.preventDefault();
    setLoggingIn(true);
    try {
      const res = await onLoginEmployee({ username, password });
      if (res?.employee) {
        setLoggedEmployee(res.employee);
        setPassword('');
        requestGPS();
      }
    } finally {
      setLoggingIn(false);
    }
  }

  function handleLogout() {
    stopCamera();
    setLoggedEmployee(null);
    setFotoWajah('');
    setGpsCoords(null);
    setKeterangan('');
  }

  async function handleSaveOffice(e) {
    e.preventDefault();
    setSavingOffice(true);
    try {
      await onUpdateOfficeConfig({
        namaKantor: officeForm.namaKantor.trim(),
        latitude: Number(officeForm.latitude),
        longitude: Number(officeForm.longitude),
        maxRadiusMeters: Number(officeForm.maxRadiusMeters),
      });
      setShowOfficePanel(false);
    } finally {
      setSavingOffice(false);
    }
  }

  const distanceMeters = useMemo(() => {
    if (!gpsCoords || !officeConfig) return null;
    return haversineMeters(
      gpsCoords.latitude,
      gpsCoords.longitude,
      officeConfig.latitude,
      officeConfig.longitude
    );
  }, [gpsCoords, officeConfig]);

  const maxRadius = officeConfig?.maxRadiusMeters ?? 20;
  const isWithinRadius = distanceMeters !== null && distanceMeters < maxRadius;

  const myAttendance = useMemo(() => {
    if (!loggedEmployee) return [];
    return attendance.filter(
      (a) => a.nomorKaryawan.toLowerCase() === loggedEmployee.nomorKaryawan.toLowerCase()
    );
  }, [attendance, loggedEmployee]);

  async function handleSubmitAttendance(e) {
    e.preventDefault();
    if (!loggedEmployee) return;
    if (!fotoWajah) {
      onNotify('Ambil foto wajah terlebih dahulu.', 'error');
      return;
    }
    if (!gpsCoords) {
      onNotify('Ambil lokasi GPS Anda terlebih dahulu.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const ok = await onSubmitSelfie({
        nomorKaryawan: loggedEmployee.nomorKaryawan,
        tipeAbsen,
        latitude: gpsCoords.latitude,
        longitude: gpsCoords.longitude,
        fotoWajah,
        keterangan: keterangan.trim(),
      });
      if (ok) {
        setFotoWajah('');
        setKeterangan('');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="selfie-page">
      {/* Head Office Coordinates Bar */}
      <section className="panel-card" style={{ marginBottom: 20 }}>
        <div className="panel-header" style={{ marginBottom: showOfficePanel ? 16 : 0 }}>
          <div>
            <h2>{officeConfig?.namaKantor || 'Kantor Pusat PT CBD Indonesia'}</h2>
            <p className="panel-desc">
              Koordinat Pusat:{' '}
              <code>
                {officeConfig ? `${officeConfig.latitude.toFixed(6)}, ${officeConfig.longitude.toFixed(6)}` : '-'}
              </code>{' '}
              · Batas Jarak Absensi: <strong>&lt; {maxRadius} meter</strong>
            </p>
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setShowOfficePanel((v) => !v)}
          >
            {showOfficePanel ? 'Tutup Pengaturan GPS' : 'Atur Titik Kantor Pusat'}
          </button>
        </div>

        {showOfficePanel && (
          <form className="stack-form" onSubmit={handleSaveOffice}>
            <div className="form-row-3">
              <div className="form-field">
                <label htmlFor="officeName">Nama Kantor</label>
                <input
                  id="officeName"
                  type="text"
                  required
                  value={officeForm.namaKantor}
                  onChange={(e) => setOfficeForm((p) => ({ ...p, namaKantor: e.target.value }))}
                />
              </div>
              <div className="form-field">
                <label htmlFor="officeLat">Latitude</label>
                <input
                  id="officeLat"
                  type="number"
                  step="any"
                  required
                  value={officeForm.latitude}
                  onChange={(e) => setOfficeForm((p) => ({ ...p, latitude: e.target.value }))}
                />
              </div>
              <div className="form-field">
                <label htmlFor="officeLon">Longitude</label>
                <input
                  id="officeLon"
                  type="number"
                  step="any"
                  required
                  value={officeForm.longitude}
                  onChange={(e) => setOfficeForm((p) => ({ ...p, longitude: e.target.value }))}
                />
              </div>
            </div>

            <div className="form-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() =>
                  requestGPS((coords) => {
                    setOfficeForm((p) => ({
                      ...p,
                      latitude: coords.latitude.toFixed(6),
                      longitude: coords.longitude.toFixed(6),
                    }));
                    onNotify('Koordinat GPS Anda saat ini diisi ke form Kantor Pusat.', 'info');
                  })
                }
              >
                Gunakan Lokasi Saya Sekarang
              </button>
              <button type="submit" className="btn btn-primary" disabled={savingOffice}>
                {savingOffice ? 'Menyimpan...' : 'Simpan Titik Kantor'}
              </button>
            </div>
          </form>
        )}
      </section>

      {!loggedEmployee ? (
        <section className="panel-card login-card">
          <div className="panel-header">
            <div>
              <h2>Login Karyawan</h2>
              <p className="panel-desc">
                Masuk menggunakan <strong>Tanggal+Bulan+Tahun Lahir</strong> sebagai username dan{' '}
                <strong>Nomor Handphone</strong> sebagai password.
              </p>
            </div>
          </div>

          <form className="stack-form" onSubmit={handleLogin}>
            <div className="form-field">
              <label htmlFor="loginUser">Username (Tanggal+Bulan+Tahun Lahir)</label>
              <input
                id="loginUser"
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Contoh: 15051994 (15 Mei 1994)"
                autoFocus
              />
              <small className="field-hint">Format: DDMMYYYY (8 digit tanpa spasi).</small>
            </div>

            <div className="form-field">
              <label htmlFor="loginPass">Password (Nomor Handphone)</label>
              <input
                id="loginPass"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Contoh: 081211110001"
              />
            </div>

            <div className="demo-creds-box">
              <strong>Contoh Akun Karyawan Bawaan:</strong>
              <ul>
                <li>
                  Budi Santoso: Username <code>15051994</code> · Password <code>081211110001</code>
                </li>
                <li>
                  Siti Rahmawati: Username <code>22081996</code> · Password <code>081211110002</code>
                </li>
              </ul>
            </div>

            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={loggingIn}>
                {loggingIn ? 'Memeriksa...' : 'Login untuk Absensi'}
              </button>
            </div>
          </form>
        </section>
      ) : (
        <div className="selfie-checkin-grid">
          {/* Left: Selfie + GPS Check-in */}
          <section className="panel-card">
            <div className="panel-header">
              <div>
                <span className="key-pill">{loggedEmployee.nomorKaryawan}</span>
                <h2 style={{ marginTop: 6 }}>{loggedEmployee.namaKaryawan}</h2>
                <p className="panel-desc">
                  {loggedEmployee.jabatan} · {loggedEmployee.divisi}
                </p>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleLogout}>
                Logout
              </button>
            </div>

            <form className="stack-form" onSubmit={handleSubmitAttendance}>
              {/* 1. Foto Wajah */}
              <div className="checkin-step-box">
                <div className="step-box-head">
                  <strong>1. Foto Wajah (Selfie Wajib)</strong>
                  {fotoWajah && <span className="leave-badge leave-ok">Foto Siap</span>}
                </div>

                {!fotoWajah ? (
                  <>
                    {!cameraOn ? (
                      <div className="header-actions">
                        <button type="button" className="btn btn-primary btn-sm" onClick={startCamera}>
                          Nyalakan Kamera Wajah
                        </button>
                        <label className="btn btn-secondary btn-sm file-btn">
                          Unggah / Kamera HP
                          <input
                            type="file"
                            accept="image/*"
                            capture="user"
                            onChange={handleFileFallback}
                            hidden
                          />
                        </label>
                      </div>
                    ) : (
                      <div className="camera-box">
                        <video ref={videoRef} autoPlay playsInline muted />
                        <div className="header-actions">
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={captureSnapshot}
                          >
                            Ambil Foto Wajah
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={stopCamera}
                          >
                            Batal
                          </button>
                        </div>
                      </div>
                    )}
                    {cameraError && <small className="error-text">{cameraError}</small>}
                  </>
                ) : (
                  <div className="selfie-preview-wrap">
                    <img src={fotoWajah} alt="Preview Foto Wajah" className="selfie-preview-img" />
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setFotoWajah('')}
                    >
                      Ambil Ulang Foto
                    </button>
                  </div>
                )}
              </div>

              {/* 2. Lokasi GPS */}
              <div className="checkin-step-box">
                <div className="step-box-head">
                  <strong>2. Verifikasi GPS (&lt; {maxRadius} meter)</strong>
                  {distanceMeters !== null && (
                    <span className={`leave-badge ${isWithinRadius ? 'leave-ok' : 'leave-empty'}`}>
                      {distanceMeters.toFixed(1)} m {isWithinRadius ? '(Valid)' : '(Terlalu Jauh)'}
                    </span>
                  )}
                </div>

                <div className="header-actions">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={gpsLoading}
                    onClick={() => requestGPS()}
                  >
                    {gpsLoading ? 'Membaca GPS...' : 'Ambil / Refresh Lokasi GPS'}
                  </button>
                </div>

                {gpsCoords && (
                  <div className="gps-readout">
                    <div>
                      Koordinat Anda:{' '}
                      <code>
                        {gpsCoords.latitude.toFixed(6)}, {gpsCoords.longitude.toFixed(6)}
                      </code>{' '}
                      (akurasi ±{Math.round(gpsCoords.accuracy || 0)}m)
                    </div>
                    {!isWithinRadius && (
                      <small className="error-text">
                        Anda berjarak {distanceMeters.toFixed(1)} meter dari kantor pusat. Jarak
                        harus kurang dari {maxRadius} meter untuk mengirim absensi.
                      </small>
                    )}
                  </div>
                )}
                {gpsError && <small className="error-text">{gpsError}</small>}
              </div>

              {/* 3. Tipe & Kirim */}
              <div className="form-row-2">
                <div className="form-field">
                  <label htmlFor="selfieType">Tipe Absensi</label>
                  <select
                    id="selfieType"
                    value={tipeAbsen}
                    onChange={(e) => setTipeAbsen(e.target.value)}
                  >
                    <option value="Masuk">Absen Masuk</option>
                    <option value="Pulang">Absen Pulang</option>
                  </select>
                </div>

                <div className="form-field">
                  <label htmlFor="selfieNote">Catatan (Opsional)</label>
                  <input
                    id="selfieNote"
                    type="text"
                    value={keterangan}
                    onChange={(e) => setKeterangan(e.target.value)}
                    placeholder="Contoh: Masuk shift pagi"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                disabled={submitting || !fotoWajah || !isWithinRadius}
              >
                {submitting ? 'Mengirim Absensi...' : `Kirim Absensi ${tipeAbsen}`}
              </button>
            </form>
          </section>

          {/* Right: Employee's Attendance History */}
          <section className="panel-card">
            <div className="panel-header">
              <div>
                <h2>Riwayat Absensi Anda</h2>
                <p className="panel-desc">Catatan kehadiran untuk {loggedEmployee.namaKaryawan}.</p>
              </div>
            </div>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    <th>Tipe / Jam</th>
                    <th>Foto &amp; Jarak GPS</th>
                    <th>Keterangan</th>
                  </tr>
                </thead>
                <tbody>
                  {myAttendance.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="empty-cell">
                        Belum ada catatan absensi untuk akun ini.
                      </td>
                    </tr>
                  ) : (
                    myAttendance.map((rec) => (
                      <tr key={rec.id}>
                        <td>{formatDisplayDate(rec.tanggal)}</td>
                        <td>
                          <div>
                            <span className={`status-badge status-${rec.status}`}>
                              {rec.tipeAbsen || rec.status}
                            </span>
                          </div>
                          <small className="field-hint">
                            {rec.jamMasuk || '--:--'} / {rec.jamPulang || '--:--'}
                          </small>
                        </td>
                        <td>
                          <div className="att-note-cell">
                            {rec.fotoWajah && (
                              <img
                                src={rec.fotoWajah}
                                alt="Foto Selfie"
                                className="att-selfie-thumb"
                              />
                            )}
                            {typeof rec.jarakMeter === 'number' ? (
                              <span className="gps-chip">{rec.jarakMeter.toFixed(1)} m</span>
                            ) : (
                              <span>-</span>
                            )}
                          </div>
                        </td>
                        <td>{rec.keterangan || '-'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
