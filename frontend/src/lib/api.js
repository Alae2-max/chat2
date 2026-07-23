import axios from 'axios';

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || '/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

// Request interceptor — attach token
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// Response interceptor — handle token refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const { data } = await axios.post(
          `${api.defaults.baseURL}/auth/refresh`,
          {},
          { withCredentials: true }
        );

        localStorage.setItem('access_token', data.data.accessToken);
        originalRequest.headers.Authorization = `Bearer ${data.data.accessToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        localStorage.removeItem('access_token');
        if (typeof window !== 'undefined') {
          window.location.href = '/auth/login';
        }
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

// ─── API wrapper functions ───────────────────────
export const videosAPI = {
  list: (params) => api.get('/videos', { params }),
  get: (id) => api.get(`/videos/${id}`),
  feed: (params) => api.get('/videos/feed', { params }),
  trending: (params) => api.get('/videos/trending', { params }),
  related: (id) => api.get(`/videos/${id}/related`),
  upload: (formData, onProgress) =>
    api.post('/videos/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: onProgress,
    }),
  update: (id, data) => api.put(`/videos/${id}`, data),
  delete: (id) => api.delete(`/videos/${id}`),
  status: (id) => api.get(`/videos/${id}/status`),
};

export const channelsAPI = {
  get: (handle) => api.get(`/channels/${handle}`),
  update: (handle, data) => api.put(`/channels/${handle}`, data),
  videos: (handle, params) => api.get(`/channels/${handle}/videos`, { params }),
  playlists: (handle) => api.get(`/channels/${handle}/playlists`),
};

export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  refresh: () => api.post('/auth/refresh'),
  logout: () => api.post('/auth/logout'),
};

export const usersAPI = {
  me: () => api.get('/users/me'),
  updateMe: (data) => api.put('/users/me', data),
  get: (username) => api.get(`/users/${username}`),
};

export const subscriptionsAPI = {
  subscribe: (channelId) => api.post('/subscriptions', { channelId }),
  unsubscribe: (channelId) => api.delete(`/subscriptions/${channelId}`),
  mySubs: () => api.get('/subscriptions/me'),
  status: (channelId) => api.get(`/subscriptions/status/${channelId}`),
};

export const commentsAPI = {
  list: (videoId, params) => api.get(`/videos/${videoId}/comments`, { params }),
  create: (videoId, data) => api.post(`/videos/${videoId}/comments`, data),
  update: (id, data) => api.put(`/comments/${id}`, data),
  delete: (id) => api.delete(`/comments/${id}`),
  replies: (commentId) => api.get(`/comments/${commentId}/replies`),
};

export const likesAPI = {
  toggle: (data) => api.post('/likes', data),
  status: (params) => api.get('/likes/status', { params }),
};

export const playlistsAPI = {
  create: (data) => api.post('/playlists', data),
  get: (id) => api.get(`/playlists/${id}`),
  update: (id, data) => api.put(`/playlists/${id}`, data),
  delete: (id) => api.delete(`/playlists/${id}`),
  addVideo: (id, videoId) => api.post(`/playlists/${id}/videos`, { videoId }),
  removeVideo: (id, videoId) => api.delete(`/playlists/${id}/videos/${videoId}`),
};

export const historyAPI = {
  list: (params) => api.get('/history', { params }),
  add: (data) => api.post('/history', data),
  remove: (videoId) => api.delete(`/history/${videoId}`),
  clear: () => api.delete('/history'),
};

export const searchAPI = {
  search: (params) => api.get('/search', { params }),
  suggestions: (q) => api.get('/search/suggestions', { params: { q } }),
};

export default api;
