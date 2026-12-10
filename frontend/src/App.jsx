import React, { useCallback, useEffect, useState } from 'react';
import {
  createAttendance,
  createEmployee,
  createInventoryCategory,
  createInventoryItem,
  deleteAttendance,
  deleteEmployee,
  deleteInventoryCategory,
  deleteInventoryItem,
  fetchAttendance,
  fetchEmployees,
  fetchInventory,
  fetchInventoryItemByCode,
  fetchInventoryUnitByCode,
  fetchOfficeConfig,
  fetchProfile,
  loginEmployee,
  restockInventoryItem,
  submitSelfieAttendance,
  updateAttendance,
  updateEmployee,
  updateInventoryItem,
  updateInventoryUnit,
  updateOfficeConfig,
  updateProfile,
} from './api';
import AttendanceSection from './components/AttendanceSection';
import DeleteConfirmModal from './components/DeleteConfirmModal';
import EmployeeModal from './components/EmployeeModal';
import EmployeeSection from './components/EmployeeSection';
import InventorySection from './components/InventorySection';
import ProfileSection from './components/ProfileSection';
import SelfieAttendanceSection from './components/SelfieAttendanceSection';
import StatsGrid from './components/StatsGrid';

const MENU_ITEMS = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    desc: 'Data Karyawan & Absensi',
  },
  {
    id: 'profile',
    label: 'Profile',
    desc: 'Profil Pengelola & Perusahaan',
  },
  {
    id: 'inventaris',
    label: 'Inventaris',
    desc: 'Jenis Item, Stok & QR Unik',
  },
  {
    id: 'absensi-gps',
    label: 'Absensi',
    desc: 'Google Maps, Foto Wajah & Jarak',
  },
];

function MenuIcon({ id }) {
  if (id === 'dashboard') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
      </svg>
    );
  }
  if (id === 'profile') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
        <circle cx="12" cy="7" r="4" />
      </svg>
    );
  }
  if (id === 'absensi-gps') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
        <circle cx="12" cy="13" r="4" />
      </svg>
    );
  }
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
      <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
      <line x1="12" y1="22.08" x2="12" y2="12" />
    </svg>
  );
}

function getInitialUrlState() {
  if (typeof window === 'undefined') {
    return { menu: 'dashboard', itemCode: '', unitCode: '' };
  }
  const params = new URLSearchParams(window.location.search);
  const rawMenu = params.get('menu') || 'dashboard';
  const validMenus = ['dashboard', 'profile', 'inventaris', 'absensi-gps'];
  const menu = validMenus.includes(rawMenu) ? rawMenu : 'dashboard';
  const itemCode = params.get('item') || '';
  const unitCode = params.get('unit') || '';
  return { menu: itemCode || unitCode ? 'inventaris' : menu, itemCode, unitCode };
}

