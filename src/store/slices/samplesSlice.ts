import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import axios from 'axios';
import type { Sample, PaginatedSamplesResult } from '../../types/sample';
import { MockStore } from '../../mock/mockStore';
import { isGitHubPagesHost } from '../../utils/mediaUrl';
import { ApiSamplesService } from '../../generated/services/ApiSamplesService';
import type { PublishSampleDto } from '../../generated/models/PublishSampleDto';
import type { SampleResponseDto } from '../../generated/models/SampleResponseDto';
import { OpenAPI } from '../../generated/core/OpenAPI';

// Включаем передачу cookies во всех запросах сгенерированного клиента OpenAPI/Axios
OpenAPI.WITH_CREDENTIALS = true;

export interface FetchSamplesParams {
  gasVolume?: number;
  search?: string;
  page?: number;
  limit?: number;
}

export interface SamplesState {
  items: Sample[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  feedSample: Sample | null;
  feedInitialized: boolean;
  selectedSample: Sample | null;
  activeDraft: Sample | null;
  isLoading: boolean;
  blockingLoading: boolean;
  error: string | null;
  fallbackCatalogQuery: FetchSamplesParams | null;
}

const initialState: SamplesState = {
  items: [],
  total: 0,
  page: 1,
  limit: 12,
  totalPages: 1,
  feedSample: null,
  feedInitialized: false,
  selectedSample: null,
  activeDraft: null,
  isLoading: false,
  blockingLoading: false,
  error: null,
  fallbackCatalogQuery: null,
};

// ─── THUNKS: Асинхронные действия с поддержкой бэкенда и mock-режима для GitHub Pages ─────────

/**
 * 1. Загрузка каталога опубликованных химических образцов
 */
export const fetchChemicalSamples = createAsyncThunk(
  'samples/fetchChemicalSamples',
  async (params?: FetchSamplesParams) => {
    const queryParams = params || {};
    if (isGitHubPagesHost()) {
      return { ...MockStore.getSamples(queryParams), isFallback: false };
    }

    try {
      const volParam =
        queryParams.gasVolume && queryParams.gasVolume > 0
          ? queryParams.gasVolume
          : undefined;
      const res = await axios.get<PaginatedSamplesResult>('/api/samples', {
        params: {
          gas_volume: volParam,
          search: queryParams.search?.trim() || undefined,
          page: queryParams.page || 1,
          limit: queryParams.limit || 12,
        },
        withCredentials: true,
      });
      return {
        ...res.data,
        items: res.data.items.map((item) => ({
          ...item,
          isDraft: item.status === 'draft',
        })),
        isFallback: false,
      };
    } catch (err) {
      console.warn('Сервер недоступен. Переключение на локальные mock-данные:', err);
      return { ...MockStore.getSamples(queryParams), isFallback: true };
    }
  }
);

export const fetchChemicalFeedSample = createAsyncThunk(
  'samples/fetchChemicalFeedSample',
  async (params?: { id?: number; next?: boolean; force?: boolean }) => {
    if (isGitHubPagesHost()) {
      return MockStore.getFeedSample(params?.id, params?.next);
    }

    try {
      const res = await axios.get<SampleResponseDto>('/api/samples/feed', {
        params: {
          id: params?.id,
          next: params?.next ? 'true' : undefined,
        },
        withCredentials: true,
      });
      return res.data as Sample;
    } catch (err) {
      console.warn('Сервис ленты недоступен. Переключение на локальный mock-поток:', err);
      return MockStore.getFeedSample(params?.id, params?.next);
    }
  },
  {
    condition: (params, { getState }) => {
      if (params?.next || params?.id || params?.force) return true;
      const state = getState() as { samples: SamplesState };
      return !state.samples.feedInitialized;
    },
  }
);

/**
 * 3. Детальный просмотр опубликованного образца по ID
 */
export const fetchChemicalSampleById = createAsyncThunk(
  'samples/fetchChemicalSampleById',
  async (id: number) => {
    if (isGitHubPagesHost()) {
      return MockStore.getSampleById(id);
    }

    try {
      const data = await ApiSamplesService.apiSamplesControllerGetOne(id);
      return data as Sample;
    } catch (err) {
      return MockStore.getSampleById(id);
    }
  }
);

/**
 * 4. Создание нового черновика услуги
 */
export const createChemicalSampleDraft = createAsyncThunk(
  'samples/createChemicalSampleDraft',
  async (
    payload: { title: string; imageFile: File; videoFile: File }
  ) => {
    if (isGitHubPagesHost()) {
      // Имитация создания черновика в mock-хранилище
      return MockStore.createDraft(payload.title, payload.imageFile, payload.videoFile);
    }

    try {
      const formData = new FormData();
      formData.append('title', payload.title);
      formData.append('image', payload.imageFile);
      formData.append('video', payload.videoFile);

      const res = await axios.post<SampleResponseDto>('/api/samples', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        withCredentials: true,
      });
      return res.data as Sample;
    } catch (err: any) {
      // Fallback на mock при сбое сети
      console.warn('Сервер создания недоступен, сохраняем локально:', err);
      return MockStore.createDraft(payload.title, payload.imageFile, payload.videoFile);
    }
  }
);

/**
 * 5. Публикация черновика создателя
 */
export const publishChemicalSample = createAsyncThunk(
  'samples/publishChemicalSample',
  async (payload: PublishSampleDto) => {
    if (isGitHubPagesHost()) {
      return MockStore.publishSample(payload as any);
    }

    try {
      const res = await ApiSamplesService.apiSamplesControllerPublish(payload);
      return res as Sample;
    } catch (err: any) {
      console.warn('Сервер публикации недоступен, публикуем локально:', err);
      return MockStore.publishSample(payload as any);
    }
  }
);

