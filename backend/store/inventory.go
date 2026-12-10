package store

import (
	"fmt"
	"net/http"
	"sort"
	"strconv"
	"strings"
	"time"
)

var validConditions = map[string]bool{
	"Baik":            true,
	"Perlu Perbaikan": true,
	"Rusak":           true,
}

// Profile holds administrator / user profile metadata.
type Profile struct {
	NamaLengkap   string `json:"namaLengkap"`
	Email         string `json:"email"`
	NomorKaryawan string `json:"nomorKaryawan"`
	Jabatan       string `json:"jabatan"`
	Divisi        string `json:"divisi"`
	Perusahaan    string `json:"perusahaan"`
	Telepon       string `json:"telepon"`
	Alamat        string `json:"alamat"`
	Bio           string `json:"bio"`
	UpdatedAt     string `json:"updatedAt,omitempty"`
}

// InventoryCategory represents a group/type of inventory items ("Jenis Item").
type InventoryCategory struct {
	ID        string `json:"id"`
	Nama      string `json:"nama"`
	Deskripsi string `json:"deskripsi"`
}

// InventoryUnit represents a single physical unit of an InventoryItem with its own unique QR link.
type InventoryUnit struct {
	UnitCode     string `json:"unitCode"`
	SerialNumber string `json:"serialNumber,omitempty"`
	Kondisi      string `json:"kondisi"`
	Lokasi       string `json:"lokasi"`
	Pemegang     string `json:"pemegang"`
	Catatan      string `json:"catatan,omitempty"`
	UpdatedAt    string `json:"updatedAt"`
}

// InventoryUnitUpdateInput represents editable fields for a single unit.
type InventoryUnitUpdateInput struct {
	SerialNumber string `json:"serialNumber"`
	Kondisi      string `json:"kondisi"`
	Lokasi       string `json:"lokasi"`
	Pemegang     string `json:"pemegang"`
	Catatan      string `json:"catatan"`
}

// InventoryUnitDetail bundles a scanned unit with its parent item and category.
type InventoryUnitDetail struct {
	Unit     InventoryUnit     `json:"unit"`
	Item     InventoryItem     `json:"item"`
	Category InventoryCategory `json:"category"`
}

// InventoryItem represents an individual item with a unique KodeBarang and per-unit QR records.
type InventoryItem struct {
	KodeBarang      string          `json:"kodeBarang"`
	CategoryID      string          `json:"categoryId"`
	NamaBarang      string          `json:"namaBarang"`
	Stok            int             `json:"stok"`
	Satuan          string          `json:"satuan"`
	Kondisi         string          `json:"kondisi"`
	Lokasi          string          `json:"lokasi"`
	PenanggungJawab string          `json:"penanggungJawab"`
	Keterangan      string          `json:"keterangan"`
	Units           []InventoryUnit `json:"units"`
	UpdatedAt       string          `json:"updatedAt"`
}

// InventoryItemInput handles JSON decoding with explicit numeric validation.
type InventoryItemInput struct {
	KodeBarang      string   `json:"kodeBarang"`
	CategoryID      string   `json:"categoryId"`
	NamaBarang      string   `json:"namaBarang"`
	Stok            *float64 `json:"stok"`
	Satuan          string   `json:"satuan"`
	Kondisi         string   `json:"kondisi"`
	Lokasi          string   `json:"lokasi"`
	PenanggungJawab string   `json:"penanggungJawab"`
	Keterangan      string   `json:"keterangan"`
}

// RestockInput adds quantity to an existing inventory item.
type RestockInput struct {
	Jumlah     *float64 `json:"jumlah"`
	Kondisi    string   `json:"kondisi"`
	Lokasi     string   `json:"lokasi"`
	Keterangan string   `json:"keterangan"`
}

// InventoryOverview bundles categories and items for the frontend.
type InventoryOverview struct {
	Categories []InventoryCategory `json:"categories"`
	Items      []InventoryItem     `json:"items"`
}

