import { configureStore } from "@reduxjs/toolkit";
import { setupListeners } from "@reduxjs/toolkit/query";
import authReducer from '../features/auth/authSlice'
import { baseApi } from "../features/api/baseApi";
export const store = configureStore({
    reducer: {
        auth: authReducer,
        [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) =>
        getDefaultMiddleware().concat(baseApi.middleware),

})

// Needed for refetchOnFocus / refetchOnReconnect (bell, My jobs): refresh when the tab is opened again or the net is back.
setupListeners(store.dispatch)