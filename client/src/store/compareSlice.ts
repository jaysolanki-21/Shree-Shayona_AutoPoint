import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { Vehicle } from '@/types';

const STORAGE_KEY = 'ssap_compare_ids_v2';
const MAX_COMPARE = 3;

const loadCompareIds = (): string[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id) => typeof id === 'string').slice(0, MAX_COMPARE);
  } catch {
    return [];
  }
};

const persistCompareIds = (ids: string[]) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage errors
  }
};

interface CompareState {
  ids: string[];
  previews: Record<string, Vehicle>;
}

const initialState: CompareState = {
  ids: loadCompareIds(),
  previews: {},
};

const compareSlice = createSlice({
  name: 'compare',
  initialState,
  reducers: {
    toggleCompare(state, action: PayloadAction<Vehicle>) {
      const id = action.payload._id;
      const exists = state.ids.includes(id);
      if (exists) {
        state.ids = state.ids.filter((item) => item !== id);
        delete state.previews[id];
      } else if (state.ids.length < MAX_COMPARE) {
        state.ids.push(id);
        state.previews[id] = action.payload;
      }
      persistCompareIds(state.ids);
    },
    removeFromCompare(state, action: PayloadAction<string>) {
      state.ids = state.ids.filter((id) => id !== action.payload);
      delete state.previews[action.payload];
      persistCompareIds(state.ids);
    },
    syncCompareIds(state, action: PayloadAction<string[]>) {
      const validSet = new Set(action.payload);
      state.ids = state.ids.filter((id) => validSet.has(id));
      persistCompareIds(state.ids);
    },
    clearCompare(state) {
      state.ids = [];
      state.previews = {};
      persistCompareIds([]);
    },
  },
});

export const { toggleCompare, removeFromCompare, syncCompareIds, clearCompare } =
  compareSlice.actions;
export default compareSlice.reducer;