func defaultProfilePtr() *Profile {
	return &Profile{
		NamaLengkap:   "Admin Operasional CBD",
		Email:         "admin.hr@cbd-corp.id",
		NomorKaryawan: "CBD-002",
		Jabatan:       "HR & General Affairs Lead",
		Divisi:        "HRD & GA",
		Perusahaan:    "PT CBD Indonesia",
		Telepon:       "+62 812-3456-7890",
		Alamat:        "Jl. Jend. Sudirman Kav. 52-53, Jakarta Selatan",
		Bio:           "Mengelola data absensi, kompensasi karyawan, serta inventaris aset perusahaan.",
		UpdatedAt:     time.Now().UTC().Format(time.RFC3339),
	}
}

func defaultInventoryCategories() []InventoryCategory {
	return []InventoryCategory{
		{
			ID:        "JNS-ELK",
			Nama:      "Elektronik & Komputer",
			Deskripsi: "Perangkat kerja IT seperti laptop, monitor, dan aksesoris elektronik.",
		},
		{
			ID:        "JNS-KTR",
			Nama:      "Perlengkapan Kantor",
			Deskripsi: "Furnitur, meja kerja, kursi ergonomis, dan peralatan ruang rapat.",
		},
		{
			ID:        "JNS-NET",
			Nama:      "Jaringan & Infrastruktur",
			Deskripsi: "Perangkat jaringan kantor seperti router, switch, dan access point.",
		},
		{
			ID:        "JNS-ATK",
			Nama:      "ATK & Consumables",
			Deskripsi: "Alat tulis kantor, kertas cetak, dan perlengkapan habis pakai.",
		},
	}
}

func defaultInventoryItems(nowISO string) []InventoryItem {
	return []InventoryItem{
		{
			KodeBarang:      "INV-ELK-001",
			CategoryID:      "JNS-ELK",
			NamaBarang:      "Laptop ThinkPad X1 Carbon",
			Stok:            12,
			Satuan:          "Unit",
			Kondisi:         "Baik",
			Lokasi:          "Ruang IT Lt. 3",
			PenanggungJawab: "Budi Santoso",
			Keterangan:      "Laptop operasional tim engineering",
			UpdatedAt:       nowISO,
		},
		{
			KodeBarang:      "INV-ELK-002",
			CategoryID:      "JNS-ELK",
			NamaBarang:      "Monitor Dell 27 Inch 4K",
			Stok:            18,
			Satuan:          "Unit",
			Kondisi:         "Baik",
			Lokasi:          "Area Kerja Lt. 2 & 3",
			PenanggungJawab: "Budi Santoso",
			Keterangan:      "Monitor eksternal workstation",
			UpdatedAt:       nowISO,
		},
		{
			KodeBarang:      "INV-ELK-003",
			CategoryID:      "JNS-ELK",
			NamaBarang:      "Printer LaserJet Pro M404dn",
			Stok:            3,
			Satuan:          "Unit",
			Kondisi:         "Perlu Perbaikan",
			Lokasi:          "Ruang Administrasi Lt. 1",
			PenanggungJawab: "Siti Rahmawati",
			Keterangan:      "1 unit perlu penggantian roller kertas",
			UpdatedAt:       nowISO,
		},
		{
			KodeBarang:      "INV-KTR-001",
			CategoryID:      "JNS-KTR",
			NamaBarang:      "Kursi Kerja Ergonomis Mesh",
			Stok:            35,
			Satuan:          "Unit",
			Kondisi:         "Baik",
			Lokasi:          "Seluruh Lantai Kantor",
			PenanggungJawab: "Rizky Pratama",
			Keterangan:      "Kursi standar karyawan tetap",
			UpdatedAt:       nowISO,
		},
		{
			KodeBarang:      "INV-KTR-002",
			CategoryID:      "JNS-KTR",
			NamaBarang:      "Meja Meeting Kayu Solid 8 Kursi",
			Stok:            4,
			Satuan:          "Unit",
			Kondisi:         "Baik",
			Lokasi:          "Ruang Rapat Utama",
			PenanggungJawab: "Rizky Pratama",
			Keterangan:      "Dilengkapi stop kontak tanam",
			UpdatedAt:       nowISO,
		},
		{
			KodeBarang:      "INV-NET-001",
			CategoryID:      "JNS-NET",
			NamaBarang:      "Router MikroTik RB4011",
			Stok:            4,
			Satuan:          "Unit",
			Kondisi:         "Baik",
			Lokasi:          "Server Room Lt. 3",
			PenanggungJawab: "Budi Santoso",
			Keterangan:      "Gateway utama jaringan kantor",
			UpdatedAt:       nowISO,
		},
		{
			KodeBarang:      "INV-NET-002",
			CategoryID:      "JNS-NET",
			NamaBarang:      "Access Point UniFi U6 Pro",
			Stok:            8,
			Satuan:          "Unit",
			Kondisi:         "Baik",
			Lokasi:          "Plafon Lt. 1 - 3",
			PenanggungJawab: "Budi Santoso",
			Keterangan:      "Wi-Fi internal karyawan & tamu",
			UpdatedAt:       nowISO,
		},
		{
			KodeBarang:      "INV-ATK-001",
			CategoryID:      "JNS-ATK",
			NamaBarang:      "Kertas HVS A4 80gr",
			Stok:            45,
			Satuan:          "Rim",
			Kondisi:         "Baik",
			Lokasi:          "Gudang ATK Lt. 1",
			PenanggungJawab: "Siti Rahmawati",
			Keterangan:      "Stok operasional bulanan",
			UpdatedAt:       nowISO,
		},
		{
			KodeBarang:      "INV-ATK-002",
			CategoryID:      "JNS-ATK",
			NamaBarang:      "Spidol Whiteboard Hitam & Biru",
			Stok:            60,
			Satuan:          "Pcs",
			Kondisi:         "Baik",
			Lokasi:          "Gudang ATK Lt. 1",
			PenanggungJawab: "Siti Rahmawati",
			Keterangan:      "Untuk ruang meeting & training",
			UpdatedAt:       nowISO,
		},
	}
}

