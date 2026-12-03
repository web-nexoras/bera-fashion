import {
  changePassword,
  deleteAddress,
  getAddresses,
  getProfile,
  getReturns,
  getTransactions,
  requestReturn,
  saveAddress,
  updateProfile,
} from "@/api/account.js";
import { getMyOrder, getMyOrders } from "@/api/orders.js";
import { getWishlist } from "@/api/wishlist.js";

/**
 * Normalizes a response promise with explicit .then().catch() error handling.
 */
function handleRequest(promise, fallbackMessage, unwrapFn = (res) => res?.data) {
  return promise
    .then((result) => {
      if (!result?.success) {
        throw new Error(result?.message || fallbackMessage);
      }
      return unwrapFn(result);
    })
    .catch((error) => {
      throw new Error(error?.message || fallbackMessage);
    });
}

/** Part 1: Fetch customer order list independently. */
export function fetchUserOrders() {
  return handleRequest(getMyOrders(), "Unable to load your orders.", (res) => res?.data ?? []);
}

/** Part 2: Fetch a single order detail independently. */
export function fetchUserOrderById(id) {
  return handleRequest(getMyOrder(id), "Unable to load order details.", (res) => res?.data ?? null);
}

/** Part 3: Fetch customer wishlist items independently. */
export function fetchUserWishlist() {
  return handleRequest(getWishlist(), "Unable to load wishlist items.", (res) => {
    const raw = res?.data;
    if (Array.isArray(raw)) return raw;
    return raw?.items ?? [];
  });
}

/** Part 4: Fetch customer return requests independently. */
export function fetchUserReturns() {
  return handleRequest(getReturns(), "Unable to load return requests.", (res) => res?.data ?? []);
}

/** Part 5: Fetch customer profile independently. */
export function fetchUserProfile() {
  return handleRequest(getProfile(), "Unable to load your profile.", (res) => res?.data ?? null);
}

/** Part 6: Fetch saved delivery addresses independently. */
export function fetchUserAddresses() {
  return handleRequest(getAddresses(), "Unable to load saved addresses.", (res) => res?.data ?? []);
}

/** Part 7: Fetch customer payment transactions independently. */
export function fetchUserTransactions() {
  return handleRequest(getTransactions(), "Unable to load transactions.", (res) => res?.data ?? []);
}

export { changePassword, deleteAddress, requestReturn, saveAddress, updateProfile };
