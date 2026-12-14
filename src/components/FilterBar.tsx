import React from 'react';
import { useAppDispatch, useAppSelector } from '../store';
import {
  setGasVolume,
  setSearchQuery,
  setPage,
  resetFilters,
} from '../store/slices/filterSlice';
import { fetchChemicalSamples } from '../store/slices/samplesSlice';

export const FilterBar: React.FC = () => {
  const dispatch = useAppDispatch();
  const filters = useAppSelector((state) => state.filters);

  const handleApplyServerFilter = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    dispatch(setPage(1));
    dispatch(
      fetchChemicalSamples({
        gasVolume: filters.gasVolumeMin,
        search: filters.searchQuery,
        page: 1,
        limit: filters.limit,
      })
    );
  };

  const handleReset = () => {
    dispatch(resetFilters());
    dispatch(fetchChemicalSamples({ page: 1, limit: filters.limit }));
  };

  return (
    <form className="search-bar" onSubmit={handleApplyServerFilter}>
      <div style={{ marginBottom: '10px' }}>
        <label id="gas_volume_label" htmlFor="gas_volume" style={{ fontSize: '14px', fontWeight: 600 }}>
          Объем газа (мл из 1 кг): {filters.gasVolumeMin ? `${filters.gasVolumeMin} мл` : 'не задан'}
        </label>
      </div>

      <div className="filter-controls-row" style={{ marginBottom: '10px' }}>
        <input
          type="text"
          className="form-control"
          placeholder="Поиск по названию или номеру (например: 12345 или Известняк)"
          value={filters.searchQuery}
          onChange={(e) => dispatch(setSearchQuery(e.target.value))}
          aria-label="Поиск по названию"
        />
      </div>

      <div className="filter-controls-row">
        <input
          type="range"
          name="gas_volume"
          id="gas_volume"
          value={filters.gasVolumeMin ?? 0}
          min="0"
          max="100"
          step="1"
          onChange={(e) => dispatch(setGasVolume(Number(e.target.value)))}
          aria-label="Фильтр по объему газа"
        />
        <div className="filter-btn-group">
          <button type="submit" className="search-btn" title="Применить фильтр">
            Найти
          </button>
          <button
            type="button"
            className="search-btn"
            onClick={handleReset}
            style={{ borderColor: 'var(--border-color)', color: 'var(--text-muted)' }}
            title="Сбросить фильтры"
          >
            Сброс
          </button>
        </div>
      </div>
    </form>
  );
};
