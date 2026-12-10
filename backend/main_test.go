package main

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"testing"

	"absensi-cbd/store"
)

func setupTestHandler(t *testing.T) http.Handler {
	t.Helper()
	dbPath := filepath.Join(t.TempDir(), "db.json")
	s, err := store.New(dbPath, false)
	if err != nil {
		t.Fatalf("failed to create store: %v", err)
	}
	return NewHandler(s, "")
}

func doRequest(t *testing.T, handler http.Handler, method, target string, body any) *httptest.ResponseRecorder {
	t.Helper()
	var buf bytes.Buffer
	if body != nil {
		if err := json.NewEncoder(&buf).Encode(body); err != nil {
			t.Fatalf("encode body: %v", err)
		}
	}
	req := httptest.NewRequest(method, target, &buf)
	req.Header.Set("Content-Type", "application/json")
	rr := httptest.NewRecorder()
	handler.ServeHTTP(rr, req)
	return rr
}

func TestHealthEndpoint(t *testing.T) {
	h := setupTestHandler(t)
	rr := doRequest(t, h, http.MethodGet, "/api/health", nil)
	if rr.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", rr.Code)
	}
}

func TestEmployeeCRUDAndUniqueKey(t *testing.T) {
	h := setupTestHandler(t)

	// Create employee
	createRes := doRequest(t, h, http.MethodPost, "/api/employees", map[string]any{
		"nomorKaryawan": "CBD-101",
		"namaKaryawan":  "Rina Marlina",
		"jabatan":       "Accountant",
		"divisi":        "Finance",
		"gaji":          9000000,
		"tunjangan":     1500000,
		"sisaCuti":      12,
	})
	if createRes.Code != http.StatusCreated {
		t.Fatalf("expected 201, got %d: %s", createRes.Code, createRes.Body.String())
	}

	// Reject duplicate NomorKaryawan (case-insensitive)
	dupRes := doRequest(t, h, http.MethodPost, "/api/employees", map[string]any{
		"nomorKaryawan": "cbd-101",
		"namaKaryawan":  "Duplicate",
		"jabatan":       "Staff",
		"divisi":        "Finance",
		"gaji":          5000000,
		"tunjangan":     500000,
		"sisaCuti":      5,
	})
	if dupRes.Code != http.StatusConflict {
		t.Fatalf("expected 409, got %d", dupRes.Code)
	}

	// Reject negative salary / fractional leave
	badRes := doRequest(t, h, http.MethodPost, "/api/employees", map[string]any{
		"nomorKaryawan": "CBD-102",
		"namaKaryawan":  "Bad Input",
		"jabatan":       "Staff",
		"divisi":        "Finance",
		"gaji":          -100,
		"tunjangan":     0,
		"sisaCuti":      1.5,
	})
	if badRes.Code != http.StatusBadRequest {
		t.Fatalf("expected 400, got %d", badRes.Code)
	}

	// Update employee including key rename
	updRes := doRequest(t, h, http.MethodPut, "/api/employees/CBD-101", map[string]any{
		"nomorKaryawan": "CBD-101A",
		"namaKaryawan":  "Rina Marlina S.E.",
		"jabatan":       "Senior Accountant",
		"divisi":        "Finance",
		"gaji":          11000000,
		"tunjangan":     2000000,
		"sisaCuti":      10,
	})
	if updRes.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d: %s", updRes.Code, updRes.Body.String())
	}

	// Verify list
	listRes := doRequest(t, h, http.MethodGet, "/api/employees", nil)
	var listPayload struct {
		Employees []store.Employee `json:"employees"`
	}
	if err := json.Unmarshal(listRes.Body.Bytes(), &listPayload); err != nil {
		t.Fatalf("unmarshal list: %v", err)
	}
	if len(listPayload.Employees) != 1 || listPayload.Employees[0].NomorKaryawan != "CBD-101A" {
		t.Fatalf("unexpected employees list: %+v", listPayload.Employees)
	}

	// Delete employee
	delRes := doRequest(t, h, http.MethodDelete, "/api/employees/CBD-101A", nil)
	if delRes.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", delRes.Code)
	}
}