export default function App() {
  const initialUrl = getInitialUrlState();

  const [activeMenu, setActiveMenu] = useState(initialUrl.menu);
  const [dashboardTab, setDashboardTab] = useState('employees');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [employees, setEmployees] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [profile, setProfile] = useState(null);
  const [officeConfig, setOfficeConfig] = useState(null);
  const [inventoryCategories, setInventoryCategories] = useState([]);
  const [inventoryItems, setInventoryItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [scannedItem, setScannedItem] = useState(null);
  const [scannedUnitDetail, setScannedUnitDetail] = useState(null);

  const [employeeModalOpen, setEmployeeModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [preselectedEmpKey, setPreselectedEmpKey] = useState('');
  const [toasts, setToasts] = useState([]);

  const showToast = useCallback((message, type = 'info') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  const syncUrlParams = useCallback((menu, { itemCode = '', unitCode = '' } = {}) => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    url.searchParams.set('menu', menu);
    if (unitCode) {
      url.searchParams.set('unit', unitCode);
      url.searchParams.delete('item');
    } else if (itemCode) {
      url.searchParams.set('item', itemCode);
      url.searchParams.delete('unit');
    } else {
      url.searchParams.delete('item');
      url.searchParams.delete('unit');
    }
    window.history.replaceState({}, '', url.toString());
  }, []);

  const refreshAll = useCallback(async () => {
    const [empRes, attRes, profRes, invRes, officeRes] = await Promise.all([
      fetchEmployees(),
      fetchAttendance(),
      fetchProfile(),
      fetchInventory(),
      fetchOfficeConfig(),
    ]);
    setEmployees(empRes.employees || []);
    setAttendance(attRes.attendance || []);
    setProfile(profRes.profile || null);
    setInventoryCategories(invRes.categories || []);
    setInventoryItems(invRes.items || []);
    setOfficeConfig(officeRes.office || null);
  }, []);

  const openScannedTarget = useCallback(
    async ({ type, code }) => {
      try {
        if (type === 'unit' || type === 'auto') {
          try {
            const unitRes = await fetchInventoryUnitByCode(code);
            if (unitRes.unit) {
              setActiveMenu('inventaris');
              setSelectedCategoryId(unitRes.item.categoryId);
              setScannedItem(null);
              setScannedUnitDetail(unitRes);
              syncUrlParams('inventaris', { unitCode: unitRes.unit.unitCode });
              return;
            }
          } catch (unitErr) {
            if (type === 'unit') {
              throw unitErr;
            }
          }
        }

        const itemRes = await fetchInventoryItemByCode(code);
        if (itemRes.item) {
          setActiveMenu('inventaris');
          setSelectedCategoryId(itemRes.item.categoryId);
          setScannedUnitDetail(null);
          setScannedItem(itemRes.item);
          syncUrlParams('inventaris', { itemCode: itemRes.item.kodeBarang });
        }
      } catch (err) {
        showToast(err.message, 'error');
      }
    },
    [showToast, syncUrlParams]
  );

  useEffect(() => {
    refreshAll()
      .then(() => {
        if (initialUrl.unitCode) {
          return openScannedTarget({ type: 'unit', code: initialUrl.unitCode });
        }
        if (initialUrl.itemCode) {
          return openScannedTarget({ type: 'item', code: initialUrl.itemCode });
        }
      })
      .catch((err) => showToast(err.message, 'error'))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const next = getInitialUrlState();
      setActiveMenu(next.menu);
      if (next.unitCode) {
        openScannedTarget({ type: 'unit', code: next.unitCode });
      } else if (next.itemCode) {
        openScannedTarget({ type: 'item', code: next.itemCode });
      } else {
        setScannedItem(null);
        setScannedUnitDetail(null);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [openScannedTarget]);

  function handleNavigateMenu(menuId) {
    setActiveMenu(menuId);
    setSidebarOpen(false);
    setScannedItem(null);
    setScannedUnitDetail(null);
    syncUrlParams(menuId);
  }

  const todayDisplay = new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  // Employee & Attendance handlers
  async function handleSaveEmployee(payload, originalKey) {
    try {
      if (originalKey) {
        await updateEmployee(originalKey, payload);
        showToast(`Data karyawan ${payload.namaKaryawan} berhasil diperbarui.`, 'success');
      } else {
        await createEmployee(payload);
        showToast(`Karyawan ${payload.namaKaryawan} berhasil ditambahkan.`, 'success');
      }
      setEmployeeModalOpen(false);
      setEditingEmployee(null);
      await refreshAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handleSaveAttendance(payload, editId) {
    try {
      if (editId) {
        await updateAttendance(editId, payload);
        showToast('Data absensi berhasil diperbarui.', 'success');
      } else {
        await createAttendance(payload);
        showToast('Absensi berhasil disimpan.', 'success');
      }
      setPreselectedEmpKey('');
      await refreshAll();
      return true;
    } catch (err) {
      showToast(err.message, 'error');
      return false;
    }
  }

  // Profile handler
  async function handleSaveProfile(payload) {
    try {
      const res = await updateProfile(payload);
      setProfile(res.profile);
      showToast('Profile berhasil diperbarui.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // Inventory handlers
  async function handleCreateCategory(payload) {
    try {
      await createInventoryCategory(payload);
      showToast(`Jenis item "${payload.nama}" berhasil ditambahkan.`, 'success');
      await refreshAll();
      return true;
    } catch (err) {
      showToast(err.message, 'error');
      return false;
    }
  }

  async function handleDeleteCategory(id) {
    try {
      await deleteInventoryCategory(id);
      if (selectedCategoryId === id) {
        setSelectedCategoryId('');
      }
      showToast('Jenis item berhasil dihapus.', 'success');
      await refreshAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handleSaveInventoryItem(payload, originalCode) {
    try {
      if (originalCode) {
        await updateInventoryItem(originalCode, payload);
        showToast(`Barang ${payload.namaBarang} berhasil diperbarui.`, 'success');
      } else {
        const res = await createInventoryItem(payload);
        showToast(`Barang baru (${res.item.kodeBarang}) berhasil ditambahkan.`, 'success');
      }
      await refreshAll();
      return true;
    } catch (err) {
      showToast(err.message, 'error');
      return false;
    }
  }

  async function handleRestockInventoryItem(kodeBarang, payload) {
    try {
      const res = await restockInventoryItem(kodeBarang, payload);
      showToast(
        `Stok ${res.item.namaBarang} bertambah menjadi ${res.item.stok} ${res.item.satuan}.`,
        'success'
      );
      await refreshAll();
      return true;
    } catch (err) {
      showToast(err.message, 'error');
      return false;
    }
  }

  async function handleSaveUnitDetail(unitCode, payload) {
    try {
      const updated = await updateInventoryUnit(unitCode, payload);
      setScannedUnitDetail(updated);
      showToast(`Detail unit ${unitCode} berhasil diperbarui.`, 'success');
      await refreshAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handleEmployeeLogin(payload) {
    try {
      const res = await loginEmployee(payload);
      if (res.office) setOfficeConfig(res.office);
      showToast(`Selamat datang, ${res.employee.namaKaryawan}!`, 'success');
      return res;
    } catch (err) {
      showToast(err.message, 'error');
      return null;
    }
  }

  async function handleSubmitSelfieAttendance(payload) {
    try {
      await submitSelfieAttendance(payload);
      showToast('Absensi wajah dan jarak ke kantor berhasil dicatat.', 'success');
      await refreshAll();
      return true;
    } catch (err) {
      showToast(err.message, 'error');
      return false;
    }
  }

  async function handleUpdateOfficeConfig(payload) {
    try {
      const res = await updateOfficeConfig(payload);
      setOfficeConfig(res.office);
      showToast('Titik koordinat kantor pusat berhasil diperbarui.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    try {
      if (deleteTarget.type === 'employee') {
        await deleteEmployee(deleteTarget.item.nomorKaryawan);
        showToast(`Data karyawan ${deleteTarget.item.nomorKaryawan} berhasil dihapus.`, 'success');
      } else if (deleteTarget.type === 'attendance') {
        await deleteAttendance(deleteTarget.item.id);
        showToast('Catatan absensi berhasil dihapus.', 'success');
      } else if (deleteTarget.type === 'inventoryItem') {
        await deleteInventoryItem(deleteTarget.item.kodeBarang);
        showToast(`Barang ${deleteTarget.item.kodeBarang} berhasil dihapus.`, 'success');
      }
      setDeleteTarget(null);
      await refreshAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function handleQuickAttendance(nomorKaryawan) {
    setPreselectedEmpKey(nomorKaryawan);
    setDashboardTab('attendance');
  }

  const currentMenuMeta = MENU_ITEMS.find((m) => m.id === activeMenu) || MENU_ITEMS[0];

  return (
    <div className="layout-root">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="sidebar-overlay"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar */}
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`} aria-label="Sidebar Menu">
        <div className="sidebar-brand">
          <div className="brand-icon" aria-hidden="true">
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <polyline points="16 11 18 13 22 9" />
            </svg>
          </div>
          <div>
            <h1>Absensi CBD</h1>
            <p className="subtitle">Portal HR &amp; Aset</p>
          </div>
        </div>

        <nav className="sidebar-nav">
          <span className="sidebar-section-label">MENU UTAMA</span>
          {MENU_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`sidebar-link ${activeMenu === item.id ? 'active' : ''}`}
              onClick={() => handleNavigateMenu(item.id)}
            >
              <span className="sidebar-link-icon">
                <MenuIcon id={item.id} />
              </span>
              <span className="sidebar-link-text">
                <strong>{item.label}</strong>
                <small>{item.desc}</small>
              </span>
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <button
            type="button"
            className="sidebar-profile-chip"
            onClick={() => handleNavigateMenu('profile')}
          >
            <div className="chip-avatar">
              {(profile?.namaLengkap || 'AD').slice(0, 2).toUpperCase()}
            </div>
            <div className="chip-info">
              <strong>{profile?.namaLengkap || 'Admin CBD'}</strong>
              <small>{profile?.jabatan || 'Administrator'}</small>
            </div>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="main-area">
        <header className="topbar">
          <div className="topbar-inner">
            <div className="topbar-left">
              <button
                type="button"
                className="mobile-menu-btn"
                onClick={() => setSidebarOpen(true)}
                aria-label="Buka Menu"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="3" y1="6" x2="21" y2="6" />
                  <line x1="3" y1="12" x2="21" y2="12" />
                  <line x1="3" y1="18" x2="21" y2="18" />
                </svg>
              </button>
              <div>
                <h2 className="page-title">{currentMenuMeta.label}</h2>
                <p className="subtitle">{currentMenuMeta.desc}</p>
              </div>
            </div>

            <div className="topbar-right">
              {activeMenu === 'dashboard' && (
                <nav className="tab-nav" aria-label="Submenu Dashboard">
                  <button
                    type="button"
                    className={`tab-btn ${dashboardTab === 'employees' ? 'active' : ''}`}
                    onClick={() => setDashboardTab('employees')}
                  >
                    Data Karyawan
                  </button>
                  <button
                    type="button"
                    className={`tab-btn ${dashboardTab === 'attendance' ? 'active' : ''}`}
                    onClick={() => setDashboardTab('attendance')}
                  >
                    Input Absensi
                  </button>
                </nav>
              )}
              <span className="date-pill">{todayDisplay}</span>
            </div>
          </div>
        </header>

        <main className="container">
          {activeMenu === 'dashboard' && (
            <>
              <StatsGrid employees={employees} attendance={attendance} />

              {dashboardTab === 'employees' ? (
                <EmployeeSection
                  employees={employees}
                  loading={loading}
                  onAddClick={() => {
                    setEditingEmployee(null);
                    setEmployeeModalOpen(true);
                  }}
                  onEditClick={(emp) => {
                    setEditingEmployee(emp);
                    setEmployeeModalOpen(true);
                  }}
                  onDeleteClick={(emp) => setDeleteTarget({ type: 'employee', item: emp })}
                  onQuickAttendance={handleQuickAttendance}
                  onNotify={showToast}
                />
              ) : (
                <AttendanceSection
                  employees={employees}
                  attendance={attendance}
                  preselectedEmployeeKey={preselectedEmpKey}
                  onSaveAttendance={handleSaveAttendance}
                  onDeleteAttendance={(rec) => setDeleteTarget({ type: 'attendance', item: rec })}
                />
              )}
            </>
          )}

          {activeMenu === 'profile' && (
            <ProfileSection
              profile={profile}
              employeesCount={employees.length}
              inventoryCount={inventoryItems.length}
              onSaveProfile={handleSaveProfile}
            />
          )}

          {activeMenu === 'inventaris' && (
            <InventorySection
              categories={inventoryCategories}
              items={inventoryItems}
              selectedCategoryId={selectedCategoryId}
              onSelectCategory={setSelectedCategoryId}
              scannedItem={scannedItem}
              onClearScannedItem={() => {
                setScannedItem(null);
                syncUrlParams('inventaris');
              }}
              scannedUnitDetail={scannedUnitDetail}
              onClearScannedUnit={() => {
                setScannedUnitDetail(null);
                syncUrlParams('inventaris');
              }}
              onSaveUnitDetail={handleSaveUnitDetail}
              onScanTarget={openScannedTarget}
              onCreateCategory={handleCreateCategory}
              onDeleteCategory={handleDeleteCategory}
              onSaveItem={handleSaveInventoryItem}
              onRestockItem={handleRestockInventoryItem}
              onDeleteItem={(item) => setDeleteTarget({ type: 'inventoryItem', item })}
              onNotify={showToast}
            />
          )}

          {activeMenu === 'absensi-gps' && (
            <SelfieAttendanceSection
              officeConfig={officeConfig}
              attendance={attendance}
              onLoginEmployee={handleEmployeeLogin}
              onSubmitSelfie={handleSubmitSelfieAttendance}
              onUpdateOfficeConfig={handleUpdateOfficeConfig}
              onNotify={showToast}
            />
          )}
        </main>
      </div>

      <EmployeeModal
        isOpen={employeeModalOpen}
        initialEmployee={editingEmployee}
        onClose={() => {
          setEmployeeModalOpen(false);
          setEditingEmployee(null);
        }}
        onSubmit={handleSaveEmployee}
      />

      <DeleteConfirmModal
        target={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />

      <div className="toast-container" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.type}`}>
            {t.message}
          </div>
        ))}
      </div>
    </div>
  );
}
