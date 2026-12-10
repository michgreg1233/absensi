package store

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"sync"
	"time"
)

var validStatuses = map[string]bool{
	"Hadir": true,
	"Izin":  true,
	"Sakit": true,
	"Cuti":  true,
	"Alpha": true,
}

var dateRegex = regexp.MustCompile(`^\d{4}-\d{2}-\d{2}$`)

// APIError represents an expected domain or validation error with an HTTP status code.
type APIError struct {
	StatusCode int
	Message    string
}

func (e *APIError) Error() string {
	return e.Message
}

// Employee represents master employee & compensation/leave data.
type Employee struct {
	NomorKaryawan string  `json:"nomorKaryawan"`
	NamaKaryawan  string  `json:"namaKaryawan"`
	Jabatan       string  `json:"jabatan"`
	Divisi        string  `json:"divisi"`
	Gaji          float64 `json:"gaji"`
	Tunjangan     float64 `json:"tunjangan"`
	SisaCuti      int     `json:"sisaCuti"`
	TanggalLahir  string  `json:"tanggalLahir,omitempty"`
	NomorHP       string  `json:"nomorHp,omitempty"`
}

// EmployeeInput handles JSON decoding with explicit numeric validation.
type EmployeeInput struct {
	NomorKaryawan string   `json:"nomorKaryawan"`
	NamaKaryawan  string   `json:"namaKaryawan"`
	Jabatan       string   `json:"jabatan"`
	Divisi        string   `json:"divisi"`
	Gaji          *float64 `json:"gaji"`
	Tunjangan     *float64 `json:"tunjangan"`
	SisaCuti      *float64 `json:"sisaCuti"`
	TanggalLahir  string   `json:"tanggalLahir"`
	NomorHP       string   `json:"nomorHp"`
}

// Attendance represents a single daily attendance record linked to NomorKaryawan.
type Attendance struct {
	ID            string   `json:"id"`
	NomorKaryawan string   `json:"nomorKaryawan"`
	Tanggal       string   `json:"tanggal"`
	Status        string   `json:"status"`
	JamMasuk      string   `json:"jamMasuk"`
	JamPulang     string   `json:"jamPulang"`
	Keterangan    string   `json:"keterangan"`
	TipeAbsen     string   `json:"tipeAbsen,omitempty"`
	Latitude      *float64 `json:"latitude,omitempty"`
	Longitude     *float64 `json:"longitude,omitempty"`
	JarakMeter    *float64 `json:"jarakMeter,omitempty"`
	FotoWajah     string   `json:"fotoWajah,omitempty"`
	CreatedAt     string   `json:"createdAt"`
	UpdatedAt     string   `json:"updatedAt,omitempty"`
}

// AttendanceView enriches Attendance with employee details for UI display.
type AttendanceView struct {
	Attendance
	NamaKaryawan string `json:"namaKaryawan"`
	Jabatan      string `json:"jabatan"`
	Divisi       string `json:"divisi"`
}

// AttendanceResult returns both the updated attendance record and employee state.
type AttendanceResult struct {
	Record   AttendanceView `json:"record"`
	Employee Employee       `json:"employee"`
}

type database struct {
	Employees           []Employee          `json:"employees"`
	Attendance          []Attendance        `json:"attendance"`
	Profile             *Profile            `json:"profile,omitempty"`
	OfficeConfig        *OfficeConfig       `json:"officeConfig,omitempty"`
	InventoryCategories []InventoryCategory `json:"inventoryCategories"`
	InventoryItems      []InventoryItem     `json:"inventoryItems"`
}

// Store manages thread-safe persistence of employees and attendance records.
type Store struct {
	mu     sync.RWMutex
	dbPath string
	seed   bool
}

// New creates a new JSON-backed Store.
func New(dbPath string, seed bool) (*Store, error) {
	s := &Store{
		dbPath: dbPath,
		seed:   seed,
	}
	if err := s.ensureDB(); err != nil {
		return nil, err
	}
	return s, nil
}

func newUUID() string {
	b := make([]byte, 16)
	if _, err := rand.Read(b); err != nil {
		return fmt.Sprintf("%d", time.Now().UnixNano())
	}
	b[6] = (b[6] & 0x0f) | 0x40
	b[8] = (b[8] & 0x3f) | 0x80
	encoded := hex.EncodeToString(b)
	return fmt.Sprintf("%s-%s-%s-%s-%s", encoded[0:8], encoded[8:12], encoded[12:16], encoded[16:20], encoded[20:32])
}