func TestAttendanceAndLeaveSynchronization(t *testing.T) {
	h := setupTestHandler(t)

	doRequest(t, h, http.MethodPost, "/api/employees", map[string]any{
		"nomorKaryawan": "CBD-200",
		"namaKaryawan":  "Tono Sudjatmiko",
		"jabatan":       "Staff Ops",
		"divisi":        "Operasional",
		"gaji":          6500000,
		"tunjangan":     1000000,
		"sisaCuti":      1,
	})

	// Record Cuti -> sisaCuti becomes 0
	cuti1 := doRequest(t, h, http.MethodPost, "/api/attendance", map[string]any{
		"nomorKaryawan": "CBD-200",
		"tanggal":       "2026-12-05",
		"status":        "Cuti",
		"keterangan":    "Urusan keluarga",
	})
	if cuti1.Code != http.StatusCreated {
		t.Fatalf("expected 201, got %d: %s", cuti1.Code, cuti1.Body.String())
	}
	var res1 store.AttendanceResult
	_ = json.Unmarshal(cuti1.Body.Bytes(), &res1)
	if res1.Employee.SisaCuti != 0 {
		t.Fatalf("expected sisaCuti=0, got %d", res1.Employee.SisaCuti)
	}

	// Second Cuti fails because sisaCuti is 0
	cuti2 := doRequest(t, h, http.MethodPost, "/api/attendance", map[string]any{
		"nomorKaryawan": "CBD-200",
		"tanggal":       "2026-12-06",
		"status":        "Cuti",
	})
	if cuti2.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 when sisaCuti=0, got %d", cuti2.Code)
	}

	// Update Cuti to Hadir -> sisaCuti restored to 1
	upd := doRequest(t, h, http.MethodPut, "/api/attendance/"+res1.Record.ID, map[string]any{
		"nomorKaryawan": "CBD-200",
		"tanggal":       "2026-12-05",
		"status":        "Hadir",
		"jamMasuk":      "08:30",
		"jamPulang":     "17:30",
	})
	if upd.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", upd.Code)
	}
	var resUpd store.AttendanceResult
	_ = json.Unmarshal(upd.Body.Bytes(), &resUpd)
	if resUpd.Employee.SisaCuti != 1 {
		t.Fatalf("expected sisaCuti=1 after reverting Cuti, got %d", resUpd.Employee.SisaCuti)
	}

	// Switch back to Cuti, then delete attendance -> sisaCuti restored to 1
	doRequest(t, h, http.MethodPut, "/api/attendance/"+res1.Record.ID, map[string]any{
		"nomorKaryawan": "CBD-200",
		"tanggal":       "2026-12-05",
		"status":        "Cuti",
	})
	del := doRequest(t, h, http.MethodDelete, "/api/attendance/"+res1.Record.ID, nil)
	if del.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", del.Code)
	}

	listEmp := doRequest(t, h, http.MethodGet, "/api/employees", nil)
	var empPayload struct {
		Employees []store.Employee `json:"employees"`
	}
	_ = json.Unmarshal(listEmp.Body.Bytes(), &empPayload)
	if empPayload.Employees[0].SisaCuti != 1 {
		t.Fatalf("expected sisaCuti=1 after deleting Cuti record, got %d", empPayload.Employees[0].SisaCuti)
	}
}

func TestProfileEndpoints(t *testing.T) {
	h := setupTestHandler(t)

	getRes := doRequest(t, h, http.MethodGet, "/api/profile", nil)
	if getRes.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", getRes.Code)
	}

	updRes := doRequest(t, h, http.MethodPut, "/api/profile", map[string]any{
		"namaLengkap":   "Maya Kusuma",
		"email":         "maya@cbd.co.id",
		"nomorKaryawan": "CBD-010",
		"jabatan":       "Head of People",
		"divisi":        "HRD",
		"perusahaan":    "PT CBD Indonesia",
		"telepon":       "08123456789",
		"alamat":        "Jakarta",
		"bio":           "HR Lead",
	})
	if updRes.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d: %s", updRes.Code, updRes.Body.String())
	}

	var payload struct {
		Profile store.Profile `json:"profile"`
	}
	_ = json.Unmarshal(updRes.Body.Bytes(), &payload)
	if payload.Profile.NamaLengkap != "Maya Kusuma" {
		t.Fatalf("unexpected profile name: %s", payload.Profile.NamaLengkap)
	}
}

