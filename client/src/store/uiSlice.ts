import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

interface UiState {
  isCallbackDialogOpen: boolean;
}

const initialState: UiState = {
  isCallbackDialogOpen: false,
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    setCallbackDialogOpen(state, action: PayloadAction<boolean>) {
      state.isCallbackDialogOpen = action.payload;
    },
  },
});

export const { setCallbackDialogOpen } = uiSlice.actions;
export default uiSlice.reducer;
