package store

import (
	"fmt"
	"math"
	"net/http"
	"strings"
	"time"
)

// OfficeConfig stores the head office GPS coordinates and allowed check-in radius.
type OfficeConfig struct {
	NamaKantor      string  `json:"namaKantor"`
	Latitude        float64 `json:"latitude"`
	Longitude       float64 `json:"longitude"`
	MaxRadiusMeters float64 `json:"maxRadiusMeters"`
	UpdatedAt       string  `json:"updatedAt,omitempty"`
}

// OfficeConfigInput decodes office coordinate updates with explicit presence checks.
type OfficeConfigInput struct {
	NamaKantor      string   `json:"namaKantor"`
	Latitude        *float64 `json:"latitude"`
	Longitude       *float64 `json:"longitude"`
	MaxRadiusMeters *float64 `json:"maxRadiusMeters"`
}

// EmployeeLoginInput holds username (DDMMYYYY birth date) and password (phone number).
type EmployeeLoginInput struct {
	Username string `json:"username"`
	Password string `json:"password"`
}

// EmployeeAuthResult returns authenticated employee details and office coordinates.
type EmployeeAuthResult struct {
	Employee Employee     `json:"employee"`
	Office   OfficeConfig `json:"office"`
}

// SelfieCheckinInput represents an employee selfie + GPS attendance submission.
// Username and password must match a row in the employee list (birth date + phone).
type SelfieCheckinInput struct {
	NomorKaryawan string   `json:"nomorKaryawan"`
	Username      string   `json:"username"`
	Password      string   `json:"password"`
	TipeAbsen     string   `json:"tipeAbsen"` // "Masuk" or "Pulang"
	Latitude      *float64 `json:"latitude"`
	Longitude     *float64 `json:"longitude"`
	FotoWajah     string   `json:"fotoWajah"`
	Keterangan    string   `json:"keterangan"`
}

func defaultOfficeConfigPtr() *OfficeConfig {
	return &OfficeConfig{
		NamaKantor:      "Kantor Pusat PT CBD Indonesia",
		Latitude:        -6.224600,
		Longitude:       106.809600,
		MaxRadiusMeters: 20,
		UpdatedAt:       time.Now().UTC().Format(time.RFC3339),
	}
}

func backfillSeedEmployeeAuth(employees []Employee) bool {
	defaults := map[string][2]string{
		"CBD-001": {"1994-05-15", "081211110001"},
		"CBD-002": {"1996-08-22", "081211110002"},
		"CBD-003": {"1993-11-04", "081211110003"},
		"CBD-004": {"1995-02-19", "081211110004"},
		"CBD-005": {"1997-07-09", "081211110005"},
	}
	changed := false
	for i := range employees {
		if pair, ok := defaults[employees[i].NomorKaryawan]; ok {
			if strings.TrimSpace(employees[i].TanggalLahir) == "" {
				employees[i].TanggalLahir = pair[0]
				changed = true
			}
			if strings.TrimSpace(employees[i].NomorHP) == "" {
				employees[i].NomorHP = pair[1]
				changed = true
			}
		}
	}
	return changed
}

// formatDOBToDDMMYYYY converts YYYY-MM-DD (or DD-MM-YYYY / DDMMYYYY) into DDMMYYYY digits.
func formatDOBToDDMMYYYY(raw string) string {
	trimmed := strings.TrimSpace(raw)
	if dateRegex.MatchString(trimmed) {
		// YYYY-MM-DD -> DDMMYYYY
		parts := strings.Split(trimmed, "-")
		return parts[2] + parts[1] + parts[0]
	}
	var digits strings.Builder
	for _, r := range trimmed {
		if r >= '0' && r <= '9' {
			digits.WriteRune(r)
		}
	}
	return digits.String()
}

func normalizePhoneDigits(raw string) string {
	var digits strings.Builder
	for _, r := range strings.TrimSpace(raw) {
		if r >= '0' && r <= '9' {
			digits.WriteRune(r)
		}
	}
	return digits.String()
}

// matchRegisteredEmployee finds a karyawan whose birth date and phone match the login.
func matchRegisteredEmployee(employees []Employee, username, password string) (Employee, bool) {
	userDigits := formatDOBToDDMMYYYY(username)
	passDigits := normalizePhoneDigits(password)
	if len(userDigits) != 8 || passDigits == "" {
		return Employee{}, false
	}
	for _, emp := range employees {
		empDob := formatDOBToDDMMYYYY(emp.TanggalLahir)
		empPhone := normalizePhoneDigits(emp.NomorHP)
		if empDob != "" && empPhone != "" && empDob == userDigits && empPhone == passDigits {
			return emp, true
		}
	}
	return Employee{}, false
}