func seedData() database {
	today := time.Now().Format("2006-01-02")
	nowISO := time.Now().UTC().Format(time.RFC3339)

	return database{
		Employees: []Employee{
			{
				NomorKaryawan: "CBD-001",
				NamaKaryawan:  "Budi Santoso",
				Jabatan:       "Software Engineer",
				Divisi:        "IT & Engineering",
				Gaji:          12000000,
				Tunjangan:     2500000,
				SisaCuti:      12,
				TanggalLahir:  "1994-05-15",
				NomorHP:       "081211110001",
			},
			{
				NomorKaryawan: "CBD-002",
				NamaKaryawan:  "Siti Rahmawati",
				Jabatan:       "HR Specialist",
				Divisi:        "HRD",
				Gaji:          8500000,
				Tunjangan:     1500000,
				SisaCuti:      10,
				TanggalLahir:  "1996-08-22",
				NomorHP:       "081211110002",
			},
			{
				NomorKaryawan: "CBD-003",
				NamaKaryawan:  "Andi Wijaya",
				Jabatan:       "Finance Analyst",
				Divisi:        "Finance",
				Gaji:          9500000,
				Tunjangan:     1800000,
				SisaCuti:      8,
				TanggalLahir:  "1993-11-04",
				NomorHP:       "081211110003",
			},
			{
				NomorKaryawan: "CBD-004",
				NamaKaryawan:  "Dewi Lestari",
				Jabatan:       "Digital Marketing Lead",
				Divisi:        "Marketing",
				Gaji:          10500000,
				Tunjangan:     2000000,
				SisaCuti:      11,
				TanggalLahir:  "1995-02-19",
				NomorHP:       "081211110004",
			},
			{
				NomorKaryawan: "CBD-005",
				NamaKaryawan:  "Rizky Pratama",
				Jabatan:       "Operations Coordinator",
				Divisi:        "Operasional",
				Gaji:          7800000,
				Tunjangan:     1200000,
				SisaCuti:      5,
				TanggalLahir:  "1997-07-09",
				NomorHP:       "081211110005",
			},
		},
		Attendance: []Attendance{
			{
				ID:            newUUID(),
				NomorKaryawan: "CBD-001",
				Tanggal:       today,
				Status:        "Hadir",
				JamMasuk:      "08:30",
				JamPulang:     "17:30",
				Keterangan:    "WFO tepat waktu",
				CreatedAt:     nowISO,
			},
			{
				ID:            newUUID(),
				NomorKaryawan: "CBD-002",
				Tanggal:       today,
				Status:        "Hadir",
				JamMasuk:      "08:45",
				JamPulang:     "17:30",
				Keterangan:    "Onboarding karyawan baru",
				CreatedAt:     nowISO,
			},
		},
		Profile:             defaultProfilePtr(),
		OfficeConfig:        defaultOfficeConfigPtr(),
		InventoryCategories: defaultInventoryCategories(),
		InventoryItems:      defaultInventoryItems(nowISO),
	}
}

func (s *Store) ensureDB() error {
	dir := filepath.Dir(s.dbPath)
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	if _, err := os.Stat(s.dbPath); errors.Is(err, os.ErrNotExist) {
		initial := database{Employees: []Employee{}, Attendance: []Attendance{}}
		if s.seed {
			initial = seedData()
		}
		return s.writeDBLocked(initial)
	}
	return nil
}