func findCategoryIndex(categories []InventoryCategory, id string) int {
	target := strings.ToLower(strings.TrimSpace(id))
	for i, c := range categories {
		if strings.ToLower(c.ID) == target {
			return i
		}
	}
	return -1
}

func findItemIndex(items []InventoryItem, kodeBarang string) int {
	target := strings.ToLower(strings.TrimSpace(kodeBarang))
	for i, item := range items {
		if strings.ToLower(item.KodeBarang) == target {
			return i
		}
	}
	return -1
}

// GetProfile returns the persisted profile settings.
func (s *Store) GetProfile() (Profile, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	db, err := s.readDBLocked()
	if err != nil {
		return Profile{}, err
	}
	if db.Profile == nil {
		return *defaultProfilePtr(), nil
	}
	return *db.Profile, nil
}

// UpdateProfile validates and persists updated profile data.
func (s *Store) UpdateProfile(in Profile) (Profile, error) {
	nama, err := validateNonEmpty(in.NamaLengkap, "Nama Lengkap")
	if err != nil {
		return Profile{}, err
	}
	email, err := validateNonEmpty(in.Email, "Email")
	if err != nil {
		return Profile{}, err
	}
	jabatan, err := validateNonEmpty(in.Jabatan, "Jabatan")
	if err != nil {
		return Profile{}, err
	}
	divisi, err := validateNonEmpty(in.Divisi, "Divisi")
	if err != nil {
		return Profile{}, err
	}
	perusahaan, err := validateNonEmpty(in.Perusahaan, "Perusahaan")
	if err != nil {
		return Profile{}, err
	}

	s.mu.Lock()
	defer s.mu.Unlock()

	db, err := s.readDBLocked()
	if err != nil {
		return Profile{}, err
	}

	updated := Profile{
		NamaLengkap:   nama,
		Email:         email,
		NomorKaryawan: strings.TrimSpace(in.NomorKaryawan),
		Jabatan:       jabatan,
		Divisi:        divisi,
		Perusahaan:    perusahaan,
		Telepon:       strings.TrimSpace(in.Telepon),
		Alamat:        strings.TrimSpace(in.Alamat),
		Bio:           strings.TrimSpace(in.Bio),
		UpdatedAt:     time.Now().UTC().Format(time.RFC3339),
	}
	db.Profile = &updated
	if err := s.writeDBLocked(db); err != nil {
		return Profile{}, err
	}
	return updated, nil
}

// GetInventory returns all inventory categories (jenis item) and items.
func (s *Store) GetInventory() (InventoryOverview, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	db, err := s.readDBLocked()
	if err != nil {
		return InventoryOverview{}, err
	}

	items := make([]InventoryItem, len(db.InventoryItems))
	copy(items, db.InventoryItems)
	sort.Slice(items, func(i, j int) bool {
		return items[i].KodeBarang < items[j].KodeBarang
	})

	return InventoryOverview{
		Categories: db.InventoryCategories,
		Items:      items,
	}, nil
}

