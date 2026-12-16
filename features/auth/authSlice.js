import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { api, csrf } from "../../src/lib/axios";


export const login = createAsyncThunk(
  'auth/login',
  async (credentials, { rejectWithValue }) => {
    try {
      await csrf()
      const res = await api.post('/auth/login', credentials, { skipGlobalError: true })
      return res.data.data
    } catch (err) {
      return rejectWithValue(err.response?.data ?? { message: 'Network error' })
    }
  }
)

export const fetchMe = createAsyncThunk(
  'auth/fetchMe',
  async (_, { rejectWithValue }) => {
    try {
      const res = await api.get('/auth/me', { skipGlobalError: true })
      return res.data.data
    } catch (err) {
      return rejectWithValue(err.response?.data ?? { message: 'Network error' })
    }
  }
)

export const logout = createAsyncThunk('auth/logout', async () => {
  await api.post('/auth/logout', null, { skipGlobalError: true })
})

export const updateProfile = createAsyncThunk(
  'auth/updateProfile',
  async (values, { rejectWithValue }) => {
    try {
      await api.put('/auth/profile', values)
      const res = await api.get('/auth/me', { skipGlobalError: true })
      return res.data.data
    } catch (err) {
      return rejectWithValue(err.response?.data ?? { message: 'Network error' })
    }
  }
)

// Profile photo: upload a file (already shrunk); null = remove the photo. Response = the updated user.
export const saveAvatar = createAsyncThunk(
  'auth/saveAvatar',
  async (file, { rejectWithValue }) => {
    try {
      let res
      if (file) {
        const body = new FormData()
        body.append('avatar', file)
        res = await api.post('/auth/avatar', body)
      } else {
        res = await api.delete('/auth/avatar')
      }
      return res.data.data
    } catch (err) {
      return rejectWithValue(err.response?.data ?? { message: 'Network error' })
    }
  }
)

export const changePassword = createAsyncThunk(
  'auth/changePassword',
  async (values, { rejectWithValue }) => {
    try {
      const res = await api.put('/auth/password', values)
      return res.data.message
    } catch (err) {
      return rejectWithValue(err.response?.data ?? { message: 'Network error' })
    }
  }
)

const authSlice = createSlice({
  name: 'auth',
  initialState: {
    user: null,
    isInitialized: false,
    status: 'idle',
    error: null,
  },
  reducers: {
    sessionExpired(state) {
      state.user = null
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(login.pending, (state) => {
        state.status = 'loading'
        state.error = null
      })
      .addCase(login.fulfilled, (state, action) => {
        state.status = 'idle'
        state.user = action.payload
        state.isInitialized = true
      })
      .addCase(login.rejected, (state, action) => {
        state.status = 'idle'
        state.error = action.payload
      })

      .addCase(fetchMe.fulfilled, (state, action) => {
        state.user = action.payload
        state.isInitialized = true
      })
      .addCase(fetchMe.rejected, (state,action) => {
          console.log('fetchMe rejected:', action)
        state.user = null
        state.isInitialized = true
      })

      .addCase(updateProfile.fulfilled, (state, action) => {
        state.user = action.payload
      })
      .addCase(saveAvatar.fulfilled, (state, action) => {
        state.user = action.payload
      })

      // The backend cleared the flag, so stop the first-login redirect
      .addCase(changePassword.fulfilled, (state) => {
        if (state.user) state.user.must_change_password = false
      })

      .addCase(logout.fulfilled, (state) => {
        state.user = null
      })
      .addCase(logout.rejected, (state) => {
        state.user = null
      })
  },
})

export const { sessionExpired } = authSlice.actions
export default authSlice.reducer

export const selectUser = (state) => state.auth.user
export const selectPermissions = (state) => state.auth.user?.permissions ?? []