func (s *Store) readDBLocked() (database, error) {
	if err := s.ensureDB(); err != nil {
		return database{}, err
	}
	raw, err := os.ReadFile(s.dbPath)
	if err != nil {
		return database{}, err
	}
	var db database
	if err := json.Unmarshal(raw, &db); err != nil {
		return database{}, err
	}
	if db.Employees == nil {
		db.Employees = []Employee{}
	}
	if db.Attendance == nil {
		db.Attendance = []Attendance{}
	}
	if db.InventoryCategories == nil {
		db.InventoryCategories = []InventoryCategory{}
	}
	if db.InventoryItems == nil {
		db.InventoryItems = []InventoryItem{}
	}
	if s.seed {
		migrated := false
		if db.Profile == nil {
			db.Profile = defaultProfilePtr()
			migrated = true
		}
		if db.OfficeConfig == nil {
			db.OfficeConfig = defaultOfficeConfigPtr()
			migrated = true
		}
		if backfillSeedEmployeeAuth(db.Employees) {
			migrated = true
		}
		if len(db.InventoryCategories) == 0 && len(db.InventoryItems) == 0 {
			db.InventoryCategories = defaultInventoryCategories()
			db.InventoryItems = defaultInventoryItems(time.Now().UTC().Format(time.RFC3339))
			migrated = true
		}
		for i := range db.InventoryItems {
			if len(db.InventoryItems[i].Units) != db.InventoryItems[i].Stok {
				syncUnitsForItem(&db.InventoryItems[i])
				migrated = true
			}
		}
		if migrated {
			_ = s.writeDBLocked(db)
		}
	} else {
		if db.Profile == nil {
			db.Profile = defaultProfilePtr()
		}
		if db.OfficeConfig == nil {
			db.OfficeConfig = defaultOfficeConfigPtr()
		}
		for i := range db.InventoryItems {
			if len(db.InventoryItems[i].Units) != db.InventoryItems[i].Stok {
				syncUnitsForItem(&db.InventoryItems[i])
			}
		}
	}
	return db, nil
}

func (s *Store) writeDBLocked(db database) error {
	payload, err := json.MarshalIndent(db, "", "  ")
	if err != nil {
		return err
	}
	tmpPath := fmt.Sprintf("%s.%d.tmp", s.dbPath, os.Getpid())
	if err := os.WriteFile(tmpPath, payload, 0o644); err != nil {
		return err
	}
	return os.Rename(tmpPath, s.dbPath)
}

func findEmployeeIndex(employees []Employee, key string) int {
	target := strings.ToLower(strings.TrimSpace(key))
	for i, emp := range employees {
		if strings.ToLower(emp.NomorKaryawan) == target {
			return i
		}
	}
	return -1
}

func validateNonEmpty(val, label string) (string, error) {
	trimmed := strings.TrimSpace(val)
	if trimmed == "" {
		return "", &APIError{StatusCode: http.StatusBadRequest, Message: fmt.Sprintf("%s wajib diisi.", label)}
	}
	return trimmed, nil
}

func validateNonNegNumber(val *float64, label string, requireInt bool) (float64, error) {
	if val == nil || math.IsNaN(*val) || math.IsInf(*val, 0) || *val < 0 {
		return 0, &APIError{StatusCode: http.StatusBadRequest, Message: fmt.Sprintf("%s harus berupa angka 0 atau lebih.", label)}
	}
	if requireInt && math.Trunc(*val) != *val {
		return 0, &APIError{StatusCode: http.StatusBadRequest, Message: fmt.Sprintf("%s harus berupa bilangan bulat.", label)}
	}
	return *val, nil
}

func validateEmployeeInput(in EmployeeInput, requireKey bool) (Employee, error) {
	nama, err := validateNonEmpty(in.NamaKaryawan, "Nama Karyawan")
	if err != nil {
		return Employee{}, err
	}
	jabatan, err := validateNonEmpty(in.Jabatan, "Jabatan")
	if err != nil {
		return Employee{}, err
	}
	divisi, err := validateNonEmpty(in.Divisi, "Divisi")
	if err != nil {
		return Employee{}, err
	}
	gaji, err := validateNonNegNumber(in.Gaji, "Gaji", false)
	if err != nil {
		return Employee{}, err
	}
	tunjangan, err := validateNonNegNumber(in.Tunjangan, "Tunjangan", false)
	if err != nil {
		return Employee{}, err
	}
	sisaCutiFloat, err := validateNonNegNumber(in.SisaCuti, "Sisa Cuti", true)
	if err != nil {
		return Employee{}, err
	}

	var key string
	if requireKey {
		key, err = validateNonEmpty(in.NomorKaryawan, "Nomor Karyawan")
		if err != nil {
			return Employee{}, err
		}
		if len(key) > 50 {
			return Employee{}, &APIError{StatusCode: http.StatusBadRequest, Message: "Nomor Karyawan maksimal 50 karakter."}
		}
	}

	dob := strings.TrimSpace(in.TanggalLahir)
	if dob != "" && !dateRegex.MatchString(dob) {
		return Employee{}, &APIError{StatusCode: http.StatusBadRequest, Message: "Format Tanggal Lahir harus YYYY-MM-DD."}
	}

	return Employee{
		NomorKaryawan: key,
		NamaKaryawan:  nama,
		Jabatan:       jabatan,
		Divisi:        divisi,
		Gaji:          gaji,
		Tunjangan:     tunjangan,
		SisaCuti:      int(sisaCutiFloat),
		TanggalLahir:  dob,
		NomorHP:       strings.TrimSpace(in.NomorHP),
	}, nil
}

