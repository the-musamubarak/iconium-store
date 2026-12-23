import { configureStore } from '@reduxjs/toolkit'
import cartReducer from './features/cart/cartSlice'
import wishlistReducer from './features/wishlist/wishlistSlice'

export const makeStore = () => configureStore({ reducer: { cart: cartReducer, wishlist: wishlistReducer } })
