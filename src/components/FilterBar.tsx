import React from 'react';
import { useAppDispatch, useAppSelector } from '../store';
import { setGasVolume, resetFilters } from '../store/slices/filterSlice';
import { fetchChemicalSamples } from '../store/slices/samplesSlice';

export const FilterBar: React.FC = () => {
  const dispatch = useAppDispatch();
  const filters = useAppSelector((state) => state.filters);
  const isMockFallback = useAppSelector((state) => state.samples.isMockFallback);

  const handleApplyServerFilter = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    dispatch(fetchChemicalSamples(filters.gasVolumeMin));
  };

  const handleReset = () => {
    dispatch(resetFilters());
    dispatch(fetchChemicalSamples(undefined));
  };

  return (
    <form className="search-bar" onSubmit={handleApplyServerFilter}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
        <label id="gas_volume_label" htmlFor="gas_volume" style={{ fontSize: '14px', fontWeight: 600 }}>
          Объем газа (мл из 1 кг): {filters.gasVolumeMin ? `${filters.gasVolumeMin} мл` : 'не задан'}
        </label>
        {isMockFallback && (
          <span style={{ fontSize: '11px', color: 'var(--hover-border)', fontWeight: 600, background: '#fff0f0', padding: '2px 6px', borderRadius: '4px' }}>
            Mock-режим
          </span>
        )}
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
