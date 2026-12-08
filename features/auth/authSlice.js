import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { api, csrf } from "../../src/lib/axios";

export const login = createAsyncThunk(
    'auth/login',
    async (creditianls, { rejectWithValue }) => {
        try {
            await csrf()
            const response = await api.post("auth/login", creditianls)
            return response.data.data
        } catch (error) {
            return rejectWithValue(error?.response?.data ?? { message: 'Network error' })
        }
    }

)
export const fetchMe = createAsyncThunk(
    'auth/fetchMe',
    async (_, { rejectWithValue }) => {
        try {

            const response = await api.get("auth/me")
            return response.data.data
        } catch (error) {
            return rejectWithValue(error?.response?.data ?? { message: 'Network error' })
        }
    }

)
export const logout = createAsyncThunk(
    'auth/logout',
    async () => {
        await api.post("auth/logout")
    }

)

const authSlice = createSlice({
    name: 'auth',
    initialState: {
        user: null,
        isInitailized: false,
        status: 'idle',
        error: null
    },
    reducers: {},
    extraReducers: (builder) => {
        builder
            //login
            .addCase(login.pending, (state) => {
                state.status = 'loading',
                    state.error = null
            })
            .addCase(login.fulfilled, (state, action) => {
                state.status = 'idle',
                    state.user = action.payload,
                    state.isInitailized = true

            })
            .addCase(login.rejected, (state, action) => {
                state.status = 'idle',
                    state.error = action.payload


            })
            //fetchme
            .addCase(fetchMe.fulfilled, (state, action) => {
                state.user = action.payload,
                    state.isInitailized = true


            })
            .addCase(fetchMe.rejected, (state) => {
                state.user = null,
                    state.isInitailized = true


            })
            //logout
            .addCase(logout.fulfilled, (state) => {
                state.user = null
            })
            .addCase(logout.rejected, (state) => {
                state.user = null
            })

    }
})
export default authSlice.reducer

export const selectUser = (state) => state.auth.user
export const selectPermissions = (state) => state.auth.user?.permissions ?? []