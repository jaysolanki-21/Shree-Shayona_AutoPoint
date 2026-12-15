import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

const STORAGE_KEY = 'ssap_recently_viewed_ids';
const MAX_RECENT = 10;

export interface RecentlyViewedEntry {
  id: string;
  viewedAt: number;
}

const loadRecent = (): RecentlyViewedEntry[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((entry) => entry && typeof entry.id === 'string' && typeof entry.viewedAt === 'number')
      .slice(0, MAX_RECENT);
  } catch {
    return [];
  }
};

interface RecentlyViewedState {
  entries: RecentlyViewedEntry[];
}

const initialState: RecentlyViewedState = {
  entries: loadRecent(),
};

const recentlyViewedSlice = createSlice({
  name: 'recentlyViewed',
  initialState,
  reducers: {
    addRecentlyViewed(state, action: PayloadAction<string>) {
      const id = action.payload;
      const filtered = state.entries.filter((entry) => entry.id !== id);
      state.entries = [{ id, viewedAt: Date.now() }, ...filtered].slice(0, MAX_RECENT);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state.entries));
      } catch {
        // Ignore storage errors
      }
    },
  },
});

export const { addRecentlyViewed } = recentlyViewedSlice.actions;
export default recentlyViewedSlice.reducer;