func validateAttendanceInput(in Attendance) (Attendance, error) {
	key, err := validateNonEmpty(in.NomorKaryawan, "Nomor Karyawan")
	if err != nil {
		return Attendance{}, err
	}
	tanggal, err := validateNonEmpty(in.Tanggal, "Tanggal")
	if err != nil {
		return Attendance{}, err
	}
	if !dateRegex.MatchString(tanggal) {
		return Attendance{}, &APIError{StatusCode: http.StatusBadRequest, Message: "Format tanggal harus YYYY-MM-DD."}
	}
	status, err := validateNonEmpty(in.Status, "Status Absensi")
	if err != nil {
		return Attendance{}, err
	}
	if !validStatuses[status] {
		return Attendance{}, &APIError{StatusCode: http.StatusBadRequest, Message: "Status harus salah satu dari: Hadir, Izin, Sakit, Cuti, Alpha."}
	}

	return Attendance{
		NomorKaryawan: key,
		Tanggal:       tanggal,
		Status:        status,
		JamMasuk:      strings.TrimSpace(in.JamMasuk),
		JamPulang:     strings.TrimSpace(in.JamPulang),
		Keterangan:    strings.TrimSpace(in.Keterangan),
	}, nil
}

// ListEmployees returns all employees.
func (s *Store) ListEmployees() ([]Employee, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	db, err := s.readDBLocked()
	if err != nil {
		return nil, err
	}
	return db.Employees, nil
}

// AddEmployee creates a new employee enforcing a unique NomorKaryawan key.
func (s *Store) AddEmployee(in EmployeeInput) (Employee, error) {
	emp, err := validateEmployeeInput(in, true)
	if err != nil {
		return Employee{}, err
	}

	s.mu.Lock()
	defer s.mu.Unlock()

	db, err := s.readDBLocked()
	if err != nil {
		return Employee{}, err
	}
	if findEmployeeIndex(db.Employees, emp.NomorKaryawan) != -1 {
		return Employee{}, &APIError{
			StatusCode: http.StatusConflict,
			Message:    fmt.Sprintf(`Nomor Karyawan "%s" sudah terdaftar.`, emp.NomorKaryawan),
		}
	}

	db.Employees = append(db.Employees, emp)
	if err := s.writeDBLocked(db); err != nil {
		return Employee{}, err
	}
	return emp, nil
}

// UpdateEmployee updates an existing employee and cascades key renames to attendance records.
func (s *Store) UpdateEmployee(nomorKaryawan string, in EmployeeInput) (Employee, error) {
	allowKeyUpdate := strings.TrimSpace(in.NomorKaryawan) != ""
	validated, err := validateEmployeeInput(in, allowKeyUpdate)
	if err != nil {
		return Employee{}, err
	}

	s.mu.Lock()
	defer s.mu.Unlock()

	db, err := s.readDBLocked()
	if err != nil {
		return Employee{}, err
	}
	idx := findEmployeeIndex(db.Employees, nomorKaryawan)
	if idx == -1 {
		return Employee{}, &APIError{
			StatusCode: http.StatusNotFound,
			Message:    fmt.Sprintf(`Karyawan dengan Nomor "%s" tidak ditemukan.`, nomorKaryawan),
		}
	}

	existing := db.Employees[idx]
	nextKey := existing.NomorKaryawan
	if allowKeyUpdate {
		nextKey = validated.NomorKaryawan
	}

	if strings.ToLower(nextKey) != strings.ToLower(existing.NomorKaryawan) {
		if findEmployeeIndex(db.Employees, nextKey) != -1 {
			return Employee{}, &APIError{
				StatusCode: http.StatusConflict,
				Message:    fmt.Sprintf(`Nomor Karyawan "%s" sudah digunakan karyawan lain.`, nextKey),
			}
		}
		for i := range db.Attendance {
			if strings.ToLower(db.Attendance[i].NomorKaryawan) == strings.ToLower(existing.NomorKaryawan) {
				db.Attendance[i].NomorKaryawan = nextKey
			}
		}
	}

	validated.NomorKaryawan = nextKey
	db.Employees[idx] = validated
	if err := s.writeDBLocked(db); err != nil {
		return Employee{}, err
	}
	return validated, nil
}

