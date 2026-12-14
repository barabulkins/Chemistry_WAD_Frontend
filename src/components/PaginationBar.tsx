import React from 'react';
import { useAppDispatch, useAppSelector } from '../store';
import { setPage, setLimit } from '../store/slices/filterSlice';
import { fetchChemicalSamples } from '../store/slices/samplesSlice';

export const PaginationBar: React.FC = () => {
  const dispatch = useAppDispatch();
  const filters = useAppSelector((state) => state.filters);
  const { page, limit, total, totalPages } = useAppSelector((state) => state.samples);

  if (total === 0) return null;

  const goToPage = (targetPage: number) => {
    const safe = Math.min(Math.max(1, targetPage), totalPages);
    if (safe === page) return;
    dispatch(setPage(safe));
    dispatch(
      fetchChemicalSamples({
        gasVolume: filters.gasVolumeMin,
        search: filters.searchQuery,
        page: safe,
        limit: filters.limit,
      })
    );
  };

  const handleLimitChange = (newLimit: number) => {
    dispatch(setLimit(newLimit));
    dispatch(
      fetchChemicalSamples({
        gasVolume: filters.gasVolumeMin,
        search: filters.searchQuery,
        page: 1,
        limit: newLimit,
      })
    );
  };

  const pages: Array<number | 'ellipsis'> = [];
  for (let p = 1; p <= totalPages; p++) {
    if (p === 1 || p === totalPages || Math.abs(p - page) <= 1) {
      pages.push(p);
    } else if (pages[pages.length - 1] !== 'ellipsis') {
      pages.push('ellipsis');
    }
  }

  const from = (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);

  return (
    <div className="pagination-bar">
      <div className="pagination-summary">
        Показано {from.toLocaleString('ru-RU')}–{to.toLocaleString('ru-RU')} из{' '}
        <strong>{total.toLocaleString('ru-RU')}</strong> · Стр. {page} / {totalPages.toLocaleString('ru-RU')}
      </div>

      <div className="pagination-controls">
        <button type="button" className="page-btn" disabled={page <= 1} onClick={() => goToPage(1)}>«</button>
        <button type="button" className="page-btn" disabled={page <= 1} onClick={() => goToPage(page - 1)}>‹</button>
        {pages.map((item, idx) =>
          item === 'ellipsis' ? (
            <span key={`el-${idx}`} className="page-ellipsis">…</span>
          ) : (
            <button
              key={item}
              type="button"
              className={`page-btn ${item === page ? 'active' : ''}`}
              onClick={() => goToPage(item)}
            >
              {item.toLocaleString('ru-RU')}
            </button>
          )
        )}
        <button type="button" className="page-btn" disabled={page >= totalPages} onClick={() => goToPage(page + 1)}>›</button>
        <button type="button" className="page-btn" disabled={page >= totalPages} onClick={() => goToPage(totalPages)}>»</button>
        <select
          className="page-limit-select"
          value={filters.limit}
          onChange={(e) => handleLimitChange(Number(e.target.value))}
          aria-label="Количество карточек на странице"
        >
          <option value={12}>12 / стр.</option>
          <option value={24}>24 / стр.</option>
          <option value={48}>48 / стр.</option>
        </select>
      </div>
    </div>
  );
};
