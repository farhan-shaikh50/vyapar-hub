// VyaparHub Centralized API Client
// Supports Vite proxy (/api) and direct backend calls (http://127.0.0.1:5000/api)
// Automatically attaches JWT Bearer token on all authenticated requests.

const API_BASE = "/api";
const DIRECT_BACKEND = "http://127.0.0.1:5000/api";
const TOKEN_KEY = "vyaparhub_token";

export const getToken = () => {
    try {
        return localStorage.getItem(TOKEN_KEY) || "";
    } catch {
        return "";
    }
};

export const setToken = (token) => {
    try {
        if (token) {
            localStorage.setItem(TOKEN_KEY, token);
        } else {
            localStorage.removeItem(TOKEN_KEY);
        }
    } catch (e) {
        console.warn("Could not save token to localStorage", e);
    }
};

export const clearToken = () => {
    try {
        localStorage.removeItem(TOKEN_KEY);
    } catch (e) {
        console.warn("Could not remove token from localStorage", e);
    }
};

const request = async (endpoint, options = {}) => {
    const token = getToken();
    const headers = {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
    };

    const config = {
        ...options,
        headers,
    };

    // Try relative endpoint via Vite proxy first, then direct URL
    try {
        const response = await fetch(`${API_BASE}${endpoint}`, config);
        const data = await response.json().catch(() => null);

        if (!response.ok) {
            const errorMsg = data?.error || `Request failed with status ${response.status}`;
            throw new Error(errorMsg);
        }

        return data;
    } catch (err) {
        // If relative URL failed (e.g. not running through Vite proxy), try direct URL
        if (err.message && err.message.includes("Failed to fetch")) {
            try {
                const responseDirect = await fetch(`${DIRECT_BACKEND}${endpoint}`, config);
                const dataDirect = await responseDirect.json().catch(() => null);

                if (!responseDirect.ok) {
                    const errorMsg = dataDirect?.error || `Request failed with status ${responseDirect.status}`;
                    throw new Error(errorMsg);
                }

                return dataDirect;
            } catch (fallbackErr) {
                console.error(`API Error on ${endpoint}:`, fallbackErr);
                throw new Error("Cannot connect to Python backend server. Make sure 'python backend/app.py' is running on port 5000.");
            }
        }

        console.error(`API Error [${endpoint}]:`, err);
        throw err;
    }
};

const getCached = (key, fallback = []) => {
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
    } catch {
        return fallback;
    }
};

const setCached = (key, data) => {
    try {
        if (data !== undefined && data !== null) {
            localStorage.setItem(key, JSON.stringify(data));
        }
    } catch {
        // ignore storage quota issues
    }
};