func TestInventoryCategoriesItemsAndRestock(t *testing.T) {
	h := setupTestHandler(t)

	// Create Jenis Item (category)
	catRes := doRequest(t, h, http.MethodPost, "/api/inventory/categories", map[string]any{
		"id":        "JNS-TEST",
		"nama":      "Elektronik",
		"deskripsi": "Perangkat elektronik",
	})
	if catRes.Code != http.StatusCreated {
		t.Fatalf("expected 201, got %d: %s", catRes.Code, catRes.Body.String())
	}

	// Create 2 items under the same Jenis Item
	item1 := doRequest(t, h, http.MethodPost, "/api/inventory/items", map[string]any{
		"kodeBarang": "QR-001",
		"categoryId": "JNS-TEST",
		"namaBarang": "Laptop Pro",
		"stok":       5,
		"satuan":     "Unit",
		"kondisi":    "Baik",
		"lokasi":     "Ruang IT",
	})
	if item1.Code != http.StatusCreated {
		t.Fatalf("expected 201, got %d: %s", item1.Code, item1.Body.String())
	}

	item2 := doRequest(t, h, http.MethodPost, "/api/inventory/items", map[string]any{
		"kodeBarang": "QR-002",
		"categoryId": "JNS-TEST",
		"namaBarang": "Monitor 27",
		"stok":       3,
		"satuan":     "Unit",
		"kondisi":    "Baik",
		"lokasi":     "Ruang IT",
	})
	if item2.Code != http.StatusCreated {
		t.Fatalf("expected 201, got %d", item2.Code)
	}

	// Reject duplicate QR / kodeBarang
	dupItem := doRequest(t, h, http.MethodPost, "/api/inventory/items", map[string]any{
		"kodeBarang": "qr-001",
		"categoryId": "JNS-TEST",
		"namaBarang": "Dup",
		"stok":       1,
		"satuan":     "Unit",
		"kondisi":    "Baik",
	})
	if dupItem.Code != http.StatusConflict {
		t.Fatalf("expected 409 for duplicate QR kodeBarang, got %d", dupItem.Code)
	}

	// Lookup single item by QR / kodeBarang
	getItem := doRequest(t, h, http.MethodGet, "/api/inventory/items/QR-001", nil)
	if getItem.Code != http.StatusOK {
		t.Fatalf("expected 200 on item lookup, got %d", getItem.Code)
	}

	// Restock existing item ("input barang yang sudah ada")
	restockRes := doRequest(t, h, http.MethodPost, "/api/inventory/items/QR-001/restock", map[string]any{
		"jumlah":     4,
		"keterangan": "Pembelian baru",
	})
	if restockRes.Code != http.StatusOK {
		t.Fatalf("expected 200 on restock, got %d: %s", restockRes.Code, restockRes.Body.String())
	}
	var itemPayload struct {
		Item store.InventoryItem `json:"item"`
	}
	_ = json.Unmarshal(restockRes.Body.Bytes(), &itemPayload)
	if itemPayload.Item.Stok != 9 {
		t.Fatalf("expected stok=9 after restock, got %d", itemPayload.Item.Stok)
	}

	// Cannot delete non-empty category
	delCatFail := doRequest(t, h, http.MethodDelete, "/api/inventory/categories/JNS-TEST", nil)
	if delCatFail.Code != http.StatusConflict {
		t.Fatalf("expected 409 deleting non-empty category, got %d", delCatFail.Code)
	}

	// Delete items then category succeeds
	doRequest(t, h, http.MethodDelete, "/api/inventory/items/QR-001", nil)
	doRequest(t, h, http.MethodDelete, "/api/inventory/items/QR-002", nil)
	delCatOk := doRequest(t, h, http.MethodDelete, "/api/inventory/categories/JNS-TEST", nil)
	if delCatOk.Code != http.StatusOK {
		t.Fatalf("expected 200 deleting empty category, got %d", delCatOk.Code)
	}
}