// DeleteEmployee removes an employee and their associated attendance records.
func (s *Store) DeleteEmployee(nomorKaryawan string) (Employee, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	db, err := s.readDBLocked()
	if err != nil {
		return Employee{}, err
	}
	idx := findEmployeeIndex(db.Employees, nomorKaryawan)
	if idx == -1 {
		return Employee{}, &APIError{
			StatusCode: http.StatusNotFound,
			Message:    fmt.Sprintf(`Karyawan dengan Nomor "%s" tidak ditemukan.`, nomorKaryawan),
		}
	}

	removed := db.Employees[idx]
	db.Employees = append(db.Employees[:idx], db.Employees[idx+1:]...)

	filteredAttendance := make([]Attendance, 0, len(db.Attendance))
	for _, rec := range db.Attendance {
		if strings.ToLower(rec.NomorKaryawan) != strings.ToLower(removed.NomorKaryawan) {
			filteredAttendance = append(filteredAttendance, rec)
		}
	}
	db.Attendance = filteredAttendance

	if err := s.writeDBLocked(db); err != nil {
		return Employee{}, err
	}
	return removed, nil
}

// ListAttendance returns attendance records enriched with employee details, sorted newest first.
func (s *Store) ListAttendance() ([]AttendanceView, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	db, err := s.readDBLocked()
	if err != nil {
		return nil, err
	}

	empMap := make(map[string]Employee, len(db.Employees))
	for _, e := range db.Employees {
		empMap[strings.ToLower(e.NomorKaryawan)] = e
	}

	views := make([]AttendanceView, 0, len(db.Attendance))
	for _, rec := range db.Attendance {
		view := AttendanceView{
			Attendance:   rec,
			NamaKaryawan: "(Karyawan Dihapus)",
			Jabatan:      "-",
			Divisi:       "-",
		}
		if emp, ok := empMap[strings.ToLower(rec.NomorKaryawan)]; ok {
			view.NamaKaryawan = emp.NamaKaryawan
			view.Jabatan = emp.Jabatan
			view.Divisi = emp.Divisi
		}
		views = append(views, view)
	}

	sort.Slice(views, func(i, j int) bool {
		if views[i].Tanggal != views[j].Tanggal {
			return views[i].Tanggal > views[j].Tanggal
		}
		return views[i].CreatedAt > views[j].CreatedAt
	})

	return views, nil
}

// AddAttendance records daily attendance and deducts SisaCuti when Status is "Cuti".
func (s *Store) AddAttendance(in Attendance) (AttendanceResult, error) {
	validated, err := validateAttendanceInput(in)
	if err != nil {
		return AttendanceResult{}, err
	}

	s.mu.Lock()
	defer s.mu.Unlock()

	db, err := s.readDBLocked()
	if err != nil {
		return AttendanceResult{}, err
	}

	empIdx := findEmployeeIndex(db.Employees, validated.NomorKaryawan)
	if empIdx == -1 {
		return AttendanceResult{}, &APIError{
			StatusCode: http.StatusNotFound,
			Message:    fmt.Sprintf(`Nomor Karyawan "%s" tidak ditemukan.`, validated.NomorKaryawan),
		}
	}

	if validated.Status == "Cuti" {
		if db.Employees[empIdx].SisaCuti < 1 {
			return AttendanceResult{}, &APIError{
				StatusCode: http.StatusBadRequest,
				Message:    fmt.Sprintf("Sisa cuti %s sudah habis (0 hari).", db.Employees[empIdx].NamaKaryawan),
			}
		}
		db.Employees[empIdx].SisaCuti--
	}

	rec := Attendance{
		ID:            newUUID(),
		NomorKaryawan: db.Employees[empIdx].NomorKaryawan,
		Tanggal:       validated.Tanggal,
		Status:        validated.Status,
		JamMasuk:      validated.JamMasuk,
		JamPulang:     validated.JamPulang,
		Keterangan:    validated.Keterangan,
		CreatedAt:     time.Now().UTC().Format(time.RFC3339),
	}
	db.Attendance = append(db.Attendance, rec)

	if err := s.writeDBLocked(db); err != nil {
		return AttendanceResult{}, err
	}

	emp := db.Employees[empIdx]
	return AttendanceResult{
		Record: AttendanceView{
			Attendance:   rec,
			NamaKaryawan: emp.NamaKaryawan,
			Jabatan:      emp.Jabatan,
			Divisi:       emp.Divisi,
		},
		Employee: emp,
	}, nil
}