// AddInventoryCategory creates a new Jenis Item category.
func (s *Store) AddInventoryCategory(in InventoryCategory) (InventoryCategory, error) {
	nama, err := validateNonEmpty(in.Nama, "Nama Jenis Item")
	if err != nil {
		return InventoryCategory{}, err
	}
	id := strings.TrimSpace(in.ID)
	if id == "" {
		prefix := strings.ToUpper(strings.ReplaceAll(nama, " ", ""))
		if len(prefix) > 4 {
			prefix = prefix[:4]
		}
		id = fmt.Sprintf("JNS-%s-%d", prefix, time.Now().Unix()%1000)
	}

	s.mu.Lock()
	defer s.mu.Unlock()

	db, err := s.readDBLocked()
	if err != nil {
		return InventoryCategory{}, err
	}
	if findCategoryIndex(db.InventoryCategories, id) != -1 {
		return InventoryCategory{}, &APIError{
			StatusCode: http.StatusConflict,
			Message:    fmt.Sprintf(`ID Jenis Item "%s" sudah digunakan.`, id),
		}
	}
	for _, c := range db.InventoryCategories {
		if strings.EqualFold(c.Nama, nama) {
			return InventoryCategory{}, &APIError{
				StatusCode: http.StatusConflict,
				Message:    fmt.Sprintf(`Jenis Item "%s" sudah ada.`, nama),
			}
		}
	}

	cat := InventoryCategory{
		ID:        id,
		Nama:      nama,
		Deskripsi: strings.TrimSpace(in.Deskripsi),
	}
	db.InventoryCategories = append(db.InventoryCategories, cat)
	if err := s.writeDBLocked(db); err != nil {
		return InventoryCategory{}, err
	}
	return cat, nil
}

// DeleteInventoryCategory removes an empty Jenis Item category.
func (s *Store) DeleteInventoryCategory(id string) (InventoryCategory, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	db, err := s.readDBLocked()
	if err != nil {
		return InventoryCategory{}, err
	}
	idx := findCategoryIndex(db.InventoryCategories, id)
	if idx == -1 {
		return InventoryCategory{}, &APIError{
			StatusCode: http.StatusNotFound,
			Message:    "Jenis Item tidak ditemukan.",
		}
	}

	cat := db.InventoryCategories[idx]
	for _, item := range db.InventoryItems {
		if strings.EqualFold(item.CategoryID, cat.ID) {
			return InventoryCategory{}, &APIError{
				StatusCode: http.StatusConflict,
				Message:    fmt.Sprintf(`Jenis Item "%s" masih memiliki barang. Hapus atau pindahkan barang terlebih dahulu.`, cat.Nama),
			}
		}
	}

	db.InventoryCategories = append(db.InventoryCategories[:idx], db.InventoryCategories[idx+1:]...)
	if err := s.writeDBLocked(db); err != nil {
		return InventoryCategory{}, err
	}
	return cat, nil
}

// GetInventoryItem looks up a single item by its unique KodeBarang (QR code target).
func (s *Store) GetInventoryItem(kodeBarang string) (InventoryItem, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	db, err := s.readDBLocked()
	if err != nil {
		return InventoryItem{}, err
	}
	idx := findItemIndex(db.InventoryItems, kodeBarang)
	if idx == -1 {
		return InventoryItem{}, &APIError{
			StatusCode: http.StatusNotFound,
			Message:    fmt.Sprintf(`Barang dengan kode "%s" tidak ditemukan.`, kodeBarang),
		}
	}
	return db.InventoryItems[idx], nil
}

