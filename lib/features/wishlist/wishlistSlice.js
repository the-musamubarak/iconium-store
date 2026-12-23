import { createSlice } from '@reduxjs/toolkit'

// Wishlist is stored on the device (no customer accounts needed).
const wishlistSlice = createSlice({
    name: 'wishlist',
    initialState: { slugs: [] },
    reducers: {
        hydrateWishlist: (state, action) => { state.slugs = action.payload || [] },
        toggleWishlist: (state, { payload: slug }) => {
            state.slugs = state.slugs.includes(slug) ? state.slugs.filter((s) => s !== slug) : [slug, ...state.slugs].slice(0, 100)
        },
    },
})
export const { hydrateWishlist, toggleWishlist } = wishlistSlice.actions
export default wishlistSlice.reducer
