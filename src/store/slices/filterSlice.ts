import { createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';

export interface FilterState {
  searchQuery: string;
  gasVolumeMin: number;
  page: number;
  limit: number;
  sortBy: 'id' | 'title' | 'gas_volume' | 'impurities_percent' | 'likes';
  sortOrder: 'asc' | 'desc';
}

const initialState: FilterState = {
  searchQuery: '',
  gasVolumeMin: 0,
  page: 1,
  limit: 12,
  sortBy: 'id',
  sortOrder: 'asc',
};

export const filterSlice = createSlice({
  name: 'filters',
  initialState,
  reducers: {
    setGasVolume: (state, action: PayloadAction<number>) => {
      state.gasVolumeMin = action.payload;
      state.page = 1;
    },
    setSearchQuery: (state, action: PayloadAction<string>) => {
      state.searchQuery = action.payload;
      state.page = 1;
    },
    setPage: (state, action: PayloadAction<number>) => {
      state.page = Math.max(1, action.payload);
    },
    setLimit: (state, action: PayloadAction<number>) => {
      state.limit = Math.min(Math.max(1, action.payload), 50);
      state.page = 1;
    },
    setSortBy: (
      state,
      action: PayloadAction<'id' | 'title' | 'gas_volume' | 'impurities_percent' | 'likes'>
    ) => {
      state.sortBy = action.payload;
    },
    setSortOrder: (state, action: PayloadAction<'asc' | 'desc'>) => {
      state.sortOrder = action.payload;
    },
    resetFilters: () => {
      // Полный сброс фильтров к исходному состоянию
      return initialState;
    },
  },
});

export const {
  setGasVolume,
  setSearchQuery,
  setPage,
  setLimit,
  setSortBy,
  setSortOrder,
  resetFilters,
} = filterSlice.actions;

export default filterSlice.reducer;