func validateInventoryItemInput(in InventoryItemInput, categories []InventoryCategory, requireCode bool) (InventoryItem, error) {
	catID, err := validateNonEmpty(in.CategoryID, "Jenis Item")
	if err != nil {
		return InventoryItem{}, err
	}
	catIdx := findCategoryIndex(categories, catID)
	if catIdx == -1 {
		return InventoryItem{}, &APIError{StatusCode: http.StatusBadRequest, Message: "Jenis Item tidak valid atau tidak ditemukan."}
	}

	namaBarang, err := validateNonEmpty(in.NamaBarang, "Nama Barang")
	if err != nil {
		return InventoryItem{}, err
	}
	satuan, err := validateNonEmpty(in.Satuan, "Satuan")
	if err != nil {
		return InventoryItem{}, err
	}
	kondisi, err := validateNonEmpty(in.Kondisi, "Kondisi")
	if err != nil {
		return InventoryItem{}, err
	}
	if !validConditions[kondisi] {
		return InventoryItem{}, &APIError{StatusCode: http.StatusBadRequest, Message: "Kondisi harus salah satu dari: Baik, Perlu Perbaikan, Rusak."}
	}
	stokFloat, err := validateNonNegNumber(in.Stok, "Stok", true)
	if err != nil {
		return InventoryItem{}, err
	}

	var kode string
	if requireCode {
		kode, err = validateNonEmpty(in.KodeBarang, "Kode Barang")
		if err != nil {
			return InventoryItem{}, err
		}
		if len(kode) > 50 {
			return InventoryItem{}, &APIError{StatusCode: http.StatusBadRequest, Message: "Kode Barang maksimal 50 karakter."}
		}
	}

	return InventoryItem{
		KodeBarang:      kode,
		CategoryID:      categories[catIdx].ID,
		NamaBarang:      namaBarang,
		Stok:            int(stokFloat),
		Satuan:          satuan,
		Kondisi:         kondisi,
		Lokasi:          strings.TrimSpace(in.Lokasi),
		PenanggungJawab: strings.TrimSpace(in.PenanggungJawab),
		Keterangan:      strings.TrimSpace(in.Keterangan),
		UpdatedAt:       time.Now().UTC().Format(time.RFC3339),
	}, nil
}

func syncUnitsForItem(item *InventoryItem) {
	if item.Units == nil {
		item.Units = []InventoryUnit{}
	}
	if item.Stok < 0 {
		item.Stok = 0
	}

	// Find highest existing sequential suffix so restocks never collide.
	maxSeq := 0
	prefix := item.KodeBarang + "-"
	for _, u := range item.Units {
		if strings.HasPrefix(u.UnitCode, prefix) {
			if n, err := strconv.Atoi(strings.TrimPrefix(u.UnitCode, prefix)); err == nil && n > maxSeq {
				maxSeq = n
			}
		}
	}
	if maxSeq < len(item.Units) {
		maxSeq = len(item.Units)
	}

	nowISO := time.Now().UTC().Format(time.RFC3339)
	for len(item.Units) < item.Stok {
		maxSeq++
		item.Units = append(item.Units, InventoryUnit{
			UnitCode:  fmt.Sprintf("%s-%03d", item.KodeBarang, maxSeq),
			Kondisi:   item.Kondisi,
			Lokasi:    item.Lokasi,
			Pemegang:  item.PenanggungJawab,
			UpdatedAt: nowISO,
		})
	}
	if len(item.Units) > item.Stok {
		item.Units = item.Units[:item.Stok]
	}
}

// AddInventoryItem creates a new barang with a unique KodeBarang and generates N unit QR entries matching Stok.
func (s *Store) AddInventoryItem(in InventoryItemInput) (InventoryItem, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	db, err := s.readDBLocked()
	if err != nil {
		return InventoryItem{}, err
	}

	// Auto-generate a unique KodeBarang if left blank
	if strings.TrimSpace(in.KodeBarang) == "" {
		in.KodeBarang = fmt.Sprintf("INV-%03d", len(db.InventoryItems)+1)
		for findItemIndex(db.InventoryItems, in.KodeBarang) != -1 {
			in.KodeBarang = fmt.Sprintf("INV-%d", time.Now().UnixNano()%100000)
		}
	}

	item, err := validateInventoryItemInput(in, db.InventoryCategories, true)
	if err != nil {
		return InventoryItem{}, err
	}

	if findItemIndex(db.InventoryItems, item.KodeBarang) != -1 {
		return InventoryItem{}, &APIError{
			StatusCode: http.StatusConflict,
			Message:    fmt.Sprintf(`Kode Barang "%s" sudah terdaftar.`, item.KodeBarang),
		}
	}

	syncUnitsForItem(&item)
	db.InventoryItems = append(db.InventoryItems, item)
	if err := s.writeDBLocked(db); err != nil {
		return InventoryItem{}, err
	}
	return item, nil
}

