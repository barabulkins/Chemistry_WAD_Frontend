import type { Sample, AuthUser, PaginatedSamplesResult } from '../types/sample';
import { MOCK_SAMPLES } from './mockSamples';

const STORAGE_KEY_SAMPLES = 'chemlab_mock_samples_v1';
const STORAGE_KEY_USER = 'chemlab_mock_user_v1';

function loadStoredSamples(): Sample[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SAMPLES);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (e) {
    console.warn('Ошибка чтения mock-образцов из localStorage:', e);
  }
  return [...MOCK_SAMPLES];
}

function saveStoredSamples(samples: Sample[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_SAMPLES, JSON.stringify(samples));
  } catch (e) {
    console.warn('Ошибка сохранения mock-образцов в localStorage:', e);
  }
}

export const MockStore = {
  getSamples(params?: {
    gasVolume?: number;
    search?: string;
    page?: number;
    limit?: number;
  }): PaginatedSamplesResult {
    let samples = loadStoredSamples().filter((s) => s.status !== 'deleted');
    if (params?.gasVolume !== undefined && params.gasVolume > 0) {
      samples = samples.filter((s) => s.gas_volume === params.gasVolume);
    }
    if (params?.search && params.search.trim() !== '') {
      const q = params.search.trim().toLowerCase();
      samples = samples.filter((s) => s.title.toLowerCase().includes(q));
    }
    const page = Math.max(1, params?.page || 1);
    const limit = Math.min(Math.max(1, params?.limit || 12), 50);
    const total = samples.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const items = samples.slice((safePage - 1) * limit, safePage * limit);
    return {
      items,
      total,
      page: safePage,
      limit,
      totalPages,
    };
  },

  getFeedSample(id?: number, next: boolean = false): Sample | null {
    const published = loadStoredSamples().filter((s) => s.status === 'published');
    if (published.length === 0) return null;

    let idx = 0;
    if (id !== undefined) {
      const foundIdx = published.findIndex((s) => s.id === id);
      if (foundIdx !== -1) idx = foundIdx;
    }

    if (next) {
      idx = (idx + 1) % published.length;
    }

    const chosen = published[idx];
    return chosen
      ? {
          ...chosen,
          feed_position: idx + 1,
          feed_total: published.length,
          feed_batch: 1,
        }
      : null;
  },

  getSampleById(id: number): Sample | null {
    const samples = loadStoredSamples();
    return samples.find((s) => s.id === id) || null;
  },

  createDraft(title: string, imageFile?: File, videoFile?: File): Sample {
    const samples = loadStoredSamples();
    const newId = samples.length > 0 ? Math.max(...samples.map((s) => s.id)) + 1 : 1;

    let imageUrl = '';
    let videoUrl = '';

    if (imageFile) {
      imageUrl = URL.createObjectURL(imageFile);
    }
    if (videoFile) {
      videoUrl = URL.createObjectURL(videoFile);
    }

    const draft: Sample = {
      id: newId,
      title: title.trim(),
      description: 'Черновик химического образца',
      status: 'draft',
      impurities_percent: 0,
      gas_volume: 0,
      likes: 0,
      image_url: imageUrl,
      video_url: videoUrl,
      created_at: new Date().toISOString(),
      formation_date: null,
      creator_id: 1,
      is_creator: 1,
      isDraft: true,
    };

    samples.push(draft);
    saveStoredSamples(samples);
    return draft;
  },

  publishSample(payload: {
    title: string;
    description?: string;
    gas_volume?: number;
    impurities_percent?: number;
  }): Sample {
    const samples = loadStoredSamples();
    const draftIdx = samples.findIndex((s) => s.status === 'draft' && s.title === payload.title);

    let sample: Sample;
    if (draftIdx !== -1) {
      sample = {
        ...samples[draftIdx],
        title: payload.title,
        description: payload.description || samples[draftIdx].description,
        gas_volume: payload.gas_volume ?? samples[draftIdx].gas_volume,
        impurities_percent: payload.impurities_percent ?? samples[draftIdx].impurities_percent,
        status: 'published',
        isDraft: false,
        formation_date: new Date().toISOString(),
      };
      samples[draftIdx] = sample;
    } else {
      const newId = samples.length > 0 ? Math.max(...samples.map((s) => s.id)) + 1 : 1;
      sample = {
        id: newId,
        title: payload.title,
        description: payload.description || '',
        gas_volume: payload.gas_volume ?? 45,
        impurities_percent: payload.impurities_percent ?? 10.0,
        status: 'published',
        likes: 0,
        image_url: '',
        video_url: '',
        created_at: new Date().toISOString(),
        formation_date: new Date().toISOString(),
        creator_id: 1,
        is_creator: 1,
        isDraft: false,
      };
      samples.push(sample);
    }

    saveStoredSamples(samples);
    return sample;
  },

  toggleLike(id: number, value: number): { id: number; value: number; liked: boolean } {
    const samples = loadStoredSamples();
    const idx = samples.findIndex((s) => s.id === id);
    if (idx !== -1) {
      const current = samples[idx];
      const isLiked = value === 1;
      const newLikes = isLiked ? (current.likes || 0) + 1 : Math.max(0, (current.likes || 1) - 1);

      samples[idx] = {
        ...current,
        likes: newLikes,
        is_liked: isLiked ? 1 : 0,
      };
      saveStoredSamples(samples);
      return { id, value, liked: isLiked };
    }
    return { id, value, liked: value === 1 };
  },

  deleteSample(id: number): void {
    const samples = loadStoredSamples();
    const filtered = samples.filter((s) => s.id !== id);
    saveStoredSamples(filtered);
  },

  // Авторизация Mock
  login(email: string, _pass: string): AuthUser {
    const user: AuthUser = {
      id: 1,
      username: 'Кирсанов В.Я.',
      email: email || 'chemist@lab.ru',
      is_creator: 1,
    };
    try {
      localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(user));
    } catch {}
    return user;
  },

  register(username: string, email: string, _pass: string): AuthUser {
    const user: AuthUser = {
      id: Date.now(),
      username: username || 'Исследователь',
      email: email || 'chemist@lab.ru',
      is_creator: 1,
    };
    try {
      localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(user));
    } catch {}
    return user;
  },

  logout(): void {
    try {
      localStorage.removeItem(STORAGE_KEY_USER);
    } catch {}
  },

  getCurrentUser(): AuthUser | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_USER);
      if (raw) return JSON.parse(raw);
    } catch {}
    return null;
  },
};
