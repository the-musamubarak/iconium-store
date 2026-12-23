import { createSlice } from '@reduxjs/toolkit'

// Cart lines are keyed by variantId. Only ids & quantities live in the browser;
// prices and stock are always re-read from the server (/api/v1/cart/price, /checkout/quote).
const cartSlice = createSlice({
    name: 'cart',
    initialState: { items: {}, hydrated: false },
    reducers: {
        hydrate: (state, action) => { state.items = action.payload || {}; state.hydrated = true },
        addToCart: (state, { payload: { variantId, quantity = 1, max = 20 } }) => {
            state.items[variantId] = Math.min((state.items[variantId] || 0) + quantity, Math.max(1, Math.min(max, 20)))
        },
        setQuantity: (state, { payload: { variantId, quantity } }) => {
            if (quantity <= 0) delete state.items[variantId]
            else state.items[variantId] = Math.min(quantity, 20)
        },
        removeFromCart: (state, { payload: { variantId } }) => { delete state.items[variantId] },
        clearCart: (state) => { state.items = {} },
    },
})
export const { hydrate, addToCart, setQuantity, removeFromCart, clearCart } = cartSlice.actions
export const selectCartCount = (s) => Object.values(s.cart.items).reduce((a, b) => a + b, 0)
export default cartSlice.reducer