func TestPerUnitLinksAndUpdate(t *testing.T) {
	h := setupTestHandler(t)

	doRequest(t, h, http.MethodPost, "/api/inventory/categories", map[string]any{
		"id":   "JNS-MON",
		"nama": "Monitor",
	})

	createRes := doRequest(t, h, http.MethodPost, "/api/inventory/items", map[string]any{
		"kodeBarang": "INV-MON",
		"categoryId": "JNS-MON",
		"namaBarang": "Monitor Dell 27",
		"stok":       18,
		"satuan":     "Unit",
		"kondisi":    "Baik",
		"lokasi":     "Lt. 2",
	})
	if createRes.Code != http.StatusCreated {
		t.Fatalf("expected 201, got %d: %s", createRes.Code, createRes.Body.String())
	}

	var created struct {
		Item store.InventoryItem `json:"item"`
	}
	_ = json.Unmarshal(createRes.Body.Bytes(), &created)
	if len(created.Item.Units) != 18 {
		t.Fatalf("expected 18 generated units, got %d", len(created.Item.Units))
	}
	if created.Item.Units[0].UnitCode != "INV-MON-001" || created.Item.Units[17].UnitCode != "INV-MON-018" {
		t.Fatalf("unexpected unit codes: first=%s last=%s", created.Item.Units[0].UnitCode, created.Item.Units[17].UnitCode)
	}

	// Lookup unit #7 directly
	getUnit := doRequest(t, h, http.MethodGet, "/api/inventory/units/INV-MON-007", nil)
	if getUnit.Code != http.StatusOK {
		t.Fatalf("expected 200 for unit lookup, got %d", getUnit.Code)
	}

	// Update unit #7 metadata
	updUnit := doRequest(t, h, http.MethodPut, "/api/inventory/units/INV-MON-007", map[string]any{
		"serialNumber": "SN-DELL-777",
		"kondisi":      "Perlu Perbaikan",
		"lokasi":       "Meja Budi",
		"pemegang":     "Budi Santoso",
		"catatan":      "Port HDMI agak longgar",
	})
	if updUnit.Code != http.StatusOK {
		t.Fatalf("expected 200 updating unit, got %d: %s", updUnit.Code, updUnit.Body.String())
	}
	var detail store.InventoryUnitDetail
	_ = json.Unmarshal(updUnit.Body.Bytes(), &detail)
	if detail.Unit.SerialNumber != "SN-DELL-777" || detail.Unit.Kondisi != "Perlu Perbaikan" {
		t.Fatalf("unexpected updated unit: %+v", detail.Unit)
	}

	// Restock +2 -> 20 units total ending at INV-MON-020
	restockRes := doRequest(t, h, http.MethodPost, "/api/inventory/items/INV-MON/restock", map[string]any{
		"jumlah": 2,
	})
	var restocked struct {
		Item store.InventoryItem `json:"item"`
	}
	_ = json.Unmarshal(restockRes.Body.Bytes(), &restocked)
	if len(restocked.Item.Units) != 20 || restocked.Item.Units[19].UnitCode != "INV-MON-020" {
		t.Fatalf("expected 20 units ending in INV-MON-020, got %d", len(restocked.Item.Units))
	}
}

