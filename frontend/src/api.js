const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Terjadi kesalahan saat menghubungi server.');
  }
  return data;
}

// Employees & Attendance
export function fetchEmployees() {
  return request('/api/employees');
}

export function createEmployee(payload) {
  return request('/api/employees', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateEmployee(nomorKaryawan, payload) {
  return request(`/api/employees/${encodeURIComponent(nomorKaryawan)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function deleteEmployee(nomorKaryawan) {
  return request(`/api/employees/${encodeURIComponent(nomorKaryawan)}`, {
    method: 'DELETE',
  });
}

export function fetchAttendance() {
  return request('/api/attendance');
}

export function createAttendance(payload) {
  return request('/api/attendance', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateAttendance(id, payload) {
  return request(`/api/attendance/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function deleteAttendance(id) {
  return request(`/api/attendance/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

// Profile
export function fetchProfile() {
  return request('/api/profile');
}

export function updateProfile(payload) {
  return request('/api/profile', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

// Inventory
export function fetchInventory() {
  return request('/api/inventory');
}

export function createInventoryCategory(payload) {
  return request('/api/inventory/categories', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function deleteInventoryCategory(id) {
  return request(`/api/inventory/categories/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function fetchInventoryItemByCode(kodeBarang) {
  return request(`/api/inventory/items/${encodeURIComponent(kodeBarang)}`);
}

export function createInventoryItem(payload) {
  return request('/api/inventory/items', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateInventoryItem(kodeBarang, payload) {
  return request(`/api/inventory/items/${encodeURIComponent(kodeBarang)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function restockInventoryItem(kodeBarang, payload) {
  return request(`/api/inventory/items/${encodeURIComponent(kodeBarang)}/restock`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function deleteInventoryItem(kodeBarang) {
  return request(`/api/inventory/items/${encodeURIComponent(kodeBarang)}`, {
    method: 'DELETE',
  });
}

export function fetchInventoryUnitByCode(unitCode) {
  return request(`/api/inventory/units/${encodeURIComponent(unitCode)}`);
}

export function updateInventoryUnit(unitCode, payload) {
  return request(`/api/inventory/units/${encodeURIComponent(unitCode)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

// Office GPS Config & Employee Selfie/GPS Attendance
export function fetchOfficeConfig() {
  return request('/api/office-config');
}

export function updateOfficeConfig(payload) {
  return request('/api/office-config', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function loginEmployee(payload) {
  return request('/api/employee-auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function submitSelfieAttendance(payload) {
  return request('/api/attendance/selfie', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