// UpdateInventoryItem edits an existing barang (including optional KodeBarang rename) and syncs unit count.
func (s *Store) UpdateInventoryItem(kodeBarang string, in InventoryItemInput) (InventoryItem, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	db, err := s.readDBLocked()
	if err != nil {
		return InventoryItem{}, err
	}

	idx := findItemIndex(db.InventoryItems, kodeBarang)
	if idx == -1 {
		return InventoryItem{}, &APIError{
			StatusCode: http.StatusNotFound,
			Message:    fmt.Sprintf(`Barang dengan kode "%s" tidak ditemukan.`, kodeBarang),
		}
	}

	allowNewCode := strings.TrimSpace(in.KodeBarang) != ""
	validated, err := validateInventoryItemInput(in, db.InventoryCategories, allowNewCode)
	if err != nil {
		return InventoryItem{}, err
	}

	existing := db.InventoryItems[idx]
	nextCode := existing.KodeBarang
	if allowNewCode {
		nextCode = validated.KodeBarang
	}

	if !strings.EqualFold(nextCode, existing.KodeBarang) && findItemIndex(db.InventoryItems, nextCode) != -1 {
		return InventoryItem{}, &APIError{
			StatusCode: http.StatusConflict,
			Message:    fmt.Sprintf(`Kode Barang "%s" sudah digunakan barang lain.`, nextCode),
		}
	}

	// Preserve existing unit metadata, renaming prefix if KodeBarang changed.
	units := make([]InventoryUnit, len(existing.Units))
	copy(units, existing.Units)
	if !strings.EqualFold(nextCode, existing.KodeBarang) {
		oldPrefix := existing.KodeBarang + "-"
		for i := range units {
			if strings.HasPrefix(units[i].UnitCode, oldPrefix) {
				units[i].UnitCode = nextCode + "-" + strings.TrimPrefix(units[i].UnitCode, oldPrefix)
			} else {
				units[i].UnitCode = fmt.Sprintf("%s-%03d", nextCode, i+1)
			}
		}
	}

	validated.KodeBarang = nextCode
	validated.Units = units
	syncUnitsForItem(&validated)

	db.InventoryItems[idx] = validated
	if err := s.writeDBLocked(db); err != nil {
		return InventoryItem{}, err
	}
	return validated, nil
}

// RestockInventoryItem adds stock to an existing barang and creates new per-unit QR entries.
func (s *Store) RestockInventoryItem(kodeBarang string, in RestockInput) (InventoryItem, error) {
	jumlahFloat, err := validateNonNegNumber(in.Jumlah, "Jumlah Tambahan", true)
	if err != nil {
		return InventoryItem{}, err
	}
	if jumlahFloat < 1 {
		return InventoryItem{}, &APIError{StatusCode: http.StatusBadRequest, Message: "Jumlah tambahan stok minimal 1."}
	}

	s.mu.Lock()
	defer s.mu.Unlock()

	db, err := s.readDBLocked()
	if err != nil {
		return InventoryItem{}, err
	}
	idx := findItemIndex(db.InventoryItems, kodeBarang)
	if idx == -1 {
		return InventoryItem{}, &APIError{
			StatusCode: http.StatusNotFound,
			Message:    fmt.Sprintf(`Barang dengan kode "%s" tidak ditemukan.`, kodeBarang),
		}
	}

	item := db.InventoryItems[idx]
	item.Stok += int(jumlahFloat)
	if strings.TrimSpace(in.Kondisi) != "" {
		if !validConditions[strings.TrimSpace(in.Kondisi)] {
			return InventoryItem{}, &APIError{StatusCode: http.StatusBadRequest, Message: "Kondisi tidak valid."}
		}
		item.Kondisi = strings.TrimSpace(in.Kondisi)
	}
	if strings.TrimSpace(in.Lokasi) != "" {
		item.Lokasi = strings.TrimSpace(in.Lokasi)
	}
	if strings.TrimSpace(in.Keterangan) != "" {
		item.Keterangan = strings.TrimSpace(in.Keterangan)
	}
	item.UpdatedAt = time.Now().UTC().Format(time.RFC3339)
	syncUnitsForItem(&item)

	db.InventoryItems[idx] = item
	if err := s.writeDBLocked(db); err != nil {
		return InventoryItem{}, err
	}
	return item, nil
}