export const api = {
    getToken,
    setToken,
    clearToken,

    // Health check
    checkHealth: () => request("/health"),

    // Categories with offline cache
    getCategories: async () => {
        try {
            const data = await request("/categories");
            if (Array.isArray(data)) {
                setCached("vyaparhub_cache_categories", data);
            }
            return data;
        } catch (err) {
            const cached = getCached("vyaparhub_cache_categories");
            if (cached && cached.length > 0) {
                console.warn("Backend unavailable, using cached categories.");
                return cached;
            }
            throw err;
        }
    },
    createCategory: async (categoryData) => {
        const res = await request("/categories", {
            method: "POST",
            body: JSON.stringify(categoryData),
        });
        try {
            const cached = getCached("vyaparhub_cache_categories", []);
            setCached("vyaparhub_cache_categories", [...cached, res]);
        } catch {}
        return res;
    },
    deleteCategory: async (categoryId) => {
        const res = await request(`/categories/${categoryId}`, {
            method: "DELETE",
        });
        try {
            const cached = getCached("vyaparhub_cache_categories", []);
            const updated = cached.filter((c) => String(c.id) !== String(categoryId));
            setCached("vyaparhub_cache_categories", updated);
        } catch {}
        return res;
    },

    // Listings with offline cache (handles both array and paginated { listings: [...] })
    getListings: async (params = {}) => {
        try {
            const query = new URLSearchParams();
            if (params.category && params.category !== "all") query.append("category", params.category);
            if (params.search) query.append("search", params.search);
            if (params.page) query.append("page", params.page);
            if (params.per_page) query.append("per_page", params.per_page);
            const qs = query.toString();
            const res = await request(`/listings${qs ? `?${qs}` : ""}`);
            let items = [];
            if (Array.isArray(res)) items = res;
            else if (res && Array.isArray(res.listings)) {
                items = [...res.listings];
                items.total = res.total;
                items.page = res.page;
                items.pages = res.pages;
            }
            if (items.length > 0 && !params.category && !params.search) {
                setCached("vyaparhub_cache_listings", items);
            }
            return items;
        } catch (err) {
            const cached = getCached("vyaparhub_cache_listings");
            if (cached && cached.length > 0) {
                console.warn("Backend unavailable, using cached listings.");
                if (params.category && params.category !== "all") {
                    return cached.filter((c) => c.category === params.category);
                }
                return cached;
            }
            throw err;
        }
    },
    getListing: (id) => request(`/listings/${id}`),
    createListing: (listingData) =>
        request("/listings", {
            method: "POST",
            body: JSON.stringify(listingData),
        }),
    updateListing: (id, listingData) =>
        request(`/listings/${id}`, {
            method: "PUT",
            body: JSON.stringify(listingData),
        }),
    deleteListing: (id) =>
        request(`/listings/${id}`, {
            method: "DELETE",
        }),

    // Authentication & Users
    // Authentication & OTP Verification
    sendOtp: (phone, purpose = "register") =>
        request("/auth/send-otp", {
            method: "POST",
            body: JSON.stringify({ phone, purpose }),
        }),
    verifyOtp: (phone, otp, purpose = "register") =>
        request("/auth/verify-otp", {
            method: "POST",
            body: JSON.stringify({ phone, otp, purpose }),
        }),
    login: async (credentials) => {
        const res = await request("/auth/login", {
            method: "POST",
            body: JSON.stringify(credentials),
        });
        if (res?.token) {
            setToken(res.token);
        }
        return res;
    },
    register: async (userData) => {
        const res = await request("/auth/register", {
            method: "POST",
            body: JSON.stringify(userData),
        });
        if (res?.token) {
            setToken(res.token);
        }
        return res;
    },
    verifyToken: () => request("/auth/verify"),
    getUsers: async (params = {}) => {
        try {
            const query = new URLSearchParams();
            if (params.page) query.append("page", params.page);
            if (params.per_page) query.append("per_page", params.per_page);
            const qs = query.toString();
            const res = await request(`/users${qs ? `?${qs}` : ""}`);
            let items = [];
            if (Array.isArray(res)) items = res;
            else if (res && Array.isArray(res.users)) {
                items = [...res.users];
                items.total = res.total;
                items.page = res.page;
            }
            if (items.length > 0) {
                setCached("vyaparhub_cache_users", items);
            }
            return items;
        } catch (err) {
            const cached = getCached("vyaparhub_cache_users");
            if (cached && cached.length > 0) {
                console.warn("Backend unavailable, using cached users.");
                return cached;
            }
            throw err;
        }
    },
    deleteUser: (idOrPhone) =>
        request(`/users/${idOrPhone}`, {
            method: "DELETE",
        }),

    // Orders with offline cache (handles both array and paginated { orders: [...] })
    getOrders: async (shopId, params = {}) => {
        try {
            const query = new URLSearchParams();
            if (shopId) query.append("shopId", shopId);
            if (params.page) query.append("page", params.page);
            if (params.per_page) query.append("per_page", params.per_page);
            const qs = query.toString();
            const res = await request(`/orders${qs ? `?${qs}` : ""}`);
            let items = [];
            if (Array.isArray(res)) items = res;
            else if (res && Array.isArray(res.orders)) {
                items = [...res.orders];
                items.total = res.total;
                items.page = res.page;
            }
            if (items.length > 0 && !shopId) {
                setCached("vyaparhub_cache_orders", items);
            }
            return items;
        } catch (err) {
            const cached = getCached("vyaparhub_cache_orders");
            if (cached && cached.length > 0) {
                console.warn("Backend unavailable, using cached orders.");
                if (shopId) return cached.filter((o) => String(o.shopId) === String(shopId));
                return cached;
            }
            throw err;
        }
    },
    createOrder: (orderData) =>
        request("/orders", {
            method: "POST",
            body: JSON.stringify(orderData),
        }),
    updateOrderStatus: (orderId, status = "done") =>
        request(`/orders/${orderId}/status`, {
            method: "PUT",
            body: JSON.stringify({ status }),
        }),
    cancelOrder: (orderId, reason = "Cancelled by user") =>
        request(`/orders/${orderId}/cancel`, {
            method: "POST",
            body: JSON.stringify({ reason }),
        }),
    deleteOrder: (orderId) =>
        request(`/orders/${orderId}`, {
            method: "DELETE",
        }),

    // Likes
    getLikedShops: (phone) => request(`/likes/${phone}`),
    toggleLike: (phone, shopId) =>
        request("/likes", {
            method: "POST",
            body: JSON.stringify({ phone, shopId }),
        }),

    // Free listing requests
    getFreeListings: () => request("/free-listing"),
    submitFreeListing: (payloadOrPhone, legacyMessage) => {
        let body = {};
        if (typeof payloadOrPhone === "object" && payloadOrPhone !== null) {
            body = payloadOrPhone;
        } else {
            body = { phone: payloadOrPhone, message: legacyMessage };
        }
        return request("/free-listing", {
            method: "POST",
            body: JSON.stringify(body),
        });
    },
    deleteFreeListing: (id) =>
        request(`/free-listing/${id}`, {
            method: "DELETE",
        }),
    updateFreeListingStatus: (id, status = "Approved") =>
        request(`/free-listing/${id}/status`, {
            method: "PUT",
            body: JSON.stringify({ status }),
        }),

    // Admin stats
    getAdminStats: () => request("/admin/stats"),
};
