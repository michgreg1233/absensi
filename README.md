# Absensi CBD (Go REST API + React Vite)

Aplikasi manajemen data karyawan dan input absensi dengan backend **Go REST API** dan frontend **React + Vite (JavaScript)**.

## Fitur Utama
- **Data Karyawan (CRUD lengkap)**:
  - `Nomor Karyawan (Key)` — divalidasi unik (case-insensitive) dengan pembaruan berantai ke riwayat absensi.
  - `Nama Karyawan`, `Jabatan`, `Divisi`, `Gaji`, `Tunjangan`, dan `Sisa Cuti`.
  - Pencarian, filter divisi, pengurutan data, serta export CSV.
- **Input Absensi Harian**:
  - Status `Hadir`, `Izin`, `Sakit`, `Cuti`, `Alpha` dengan tanggal, jam masuk/pulang, dan keterangan.
  - Status `Cuti` otomatis mengurangi `sisaCuti` karyawan dan mengembalikannya jika catatan diubah atau dihapus.

## Struktur Proyek
- `backend/` — Go REST API (`net/http`, persistensi JSON di `backend/data/db.json`, unit & HTTP test di `backend/main_test.go`).
- `frontend/` — Frontend React + Vite (JavaScript) dengan proxy `/api` ke `http://localhost:8080`.

## Cara Menjalankan

### 1. Jalankan Backend (Go REST API)
```powershell
cd backend
go run .
```
Backend berjalan di `http://localhost:8080`.

### 2. Jalankan Frontend (React + Vite)
Di terminal baru:
```powershell
cd frontend
npm install
npm run dev
```
Buka `http://localhost:5173` di browser.

### Alternatif: Build Produksi (Single Server via Go)
```powershell
cd frontend
npm run build
cd ..\backend
go run .
```
Lalu buka `http://localhost:8080`.

## Pengujian
```powershell
cd backend
go test -v ./...
```