// GetInventoryUnit looks up a single physical unit by its unique UnitCode (QR link target).
func (s *Store) GetInventoryUnit(unitCode string) (InventoryUnitDetail, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	db, err := s.readDBLocked()
	if err != nil {
		return InventoryUnitDetail{}, err
	}

	target := strings.ToLower(strings.TrimSpace(unitCode))
	for _, item := range db.InventoryItems {
		for _, u := range item.Units {
			if strings.ToLower(u.UnitCode) == target {
				var cat InventoryCategory
				if cIdx := findCategoryIndex(db.InventoryCategories, item.CategoryID); cIdx != -1 {
					cat = db.InventoryCategories[cIdx]
				}
				return InventoryUnitDetail{
					Unit:     u,
					Item:     item,
					Category: cat,
				}, nil
			}
		}
	}

	return InventoryUnitDetail{}, &APIError{
		StatusCode: http.StatusNotFound,
		Message:    fmt.Sprintf(`Unit dengan kode QR "%s" tidak ditemukan.`, unitCode),
	}
}

// UpdateInventoryUnit updates metadata (serial number, condition, location, holder, note) for a single unit.
func (s *Store) UpdateInventoryUnit(unitCode string, in InventoryUnitUpdateInput) (InventoryUnitDetail, error) {
	kondisi, err := validateNonEmpty(in.Kondisi, "Kondisi Unit")
	if err != nil {
		return InventoryUnitDetail{}, err
	}
	if !validConditions[kondisi] {
		return InventoryUnitDetail{}, &APIError{StatusCode: http.StatusBadRequest, Message: "Kondisi harus salah satu dari: Baik, Perlu Perbaikan, Rusak."}
	}

	s.mu.Lock()
	defer s.mu.Unlock()

	db, err := s.readDBLocked()
	if err != nil {
		return InventoryUnitDetail{}, err
	}

	target := strings.ToLower(strings.TrimSpace(unitCode))
	for i := range db.InventoryItems {
		item := &db.InventoryItems[i]
		for j := range item.Units {
			if strings.ToLower(item.Units[j].UnitCode) == target {
				item.Units[j].SerialNumber = strings.TrimSpace(in.SerialNumber)
				item.Units[j].Kondisi = kondisi
				item.Units[j].Lokasi = strings.TrimSpace(in.Lokasi)
				item.Units[j].Pemegang = strings.TrimSpace(in.Pemegang)
				item.Units[j].Catatan = strings.TrimSpace(in.Catatan)
				item.Units[j].UpdatedAt = time.Now().UTC().Format(time.RFC3339)

				if err := s.writeDBLocked(db); err != nil {
					return InventoryUnitDetail{}, err
				}

				var cat InventoryCategory
				if cIdx := findCategoryIndex(db.InventoryCategories, item.CategoryID); cIdx != -1 {
					cat = db.InventoryCategories[cIdx]
				}
				return InventoryUnitDetail{
					Unit:     item.Units[j],
					Item:     *item,
					Category: cat,
				}, nil
			}
		}
	}

	return InventoryUnitDetail{}, &APIError{
		StatusCode: http.StatusNotFound,
		Message:    fmt.Sprintf(`Unit dengan kode QR "%s" tidak ditemukan.`, unitCode),
	}
}

// DeleteInventoryItem removes a barang by KodeBarang.
func (s *Store) DeleteInventoryItem(kodeBarang string) (InventoryItem, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	db, err := s.readDBLocked()
	if err != nil {
		return InventoryItem{}, err
	}
	idx := findItemIndex(db.InventoryItems, kodeBarang)
	if idx == -1 {
		return InventoryItem{}, &APIError{
			StatusCode: http.StatusNotFound,
			Message:    fmt.Sprintf(`Barang dengan kode "%s" tidak ditemukan.`, kodeBarang),
		}
	}

	removed := db.InventoryItems[idx]
	db.InventoryItems = append(db.InventoryItems[:idx], db.InventoryItems[idx+1:]...)
	if err := s.writeDBLocked(db); err != nil {
		return InventoryItem{}, err
	}
	return removed, nil
}
