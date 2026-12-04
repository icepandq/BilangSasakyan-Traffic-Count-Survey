import { create, isAxiosError } from 'axios';

const configuredBaseUrl = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');

const client = create({
  baseURL: configuredBaseUrl ? `${configuredBaseUrl}/` : undefined,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

let onUnauthorized: (() => void) | undefined;

export function setUnauthorizedHandler(handler?: () => void) {
  onUnauthorized = handler;
}

function assertApiConfigured() {
  if (!configuredBaseUrl) {
    throw new Error(
      'Set EXPO_PUBLIC_API_URL to the backend /api URL before using the mobile app.',
    );
  }
}

async function request<T>(method: 'get' | 'post' | 'put' | 'delete', path: string, data?: unknown, params?: Record<string, string | number>) {
  assertApiConfigured();
  try {
    const response = await client.request<T>({ method, url: path, data, params });
    return response.data;
  } catch (error) {
    if (isAxiosError(error)) {
      if (error.response?.status === 401 && path !== 'login.php') {
        onUnauthorized?.();
      }
      const message = (error.response?.data as { error?: string } | undefined)?.error;
      throw new Error(message || error.message || 'The server request failed.');
    }
    throw error;
  }
}

export const api = {
  get: <T>(path: string, params?: Record<string, string | number>) =>
    request<T>('get', path, undefined, params),
  post: <T>(path: string, data: unknown) => request<T>('post', path, data),
  put: <T>(path: string, data: unknown) => request<T>('put', path, data),
  delete: <T>(path: string) => request<T>('delete', path),
};