/**
 * 6. Логическое удаление услуги создателя
 */
export const deleteChemicalSample = createAsyncThunk(
  'samples/deleteChemicalSample',
  async (id: number) => {
    if (isGitHubPagesHost()) {
      MockStore.deleteSample(id);
      return { id, message: 'Образец удален в mock-режиме' };
    }

    try {
      const res = await ApiSamplesService.apiSamplesControllerRemove(id);
      return { id, message: res.message };
    } catch (err: any) {
      console.warn('Сервер удаления недоступен, удаляем локально:', err);
      MockStore.deleteSample(id);
      return { id, message: 'Образец удален локально' };
    }
  }
);

/**
 * 7. Выставление / снятие отметки "Нравится"
 */
export const toggleChemicalSampleLike = createAsyncThunk(
  'samples/toggleChemicalSampleLike',
  async ({ id, value }: { id: number; value: number }) => {
    if (isGitHubPagesHost()) {
      return MockStore.toggleLike(id, value);
    }

    try {
      const res = await ApiSamplesService.apiSamplesControllerLike(id, { value });
      return {
        id,
        value,
        liked: res.liked,
      };
    } catch (err: any) {
      console.warn('Сервер лайков недоступен, обновляем локально:', err);
      return MockStore.toggleLike(id, value);
    }
  }
);

export const samplesSlice = createSlice({
  name: 'samples',
  initialState,
  reducers: {
    setSelectedSample: (state, action: PayloadAction<Sample | null>) => {
      state.selectedSample = action.payload;
    },
    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    // ─── fetchChemicalSamples ───
    builder.addCase(fetchChemicalSamples.pending, (state) => {
      state.isLoading = true;
      state.blockingLoading = true;
      state.error = null;
    });
    builder.addCase(fetchChemicalSamples.fulfilled, (state, action) => {
      state.isLoading = false;
      state.blockingLoading = false;
      state.items = action.payload.items;
      state.total = action.payload.total;
      state.page = action.payload.page;
      state.limit = action.payload.limit;
      state.totalPages = action.payload.totalPages;
      if (!state.selectedSample || (state.fallbackCatalogQuery && !action.payload.isFallback)) {
        state.selectedSample = action.payload.items[0] ?? null;
      }
      state.fallbackCatalogQuery = action.payload.isFallback ? action.meta.arg ?? {} : null;
    });
    builder.addCase(fetchChemicalSamples.rejected, (state, action) => {
      state.isLoading = false;
      state.blockingLoading = false;
      state.error = action.error.message || 'Ошибка загрузки каталога химических образцов';
    });

    // ─── fetchChemicalFeedSample ───
    builder.addCase(fetchChemicalFeedSample.pending, (state) => {
      state.isLoading = true;
      state.feedInitialized = true;
    });
    builder.addCase(fetchChemicalFeedSample.fulfilled, (state, action) => {
      state.isLoading = false;
      state.feedSample = action.payload;
    });
    builder.addCase(fetchChemicalFeedSample.rejected, (state, action) => {
      state.isLoading = false;
      state.error = action.error.message || 'Ошибка загрузки образца ленты';
    });

    // ─── fetchChemicalSampleById ───
    builder.addCase(fetchChemicalSampleById.fulfilled, (state, action) => {
      state.selectedSample = action.payload;
    });

    // ─── createChemicalSampleDraft ───
    builder.addCase(createChemicalSampleDraft.pending, (state) => {
      state.blockingLoading = true;
      state.error = null;
    });
    builder.addCase(createChemicalSampleDraft.fulfilled, (state, action) => {
      state.blockingLoading = false;
      state.activeDraft = action.payload;
    });
    builder.addCase(createChemicalSampleDraft.rejected, (state, action) => {
      state.blockingLoading = false;
      state.error = (action.payload as string) || 'Ошибка создания черновика';
    });

    // ─── publishChemicalSample ───
    builder.addCase(publishChemicalSample.pending, (state) => {
      state.blockingLoading = true;
      state.error = null;
    });
    builder.addCase(publishChemicalSample.fulfilled, (state, action) => {
      state.blockingLoading = false;
      const published = action.payload;
      const idx = state.items.findIndex((s) => s.id === published.id);
      if (idx !== -1) {
        state.items[idx] = published;
      } else {
        state.items.unshift(published);
      }
      state.activeDraft = null;
    });
    builder.addCase(publishChemicalSample.rejected, (state, action) => {
      state.blockingLoading = false;
      state.error = (action.payload as string) || 'Ошибка публикации образца';
    });

    // ─── deleteChemicalSample ───
    builder.addCase(deleteChemicalSample.fulfilled, (state, action) => {
      const removedId = action.payload.id;
      state.items = state.items.filter((s) => s.id !== removedId);
      if (state.selectedSample?.id === removedId) {
        state.selectedSample = state.items[0] || null;
      }
      if (state.feedSample?.id === removedId) {
        state.feedSample = state.items[0] || null;
      }
    });

    // ─── toggleChemicalSampleLike ───
    builder.addCase(toggleChemicalSampleLike.fulfilled, (state, action) => {
      const { id, liked } = action.payload;
      const updateLike = (sample: Sample) => {
        if (sample.id === id) {
          const delta = liked ? 1 : -1;
          sample.likes = Math.max(0, (sample.likes ?? 0) + delta);
          sample.is_liked = liked ? 1 : 0;
        }
      };

      state.items.forEach(updateLike);
      if (state.feedSample) updateLike(state.feedSample);
      if (state.selectedSample) updateLike(state.selectedSample);
    });
  },
});

export const { setSelectedSample, clearError } = samplesSlice.actions;
export default samplesSlice.reducer;