// UpdateAttendance updates an existing attendance record and reconciles SisaCuti changes.
func (s *Store) UpdateAttendance(id string, in Attendance) (AttendanceResult, error) {
	validated, err := validateAttendanceInput(in)
	if err != nil {
		return AttendanceResult{}, err
	}

	s.mu.Lock()
	defer s.mu.Unlock()

	db, err := s.readDBLocked()
	if err != nil {
		return AttendanceResult{}, err
	}

	recIdx := -1
	for i, r := range db.Attendance {
		if r.ID == id {
			recIdx = i
			break
		}
	}
	if recIdx == -1 {
		return AttendanceResult{}, &APIError{StatusCode: http.StatusNotFound, Message: "Data absensi tidak ditemukan."}
	}

	existing := db.Attendance[recIdx]
	nextEmpIdx := findEmployeeIndex(db.Employees, validated.NomorKaryawan)
	if nextEmpIdx == -1 {
		return AttendanceResult{}, &APIError{
			StatusCode: http.StatusNotFound,
			Message:    fmt.Sprintf(`Nomor Karyawan "%s" tidak ditemukan.`, validated.NomorKaryawan),
		}
	}

	oldEmpIdx := findEmployeeIndex(db.Employees, existing.NomorKaryawan)
	if existing.Status == "Cuti" && oldEmpIdx != -1 {
		db.Employees[oldEmpIdx].SisaCuti++
	}

	if validated.Status == "Cuti" {
		if db.Employees[nextEmpIdx].SisaCuti < 1 {
			return AttendanceResult{}, &APIError{
				StatusCode: http.StatusBadRequest,
				Message:    fmt.Sprintf("Sisa cuti %s sudah habis (0 hari).", db.Employees[nextEmpIdx].NamaKaryawan),
			}
		}
		db.Employees[nextEmpIdx].SisaCuti--
	}

	updated := Attendance{
		ID:            existing.ID,
		NomorKaryawan: db.Employees[nextEmpIdx].NomorKaryawan,
		Tanggal:       validated.Tanggal,
		Status:        validated.Status,
		JamMasuk:      validated.JamMasuk,
		JamPulang:     validated.JamPulang,
		Keterangan:    validated.Keterangan,
		CreatedAt:     existing.CreatedAt,
		UpdatedAt:     time.Now().UTC().Format(time.RFC3339),
	}
	db.Attendance[recIdx] = updated

	if err := s.writeDBLocked(db); err != nil {
		return AttendanceResult{}, err
	}

	emp := db.Employees[nextEmpIdx]
	return AttendanceResult{
		Record: AttendanceView{
			Attendance:   updated,
			NamaKaryawan: emp.NamaKaryawan,
			Jabatan:      emp.Jabatan,
			Divisi:       emp.Divisi,
		},
		Employee: emp,
	}, nil
}

// DeleteAttendance removes an attendance record and restores SisaCuti if its status was "Cuti".
func (s *Store) DeleteAttendance(id string) (Attendance, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	db, err := s.readDBLocked()
	if err != nil {
		return Attendance{}, err
	}

	recIdx := -1
	for i, r := range db.Attendance {
		if r.ID == id {
			recIdx = i
			break
		}
	}
	if recIdx == -1 {
		return Attendance{}, &APIError{StatusCode: http.StatusNotFound, Message: "Data absensi tidak ditemukan."}
	}

	removed := db.Attendance[recIdx]
	db.Attendance = append(db.Attendance[:recIdx], db.Attendance[recIdx+1:]...)

	if removed.Status == "Cuti" {
		empIdx := findEmployeeIndex(db.Employees, removed.NomorKaryawan)
		if empIdx != -1 {
			db.Employees[empIdx].SisaCuti++
		}
	}

	if err := s.writeDBLocked(db); err != nil {
		return Attendance{}, err
	}
	return removed, nil
}