func TestEmployeeLoginAndSelfieGPSAttendance(t *testing.T) {
	h := setupTestHandler(t)

	// Create employee with birth date and phone number
	empRes := doRequest(t, h, http.MethodPost, "/api/employees", map[string]any{
		"nomorKaryawan": "CBD-500",
		"namaKaryawan":  "Dian Pertiwi",
		"jabatan":       "QA Engineer",
		"divisi":        "IT & Engineering",
		"gaji":          9000000,
		"tunjangan":     1500000,
		"sisaCuti":      12,
		"tanggalLahir":  "1995-08-17",
		"nomorHp":       "081299998888",
	})
	if empRes.Code != http.StatusCreated {
		t.Fatalf("expected 201, got %d: %s", empRes.Code, empRes.Body.String())
	}

	// Wrong password rejected
	badLogin := doRequest(t, h, http.MethodPost, "/api/employee-auth/login", map[string]any{
		"username": "17081995",
		"password": "081200000000",
	})
	if badLogin.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 on wrong password, got %d", badLogin.Code)
	}

	// Login with DDMMYYYY birth date + phone number succeeds
	okLogin := doRequest(t, h, http.MethodPost, "/api/employee-auth/login", map[string]any{
		"username": "17081995",
		"password": "081299998888",
	})
	if okLogin.Code != http.StatusOK {
		t.Fatalf("expected 200 login, got %d: %s", okLogin.Code, okLogin.Body.String())
	}

	// Set head office coordinates (-6.224600, 106.809600), maxRadiusMeters 20
	cfgRes := doRequest(t, h, http.MethodPut, "/api/office-config", map[string]any{
		"namaKantor":      "Kantor Pusat CBD",
		"latitude":        -6.224600,
		"longitude":       106.809600,
		"maxRadiusMeters": 20,
	})
	if cfgRes.Code != http.StatusOK {
		t.Fatalf("expected 200 config, got %d", cfgRes.Code)
	}

	// Missing face photo rejected
	noPhoto := doRequest(t, h, http.MethodPost, "/api/attendance/selfie", map[string]any{
		"nomorKaryawan": "CBD-500",
		"tipeAbsen":     "Masuk",
		"latitude":      -6.224600,
		"longitude":     106.809600,
		"fotoWajah":     "",
	})
	if noPhoto.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 when missing face photo, got %d", noPhoto.Code)
	}

	// Unregistered credentials are rejected even if a real employee number is sent
	unknown := doRequest(t, h, http.MethodPost, "/api/attendance/selfie", map[string]any{
		"nomorKaryawan": "CBD-500",
		"username":      "01011990",
		"password":      "081200000000",
		"tipeAbsen":     "Masuk",
		"latitude":      -6.224600,
		"longitude":     106.809600,
		"fotoWajah":     "data:image/jpeg;base64,/9j/4AAQSkZJRg==",
	})
	if unknown.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 for unregistered employee, got %d: %s", unknown.Code, unknown.Body.String())
	}

	// GPS > 20m away (~111m south) rejected
	farGPS := doRequest(t, h, http.MethodPost, "/api/attendance/selfie", map[string]any{
		"nomorKaryawan": "CBD-500",
		"username":      "17081995",
		"password":      "081299998888",
		"tipeAbsen":     "Masuk",
		"latitude":      -6.225600,
		"longitude":     106.809600,
		"fotoWajah":     "data:image/jpeg;base64,/9j/4AAQSkZJRg==",
	})
	if farGPS.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 when distance >= 20m, got %d: %s", farGPS.Code, farGPS.Body.String())
	}

	// Logged-in employee cannot submit attendance as someone else
	otherRes := doRequest(t, h, http.MethodPost, "/api/employees", map[string]any{
		"nomorKaryawan": "CBD-501",
		"namaKaryawan":  "Eka Putra",
		"jabatan":       "Staff",
		"divisi":        "HRD",
		"gaji":          7000000,
		"tunjangan":     1000000,
		"sisaCuti":      12,
		"tanggalLahir":  "1992-01-02",
		"nomorHp":       "081211119999",
	})
	if otherRes.Code != http.StatusCreated {
		t.Fatalf("expected 201 for second employee, got %d: %s", otherRes.Code, otherRes.Body.String())
	}
	impersonate := doRequest(t, h, http.MethodPost, "/api/attendance/selfie", map[string]any{
		"nomorKaryawan": "CBD-501",
		"username":      "17081995",
		"password":      "081299998888",
		"tipeAbsen":     "Masuk",
		"latitude":      -6.224640,
		"longitude":     106.809620,
		"fotoWajah":     "data:image/jpeg;base64,/9j/4AAQSkZJRg==",
	})
	if impersonate.Code != http.StatusForbidden {
		t.Fatalf("expected 403 when checking in as another employee, got %d: %s", impersonate.Code, impersonate.Body.String())
	}

	// GPS < 20m away (~5m away) with selfie photo succeeds for the registered employee
	nearGPS := doRequest(t, h, http.MethodPost, "/api/attendance/selfie", map[string]any{
		"nomorKaryawan": "CBD-500",
		"username":      "17081995",
		"password":      "081299998888",
		"tipeAbsen":     "Masuk",
		"latitude":      -6.224640,
		"longitude":     106.809620,
		"fotoWajah":     "data:image/jpeg;base64,/9j/4AAQSkZJRg==",
	})
	if nearGPS.Code != http.StatusCreated {
		t.Fatalf("expected 201 for valid <20m selfie checkin, got %d: %s", nearGPS.Code, nearGPS.Body.String())
	}
}
