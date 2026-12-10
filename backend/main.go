package main

import (
	"encoding/json"
	"errors"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"absensi-cbd/store"
)

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

func writeError(w http.ResponseWriter, err error) {
	var apiErr *store.APIError
	if errors.As(err, &apiErr) {
		writeJSON(w, apiErr.StatusCode, map[string]string{"error": apiErr.Message})
		return
	}
	log.Printf("internal server error: %v", err)
	writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Terjadi kesalahan pada server."})
}

func decodeJSON(r *http.Request, dst any) error {
	limited := io.LimitReader(r.Body, 4<<20) // 4 MB limit for selfie uploads
	dec := json.NewDecoder(limited)
	if err := dec.Decode(dst); err != nil {
		return &store.APIError{StatusCode: http.StatusBadRequest, Message: "Format JSON tidak valid."}
	}
	return nil
}

func corsMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

// NewHandler builds the REST API router and optional static file handler for production builds.
func NewHandler(s *store.Store, distDir string) http.Handler {
	mux := http.NewServeMux()

	mux.HandleFunc("GET /api/health", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
	})

	mux.HandleFunc("GET /api/employees", func(w http.ResponseWriter, r *http.Request) {
		employees, err := s.ListEmployees()
		if err != nil {
			writeError(w, err)
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"employees": employees})
	})

	mux.HandleFunc("POST /api/employees", func(w http.ResponseWriter, r *http.Request) {
		var input store.EmployeeInput
		if err := decodeJSON(r, &input); err != nil {
			writeError(w, err)
			return
		}
		emp, err := s.AddEmployee(input)
		if err != nil {
			writeError(w, err)
			return
		}
		writeJSON(w, http.StatusCreated, map[string]any{"employee": emp})
	})

	mux.HandleFunc("PUT /api/employees/{nomorKaryawan}", func(w http.ResponseWriter, r *http.Request) {
		key := r.PathValue("nomorKaryawan")
		var input store.EmployeeInput
		if err := decodeJSON(r, &input); err != nil {
			writeError(w, err)
			return
		}
		emp, err := s.UpdateEmployee(key, input)
		if err != nil {
			writeError(w, err)
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"employee": emp})
	})

	mux.HandleFunc("DELETE /api/employees/{nomorKaryawan}", func(w http.ResponseWriter, r *http.Request) {
		key := r.PathValue("nomorKaryawan")
		emp, err := s.DeleteEmployee(key)
		if err != nil {
			writeError(w, err)
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"employee": emp})
	})

	mux.HandleFunc("GET /api/attendance", func(w http.ResponseWriter, r *http.Request) {
		records, err := s.ListAttendance()
		if err != nil {
			writeError(w, err)
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"attendance": records})
	})

	mux.HandleFunc("POST /api/attendance", func(w http.ResponseWriter, r *http.Request) {
		var input store.Attendance
		if err := decodeJSON(r, &input); err != nil {
			writeError(w, err)
			return
		}
		res, err := s.AddAttendance(input)
		if err != nil {
			writeError(w, err)
			return
		}
		writeJSON(w, http.StatusCreated, res)
	})

	mux.HandleFunc("PUT /api/attendance/{id}", func(w http.ResponseWriter, r *http.Request) {
		id := r.PathValue("id")
		var input store.Attendance
		if err := decodeJSON(r, &input); err != nil {
			writeError(w, err)
			return
		}
		res, err := s.UpdateAttendance(id, input)
		if err != nil {
			writeError(w, err)
			return
		}
		writeJSON(w, http.StatusOK, res)
	})

	mux.HandleFunc("DELETE /api/attendance/{id}", func(w http.ResponseWriter, r *http.Request) {
		id := r.PathValue("id")
		rec, err := s.DeleteAttendance(id)
		if err != nil {
			writeError(w, err)
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"record": rec})
	})

	// Profile endpoints
	mux.HandleFunc("GET /api/profile", func(w http.ResponseWriter, r *http.Request) {
		profile, err := s.GetProfile()
		if err != nil {
			writeError(w, err)
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"profile": profile})
	})

	mux.HandleFunc("PUT /api/profile", func(w http.ResponseWriter, r *http.Request) {
		var input store.Profile
		if err := decodeJSON(r, &input); err != nil {
			writeError(w, err)
			return
		}
		profile, err := s.UpdateProfile(input)
		if err != nil {
			writeError(w, err)
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"profile": profile})
	})

	// Inventory endpoints
	mux.HandleFunc("GET /api/inventory", func(w http.ResponseWriter, r *http.Request) {
		overview, err := s.GetInventory()
		if err != nil {
			writeError(w, err)
			return
		}
		writeJSON(w, http.StatusOK, overview)
	})

	mux.HandleFunc("POST /api/inventory/categories", func(w http.ResponseWriter, r *http.Request) {
		var input store.InventoryCategory
		if err := decodeJSON(r, &input); err != nil {
			writeError(w, err)
			return
		}
		cat, err := s.AddInventoryCategory(input)
		if err != nil {
			writeError(w, err)
			return
		}
		writeJSON(w, http.StatusCreated, map[string]any{"category": cat})
	})

	mux.HandleFunc("DELETE /api/inventory/categories/{id}", func(w http.ResponseWriter, r *http.Request) {
		id := r.PathValue("id")
		cat, err := s.DeleteInventoryCategory(id)
		if err != nil {
			writeError(w, err)
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"category": cat})
	})

	mux.HandleFunc("GET /api/inventory/items/{kodeBarang}", func(w http.ResponseWriter, r *http.Request) {
		kode := r.PathValue("kodeBarang")
		item, err := s.GetInventoryItem(kode)
		if err != nil {
			writeError(w, err)
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"item": item})
	})

	mux.HandleFunc("POST /api/inventory/items", func(w http.ResponseWriter, r *http.Request) {
		var input store.InventoryItemInput
		if err := decodeJSON(r, &input); err != nil {
			writeError(w, err)
			return
		}
		item, err := s.AddInventoryItem(input)
		if err != nil {
			writeError(w, err)
			return
		}
		writeJSON(w, http.StatusCreated, map[string]any{"item": item})
	})

	mux.HandleFunc("PUT /api/inventory/items/{kodeBarang}", func(w http.ResponseWriter, r *http.Request) {
		kode := r.PathValue("kodeBarang")
		var input store.InventoryItemInput
		if err := decodeJSON(r, &input); err != nil {
			writeError(w, err)
			return
		}
		item, err := s.UpdateInventoryItem(kode, input)
		if err != nil {
			writeError(w, err)
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"item": item})
	})

	mux.HandleFunc("POST /api/inventory/items/{kodeBarang}/restock", func(w http.ResponseWriter, r *http.Request) {
		kode := r.PathValue("kodeBarang")
		var input store.RestockInput
		if err := decodeJSON(r, &input); err != nil {
			writeError(w, err)
			return
		}
		item, err := s.RestockInventoryItem(kode, input)
		if err != nil {
			writeError(w, err)
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"item": item})
	})

	mux.HandleFunc("DELETE /api/inventory/items/{kodeBarang}", func(w http.ResponseWriter, r *http.Request) {
		kode := r.PathValue("kodeBarang")
		item, err := s.DeleteInventoryItem(kode)
		if err != nil {
			writeError(w, err)
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"item": item})
	})

	mux.HandleFunc("GET /api/inventory/units/{unitCode}", func(w http.ResponseWriter, r *http.Request) {
		unitCode := r.PathValue("unitCode")
		detail, err := s.GetInventoryUnit(unitCode)
		if err != nil {
			writeError(w, err)
			return
		}
		writeJSON(w, http.StatusOK, detail)
	})

	mux.HandleFunc("PUT /api/inventory/units/{unitCode}", func(w http.ResponseWriter, r *http.Request) {
		unitCode := r.PathValue("unitCode")
		var input store.InventoryUnitUpdateInput
		if err := decodeJSON(r, &input); err != nil {
			writeError(w, err)
			return
		}
		detail, err := s.UpdateInventoryUnit(unitCode, input)
		if err != nil {
			writeError(w, err)
			return
		}
		writeJSON(w, http.StatusOK, detail)
	})

	// Head Office GPS config & Employee Selfie+GPS Attendance endpoints
	mux.HandleFunc("GET /api/office-config", func(w http.ResponseWriter, r *http.Request) {
		cfg, err := s.GetOfficeConfig()
		if err != nil {
			writeError(w, err)
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"office": cfg})
	})

	mux.HandleFunc("PUT /api/office-config", func(w http.ResponseWriter, r *http.Request) {
		var input store.OfficeConfigInput
		if err := decodeJSON(r, &input); err != nil {
			writeError(w, err)
			return
		}
		cfg, err := s.UpdateOfficeConfig(input)
		if err != nil {
			writeError(w, err)
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"office": cfg})
	})

	mux.HandleFunc("POST /api/employee-auth/login", func(w http.ResponseWriter, r *http.Request) {
		var input store.EmployeeLoginInput
		if err := decodeJSON(r, &input); err != nil {
			writeError(w, err)
			return
		}
		res, err := s.LoginEmployee(input)
		if err != nil {
			writeError(w, err)
			return
		}
		writeJSON(w, http.StatusOK, res)
	})

	mux.HandleFunc("POST /api/attendance/selfie", func(w http.ResponseWriter, r *http.Request) {
		var input store.SelfieCheckinInput
		if err := decodeJSON(r, &input); err != nil {
			writeError(w, err)
			return
		}
		res, err := s.SubmitSelfieAttendance(input)
		if err != nil {
			writeError(w, err)
			return
		}
		writeJSON(w, http.StatusCreated, res)
	})

	mux.HandleFunc("/api/", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "Endpoint API tidak ditemukan."})
	})

	if distDir != "" {
		mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
			if strings.HasPrefix(r.URL.Path, "/api/") {
				writeJSON(w, http.StatusNotFound, map[string]string{"error": "Endpoint API tidak ditemukan."})
				return
			}
			cleanPath := filepath.Clean(strings.TrimPrefix(r.URL.Path, "/"))
			target := filepath.Join(distDir, cleanPath)
			if info, err := os.Stat(target); err == nil && !info.IsDir() {
				http.ServeFile(w, r, target)
				return
			}
			indexFile := filepath.Join(distDir, "index.html")
			if _, err := os.Stat(indexFile); err == nil {
				http.ServeFile(w, r, indexFile)
				return
			}
			writeJSON(w, http.StatusOK, map[string]string{
				"message": "Go REST API Absensi CBD berjalan. Jalankan frontend Vite di folder frontend/.",
			})
		})
	}

	return corsMiddleware(mux)
}

func main() {
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	dbPath := os.Getenv("DB_PATH")
	if dbPath == "" {
		dbPath = filepath.Join("data", "db.json")
	}

	s, err := store.New(dbPath, true)
	if err != nil {
		log.Fatalf("gagal inisialisasi database: %v", err)
	}

	distDir := filepath.Join("..", "frontend", "dist")
	handler := NewHandler(s, distDir)

	log.Printf("Go REST API Absensi-CBD berjalan di http://localhost:%s", port)
	if err := http.ListenAndServe(":"+port, handler); err != nil {
		log.Fatalf("server berhenti: %v", err)
	}
}
