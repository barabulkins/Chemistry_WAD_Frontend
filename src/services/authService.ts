import axios from 'axios';
import type { AuthUser } from '../types/sample';
import { MockStore } from '../mock/mockStore';
import { isGitHubPagesHost } from '../utils/mediaUrl';

// Настройка axios для передачи сессионных куки connect.sid
axios.defaults.withCredentials = true;

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  username: string;
  email: string;
  password: string;
}

export interface AuthResponse {
  message: string;
  user: AuthUser;
}

/**
 * Сервис аутентификации с поддержкой бэкенда и mock-режима для GitHub Pages
 */
export async function loginUser(payload: LoginPayload): Promise<AuthResponse> {
  if (isGitHubPagesHost()) {
    const user = MockStore.login(payload.email, payload.password);
    return {
      message: 'Успешный вход (Mock-режим GitHub Pages)',
      user,
    };
  }

  try {
    const response = await axios.post<AuthResponse>('/api/users/login', payload, {
      withCredentials: true,
    });
    return response.data;
  } catch (err: any) {
    if (err.code === 'ERR_NETWORK' || !err.response) {
      console.warn('Сервер аутентификации недоступен, выполняем локальный вход:', err);
      const user = MockStore.login(payload.email, payload.password);
      return {
        message: 'Успешный локальный вход (Mock)',
        user,
      };
    }
    throw err;
  }
}

export async function logoutUser(): Promise<{ message: string }> {
  if (isGitHubPagesHost()) {
    MockStore.logout();
    return { message: 'Выход выполнен (Mock)' };
  }

  try {
    const response = await axios.post<{ message: string }>('/api/users/logout', {}, {
      withCredentials: true,
    });
    return response.data;
  } catch (err) {
    console.warn('Серверный logout недоступен, очищаем локально:', err);
    MockStore.logout();
    return { message: 'Локальный выход' };
  }
}

export async function registerUser(payload: RegisterPayload): Promise<AuthUser> {
  if (isGitHubPagesHost()) {
    return MockStore.register(payload.username, payload.email, payload.password);
  }

  try {
    const response = await axios.post<AuthUser>('/api/users/register', payload, {
      withCredentials: true,
    });
    return response.data;
  } catch (err: any) {
    if (err.code === 'ERR_NETWORK' || !err.response) {
      console.warn('Сервер регистрации недоступен, регистрируем локально:', err);
      return MockStore.register(payload.username, payload.email, payload.password);
    }
    throw err;
  }
}

export async function getProfile(): Promise<AuthUser> {
  if (isGitHubPagesHost()) {
    const user = MockStore.getCurrentUser();
    if (!user) throw new Error('Пользователь не авторизован');
    return user;
  }

  try {
    const response = await axios.get<AuthUser>('/api/users/me', {
      withCredentials: true,
    });
    return response.data;
  } catch (err) {
    const user = MockStore.getCurrentUser();
    if (user) return user;
    throw err;
  }
}