func haversineMeters(lat1, lon1, lat2, lon2 float64) float64 {
	const earthRadiusMeters = 6371000.0
	rad := func(deg float64) float64 { return deg * math.Pi / 180.0 }

	dLat := rad(lat2 - lat1)
	dLon := rad(lon2 - lon1)
	a := math.Sin(dLat/2)*math.Sin(dLat/2) +
		math.Cos(rad(lat1))*math.Cos(rad(lat2))*
			math.Sin(dLon/2)*math.Sin(dLon/2)
	c := 2 * math.Atan2(math.Sqrt(a), math.Sqrt(1-a))
	return earthRadiusMeters * c
}

// GetOfficeConfig returns the head office coordinates and radius limit.
func (s *Store) GetOfficeConfig() (OfficeConfig, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	db, err := s.readDBLocked()
	if err != nil {
		return OfficeConfig{}, err
	}
	if db.OfficeConfig == nil {
		return *defaultOfficeConfigPtr(), nil
	}
	return *db.OfficeConfig, nil
}

// UpdateOfficeConfig updates the head office GPS coordinates (radius stays strictly validated).
func (s *Store) UpdateOfficeConfig(in OfficeConfigInput) (OfficeConfig, error) {
	nama, err := validateNonEmpty(in.NamaKantor, "Nama Kantor")
	if err != nil {
		return OfficeConfig{}, err
	}
	if in.Latitude == nil || math.IsNaN(*in.Latitude) || *in.Latitude < -90 || *in.Latitude > 90 {
		return OfficeConfig{}, &APIError{StatusCode: http.StatusBadRequest, Message: "Latitude harus antara -90 dan 90."}
	}
	if in.Longitude == nil || math.IsNaN(*in.Longitude) || *in.Longitude < -180 || *in.Longitude > 180 {
		return OfficeConfig{}, &APIError{StatusCode: http.StatusBadRequest, Message: "Longitude harus antara -180 dan 180."}
	}

	radius := 20.0
	if in.MaxRadiusMeters != nil {
		if math.IsNaN(*in.MaxRadiusMeters) || *in.MaxRadiusMeters <= 0 || *in.MaxRadiusMeters > 1000 {
			return OfficeConfig{}, &APIError{StatusCode: http.StatusBadRequest, Message: "Radius maksimal harus antara 1 dan 1000 meter."}
		}
		radius = *in.MaxRadiusMeters
	}

	s.mu.Lock()
	defer s.mu.Unlock()

	db, err := s.readDBLocked()
	if err != nil {
		return OfficeConfig{}, err
	}

	cfg := OfficeConfig{
		NamaKantor:      nama,
		Latitude:        *in.Latitude,
		Longitude:       *in.Longitude,
		MaxRadiusMeters: radius,
		UpdatedAt:       time.Now().UTC().Format(time.RFC3339),
	}
	db.OfficeConfig = &cfg
	if err := s.writeDBLocked(db); err != nil {
		return OfficeConfig{}, err
	}
	return cfg, nil
}

// LoginEmployee authenticates an employee using DDMMYYYY birth date as username and phone number as password.
func (s *Store) LoginEmployee(in EmployeeLoginInput) (EmployeeAuthResult, error) {
	userDigits := formatDOBToDDMMYYYY(in.Username)
	passDigits := normalizePhoneDigits(in.Password)

	if len(userDigits) != 8 {
		return EmployeeAuthResult{}, &APIError{
			StatusCode: http.StatusBadRequest,
			Message:    "Username harus berupa Tanggal+Bulan+Tahun lahir (8 digit, contoh: 15051994).",
		}
	}
	if passDigits == "" {
		return EmployeeAuthResult{}, &APIError{
			StatusCode: http.StatusBadRequest,
			Message:    "Password (Nomor Handphone) wajib diisi.",
		}
	}

	s.mu.RLock()
	defer s.mu.RUnlock()

	db, err := s.readDBLocked()
	if err != nil {
		return EmployeeAuthResult{}, err
	}

	office := *defaultOfficeConfigPtr()
	if db.OfficeConfig != nil {
		office = *db.OfficeConfig
	}

	if emp, ok := matchRegisteredEmployee(db.Employees, in.Username, in.Password); ok {
		return EmployeeAuthResult{
			Employee: emp,
			Office:   office,
		}, nil
	}

	return EmployeeAuthResult{}, &APIError{
		StatusCode: http.StatusUnauthorized,
		Message:    "Username (Tanggal+Bulan+Tahun Lahir) atau Password (Nomor HP) tidak sesuai.",
	}
}

