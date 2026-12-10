import React, { useMemo, useState } from 'react';
import {
  CategoryModal,
  ItemDetailModal,
  ItemFormModal,
  RestockModal,
  ScanQRModal,
  UnitDetailModal,
} from './InventoryModals';
import { InventoryQRModal, QrThumbnail, buildUnitScanUrl } from './InventoryQRModal';

export default function InventorySection({
  categories,
  items,
  selectedCategoryId,
  onSelectCategory,
  scannedItem,
  onClearScannedItem,
  scannedUnitDetail,
  onClearScannedUnit,
  onSaveUnitDetail,
  onScanTarget,
  onCreateCategory,
  onDeleteCategory,
  onSaveItem,
  onRestockItem,
  onDeleteItem,
  onNotify,
}) {
  const [search, setSearch] = useState('');
  const [conditionFilter, setConditionFilter] = useState('');

  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [restockModalOpen, setRestockModalOpen] = useState(false);
  const [restockTargetItem, setRestockTargetItem] = useState(null);
  const [qrModalItem, setQrModalItem] = useState(null);
  const [scanModalOpen, setScanModalOpen] = useState(false);

  const categoryMap = useMemo(() => {
    return new Map(categories.map((c) => [c.id, c.nama]));
  }, [categories]);

  const categoryStats = useMemo(() => {
    const counts = new Map();
    for (const c of categories) {
      counts.set(c.id, { itemCount: 0, totalStock: 0 });
    }
    for (const item of items) {
      const entry = counts.get(item.categoryId) || { itemCount: 0, totalStock: 0 };
      entry.itemCount += 1;
      entry.totalStock += Number(item.stok || 0);
      counts.set(item.categoryId, entry);
    }
    return counts;
  }, [categories, items]);

  const totalUnits = useMemo(
    () => items.reduce((sum, i) => sum + Number(i.stok || 0), 0),
    [items]
  );

  const issueCount = useMemo(
    () => items.filter((i) => i.kondisi !== 'Baik').length,
    [items]
  );

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();
    return items.filter((item) => {
      if (selectedCategoryId && item.categoryId !== selectedCategoryId) return false;
      if (conditionFilter && item.kondisi !== conditionFilter) return false;
      if (!query) return true;
      return (
        item.kodeBarang.toLowerCase().includes(query) ||
        item.namaBarang.toLowerCase().includes(query) ||
        (item.lokasi || '').toLowerCase().includes(query) ||
        (item.penanggungJawab || '').toLowerCase().includes(query)
      );
    });
  }, [items, selectedCategoryId, conditionFilter, search]);

  return (
    <div className="inventory-view">
      {/* KPI Cards */}
      <section className="stats-grid" aria-label="Ringkasan Inventaris">
        <article className="stat-card">
          <div className="stat-label">Jenis Item</div>
          <div className="stat-value">{categories.length}</div>
          <div className="stat-sub">Kategori pengelompokan barang</div>
        </article>
        <article className="stat-card">
          <div className="stat-label">Total Macam Barang</div>
          <div className="stat-value">{items.length}</div>
          <div className="stat-sub">Masing-masing memiliki QR unik</div>
        </article>
        <article className="stat-card">
          <div className="stat-label">Total Stok Keseluruhan</div>
          <div className="stat-value">{totalUnits}</div>
          <div className="stat-sub">Akumulasi seluruh unit &amp; satuan</div>
        </article>
        <article className="stat-card">
          <div className="stat-label">Perlu Perhatian</div>
          <div className="stat-value">{issueCount}</div>
          <div className="stat-sub">Perlu perbaikan / rusak</div>
        </article>
      </section>

      {/* Jenis Item (Categories) */}
      <section className="panel-card" style={{ marginBottom: 20 }}>
        <div className="panel-header">
          <div>
            <h2>Jenis Item</h2>
            <p className="panel-desc">
              Pilih jenis item untuk melihat seluruh barang di dalamnya (1 jenis memuat banyak barang).
            </p>
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setCategoryModalOpen(true)}
          >
            + Tambah Jenis Item
          </button>
        </div>

        <div className="category-grid">
          <button
            type="button"
            className={`category-card ${selectedCategoryId === '' ? 'active' : ''}`}
            onClick={() => onSelectCategory('')}
          >
            <div className="category-card-top">
              <strong>Semua Jenis Item</strong>
              <span className="key-pill">{items.length} Barang</span>
            </div>
            <p className="category-desc">Tampilkan seluruh barang dari semua kategori.</p>
          </button>

          {categories.map((cat) => {
            const stat = categoryStats.get(cat.id) || { itemCount: 0, totalStock: 0 };
            const active = selectedCategoryId === cat.id;
            return (
              <div
                key={cat.id}
                className={`category-card ${active ? 'active' : ''}`}
                role="button"
                tabIndex={0}
                onClick={() => onSelectCategory(cat.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectCategory(cat.id);
                  }
                }}
              >
                <div className="category-card-top">
                  <strong>{cat.nama}</strong>
                  <span className="key-pill">{stat.itemCount} Barang</span>
                </div>
                <p className="category-desc">
                  {cat.deskripsi || 'Kategori barang inventaris.'}
                </p>
                <div className="category-card-foot">
                  <span>Total stok: {stat.totalStock}</span>
                  {stat.itemCount === 0 && (
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-danger"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteCategory(cat.id);
                      }}
                    >
                      Hapus
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Daftar Barang */}
      <section className="panel-card">
        <div className="panel-header">
          <div>
            <h2>
              Daftar Barang{' '}
              {selectedCategoryId ? `— ${categoryMap.get(selectedCategoryId) || ''}` : ''}
            </h2>
            <p className="panel-desc">
              Input barang baru atau tambah stok barang yang sudah ada. Klik QR untuk memindai/mengunduh.
            </p>
          </div>
          <div className="header-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setScanModalOpen(true)}
            >
              Scan / Cari QR
            </button>
            <button
              type="button"
              className="btn btn-outline-primary"
              disabled={items.length === 0}
              onClick={() => {
                setRestockTargetItem(null);
                setRestockModalOpen(true);
              }}
            >
              + Tambah Barang Sudah Ada
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setEditingItem(null);
                setItemModalOpen(true);
              }}
            >
              + Input Barang Baru
            </button>
          </div>
        </div>

        <div className="toolbar">
          <div className="search-box">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari Kode QR, Nama Barang, Lokasi, atau PIC..."
              aria-label="Cari barang inventaris"
            />
          </div>

          <div className="filter-group">
            <select
              value={conditionFilter}
              onChange={(e) => setConditionFilter(e.target.value)}
              aria-label="Filter Kondisi"
            >
              <option value="">Semua Kondisi</option>
              <option value="Baik">Baik</option>
              <option value="Perlu Perbaikan">Perlu Perbaikan</option>
              <option value="Rusak">Rusak</option>
            </select>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th className="text-center">QR Unik</th>
                <th>Kode Barang</th>
                <th>Nama Barang</th>
                <th>Jenis Item</th>
                <th className="text-center">Stok</th>
                <th className="text-center">Kondisi</th>
                <th>Lokasi &amp; PIC</th>
                <th className="text-center">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="empty-cell">
                    Belum ada barang pada kategori/filter ini.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const unitCount = item.units?.length ?? item.stok;
                  const previewValue =
                    item.units && item.units.length > 0
                      ? buildUnitScanUrl(item.units[0].unitCode)
                      : buildUnitScanUrl(item.kodeBarang);

                  return (
                    <tr key={item.kodeBarang}>
                      <td className="text-center">
                        <div className="qr-cell-stack">
                          <QrThumbnail
                            value={previewValue}
                            label={item.kodeBarang}
                            size={38}
                            onClick={() => setQrModalItem(item)}
                          />
                          <button
                            type="button"
                            className="qr-count-link"
                            onClick={() => setQrModalItem(item)}
                          >
                            {unitCount} QR Unik
                          </button>
                        </div>
                      </td>
                    <td>
                      <span className="key-pill">{item.kodeBarang}</span>
                    </td>
                    <td>
                      <div className="emp-name">{item.namaBarang}</div>
                      {item.keterangan && <small className="field-hint">{item.keterangan}</small>}
                    </td>
                    <td>
                      <span className="division-pill">
                        {categoryMap.get(item.categoryId) || item.categoryId}
                      </span>
                    </td>
                    <td className="text-center">
                      <strong>{item.stok}</strong> {item.satuan}
                    </td>
                    <td className="text-center">
                      <span className={`cond-badge cond-${item.kondisi.replace(/\s+/g, '-')}`}>
                        {item.kondisi}
                      </span>
                    </td>
                    <td>
                      <div>{item.lokasi || '-'}</div>
                      {item.penanggungJawab && (
                        <small className="field-hint">PIC: {item.penanggungJawab}</small>
                      )}
                    </td>
                    <td className="text-center">
                      <div className="action-group">
                        <button
                          type="button"
                          className="btn btn-sm btn-secondary"
                          onClick={() => {
                            setRestockTargetItem(item);
                            setRestockModalOpen(true);
                          }}
                        >
                          + Stok
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-primary"
                          onClick={() => {
                            setEditingItem(item);
                            setItemModalOpen(true);
                          }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger"
                          onClick={() => onDeleteItem(item)}
                        >
                          Hapus
                        </button>
                      </div>
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <CategoryModal
        isOpen={categoryModalOpen}
        onClose={() => setCategoryModalOpen(false)}
        onSubmit={async (payload) => {
          const ok = await onCreateCategory(payload);
          if (ok) setCategoryModalOpen(false);
        }}
      />

      <ItemFormModal
        isOpen={itemModalOpen}
        categories={categories}
        defaultCategoryId={selectedCategoryId}
        initialItem={editingItem}
        onClose={() => {
          setItemModalOpen(false);
          setEditingItem(null);
        }}
        onSubmit={async (payload, originalCode) => {
          const ok = await onSaveItem(payload, originalCode);
          if (ok) {
            setItemModalOpen(false);
            setEditingItem(null);
          }
        }}
      />

      <RestockModal
        isOpen={restockModalOpen}
        items={items}
        initialItem={restockTargetItem}
        onClose={() => {
          setRestockModalOpen(false);
          setRestockTargetItem(null);
        }}
        onSubmit={async (kodeBarang, payload) => {
          const ok = await onRestockItem(kodeBarang, payload);
          if (ok) {
            setRestockModalOpen(false);
            setRestockTargetItem(null);
          }
        }}
      />

      <InventoryQRModal
        item={qrModalItem}
        categoryName={qrModalItem ? categoryMap.get(qrModalItem.categoryId) || '-' : ''}
        onClose={() => setQrModalItem(null)}
        onNotify={onNotify}
        onSimulateUnitScan={(unitCode) => {
          setQrModalItem(null);
          onScanTarget({ type: 'unit', code: unitCode });
        }}
      />

      <ScanQRModal
        isOpen={scanModalOpen}
        onClose={() => setScanModalOpen(false)}
        onResolveTarget={(target) => {
          setScanModalOpen(false);
          onScanTarget(target);
        }}
      />

      <UnitDetailModal
        unitDetail={scannedUnitDetail}
        onClose={onClearScannedUnit}
        onSaveUnit={onSaveUnitDetail}
        onShowAllItemQRs={(item) => {
          onClearScannedUnit();
          setQrModalItem(item);
        }}
      />

      <ItemDetailModal
        item={scannedItem}
        categoryName={scannedItem ? categoryMap.get(scannedItem.categoryId) || '-' : ''}
        onClose={onClearScannedItem}
        onShowQR={(item) => {
          onClearScannedItem();
          setQrModalItem(item);
        }}
        onEdit={(item) => {
          onClearScannedItem();
          setEditingItem(item);
          setItemModalOpen(true);
        }}
        onRestock={(item) => {
          onClearScannedItem();
          setRestockTargetItem(item);
          setRestockModalOpen(true);
        }}
      />
    </div>
  );
}