// SubmitSelfieAttendance validates a registered employee, a face photo, and GPS distance from the head office.
func (s *Store) SubmitSelfieAttendance(in SelfieCheckinInput) (AttendanceResult, error) {
	foto := strings.TrimSpace(in.FotoWajah)
	if foto == "" || !strings.HasPrefix(foto, "data:image/") {
		return AttendanceResult{}, &APIError{
			StatusCode: http.StatusBadRequest,
			Message:    "Foto wajah wajib diambil sebelum mengirim absensi.",
		}
	}
	if in.Latitude == nil || math.IsNaN(*in.Latitude) || *in.Latitude < -90 || *in.Latitude > 90 {
		return AttendanceResult{}, &APIError{
			StatusCode: http.StatusBadRequest,
			Message:    "Koordinat GPS Latitude tidak valid.",
		}
	}
	if in.Longitude == nil || math.IsNaN(*in.Longitude) || *in.Longitude < -180 || *in.Longitude > 180 {
		return AttendanceResult{}, &APIError{
			StatusCode: http.StatusBadRequest,
			Message:    "Koordinat GPS Longitude tidak valid.",
		}
	}

	tipe := strings.TrimSpace(in.TipeAbsen)
	if tipe == "" {
		tipe = "Masuk"
	}
	if tipe != "Masuk" && tipe != "Pulang" {
		return AttendanceResult{}, &APIError{
			StatusCode: http.StatusBadRequest,
			Message:    "Tipe absen harus Masuk atau Pulang.",
		}
	}

	s.mu.Lock()
	defer s.mu.Unlock()

	db, err := s.readDBLocked()
	if err != nil {
		return AttendanceResult{}, err
	}

	emp, ok := matchRegisteredEmployee(db.Employees, in.Username, in.Password)
	if !ok {
		return AttendanceResult{}, &APIError{
			StatusCode: http.StatusUnauthorized,
			Message:    "Absensi ditolak. Hanya karyawan yang terdaftar (tanggal lahir dan nomor HP di daftar karyawan) yang dapat melakukan absensi.",
		}
	}
	if strings.TrimSpace(in.NomorKaryawan) != "" && !strings.EqualFold(strings.TrimSpace(in.NomorKaryawan), emp.NomorKaryawan) {
		return AttendanceResult{}, &APIError{
			StatusCode: http.StatusForbidden,
			Message:    "Nomor karyawan tidak sesuai dengan akun yang login. Absensi hanya berlaku untuk karyawan tersebut.",
		}
	}

	office := *defaultOfficeConfigPtr()
	if db.OfficeConfig != nil {
		office = *db.OfficeConfig
	}

	dist := haversineMeters(*in.Latitude, *in.Longitude, office.Latitude, office.Longitude)
	if !(dist < office.MaxRadiusMeters) {
		return AttendanceResult{}, &APIError{
			StatusCode: http.StatusBadRequest,
			Message:    fmt.Sprintf("Lokasi GPS Anda berjarak %.1f meter dari %s (harus kurang dari %.0f meter).", dist, office.NamaKantor, office.MaxRadiusMeters),
		}
	}

	now := time.Now()
	today := now.Format("2006-01-02")
	hhmm := now.Format("15:04")
	roundedDist := math.Round(dist*100) / 100
	latVal := *in.Latitude
	lonVal := *in.Longitude

	jamMasuk := ""
	jamPulang := ""
	if tipe == "Masuk" {
		jamMasuk = hhmm
	} else {
		jamPulang = hhmm
	}

	note := strings.TrimSpace(in.Keterangan)
	if note == "" {
		note = fmt.Sprintf("Absen %s via foto wajah & Google Maps (%.1f m)", tipe, roundedDist)
	}

	rec := Attendance{
		ID:            newUUID(),
		NomorKaryawan: emp.NomorKaryawan,
		Tanggal:       today,
		Status:        "Hadir",
		JamMasuk:      jamMasuk,
		JamPulang:     jamPulang,
		Keterangan:    note,
		TipeAbsen:     tipe,
		Latitude:      &latVal,
		Longitude:     &lonVal,
		JarakMeter:    &roundedDist,
		FotoWajah:     foto,
		CreatedAt:     now.UTC().Format(time.RFC3339),
	}

	db.Attendance = append(db.Attendance, rec)
	if err := s.writeDBLocked(db); err != nil {
		return AttendanceResult{}, err
	}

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
