import React, { useState, useRef, useEffect } from "react";
import {
    FaArrowRight,
    FaBolt,
    FaBox,
    FaCalendarAlt,
    FaCalendarCheck,
    FaCheck,
    FaCheckCircle,
    FaClock,
    FaComments,
    FaDumbbell,
    FaEye,
    FaHeart,
    FaImages,
    FaLaptop,
    FaMapMarkerAlt,
    FaMinus,
    FaPaperPlane,
    FaPhoneAlt,
    FaPlus,
    FaRegHeart,
    FaRocket,
    FaSearch,
    FaRupeeSign,
    FaShareAlt,
    FaShieldAlt,
    FaShoppingBag,
    FaShoppingCart,
    FaStar,
    FaStore,
    FaTimes,
    FaTools,
    FaTrash,
    FaUserTie,
    FaWhatsapp,
} from "react-icons/fa";
import {
    IoBagHandle,
    IoCafe,
    IoCut,
    IoRestaurant,
    IoShieldCheckmark,
    IoSparkles,
} from "react-icons/io5";
import { api } from "../api";
import { HomeNavigation } from "./HomeNavigation";
import { Login } from "./components/Login";
import { SignUp } from "./components/SignUp";
import { FreeListing } from "./components/FreeListing";
import { AdminNavigation } from "./components/AdminNavigation";
import { ShopOwnerLogin } from "./ShopOwnerLogin";
import { ToastContainer, toast } from "./components/Toast";
import { MyOrdersModal } from "./components/MyOrdersModal";
import { OtpVerificationModal } from "./components/OtpVerificationModal";
import { ImageLightboxModal } from "./components/ImageLightboxModal";
import { getDefaultActionLabel, resolveItemActionType } from "./shopOwner/shopOwnerUtils";
import { INDIAN_STATES, INDIA_STATES_AND_CITIES } from "../data/indiaLocations";

const categoryIconMap = {
    fashion: IoBagHandle,
    clothes: IoBagHandle,
    clothing: IoBagHandle,
    salon: IoCut,
    food: IoRestaurant,
    restaurant: IoRestaurant,
    cafe: IoCafe,
    electronics: FaLaptop,
    services: FaTools,
    fitness: FaDumbbell,
    healthcare: FaHeart,
    doctor: FaHeart,
    clinic: FaHeart,
};

const formatCategories = (backendCategories = []) => [
    { id: "all", label: "All", icon: FaStore },
    ...backendCategories.map((category) => {
        const slug = category.slug || category.name?.trim().toLowerCase().replace(/\s+/g, "-");
        const Icon = categoryIconMap[slug];
        return {
            id: slug,
            label: category.name,
            icon: Icon,
            imagePreview: category.imagePreview || category.image_preview,
            fallbackText: category.name?.trim().charAt(0).toUpperCase() || "?",
        };
    }),
];

const buildPublicUser = (user) => ({
    id: user.id || `customer-${user.phone}`,
    phone: user.phone,
    name: user.name || `User ${String(user.phone || "").slice(-4)}`,
    badge: user.badge || "Verified customer",
    joinedOn: user.joinedOn || user.joined_on || "Existing",
    characteristics: user.characteristics || ["Verified mobile", "Local buyer", "Can shortlist vendors"],
});

const getImageBackground = (image) => {
    if (!image) return undefined;

    if (String(image).startsWith("data:") || String(image).startsWith("http")) {
        return {
            backgroundImage: `url(${image})`,
            backgroundSize: "cover",
            backgroundPosition: "center",
        };
    }

    return { background: image };
};


export const getMatchingItems = (vendor, query) => {
    if (!query || !vendor) return [];
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const allItems = [
        ...(Array.isArray(vendor.products) ? vendor.products : []),
        ...(Array.isArray(vendor.menu) ? vendor.menu : []),
        ...(Array.isArray(vendor.services) ? vendor.services : []),
    ];
    return allItems.filter((item) => {
        if (!item || !item.name) return false;
        const name = (item.name || "").toLowerCase();
        const desc = (item.description || "").toLowerCase();
        const meta = (item.meta || "").toLowerCase();
        const tag = (item.tag || "").toLowerCase();
        return name.includes(q) || desc.includes(q) || meta.includes(q) || tag.includes(q);
    });
};

const SAVED_ADDRESS_KEY = "vyaparhub_saved_delivery_address";

const getSavedDeliveryAddress = () => {
    try {
        const raw = localStorage.getItem(SAVED_ADDRESS_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
};

const storeDeliveryAddress = (addr) => {
    try {
        localStorage.setItem(SAVED_ADDRESS_KEY, JSON.stringify({
            customerName: addr.customerName || "",
            customerPhone: addr.customerPhone || "",
            houseFlat: addr.houseFlat || "",
            streetArea: addr.streetArea || "",
            landmark: addr.landmark || "",
            state: addr.state || "",
            city: addr.city || "",
            customCity: addr.customCity || "",
            isCustomCity: !!addr.isCustomCity,
            pincode: addr.pincode || "",
        }));
    } catch {
        // ignore storage errors
    }
};

const AddressInputGroup = ({ draft, setDraft, currentUser }) => {
    const availableCities = draft.state ? (INDIA_STATES_AND_CITIES[draft.state] || []) : [];

    const handleStateChange = (e) => {
        const newState = e.target.value;
        setDraft((prev) => ({
            ...prev,
            state: newState,
            city: "",
            customCity: "",
            isCustomCity: false,
        }));
    };

    const handleCityChange = (e) => {
        const val = e.target.value;
        if (val === "__other__") {
            setDraft((prev) => ({
                ...prev,
                isCustomCity: true,
                city: "__other__",
            }));
        } else {
            setDraft((prev) => ({
                ...prev,
                isCustomCity: false,
                city: val,
                customCity: "",
            }));
        }
    };

    return (
        <div className="order-input-stack">
            {/* Contact Details */}
            <div className="order-field-group">
                <span className="order-field-title">
                    <FaUserTie /> Contact Details
                </span>
                <div className="address-grid-2">
                    <div className="order-input-wrapper">
                        <label className="order-input-label">Full Name *</label>
                        <input
                            type="text"
                            value={draft.customerName ?? currentUser?.name ?? ""}
                            onChange={(e) => setDraft((prev) => ({ ...prev, customerName: e.target.value }))}
                            placeholder="e.g. Farhan Ali"
                            required
                        />
                    </div>
                    <div className="order-input-wrapper">
                        <label className="order-input-label">Mobile Number *</label>
                        <input
                            type="tel"
                            value={draft.customerPhone ?? currentUser?.phone ?? ""}
                            onChange={(e) => setDraft((prev) => ({ ...prev, customerPhone: e.target.value.replace(/\D/g, "").slice(0, 10) }))}
                            placeholder="10-digit Mobile Number"
                            maxLength={10}
                            required
                        />
                    </div>
                </div>
            </div>

            {/* Delivery Address */}
            <div className="order-field-group">
                <span className="order-field-title">
                    <FaMapMarkerAlt /> Delivery Address
                </span>

                <div className="order-input-wrapper">
                    <label className="order-input-label">House No. / Flat Name / Building *</label>
                    <input
                        type="text"
                        value={draft.houseFlat || ""}
                        onChange={(e) => setDraft((prev) => ({ ...prev, houseFlat: e.target.value }))}
                        placeholder="e.g. Flat 402, Sunshine Apts / House #12"
                        required
                    />
                </div>

                <div className="order-input-wrapper">
                    <label className="order-input-label">Road / Street / Area / Sector *</label>
                    <input
                        type="text"
                        value={draft.streetArea || ""}
                        onChange={(e) => setDraft((prev) => ({ ...prev, streetArea: e.target.value }))}
                        placeholder="e.g. MG Road, Near Market, Sector 14"
                        required
                    />
                </div>

                <div className="order-input-wrapper">
                    <label className="order-input-label">Nearby Landmark (Optional)</label>
                    <input
                        type="text"
                        value={draft.landmark || ""}
                        onChange={(e) => setDraft((prev) => ({ ...prev, landmark: e.target.value }))}
                        placeholder="e.g. Near Apollo Hospital, Behind City Mall"
                    />
                </div>

                <div className="address-grid-3">
                    <div className="order-input-wrapper">
                        <label className="order-input-label">State *</label>
                        <select
                            value={draft.state || ""}
                            onChange={handleStateChange}
                            required
                        >
                            <option value="">-- Select State --</option>
                            {INDIAN_STATES.map((st) => (
                                <option key={st} value={st}>{st}</option>
                            ))}
                        </select>
                    </div>

                    <div className="order-input-wrapper">
                        <label className="order-input-label">City *</label>
                        <select
                            value={draft.isCustomCity ? "__other__" : (draft.city || "")}
                            onChange={handleCityChange}
                            disabled={!draft.state}
                            required
                        >
                            <option value="">
                                {draft.state ? "-- Select City --" : "-- Choose State First --"}
                            </option>
                            {availableCities.map((ct) => (
                                <option key={ct} value={ct}>{ct}</option>
                            ))}
                            {draft.state && (
                                <option value="__other__">+ Other (Type City Manually)</option>
                            )}
                        </select>
                    </div>

                    <div className="order-input-wrapper">
                        <label className="order-input-label">PIN Code *</label>
                        <input
                            type="text"
                            value={draft.pincode || ""}
                            onChange={(e) => setDraft((prev) => ({ ...prev, pincode: e.target.value.replace(/\D/g, "").slice(0, 6) }))}
                            placeholder="6-digit PIN"
                            maxLength={6}
                            required
                        />
                    </div>
                </div>

                {draft.isCustomCity && (
                    <div className="order-input-wrapper">
                        <label className="order-input-label">Enter City Name *</label>
                        <input
                            type="text"
                            value={draft.customCity || ""}
                            onChange={(e) => setDraft((prev) => ({ ...prev, customCity: e.target.value }))}
                            placeholder="Type your city or town name"
                            required
                        />
                    </div>
                )}
            </div>
        </div>
    );
};

export const HomePage = () => {
    const [inputValue, setInputValue] = useState("");
    const [showLogin, setShowLogin] = useState(false);
    const [showSignUp, setShowSignUp] = useState(false);
    const [showAdminPage, setShowAdminPage] = useState(false);
    const [showLikedShops, setShowLikedShops] = useState(false);
    const [showMyOrders, setShowMyOrders] = useState(false);
    const [inputPhoneNumber, setPhoneNumber] = useState("");
    const [inputPassword, setPassword] = useState("");
    const [showFreeListing, setShowFreeListing] = useState(false);
    const [activeCategory, setActiveCategory] = useState("all");
    const [categories, setCategories] = useState([
        { id: "all", label: "All", icon: FaStore }
    ]);
    const [vendors, setVendors] = useState([]);
    const [shopOrders, setShopOrders] = useState([]);
    const [currentUser, setCurrentUser] = useState(() => {
        try {
            const saved = localStorage.getItem("currentUser");
            return saved ? JSON.parse(saved) : null;
        } catch {
            return null;
        }
    });
    const [likedShopIds, setLikedShopIds] = useState([]);
    const [currentShopOwner, setCurrentShopOwner] = useState(null);
    const [selectedVendorId, setSelectedVendorId] = useState(null);
    const initialSavedAddress = getSavedDeliveryAddress() || {};

    const [selectedProduct, setSelectedProduct] = useState(null);
    const [orderDraft, setOrderDraft] = useState({
        productName: "",
        quantity: 1,
        deliveryAddress: "",
        houseFlat: initialSavedAddress.houseFlat || "",
        streetArea: initialSavedAddress.streetArea || "",
        landmark: initialSavedAddress.landmark || "",
        state: initialSavedAddress.state || "",
        city: initialSavedAddress.city || "",
        customCity: initialSavedAddress.customCity || "",
        isCustomCity: initialSavedAddress.isCustomCity || false,
        pincode: initialSavedAddress.pincode || "",
        customerName: initialSavedAddress.customerName || currentUser?.name || "",
        customerPhone: initialSavedAddress.customerPhone || currentUser?.phone || "",
        selectedOptions: {},
        bookingDate: "",
        bookingSlot: "",
        bookingNotes: "",
        inquiryMessage: "",
    });
    const [cartItems, setCartItems] = useState(() => {
        try {
            const saved = localStorage.getItem("vyaparhub_cart");
            return saved ? JSON.parse(saved) : [];
        } catch {
            return [];
        }
    });
    const [showCartModal, setShowCartModal] = useState(false);
    const [cartOrderDraft, setCartOrderDraft] = useState(() => {
        const saved = getSavedDeliveryAddress() || {};
        return {
            customerName: saved.customerName || currentUser?.name || "",
            customerPhone: saved.customerPhone || currentUser?.phone || "",
            deliveryAddress: "",
            houseFlat: saved.houseFlat || "",
            streetArea: saved.streetArea || "",
            landmark: saved.landmark || "",
            state: saved.state || "",
            city: saved.city || "",
            customCity: saved.customCity || "",
            isCustomCity: saved.isCustomCity || false,
            pincode: saved.pincode || "",
        };
    });
    const [orderOtpState, setOrderOtpState] = useState({
        isOpen: false,
        phone: "",
        purpose: "order",
        title: "Verify Mobile to Confirm Order",
        subtitle: "We've sent a 6-digit OTP code to confirm your order.",
        submitButtonLabel: "Verify & Confirm Order",
        initialDevOtp: "",
        pendingAction: null,
    });

    const [lightboxState, setLightboxState] = useState({
        isOpen: false,
        images: [],
        title: "",
        price: "",
        meta: "",
        initialIndex: 0,
        onOrder: null,
        orderButtonText: "Order",
    });

    const handleOpenProductImagePreview = (item) => {
        const itemImages = Array.isArray(item.images) && item.images.length > 0
            ? item.images.filter(Boolean)
            : (item.image || item.photo ? [item.image || item.photo] : [selectedVendor?.profileImage || selectedVendor?.image].filter(Boolean));

        if (itemImages.length === 0) return;

        const itemType = resolveItemActionType(item, selectedVendor?.category);
        const actionLabel = item.actionLabel || getDefaultActionLabel(item, selectedVendor?.category);

        setLightboxState({
            isOpen: true,
            images: itemImages,
            title: item.name || selectedVendor?.name || "Product Photo",
            price: item.price || "",
            meta: item.meta || item.time || "",
            initialIndex: 0,
            onOrder: () => handleSelectProduct(item),
            orderButtonText: actionLabel || (itemType === "booking" ? "Book Slot" : "Order"),
        });
    };

    const requestOrderOtp = async ({ phone, title, subtitle, submitButtonLabel, action }) => {
        try {
            const cleanPhone = String(phone || "").replace(/\D/g, "");
            toast.info(`Sending OTP verification to +91 ${cleanPhone}...`);
            const res = await api.sendOtp(cleanPhone, "order");
            setOrderOtpState({
                isOpen: true,
                phone: cleanPhone,
                purpose: "order",
                title: title || "Verify Mobile to Confirm Order",
                subtitle: subtitle || "We've sent a 6-digit OTP code to confirm your order.",
                submitButtonLabel: submitButtonLabel || "Verify & Confirm Order",
                initialDevOtp: res.dev_otp || "",
                pendingAction: action,
            });
        } catch (err) {
            toast.error(err.message || "Could not send OTP verification. Please try again.");
        }
    };
    const resultsRef = useRef(null);

    // Save cart to localStorage
    useEffect(() => {
        try {
            localStorage.setItem("vyaparhub_cart", JSON.stringify(cartItems));
        } catch {
            // ignore storage quota issues
        }
    }, [cartItems]);

    const handleSelectProduct = (item) => {
        setSelectedProduct(item);
        const todayIso = new Date().toISOString().split("T")[0];
        const defaultSlot = item.options?.find((o) => /slot|time|batch/i.test(o.name))?.values?.[0] || "07:00 AM - 08:30 AM (Morning)";
        const savedAddr = getSavedDeliveryAddress() || {};

        setOrderDraft((prev) => ({
            ...prev,
            productName: item.name,
            quantity: 1,
            selectedOptions: {},
            customerName: prev.customerName || currentUser?.name || savedAddr.customerName || "",
            customerPhone: prev.customerPhone || currentUser?.phone || savedAddr.customerPhone || "",
            houseFlat: prev.houseFlat || savedAddr.houseFlat || "",
            streetArea: prev.streetArea || savedAddr.streetArea || "",
            landmark: prev.landmark || savedAddr.landmark || "",
            state: prev.state || savedAddr.state || "",
            city: prev.city || savedAddr.city || "",
            customCity: prev.customCity || savedAddr.customCity || "",
            isCustomCity: prev.isCustomCity ?? savedAddr.isCustomCity ?? false,
            pincode: prev.pincode || savedAddr.pincode || "",
            bookingDate: prev.bookingDate || todayIso,
            bookingSlot: prev.bookingSlot || defaultSlot,
            bookingNotes: "",
            inquiryMessage: "",
        }));
    };

    const handleToggleProduct = (item) => {
        if (selectedProduct?.name === item.name) {
            setSelectedProduct(null);
        } else {
            handleSelectProduct(item);
        }
    };

    const handleCancelOrder = () => {
        setSelectedProduct(null);
    };

    const handleCancelCustomerOrder = async (orderId, reason = "Cancelled by user") => {
        try {
            const updated = await api.cancelOrder(orderId, reason);
            setShopOrders((prev) =>
                prev.map((o) => (o.id === orderId ? { ...o, status: "cancelled", cancelReason: reason } : o))
            );
            toast.success("Order cancelled successfully!");
            return updated;
        } catch (err) {
            toast.error(err.message || "Failed to cancel order");
            throw err;
        }
    };

    const handleDeleteCustomerOrder = async (orderId) => {
        try {
            await api.deleteOrder(orderId);
            setShopOrders((prev) => prev.filter((o) => o.id !== orderId));
            toast.success("Order removed from history.");
        } catch (err) {
            toast.error(err.message || "Failed to remove order");
        }
    };

    // Cart Handlers for current shop
    const handleAddToCart = (item, options = {}, qty = 1) => {
        if (!selectedVendor) return;
        const priceAmount = Number(String(item.price || "").replace(/,/g, "").match(/\d+/)?.[0] || 0);
        const itemType = resolveItemActionType(item, selectedVendor.category);
        const optKey = Object.entries(options || {}).sort().map(([k, v]) => `${k}:${v}`).join("|");
        const cartItemId = `${selectedVendor.id}__${item.name}__${optKey}`;

        setCartItems((prev) => {
            const idx = prev.findIndex((c) => c.id === cartItemId);
            if (idx >= 0) {
                const next = [...prev];
                next[idx] = {
                    ...next[idx],
                    quantity: next[idx].quantity + qty,
                };
                return next;
            }
            return [
                ...prev,
                {
                    id: cartItemId,
                    shopId: String(selectedVendor.id),
                    shopName: selectedVendor.name,
                    productName: item.name,
                    name: item.name,
                    price: item.price || "Ask for price",
                    priceAmount,
                    quantity: Math.max(1, qty),
                    selectedOptions: options || {},
                    image: item.image || item.photo || selectedVendor.profileImage || selectedVendor.image,
                    actionType: itemType,
                },
            ];
        });

        toast.success(`🛒 Added "${item.name}" to cart!`);
    };

    const handleQuickChangeCartQty = (item, delta) => {
        if (!selectedVendor) return;
        setCartItems((prev) => {
            const idx = prev.findIndex((c) => String(c.shopId) === String(selectedVendor.id) && c.name === item.name);
            if (idx < 0) {
                if (delta > 0) {
                    const priceAmount = Number(String(item.price || "").replace(/,/g, "").match(/\d+/)?.[0] || 0);
                    return [
                        ...prev,
                        {
                            id: `${selectedVendor.id}__${item.name}__`,
                            shopId: String(selectedVendor.id),
                            shopName: selectedVendor.name,
                            productName: item.name,
                            name: item.name,
                            price: item.price || "Ask for price",
                            priceAmount,
                            quantity: 1,
                            selectedOptions: {},
                            image: item.image || item.photo || selectedVendor.profileImage || selectedVendor.image,
                            actionType: resolveItemActionType(item, selectedVendor.category),
                        },
                    ];
                }
                return prev;
            }

            const next = [...prev];
            const newQty = next[idx].quantity + delta;
            if (newQty <= 0) {
                return next.filter((_, i) => i !== idx);
            }
            next[idx] = { ...next[idx], quantity: newQty };
            return next;
        });
    };

    const handleUpdateCartItemQty = (cartItemId, delta) => {
        setCartItems((prev) => {
            const idx = prev.findIndex((c) => c.id === cartItemId);
            if (idx < 0) return prev;
            const next = [...prev];
            const newQty = next[idx].quantity + delta;
            if (newQty <= 0) {
                return next.filter((c) => c.id !== cartItemId);
            }
            next[idx] = { ...next[idx], quantity: newQty };
            return next;
        });
    };

    const handleRemoveFromCart = (cartItemId) => {
        setCartItems((prev) => prev.filter((c) => c.id !== cartItemId));
        toast.info("Item removed from cart");
    };

    const handleClearShopCart = (shopId) => {
        setCartItems((prev) => prev.filter((c) => String(c.shopId) !== String(shopId)));
        toast.info("Shop cart cleared");
    };

    // Smoothly scroll to the selected item row (especially when found via search)
    useEffect(() => {
        if (selectedProduct?.name) {
            const timer = setTimeout(() => {
                const el = document.querySelector(".service-row.selected-product-row");
                if (el) {
                    el.scrollIntoView({ behavior: "smooth", block: "center" });
                }
            }, 100);
            return () => clearTimeout(timer);
        }
    }, [selectedProduct?.name, selectedVendorId]);

    // Verify stored JWT session on mount to clean up stale or expired tokens
    useEffect(() => {
        if (api.getToken()) {
            api.verifyToken()
                .then((res) => {
                    if (res?.user) {
                        setCurrentUser(res.user);
                        localStorage.setItem("currentUser", JSON.stringify(res.user));
                    }
                })
                .catch(() => {
                    console.info("Stored session expired or invalid, clearing stale token.");
                    api.clearToken();
                });
        }
    }, []);

    const loadPlatformData = async () => {
        try {
            const [cats, lists, ords] = await Promise.all([
                api.getCategories().catch(() => []),
                api.getListings().catch(() => []),
                api.getOrders().catch(() => []),
            ]);

            setCategories(formatCategories(cats));
            setVendors(lists);
            setShopOrders(ords);

            if (lists.length > 0 && !selectedVendorId) {
                setSelectedVendorId(lists[0].id);
            }
        } catch (err) {
            console.error("Failed to load platform data from Python backend:", err);
        }
    };

    useEffect(() => {
        loadPlatformData();
    }, []);

    // Load liked shops when current user changes
    useEffect(() => {
        if (currentUser?.phone) {
            api.getLikedShops(currentUser.phone)
                .then((ids) => setLikedShopIds(ids || []))
                .catch(() => setLikedShopIds([]));
        } else {
            setLikedShopIds([]);
        }
    }, [currentUser]);

    const selectedVendor = vendors.find((vendor) => vendor.id === selectedVendorId) || vendors[0];
    const currentShopCart = cartItems.filter((c) => String(c.shopId) === String(selectedVendor?.id));
    const currentShopCartCount = currentShopCart.reduce((sum, c) => sum + (Number(c.quantity) || 1), 0);
    const currentShopCartTotal = currentShopCart.reduce((sum, c) => sum + ((Number(c.priceAmount) || 0) * (Number(c.quantity) || 1)), 0);
    const selectedCategoryName = categories.find((category) => category.id === selectedVendor?.category)?.label || selectedVendor?.categoryName || selectedVendor?.category;
    const searchText = inputValue.trim().toLowerCase();
    const filteredVendors = vendors.filter((vendor) => {
        const matchedItems = getMatchingItems(vendor, searchText);
        const matchesItems = matchedItems.length > 0;
        const matchesShop = !searchText ||
            (vendor.name || "").toLowerCase().includes(searchText) ||
            (vendor.area || "").toLowerCase().includes(searchText) ||
            (vendor.category || "").toLowerCase().includes(searchText) ||
            (vendor.categoryName || "").toLowerCase().includes(searchText);

        const textMatches = matchesShop || matchesItems;

        // If no search text entered, strict category filter
        if (!searchText) {
            return activeCategory === "all" || vendor.category === activeCategory;
        }

        // When search query is active:
        if (activeCategory === "all") {
            return textMatches;
        }

        // If specific category is selected and matches in this category
        if (vendor.category === activeCategory && textMatches) {
            return true;
        }

        // If not matching in current category, search across all categories
        return textMatches;
    });

    const selectedOrderItems = selectedVendor ? (selectedVendor.products || selectedVendor.menu || selectedVendor.services || []) : [];
    const selectedOrderItem = selectedOrderItems.find((item) => item.name === orderDraft.productName) || selectedOrderItems[0];
    const likedVendors = vendors.filter((vendor) => likedShopIds.includes(vendor.id));

    const todayDate = new Date().toDateString();
    const bookingsToday = shopOrders.filter((order) => (
        order.createdAt && new Date(order.createdAt).toDateString() === todayDate
    )).length;
    const pendingOrdersCount = shopOrders.filter((order) => order.status !== "done").length;
    const completedProfiles = vendors.filter((vendor) => (
        vendor.name &&
        (vendor.phone || vendor.businessMoNumber) &&
        (vendor.profileImage || vendor.image) &&
        (vendor.products?.length || vendor.menu?.length || vendor.services?.length)
    )).length;
    const verifiedProfilePercent = vendors.length ? Math.round((completedProfiles / vendors.length) * 100) : 0;

    const handleSelectVendor = (vendor) => {
        setSelectedVendorId(vendor.id);
        const q = inputValue.trim().toLowerCase();
        if (q) {
            const matches = getMatchingItems(vendor, q);
            if (matches.length > 0) {
                handleSelectProduct(matches[0]);
                return;
            }
        }
        setSelectedProduct(null);
    };

    const handleCategoryChange = (categoryId) => {
        setActiveCategory(categoryId);
        setSelectedProduct(null);
        const firstMatch = vendors.find((vendor) => categoryId === "all" || vendor.category === categoryId);
        if (firstMatch) {
            setSelectedVendorId(firstMatch.id);
        }
    };

    const handleSearchInputChange = (val) => {
        setInputValue(val);
        const q = val.trim().toLowerCase();
        if (!q) {
            setSelectedProduct(null);
            return;
        }
        if (q.length >= 2) {
            // Check if current selected vendor already has a match
            const currentMatches = getMatchingItems(selectedVendor, q);
            if (currentMatches.length > 0) {
                handleSelectProduct(currentMatches[0]);
            } else {
                // Find first vendor that has this item
                const firstWithItem = vendors.find((v) => getMatchingItems(v, q).length > 0);
                if (firstWithItem) {
                    setSelectedVendorId(firstWithItem.id);
                    const match = getMatchingItems(firstWithItem, q)[0];
                    if (match) handleSelectProduct(match);
                }
            }
        }
    };

    const handleSelectSuggestion = (item) => {
        if (!item) return;

        if (item.type === 'product') {
            setInputValue(item.title);
            if (item.vendor) {
                setSelectedVendorId(item.vendor.id);
                if (item.product) {
                    handleSelectProduct(item.product);
                }
            }
        } else if (item.type === 'shop') {
            setInputValue(item.title);
            if (item.vendor) {
                setSelectedVendorId(item.vendor.id);
                setSelectedProduct(null);
            }
        } else if (item.type === 'location') {
            setInputValue(item.title);
            setActiveCategory('all');
            setSelectedProduct(null);
            const locKey = item.title.toLowerCase();
            const firstShopInLoc = vendors.find(
                (v) =>
                    (v.area && v.area.toLowerCase().includes(locKey)) ||
                    (v.businessCityInput && v.businessCityInput.toLowerCase().includes(locKey)) ||
                    (v.busnsAddress && v.busnsAddress.toLowerCase().includes(locKey)) ||
                    (v.city && v.city.toLowerCase().includes(locKey))
            );
            if (firstShopInLoc) {
                setSelectedVendorId(firstShopInLoc.id);
            }
        }
    };

    const handlSearch = () => {
        const q = inputValue.trim().toLowerCase();
        const firstMatch = filteredVendors[0];
        if (firstMatch) {
            setSelectedVendorId(firstMatch.id);
            if (q) {
                const matches = getMatchingItems(firstMatch, q);
                if (matches.length > 0) {
                    handleSelectProduct(matches[0]);
                    toast.info(`Found ${filteredVendors.length} shop${filteredVendors.length > 1 ? "s" : ""} matching "${q}"`);
                }
            }
        }
    };

    const handleKeyPress = (e) => {
        if (e.key === "Enter") {
            handlSearch();
        }
    };

    const handleAdminLogin = () => {
        setShowAdminPage(true);
        setShowLogin(false);
        setShowSignUp(false);
        setShowFreeListing(false);
    };

    const handleOpenSignUp = () => {
        setShowLogin(false);
        setShowSignUp(true);
    };

    const handleSignUpSuccess = (user) => {
        const publicUser = buildPublicUser(user);
        localStorage.setItem("currentUser", JSON.stringify(publicUser));
        setCurrentUser(publicUser);
        setShowSignUp(false);
        setShowLogin(false);
        setShowFreeListing(false);
        toast.success(`Welcome, ${publicUser.name}! Account created successfully! 🎉`);
    };

    const handleLogout = () => {
        api.clearToken();
        loadPlatformData();
        setActiveCategory("all");
        setShowAdminPage(false);
        setShowLogin(false);
        setShowSignUp(false);
        setShowFreeListing(false);
        setCurrentShopOwner(null);
        setShowLikedShops(false);
    };

    const handleUserLogout = () => {
        api.clearToken();
        localStorage.removeItem("currentUser");
        setCurrentUser(null);
        setLikedShopIds([]);
        setShowLikedShops(false);
        setShowLogin(false);
        setShowSignUp(false);
    };

    const handleUserLogin = (user) => {
        const publicUser = buildPublicUser(user);
        localStorage.setItem("currentUser", JSON.stringify(publicUser));
        setCurrentUser(publicUser);
        setShowLogin(false);
        setShowSignUp(false);
        setPhoneNumber("");
        setPassword("");
    };

    const handleShopOwnerLogin = (listing) => {
        setCurrentShopOwner(listing);
        setShowLogin(false);
        setShowSignUp(false);
        setShowFreeListing(false);
        setPhoneNumber("");
        setPassword("");
    };

    const handleShopOwnerLogout = () => {
        api.clearToken();
        setCurrentShopOwner(null);
        loadPlatformData();
    };

    const handleExploreVendors = () => {
        setShowLikedShops(false);
        resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    };

    const handleOpenLikedShops = () => {
        if (!currentUser) {
            toast.warning("Please login first to view your liked shops.");
            setShowLogin(true);
            return;
        }

        setShowLikedShops(true);
    };

    const handleToggleLikedShop = async (vendor) => {
        if (!currentUser) {
            toast.warning("Please login first to save favourite shops.");
            setShowLogin(true);
            return;
        }

        try {
            const res = await api.toggleLike(currentUser.phone, vendor.id);
            setLikedShopIds(res.likedShopIds || []);
            toast.success(res.liked ? `Saved ${vendor.name} to favourites!` : `Removed ${vendor.name} from favourites.`);
        } catch (err) {
            toast.error(err.message || "Failed to update favourite status");
        }
    };

    const submitOrderWithOtpProtection = async ({
        phone,
        title,
        subtitle,
        submitButtonLabel,
        executeFn,
    }) => {
        const cleanPhone = String(phone || "").replace(/\D/g, "");

        // If customer has a token matching the phone number, try direct authenticated submission first
        if (api.getToken() && currentUser?.phone === cleanPhone) {
            try {
                await executeFn();
                return;
            } catch (err) {
                console.warn("Direct authenticated submission failed, falling back to OTP verification:", err);
                const errMsg = String(err.message || "");
                // If it failed due to OTP requirement, token expiry, or auth error, clear stale token and prompt OTP
                if (
                    errMsg.includes("OTP") ||
                    errMsg.includes("verified") ||
                    errMsg.includes("Token") ||
                    errMsg.includes("401") ||
                    errMsg.includes("expired")
                ) {
                    api.clearToken();
                } else {
                    toast.error(errMsg || "Failed to submit.");
                    return;
                }
            }
        }

        // Unauthenticated guest user or expired token: Prompt OTP verification
        requestOrderOtp({
            phone: cleanPhone,
            title,
            subtitle,
            submitButtonLabel,
            action: executeFn,
        });
    };

    const handlePlaceOrder = async (e) => {
        e.preventDefault();
        if (!selectedVendor) return;

        const orderItem = selectedProduct || selectedOrderItem;
        const customerName = (orderDraft.customerName || currentUser?.name || "").trim();
        const customerPhone = String(orderDraft.customerPhone || currentUser?.phone || "").replace(/\D/g, "");
        const houseFlat = (orderDraft.houseFlat || "").trim();
        const streetArea = (orderDraft.streetArea || "").trim();
        const landmark = (orderDraft.landmark || "").trim();
        const state = (orderDraft.state || "").trim();
        const effectiveCity = (orderDraft.isCustomCity ? orderDraft.customCity : orderDraft.city || "").trim();
        const pincode = String(orderDraft.pincode || "").replace(/\D/g, "");

        if (!orderItem) {
            toast.info("Please touch or select a product above to order.");
            return;
        }

        if (!customerName) {
            toast.error("Please enter your full name.");
            return;
        }

        if (!/^\d{10}$/.test(customerPhone)) {
            toast.error("Please enter a valid 10-digit mobile number.");
            return;
        }

        if (!houseFlat) {
            toast.error("Please enter your House number / Flat / Building name.");
            return;
        }

        if (!streetArea) {
            toast.error("Please enter your Road / Street / Area / Sector.");
            return;
        }

        if (!state) {
            toast.error("Please select your State.");
            return;
        }

        if (!effectiveCity) {
            toast.error("Please select or enter your City.");
            return;
        }

        if (!/^\d{6}$/.test(pincode)) {
            toast.error("Please enter a valid 6-digit PIN code.");
            return;
        }

        const productOptions = Array.isArray(orderItem.options) ? orderItem.options : [];
        const missingOption = productOptions.find((option) => {
            const values = Array.isArray(option.values) ? option.values : [];
            return values.length > 0 && !orderDraft.selectedOptions?.[option.name];
        });

        if (missingOption) {
            toast.warning(`Please select ${missingOption.name} before sending the order.`);
            return;
        }

        const priceAmount = Number(String(orderItem.price || "").replace(/,/g, "").match(/\d+/)?.[0] || 0);
        const quantity = Math.max(1, Number(orderDraft.quantity || 1));

        const addressComponents = [
            houseFlat,
            streetArea,
            landmark ? `Landmark: ${landmark}` : null,
            `${effectiveCity}, ${state} - ${pincode}`
        ].filter(Boolean);

        const deliveryAddress = addressComponents.join(", ");

        const newOrder = {
            id: `order-${Date.now()}`,
            shopId: String(selectedVendor.id),
            shopName: selectedVendor.name,
            productName: orderItem.name,
            price: orderItem.price || "Ask for price",
            quantity,
            selectedOptions: orderDraft.selectedOptions || {},
            totalAmount: priceAmount * quantity,
            deliveryAddress: deliveryAddress,
            customerName,
            customerPhone,
            source: "Customer listing",
            status: "pending",
        };

        const executeOrder = async (otpCode = "") => {
            const payload = { ...newOrder };
            if (otpCode) {
                payload.otp = otpCode;
            }
            const saved = await api.createOrder(payload);
            if (saved?.token) {
                api.setToken(saved.token);
            }
            setShopOrders((prev) => [saved, ...prev]);
            setSelectedProduct(null);

            storeDeliveryAddress({
                customerName,
                customerPhone,
                houseFlat,
                streetArea,
                landmark,
                state,
                city: orderDraft.city,
                customCity: orderDraft.customCity,
                isCustomCity: orderDraft.isCustomCity,
                pincode,
            });

            setOrderDraft({
                productName: "",
                quantity: 1,
                deliveryAddress: "",
                houseFlat,
                streetArea,
                landmark,
                state,
                city: orderDraft.city,
                customCity: orderDraft.customCity,
                isCustomCity: orderDraft.isCustomCity,
                pincode,
                customerName: currentUser?.name || customerName,
                customerPhone: currentUser?.phone || customerPhone,
                selectedOptions: {},
                bookingDate: "",
                bookingSlot: "",
                bookingNotes: "",
                inquiryMessage: "",
            });
            if (!currentUser) {
                const guestUser = {
                    name: customerName,
                    phone: customerPhone,
                    role: "Customer",
                };
                localStorage.setItem("currentUser", JSON.stringify(guestUser));
                setCurrentUser(guestUser);
            }
            setOrderOtpState((prev) => ({ ...prev, isOpen: false }));
            toast.success(`🎉 Order placed successfully! ID #${saved.id?.slice(-6) || ""}.`);
        };

        submitOrderWithOtpProtection({
            phone: customerPhone,
            title: "Verify Mobile to Place Order",
            subtitle: `Confirm your order for "${orderItem.name}".`,
            submitButtonLabel: "Verify OTP & Place Order",
            executeFn: executeOrder,
        });
    };

    const handlePlaceBooking = async (e) => {
        e.preventDefault();
        if (!selectedVendor || !selectedProduct) return;

        const customerName = (orderDraft.customerName || currentUser?.name || "").trim();
        const customerPhone = String(orderDraft.customerPhone || currentUser?.phone || "").replace(/\D/g, "");

        if (!customerName || !/^\d{10}$/.test(customerPhone)) {
            toast.error("Please enter your name and a valid 10-digit mobile number.");
            return;
        }

        if (!orderDraft.bookingDate) {
            toast.error("Please select a preferred date for your class or appointment.");
            return;
        }

        const productOptions = Array.isArray(selectedProduct.options) ? selectedProduct.options : [];
        const missingOption = productOptions.find((option) => {
            const values = Array.isArray(option.values) ? option.values : [];
            return values.length > 0 && !orderDraft.selectedOptions?.[option.name];
        });

        if (missingOption) {
            toast.warning(`Please select ${missingOption.name} before booking.`);
            return;
        }

        const priceAmount = Number(String(selectedProduct.price || "").replace(/,/g, "").match(/\d+/)?.[0] || 0);
        const chosenSlot = orderDraft.bookingSlot || "07:00 AM - 08:30 AM (Morning)";
        const newBooking = {
            id: `booking-${Date.now()}`,
            shopId: String(selectedVendor.id),
            shopName: selectedVendor.name,
            productName: selectedProduct.name,
            price: selectedProduct.price || "Free",
            quantity: 1,
            selectedOptions: {
                ...(orderDraft.selectedOptions || {}),
                "Booking Date": orderDraft.bookingDate,
                "Slot / Batch": chosenSlot,
                Type: "Booking / Appointment",
            },
            totalAmount: priceAmount,
            deliveryAddress: `Booking Date: ${orderDraft.bookingDate} | Slot: ${chosenSlot}${orderDraft.bookingNotes ? ` | Note: ${orderDraft.bookingNotes.trim()}` : ""}`,
            customerName,
            customerPhone,
            source: "Online Booking / Appointment",
            status: "pending",
        };

        const executeBooking = async (otpCode = "") => {
            const payload = { ...newBooking };
            if (otpCode) {
                payload.otp = otpCode;
            }
            const saved = await api.createOrder(payload);
            if (saved?.token) {
                api.setToken(saved.token);
            }
            setShopOrders((prev) => [saved, ...prev]);
            setSelectedProduct(null);
            setOrderDraft({
                productName: "",
                quantity: 1,
                deliveryAddress: "",
                customerName: currentUser?.name || customerName,
                customerPhone: currentUser?.phone || customerPhone,
                selectedOptions: {},
                bookingDate: "",
                bookingSlot: "",
                bookingNotes: "",
                inquiryMessage: "",
            });
            if (!currentUser) {
                const guestUser = {
                    name: customerName,
                    phone: customerPhone,
                    role: "Customer",
                };
                localStorage.setItem("currentUser", JSON.stringify(guestUser));
                setCurrentUser(guestUser);
            }
            setOrderOtpState((prev) => ({ ...prev, isOpen: false }));
            toast.success(`🎉 Booking request sent to ${selectedVendor.name}! Slot reserved.`);
        };

        submitOrderWithOtpProtection({
            phone: customerPhone,
            title: "Verify Mobile to Book Slot",
            subtitle: `Confirm booking with ${selectedVendor.name}.`,
            submitButtonLabel: "Verify OTP & Confirm Booking",
            executeFn: executeBooking,
        });
    };

    const handleSendInquiry = async (e) => {
        e.preventDefault();
        if (!selectedVendor || !selectedProduct) return;

        const customerName = (orderDraft.customerName || currentUser?.name || "").trim();
        const customerPhone = String(orderDraft.customerPhone || currentUser?.phone || "").replace(/\D/g, "");

        if (!customerName || !/^\d{10}$/.test(customerPhone)) {
            toast.error("Please enter your name and a valid 10-digit mobile number for callback.");
            return;
        }

        const newInquiry = {
            id: `inquiry-${Date.now()}`,
            shopId: String(selectedVendor.id),
            shopName: selectedVendor.name,
            productName: selectedProduct.name,
            price: selectedProduct.price || "Inquiry",
            quantity: 1,
            selectedOptions: {
                Type: "Showcase Inquiry",
            },
            totalAmount: 0,
            deliveryAddress: `Showcase Inquiry: ${orderDraft.inquiryMessage?.trim() || "Customer requested details / callback about this post"}`,
            customerName,
            customerPhone,
            source: "Showcase Post Inquiry",
            status: "pending",
        };

        const executeInquiry = async (otpCode = "") => {
            const payload = { ...newInquiry };
            if (otpCode) {
                payload.otp = otpCode;
            }
            const saved = await api.createOrder(payload);
            if (saved?.token) {
                api.setToken(saved.token);
            }
            setShopOrders((prev) => [saved, ...prev]);
            setSelectedProduct(null);
            setOrderDraft({
                productName: "",
                quantity: 1,
                deliveryAddress: "",
                customerName: currentUser?.name || customerName,
                customerPhone: currentUser?.phone || customerPhone,
                selectedOptions: {},
                bookingDate: "",
                bookingSlot: "",
                bookingNotes: "",
                inquiryMessage: "",
            });
            if (!currentUser) {
                const guestUser = {
                    name: customerName,
                    phone: customerPhone,
                    role: "Customer",
                };
                localStorage.setItem("currentUser", JSON.stringify(guestUser));
                setCurrentUser(guestUser);
            }
            setOrderOtpState((prev) => ({ ...prev, isOpen: false }));
            toast.success(`🎉 Callback request sent to ${selectedVendor.name}! They will contact you shortly.`);
        };

        submitOrderWithOtpProtection({
            phone: customerPhone,
            title: "Verify Mobile for Callback",
            subtitle: `Verify your number so ${selectedVendor.name} can contact you.`,
            submitButtonLabel: "Verify & Request Callback",
            executeFn: executeInquiry,
        });
    };

    const handlePlaceCartOrder = async (e) => {
        e.preventDefault();
        if (!selectedVendor || currentShopCart.length === 0) return;

        const customerName = (cartOrderDraft.customerName || currentUser?.name || "").trim();
        const customerPhone = String(cartOrderDraft.customerPhone || currentUser?.phone || "").replace(/\D/g, "");
        const houseFlat = (cartOrderDraft.houseFlat || "").trim();
        const streetArea = (cartOrderDraft.streetArea || "").trim();
        const landmark = (cartOrderDraft.landmark || "").trim();
        const state = (cartOrderDraft.state || "").trim();
        const effectiveCity = (cartOrderDraft.isCustomCity ? cartOrderDraft.customCity : cartOrderDraft.city || "").trim();
        const pincode = String(cartOrderDraft.pincode || "").replace(/\D/g, "");

        if (!customerName) {
            toast.error("Please enter your full name.");
            return;
        }

        if (!/^\d{10}$/.test(customerPhone)) {
            toast.error("Please enter a valid 10-digit mobile number.");
            return;
        }

        if (!houseFlat) {
            toast.error("Please enter your House number / Flat / Building name.");
            return;
        }

        if (!streetArea) {
            toast.error("Please enter your Road / Street / Area / Sector.");
            return;
        }

        if (!state) {
            toast.error("Please select your State.");
            return;
        }

        if (!effectiveCity) {
            toast.error("Please select or enter your City.");
            return;
        }

        if (!/^\d{6}$/.test(pincode)) {
            toast.error("Please enter a valid 6-digit PIN code.");
            return;
        }

        const addressComponents = [
            houseFlat,
            streetArea,
            landmark ? `Landmark: ${landmark}` : null,
            `${effectiveCity}, ${state} - ${pincode}`
        ].filter(Boolean);

        const deliveryAddress = addressComponents.join(", ");

        const itemsSummary = currentShopCart
            .map((c) => {
                const optParts = Object.entries(c.selectedOptions || {}).map(([k, v]) => `${k}:${v}`).join(", ");
                return `${c.productName}${optParts ? ` (${optParts})` : ""} × ${c.quantity}`;
            })
            .join(" + ");

        const newOrder = {
            id: `order-cart-${Date.now()}`,
            shopId: String(selectedVendor.id),
            shopName: selectedVendor.name,
            productName: itemsSummary,
            price: `₹${currentShopCartTotal.toLocaleString()}`,
            quantity: currentShopCartCount,
            selectedOptions: {
                "Items Breakdown": currentShopCart.map((c) => ({
                    name: c.productName,
                    qty: c.quantity,
                    price: c.price,
                    options: c.selectedOptions,
                })),
                "Total Items": currentShopCartCount,
                "Order Type": "Multi-item Cart Order",
            },
            totalAmount: currentShopCartTotal,
            deliveryAddress: deliveryAddress,
            customerName: customerName,
            customerPhone: customerPhone,
            source: "Multi-item Cart",
            status: "pending",
        };

        const executeCartOrder = async (otpCode = "") => {
            const payload = { ...newOrder };
            if (otpCode) {
                payload.otp = otpCode;
            }
            const saved = await api.createOrder(payload);
            if (saved?.token) {
                api.setToken(saved.token);
            }
            setShopOrders((prev) => [saved, ...prev]);
            handleClearShopCart(selectedVendor.id);
            setShowCartModal(false);

            storeDeliveryAddress({
                customerName,
                customerPhone,
                houseFlat,
                streetArea,
                landmark,
                state,
                city: cartOrderDraft.city,
                customCity: cartOrderDraft.customCity,
                isCustomCity: cartOrderDraft.isCustomCity,
                pincode,
            });

            setCartOrderDraft({
                customerName: "",
                customerPhone: "",
                deliveryAddress: "",
                houseFlat,
                streetArea,
                landmark,
                state,
                city: cartOrderDraft.city,
                customCity: cartOrderDraft.customCity,
                isCustomCity: cartOrderDraft.isCustomCity,
                pincode,
            });
            if (!currentUser) {
                const guestUser = {
                    name: customerName,
                    phone: customerPhone,
                    role: "Customer",
                };
                localStorage.setItem("currentUser", JSON.stringify(guestUser));
                setCurrentUser(guestUser);
            }
            setOrderOtpState((prev) => ({ ...prev, isOpen: false }));
            toast.success(`🎉 Combined order placed successfully with ${selectedVendor.name}! Total: ₹${currentShopCartTotal.toLocaleString()}`);
        };

        submitOrderWithOtpProtection({
            phone: customerPhone,
            title: "Verify Mobile for Cart Order",
            subtitle: `Confirm your combined order of ${currentShopCartCount} items.`,
            submitButtonLabel: "Verify OTP & Confirm Order",
            executeFn: executeCartOrder,
        });
    };

    const renderInlineForm = (item, itemType) => {
        if (!item || !selectedVendor) return null;
        const cleanVendorPhone = String(selectedVendor.businessMoNumber || selectedVendor.phone || "9825012345").replace(/\D/g, "");

        if (itemType === "booking") {
            return (
                <div className="inline-action-wrapper" onClick={(e) => e.stopPropagation()}>
                    <form className="customerOrderForm inline-order-form booking-active" onSubmit={handlePlaceBooking}>
                        <div className="order-form-header">
                            <div className="order-form-title">
                                <h4><FaCalendarCheck /> Book Class / Appointment</h4>
                                <span className="order-vendor-subtitle">With {selectedVendor.name}</span>
                            </div>
                            <button
                                type="button"
                                className="close-order-btn"
                                onClick={handleCancelOrder}
                                title="Cancel / Close booking"
                                aria-label="Close"
                            >
                                ✕
                            </button>
                        </div>

                        <div className="selected-product-card booking-card">
                            <span
                                className="selected-product-thumb"
                                style={getImageBackground(item.image || item.photo || selectedVendor.profileImage || selectedVendor.image)}
                            ></span>
                            <div className="selected-product-info">
                                <span className="selected-tag booking-tag">Bookable Service</span>
                                <strong title={item.name}>{item.name}</strong>
                                <span className="selected-price">{item.price}</span>
                                {item.meta && <small className="booking-meta-pill">{item.meta}</small>}
                            </div>
                        </div>

                        <div className="order-trust-pill booking-trust">
                            <span>⚡ Instant Booking Request • Direct Confirmation • 0% Commission</span>
                        </div>

                        {(item.options || []).map((option) => (
                            <div className="orderOptionGroup" key={option.name}>
                                <strong>Select {option.name}:</strong>
                                <div>
                                    {(option.values || []).map((value) => (
                                        <button
                                            type="button"
                                            key={value}
                                            className={orderDraft.selectedOptions?.[option.name] === value ? "selected" : ""}
                                            onClick={() => setOrderDraft({
                                                ...orderDraft,
                                                selectedOptions: {
                                                    ...(orderDraft.selectedOptions || {}),
                                                    [option.name]: value,
                                                },
                                            })}
                                        >
                                            {value}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        ))}

                        {/* Preferred Date Selector */}
                        <div className="booking-field-group">
                            <label className="booking-field-label">
                                <FaCalendarAlt /> <b>Select Preferred Date:</b> *
                            </label>
                            <div className="booking-quick-dates">
                                {[
                                    { label: "Today", date: new Date().toISOString().split("T")[0] },
                                    { label: "Tomorrow", date: new Date(Date.now() + 86400000).toISOString().split("T")[0] },
                                    {
                                        label: "This Weekend",
                                        date: (() => {
                                            const d = new Date();
                                            const day = d.getDay();
                                            const diff = (6 - day + 7) % 7 || 7;
                                            d.setDate(d.getDate() + diff);
                                            return d.toISOString().split("T")[0];
                                        })(),
                                    },
                                ].map((d) => (
                                    <button
                                        key={d.label}
                                        type="button"
                                        className={`booking-date-pill ${orderDraft.bookingDate === d.date ? "active" : ""}`}
                                        onClick={() => setOrderDraft({ ...orderDraft, bookingDate: d.date })}
                                    >
                                        {d.label}
                                    </button>
                                ))}
                            </div>
                            <input
                                type="date"
                                min={new Date().toISOString().split("T")[0]}
                                value={orderDraft.bookingDate || new Date().toISOString().split("T")[0]}
                                onChange={(e) => setOrderDraft({ ...orderDraft, bookingDate: e.target.value })}
                                required
                                className="booking-date-input"
                            />
                        </div>

                        {/* Preferred Time Slot / Batch */}
                        <div className="booking-field-group">
                            <label className="booking-field-label">
                                <FaClock /> <b>Select Time Slot / Batch:</b>
                            </label>
                            <div className="booking-quick-slots">
                                {[
                                    ...(selectedVendor.slots && selectedVendor.slots.length > 0
                                        ? selectedVendor.slots
                                        : [
                                            "07:00 AM - 08:30 AM (Morning)",
                                            "09:30 AM - 11:00 AM (Mid-Day)",
                                            "05:00 PM - 06:30 PM (Evening)",
                                            "07:00 PM - 08:30 PM (Night)",
                                        ]),
                                ].map((slot) => (
                                    <button
                                        key={slot}
                                        type="button"
                                        className={`booking-slot-pill ${orderDraft.bookingSlot === slot ? "active" : ""}`}
                                        onClick={() => setOrderDraft({ ...orderDraft, bookingSlot: slot })}
                                    >
                                        {slot}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Contact & Health Notes */}
                        <div className="order-input-stack">
                            <input
                                value={orderDraft.customerName || currentUser?.name || ""}
                                onChange={(e) => setOrderDraft({ ...orderDraft, customerName: e.target.value })}
                                placeholder="Your Full Name (Required)"
                                required
                            />
                            <input
                                value={orderDraft.customerPhone || currentUser?.phone || ""}
                                onChange={(e) => setOrderDraft({ ...orderDraft, customerPhone: e.target.value })}
                                placeholder="10-digit Mobile Number (Required)"
                                maxLength={10}
                                required
                            />
                            <textarea
                                value={orderDraft.bookingNotes || ""}
                                onChange={(e) => setOrderDraft({ ...orderDraft, bookingNotes: e.target.value })}
                                placeholder="Special requests, health notes, beginner/advanced level (Optional)"
                                rows={2}
                            />
                        </div>

                        <div className="order-form-actions">
                            <button className="primary-action order-submit-btn booking-confirm-btn" type="submit">
                                <FaCalendarCheck /> Confirm & Request Booking ({item.price})
                            </button>
                            <button
                                type="button"
                                className="order-cancel-link"
                                onClick={handleCancelOrder}
                            >
                                ✕ Cancel & Close
                            </button>
                        </div>
                    </form>
                </div>
            );
        }

        if (itemType === "showcase") {
            return (
                <div className="inline-action-wrapper" onClick={(e) => e.stopPropagation()}>
                    <div className="customerOrderForm inline-order-form showcase-active">
                        <div className="order-form-header">
                            <div className="order-form-title">
                                <h4><FaImages /> Showcase Post Details</h4>
                                <span className="order-vendor-subtitle">By {selectedVendor.name}</span>
                            </div>
                            <button
                                type="button"
                                className="close-order-btn"
                                onClick={handleCancelOrder}
                                title="Cancel / Close showcase"
                                aria-label="Close"
                            >
                                ✕
                            </button>
                        </div>

                        <div
                            className="showcase-banner-img"
                            style={getImageBackground(item.image || item.photo || selectedVendor.profileImage || selectedVendor.image)}
                        >
                            <span className="showcase-banner-badge"><FaEye /> Showcase Item</span>
                        </div>

                        <div className="showcase-content-body">
                            <strong className="showcase-title">{item.name}</strong>
                            {item.meta && <span className="showcase-meta">{item.meta}</span>}
                            {item.price && item.price !== "Ask for price" && item.price !== "View Details" && (
                                <p className="showcase-price-tag"><b>Pricing / Fee:</b> {item.price}</p>
                            )}
                            <p className="showcase-description">
                                {item.description || "View photos and details. If you would like more information, feel free to contact the vendor directly below."}
                            </p>
                        </div>

                        <div className="showcase-direct-actions">
                            <a
                                href={`https://wa.me/91${cleanVendorPhone}?text=${encodeURIComponent(`Hello ${selectedVendor.name}, I saw your post "${item.name}" on VyaparHub and would like more details!`)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="showcase-btn-whatsapp"
                            >
                                <FaWhatsapp /> Contact on WhatsApp
                            </a>
                            <a
                                href={`tel:+91${cleanVendorPhone}`}
                                className="showcase-btn-call"
                            >
                                <FaPhoneAlt /> Call Vendor
                            </a>
                        </div>

                        <form className="showcase-callback-box" onSubmit={handleSendInquiry}>
                            <div className="showcase-callback-header">
                                <strong><FaPaperPlane /> Request Quick Callback</strong>
                                <small>Leave your phone number and {selectedVendor.name} will call or message you.</small>
                            </div>
                            <div className="order-input-stack">
                                <input
                                    value={orderDraft.customerName || currentUser?.name || ""}
                                    onChange={(e) => setOrderDraft({ ...orderDraft, customerName: e.target.value })}
                                    placeholder="Your Full Name (Required)"
                                    required
                                />
                                <input
                                    value={orderDraft.customerPhone || currentUser?.phone || ""}
                                    onChange={(e) => setOrderDraft({ ...orderDraft, customerPhone: e.target.value })}
                                    placeholder="10-digit Mobile Number (Required)"
                                    maxLength={10}
                                    required
                                />
                                <input
                                    value={orderDraft.inquiryMessage || ""}
                                    onChange={(e) => setOrderDraft({ ...orderDraft, inquiryMessage: e.target.value })}
                                    placeholder="Note / Question (e.g. Please share fee structure & class timings)"
                                />
                                <button className="primary-action showcase-inquiry-btn" type="submit">
                                    <FaPaperPlane /> Request Callback From Vendor
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            );
        }

        // Standard Order Item
        const itemPriceNum = Number(String(item.price || "").replace(/,/g, "").match(/\d+/)?.[0] || 0);
        const itemTotal = itemPriceNum * Math.max(1, Number(orderDraft.quantity || 1));

        return (
            <div className="inline-action-wrapper" onClick={(e) => e.stopPropagation()}>
                <form className="customerOrderForm inline-order-form" onSubmit={handlePlaceOrder}>
                    <div className="order-form-header">
                        <div className="order-form-title">
                            <h4><FaShoppingCart /> Order & Checkout</h4>
                            <span className="order-vendor-subtitle">From {selectedVendor.name}</span>
                        </div>
                        <button
                            type="button"
                            className="close-order-btn"
                            onClick={handleCancelOrder}
                            title="Cancel / Close order"
                            aria-label="Close"
                        >
                            ✕
                        </button>
                    </div>

                    <div className="selected-product-card">
                        <span
                            className="selected-product-thumb"
                            style={getImageBackground(item.image || item.photo || selectedVendor.profileImage || selectedVendor.image)}
                        ></span>
                        <div className="selected-product-info">
                            <span className="selected-tag">Selected Item</span>
                            <strong title={item.name}>{item.name}</strong>
                            <span className="selected-price">{item.price}</span>
                        </div>
                    </div>

                    <div className="order-trust-pill">
                        <span>⚡ Instant Checkout • Cash / UPI on Delivery</span>
                    </div>

                    {(item.options || []).map((option) => (
                        <div className="orderOptionGroup" key={option.name}>
                            <strong>Select {option.name}:</strong>
                            <div>
                                {(option.values || []).map((value) => (
                                    <button
                                        type="button"
                                        key={value}
                                        className={orderDraft.selectedOptions?.[option.name] === value ? "selected" : ""}
                                        onClick={() => setOrderDraft({
                                            ...orderDraft,
                                            selectedOptions: {
                                                ...(orderDraft.selectedOptions || {}),
                                                [option.name]: value,
                                            },
                                        })}
                                    >
                                        {value}
                                    </button>
                                ))}
                            </div>
                        </div>
                    ))}

                    <div className="order-quantity-row">
                        <div className="qty-left">
                            <span className="qty-label">Quantity</span>
                            <div className="qty-stepper">
                                <button
                                    type="button"
                                    onClick={() => setOrderDraft((prev) => ({
                                        ...prev,
                                        quantity: Math.max(1, Number(prev.quantity || 1) - 1)
                                    }))}
                                    aria-label="Decrease quantity"
                                >
                                    <FaMinus />
                                </button>
                                <input
                                    type="number"
                                    min="1"
                                    value={orderDraft.quantity}
                                    onChange={(e) => setOrderDraft({ ...orderDraft, quantity: Math.max(1, Number(e.target.value) || 1) })}
                                />
                                <button
                                    type="button"
                                    onClick={() => setOrderDraft((prev) => ({
                                        ...prev,
                                        quantity: Number(prev.quantity || 1) + 1
                                    }))}
                                    aria-label="Increase quantity"
                                >
                                    <FaPlus />
                                </button>
                            </div>
                        </div>
                        <div className="order-total-preview">
                            <span>Item Total</span>
                            <strong>₹{itemTotal.toLocaleString()}</strong>
                        </div>
                    </div>

                    <AddressInputGroup
                        draft={orderDraft}
                        setDraft={setOrderDraft}
                        currentUser={currentUser}
                    />

                    <div className="order-form-actions-split">
                        <button
                            type="button"
                            className="inline-cart-add-btn"
                            onClick={() => {
                                handleAddToCart(item, orderDraft.selectedOptions, orderDraft.quantity);
                                handleCancelOrder();
                            }}
                        >
                            <FaShoppingCart /> Add to Shop Cart
                        </button>
                        <button className="primary-action order-submit-btn" type="submit">
                            <FaBolt /> Buy Now (₹{itemTotal.toLocaleString()})
                        </button>
                    </div>

                    <button
                        type="button"
                        className="order-cancel-link"
                        onClick={handleCancelOrder}
                    >
                        ✕ Cancel & Close
                    </button>
                </form>
            </div>
        );
    };


    if (showAdminPage) {
        return <AdminNavigation onLogout={handleLogout} />;
    }

    if (currentShopOwner) {
        return <ShopOwnerLogin listing={currentShopOwner} onLogout={handleShopOwnerLogout} />;
    }

    return (
        <>
            <ToastContainer />
            <MyOrdersModal
                isOpen={showMyOrders}
                onClose={() => setShowMyOrders(false)}
                orders={shopOrders}
                customerPhone={currentUser?.phone}
                onExplore={handleExploreVendors}
                onCancelOrder={handleCancelCustomerOrder}
                onDeleteOrder={handleDeleteCustomerOrder}
            />
            <OtpVerificationModal
                isOpen={orderOtpState.isOpen}
                phone={orderOtpState.phone}
                purpose={orderOtpState.purpose}
                title={orderOtpState.title}
                subtitle={orderOtpState.subtitle}
                submitButtonLabel={orderOtpState.submitButtonLabel}
                initialDevOtp={orderOtpState.initialDevOtp}
                onVerified={async (cleanOtp) => {
                    if (orderOtpState.pendingAction) {
                        await orderOtpState.pendingAction(cleanOtp);
                    }
                }}
                onClose={() => setOrderOtpState((prev) => ({ ...prev, isOpen: false }))}
            />
            <ImageLightboxModal
                isOpen={lightboxState.isOpen}
                onClose={() => setLightboxState((prev) => ({ ...prev, isOpen: false }))}
                images={lightboxState.images}
                initialIndex={lightboxState.initialIndex}
                title={lightboxState.title}
                price={lightboxState.price}
                meta={lightboxState.meta}
                onOrder={lightboxState.onOrder}
                orderButtonText={lightboxState.orderButtonText}
            />
            {!showFreeListing && (
                <section className={`home-content ${showLogin || showSignUp ? "blurred" : ""}`}>
                    <HomeNavigation
                        inputValue={inputValue}
                        handleKeyPress={handleKeyPress}
                        handlSearch={handlSearch}
                        handleInputChange={handleSearchInputChange}
                        vendors={vendors}
                        onSelectSuggestion={handleSelectSuggestion}
                        setShowLogin={setShowLogin}
                        setShowFreeListing={setShowFreeListing}
                        currentUser={currentUser}
                        onLogout={handleUserLogout}
                        onOpenLikedShops={handleOpenLikedShops}
                        onOpenMyOrders={() => {
                            if (!currentUser) {
                                toast.warning("Please log in to track your orders.");
                                setShowLogin(true);
                                return;
                            }
                            setShowMyOrders(true);
                        }}
                        likedCount={likedShopIds.length}
                        myOrdersCount={
                            currentUser
                                ? shopOrders.filter(
                                      (o) =>
                                          String(o.customerPhone || "").replace(/\D/g, "") ===
                                          String(currentUser.phone || "").replace(/\D/g, "")
                                  ).length
                                : 0
                        }
                    />

                    <main className="marketplace-shell">
                        <section className="hero-panel">
                            <div className="hero-copy">
                                <span className="eyebrow"><IoShieldCheckmark /> 100% Verified Local Business Network</span>
                                <h1>Discover top local shops, order authentic food, and book trusted services.</h1>
                                <p>
                                    Connect directly with 150+ verified merchants across Ahmedabad. Order authentic gourmet food,
                                    designer fashion, certified Apple/Android repairs, luxury salon treatments, and on-demand home care with instant WhatsApp tracking.
                                </p>
                                <div className="hero-actions">
                                    <button className="primary-action" onClick={handleExploreVendors}>Explore Verified Vendors</button>
                                    <button className="secondary-action" onClick={() => setShowFreeListing(true)}>List Your Business Free</button>
                                </div>
                            </div>
                            <div className="hero-card">
                                <div className="hero-card-top">
                                    <span>Active Platform Demand</span>
                                    <strong>2,000+ Daily</strong>
                                </div>
                                <div className="hero-meter">
                                    <span style={{ width: `98%` }}></span>
                                </div>
                                <div className="hero-mini-list">
                                    <p><FaCheckCircle style={{ color: "#10b981" }} /> 150+ Verified Merchant Listings</p>
                                    <p><FaStar style={{ color: "#f59e0b" }} /> 4.9 ★ Average Customer Rating</p>
                                    <p><FaWhatsapp style={{ color: "#25d366" }} /> Instant WhatsApp Direct Connect</p>
                                    <p><FaCalendarCheck style={{ color: "#3b82f6" }} /> Zero Commission • Direct Merchant Support</p>
                                </div>
                            </div>
                        </section>

                        {showLikedShops ? (
                            <section className="likedShopsPanel">
                                <div className="section-heading row">
                                    <div>
                                        <span>Saved</span>
                                        <h3>{likedVendors.length} liked shops</h3>
                                    </div>
                                    <button className="map-filter" type="button" onClick={() => setShowLikedShops(false)}>All shops</button>
                                </div>

                                <div className="likedShopGrid">
                                    {likedVendors.length === 0 ? (
                                        <div className="empty-state">
                                            <FaHeart />
                                            <strong>No liked shops yet</strong>
                                            <p>Tap the heart on any shop profile to save it here.</p>
                                        </div>
                                    ) : likedVendors.map((vendor) => (
                                        <article className="likedShopCard" key={vendor.id}>
                                            <span className="likedShopArt" style={getImageBackground(vendor.profileImage || vendor.image)}></span>
                                            <div>
                                                <strong>{vendor.name}</strong>
                                                <p><FaMapMarkerAlt /> {vendor.area} - {vendor.distance}</p>
                                                <span>{vendor.categoryName || vendor.category}</span>
                                            </div>
                                            <button
                                                className="likedRemoveBtn"
                                                type="button"
                                                onClick={() => handleToggleLikedShop(vendor)}
                                            >
                                                Remove
                                            </button>
                                            <button
                                                className="primary-action"
                                                type="button"
                                                onClick={() => {
                                                    setSelectedVendorId(vendor.id);
                                                    setShowLikedShops(false);
                                                }}
                                            >
                                                View Shop
                                            </button>
                                        </article>
                                    ))}
                                </div>
                            </section>
                        ) : (
                        <section className="market-grid">
                            <aside className="category-rail">
                                <div className="section-heading">
                                    <span>Browse</span>
                                    <h3>Categories</h3>
                                </div>
                                <div className="category-list">
                                    {categories.map((category) => {
                                        const Icon = category.icon;
                                        return (
                                            <button
                                                className={`category-pill ${activeCategory === category.id ? "active" : ""}`}
                                                key={category.id}
                                                onClick={() => handleCategoryChange(category.id)}
                                            >
                                                {Icon ? (
                                                    <Icon />
                                                ) : category.imagePreview ? (
                                                    <img className="category-image" src={category.imagePreview} alt="" />
                                                ) : (
                                                    <span className="category-letter">{category.fallbackText}</span>
                                                )}
                                                <span>{category.label}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                                <div className="onboard-note">
                                    <IoSparkles />
                                    <p>Admin can create new categories first, then add each listing to one selected category.</p>
                                </div>
                            </aside>

                            <section className="vendor-results">
                                <div className="section-heading row" ref={resultsRef}>
                                    <div>
                                        <span>Near you</span>
                                        <h3>{filteredVendors.length} Ahmedabad vendors</h3>
                                    </div>
                                    <button className="map-filter"><FaMapMarkerAlt /> 6 km</button>
                                </div>

                                <div className="vendor-list">
                                    {filteredVendors.length === 0 ? (
                                        <div className="empty-state">
                                            <FaStore />
                                            <strong>No listings yet</strong>
                                            <p>Add categories and listings from the admin side to show businesses here.</p>
                                        </div>
                                    ) : filteredVendors.map((vendor) => {
                                        const matchedItems = getMatchingItems(vendor, searchText);
                                        return (
                                        <button
                                            className={`vendor-card ${selectedVendor?.id === vendor.id ? "selected" : ""}`}
                                            key={vendor.id}
                                            onClick={() => handleSelectVendor(vendor)}
                                        >
                                            <span className="vendor-art" style={getImageBackground(vendor.profileImage || vendor.image)}></span>
                                            <span className="vendor-info">
                                                <span className="vendor-title-row">
                                                    <strong>{vendor.name}</strong>
                                                    <span><FaStar /> {vendor.rating}</span>
                                                </span>
                                                <span className="vendor-meta"><FaMapMarkerAlt /> {vendor.area} - {vendor.distance}</span>
                                                {searchText && matchedItems.length > 0 && (
                                                    <div className="vendor-matched-item-badge">
                                                        <FaSearch /> Matched: <strong>{matchedItems[0].name}</strong> ({matchedItems[0].price})
                                                        {matchedItems.length > 1 && <span className="extra-matches-count">+{matchedItems.length - 1} more</span>}
                                                    </div>
                                                )}
                                                <span className="vendor-tags">
                                                    <em>{vendor.tag}</em>
                                                    <em>{vendor.price}</em>
                                                </span>
                                            </span>
                                        </button>
                                        );
                                    })}
                                </div>
                            </section>

                            {selectedVendor ? (
                            <aside className="profile-panel">
                                <div className="profile-cover" style={getImageBackground(selectedVendor.profileImage || selectedVendor.image)}>
                                    <button
                                        className={`save-btn ${likedShopIds.includes(selectedVendor.id) ? "liked" : ""}`}
                                        type="button"
                                        onClick={() => handleToggleLikedShop(selectedVendor)}
                                        aria-label={likedShopIds.includes(selectedVendor.id) ? "Unlike shop" : "Like shop"}
                                    >
                                        {likedShopIds.includes(selectedVendor.id) ? <FaHeart /> : <FaRegHeart />}
                                    </button>
                                </div>
                                <div className="profile-content">
                                    <div className="profile-title">
                                        <div>
                                            <span className="verified"><FaCheckCircle /> Verified Merchant</span>
                                            <h2>{selectedVendor.name}</h2>
                                            <p><FaMapMarkerAlt /> {selectedVendor.area} - {selectedVendor.distance}</p>
                                            {selectedVendor.owner && <p><FaPhoneAlt /> Owner: {selectedVendor.owner}</p>}
                                            {selectedVendor.phone && <p><FaPhoneAlt /> +91 {selectedVendor.phone}</p>}
                                        </div>
                                        <div className="rating-box">
                                            <FaStar />
                                            <strong>{selectedVendor.rating}</strong>
                                            <span>{selectedVendor.reviews}</span>
                                        </div>
                                    </div>

                                    {/* Instant Merchant Connect Bar */}
                                    <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", margin: "14px 0" }}>
                                        <a
                                            href={`https://wa.me/91${selectedVendor.phone}?text=${encodeURIComponent(`Hi ${selectedVendor.name}, I discovered your business on VyaparHub and would like to inquire / order!`)}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            style={{
                                                flex: 1,
                                                minWidth: "140px",
                                                display: "flex",
                                                alignItems: "center",
                                                justifyContent: "center",
                                                gap: "8px",
                                                background: "#25d366",
                                                color: "#ffffff",
                                                padding: "10px 14px",
                                                borderRadius: "12px",
                                                fontWeight: 700,
                                                textDecoration: "none",
                                                fontSize: "13.5px",
                                                boxShadow: "0 4px 10px rgba(37, 211, 102, 0.25)",
                                            }}
                                        >
                                            <FaWhatsapp style={{ fontSize: "18px" }} /> Order on WhatsApp
                                        </a>
                                        <a
                                            href={`tel:+91${selectedVendor.phone}`}
                                            style={{
                                                display: "flex",
                                                alignItems: "center",
                                                justifyContent: "center",
                                                gap: "6px",
                                                background: "#f8fafc",
                                                color: "#1e293b",
                                                padding: "10px 14px",
                                                borderRadius: "12px",
                                                fontWeight: 600,
                                                textDecoration: "none",
                                                fontSize: "13px",
                                                border: "1px solid #cbd5e1",
                                            }}
                                        >
                                            <FaPhoneAlt /> Call
                                        </a>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                navigator.clipboard?.writeText(window.location.href);
                                                toast.success("Merchant profile link copied to clipboard!");
                                            }}
                                            style={{
                                                display: "flex",
                                                alignItems: "center",
                                                justifyContent: "center",
                                                gap: "6px",
                                                background: "#f8fafc",
                                                color: "#1e293b",
                                                padding: "10px 14px",
                                                borderRadius: "12px",
                                                fontWeight: 600,
                                                border: "1px solid #cbd5e1",
                                                cursor: "pointer",
                                            }}
                                        >
                                            <FaShareAlt /> Share
                                        </button>
                                    </div>

                                    <p className="profile-about">{selectedVendor.about}</p>

                                    <div className="highlight-grid">
                                        {(selectedVendor.highlights || ["Verified local business"]).map((item) => (
                                            <span key={item}><FaCheckCircle /> {item}</span>
                                        ))}
                                    </div>

                                    {(() => {
                                        const vendorServices = (selectedVendor.services && selectedVendor.services.length > 0)
                                            ? selectedVendor.services
                                            : (selectedVendor.products || []);
                                        const vendorItems = (selectedVendor.products && selectedVendor.products.length > 0)
                                            ? selectedVendor.products
                                            : (selectedVendor.menu && selectedVendor.menu.length > 0
                                                ? selectedVendor.menu
                                                : (selectedVendor.services || []));

                                        return selectedVendor.category === "salon" || selectedVendor.category === "home" ? (
                                            <>
                                                <div className="detail-block">
                                                    <h4>Bookable services</h4>
                                                {vendorServices.length === 0 ? (
                                                    <p style={{ color: "#64748b", fontSize: "0.9rem", padding: "10px 0", margin: 0, fontStyle: "italic" }}>
                                                        No services added yet. The vendor will add them from their dashboard.
                                                    </p>
                                                ) : (
                                                    vendorServices.map((service) => {
                                                const itemType = resolveItemActionType(service, selectedVendor.category);
                                                const actionLabel = service.actionLabel || getDefaultActionLabel(service, selectedVendor.category);
                                                const isSelected = selectedProduct?.name === service.name;
                                                const cartItem = currentShopCart.find((c) => c.name === service.name);
                                                const isSearchMatch = Boolean(
                                                    searchText &&
                                                    ((service.name || "").toLowerCase().includes(searchText) ||
                                                     (service.description || "").toLowerCase().includes(searchText) ||
                                                     (service.meta || "").toLowerCase().includes(searchText))
                                                );

                                                return (
                                                <React.Fragment key={service.name}>
                                                    <div
                                                        className={`service-row type-${itemType} ${isSelected ? "selected-product-row" : ""} ${isSearchMatch ? "search-matched-item" : ""}`}
                                                        onClick={() => handleToggleProduct(service)}
                                                        style={{ cursor: "pointer" }}
                                                    >
                                                        <span
                                                            className="item-thumb has-preview"
                                                            style={getImageBackground(service.image || service.photo || selectedVendor.profileImage || selectedVendor.image)}
                                                            title="Click to view full photo(s)"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                handleOpenProductImagePreview(service);
                                                            }}
                                                        >
                                                            {Array.isArray(service.images) && service.images.length > 1 && (
                                                                <span className="thumb-multi-badge">
                                                                    <FaImages /> {service.images.length}
                                                                </span>
                                                            )}
                                                        </span>
                                                        <div>
                                                            <div className="item-title-line">
                                                                <strong>{service.name}</strong>
                                                                {isSearchMatch && (
                                                                    <span className="item-action-pill search-matched"><FaSearch /> Matched Search</span>
                                                                )}
                                                                {itemType === "booking" && (
                                                                    <span className="item-action-pill booking"><FaCalendarCheck /> Bookable</span>
                                                                )}
                                                                {itemType === "showcase" && (
                                                                    <span className="item-action-pill showcase"><FaImages /> Showcase</span>
                                                                )}
                                                            </div>
                                                            <span>{service.time || service.meta}</span>
                                                            {service.description && (
                                                                <span className="item-desc-snippet">{service.description}</span>
                                                            )}
                                                            {(service.options || []).map((option) => (
                                                                <span className="publicProductOptions" key={option.name}>
                                                                    <b>{option.name}:</b>
                                                                    <span className="publicProductOptionValues">
                                                                        {(option.values || []).map((value) => (
                                                                            <button
                                                                                type="button"
                                                                                key={value}
                                                                                className={orderDraft.productName === service.name && orderDraft.selectedOptions?.[option.name] === value ? "selected" : ""}
                                                                                onClick={(e) => {
                                                                                    e.stopPropagation();
                                                                                    handleSelectProduct(service);
                                                                                    setOrderDraft((prev) => ({
                                                                                        ...prev,
                                                                                        selectedOptions: {
                                                                                            ...(prev.productName === service.name ? prev.selectedOptions || {} : {}),
                                                                                            [option.name]: value,
                                                                                        },
                                                                                    }));
                                                                                }}
                                                                            >
                                                                                {value}
                                                                            </button>
                                                                        ))}
                                                                    </span>
                                                                </span>
                                                            ))}
                                                        </div>
                                                        <div className="service-row-actions">
                                                            <p><FaRupeeSign /> {String(service.price || "").replace("Rs. ", "")}</p>
                                                            {itemType === "order" && (
                                                                cartItem ? (
                                                                    <div className="cart-qty-inline" onClick={(e) => e.stopPropagation()}>
                                                                        <button type="button" onClick={() => handleQuickChangeCartQty(service, -1)} aria-label="Decrease quantity"><FaMinus /></button>
                                                                        <span>{cartItem.quantity}</span>
                                                                        <button type="button" onClick={() => handleQuickChangeCartQty(service, 1)} aria-label="Increase quantity"><FaPlus /></button>
                                                                    </div>
                                                                ) : (
                                                                    <button
                                                                        type="button"
                                                                        className="add-to-cart-btn"
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            handleAddToCart(service, orderDraft.selectedOptions, 1);
                                                                        }}
                                                                    >
                                                                        <FaShoppingCart /> Add
                                                                    </button>
                                                                )
                                                            )}
                                                            <button
                                                                type="button"
                                                                className={`touch-order-btn type-${itemType} ${isSelected ? "active" : ""}`}
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    handleToggleProduct(service);
                                                                }}
                                                            >
                                                                {isSelected ? (
                                                                    <><FaTimes /> Close</>
                                                                ) : itemType === "booking" ? (
                                                                    <><FaCalendarCheck /> {actionLabel}</>
                                                                ) : itemType === "showcase" ? (
                                                                    <><FaEye /> {actionLabel}</>
                                                                ) : (
                                                                    <><FaShoppingBag /> {actionLabel}</>
                                                                )}
                                                            </button>
                                                        </div>
                                                    </div>
                                                    {/* Inline form directly under this item row */}
                                                    {isSelected && renderInlineForm(service, itemType)}
                                                </React.Fragment>
                                                );
                                            })
                                        )}
                                        </div>
                                            <div className="slot-row">
                                                {(selectedVendor.slots || []).map((slot) => <button key={slot}>{slot}</button>)}
                                            </div>
                                        </>
                                    ) : (
                                    <div className="detail-block">
                                            <h4>{selectedVendor.category === "fashion" ? "Popular products" : `${selectedCategoryName || "Business"} details`}</h4>
                                            {vendorItems.length === 0 ? (
                                                <p style={{ color: "#64748b", fontSize: "0.9rem", padding: "10px 0", margin: 0, fontStyle: "italic" }}>
                                                    No items listed yet. The store owner can add products from their vendor dashboard.
                                                </p>
                                            ) : (
                                                vendorItems.map((item) => {
                                                    const itemType = resolveItemActionType(item, selectedVendor.category);
                                                const actionLabel = item.actionLabel || getDefaultActionLabel(item, selectedVendor.category);
                                                const isSelected = selectedProduct?.name === item.name;
                                                const cartItem = currentShopCart.find((c) => c.name === item.name);
                                                const isSearchMatch = Boolean(
                                                    searchText &&
                                                    ((item.name || "").toLowerCase().includes(searchText) ||
                                                     (item.description || "").toLowerCase().includes(searchText) ||
                                                     (item.meta || "").toLowerCase().includes(searchText))
                                                );

                                                return (
                                                <React.Fragment key={item.name}>
                                                    <div
                                                        className={`service-row product type-${itemType} ${isSelected ? "selected-product-row" : ""} ${isSearchMatch ? "search-matched-item" : ""}`}
                                                        onClick={() => handleToggleProduct(item)}
                                                        style={{ cursor: "pointer" }}
                                                    >
                                                        <span
                                                            className="item-thumb has-preview"
                                                            style={getImageBackground(item.image || item.photo || selectedVendor.profileImage || selectedVendor.image)}
                                                            title="Click to view full photo(s)"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                handleOpenProductImagePreview(item);
                                                            }}
                                                        >
                                                            {Array.isArray(item.images) && item.images.length > 1 && (
                                                                <span className="thumb-multi-badge">
                                                                    <FaImages /> {item.images.length}
                                                                </span>
                                                            )}
                                                        </span>
                                                        <div>
                                                            <div className="item-title-line">
                                                                <strong>{item.name}</strong>
                                                                {itemType === "booking" && (
                                                                    <span className="item-action-pill booking"><FaCalendarCheck /> Bookable</span>
                                                                )}
                                                                {itemType === "showcase" && (
                                                                    <span className="item-action-pill showcase"><FaImages /> Showcase</span>
                                                                )}
                                                            </div>
                                                            <span>{item.meta}</span>
                                                            {item.description && (
                                                                <span className="item-desc-snippet">{item.description}</span>
                                                            )}
                                                            {(item.options || []).map((option) => (
                                                                <span className="publicProductOptions" key={option.name}>
                                                                    <b>{option.name}:</b>
                                                                    <span className="publicProductOptionValues">
                                                                        {(option.values || []).map((value) => (
                                                                            <button
                                                                                type="button"
                                                                                key={value}
                                                                                className={orderDraft.productName === item.name && orderDraft.selectedOptions?.[option.name] === value ? "selected" : ""}
                                                                                onClick={(e) => {
                                                                                    e.stopPropagation();
                                                                                    handleSelectProduct(item);
                                                                                    setOrderDraft((prev) => ({
                                                                                        ...prev,
                                                                                        selectedOptions: {
                                                                                            ...(prev.productName === item.name ? prev.selectedOptions || {} : {}),
                                                                                            [option.name]: value,
                                                                                        },
                                                                                    }));
                                                                                }}
                                                                            >
                                                                                {value}
                                                                            </button>
                                                                        ))}
                                                                    </span>
                                                                </span>
                                                            ))}
                                                        </div>
                                                        <div className="service-row-actions">
                                                            <p>
                                                                {item.price && item.price !== "Ask for price"
                                                                    ? item.price
                                                                    : itemType === "showcase"
                                                                    ? "Showcase"
                                                                    : "Ask for price"}
                                                            </p>
                                                            {itemType === "order" && (
                                                                cartItem ? (
                                                                    <div className="cart-qty-inline" onClick={(e) => e.stopPropagation()}>
                                                                        <button type="button" onClick={() => handleQuickChangeCartQty(item, -1)} aria-label="Decrease quantity"><FaMinus /></button>
                                                                        <span>{cartItem.quantity}</span>
                                                                        <button type="button" onClick={() => handleQuickChangeCartQty(item, 1)} aria-label="Increase quantity"><FaPlus /></button>
                                                                    </div>
                                                                ) : (
                                                                    <button
                                                                        type="button"
                                                                        className="add-to-cart-btn"
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            handleAddToCart(item, orderDraft.selectedOptions, 1);
                                                                        }}
                                                                    >
                                                                        <FaShoppingCart /> Add
                                                                    </button>
                                                                )
                                                            )}
                                                            <button
                                                                type="button"
                                                                className={`touch-order-btn type-${itemType} ${isSelected ? "active" : ""}`}
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    handleToggleProduct(item);
                                                                }}
                                                            >
                                                                {isSelected ? (
                                                                    <><FaTimes /> Close</>
                                                                ) : itemType === "booking" ? (
                                                                    <><FaCalendarCheck /> {actionLabel}</>
                                                                ) : itemType === "showcase" ? (
                                                                    <><FaEye /> {actionLabel}</>
                                                                ) : (
                                                                    <><FaShoppingBag /> {actionLabel}</>
                                                                )}
                                                            </button>
                                                        </div>
                                                    </div>
                                                    {/* Inline form directly under this item row */}
                                                    {isSelected && renderInlineForm(item, itemType)}
                                                </React.Fragment>
                                            );
                                        })
                                    )}
                                    </div>
                                );
                            })()}
                                </div>
                                {/* Sticky shop cart bar at the bottom of profile panel */}
                                {currentShopCartCount > 0 && (
                                    <div className="sticky-cart-bar">
                                        <div className="sticky-cart-info" onClick={() => setShowCartModal(true)}>
                                            <span className="cart-badge-icon"><FaShoppingCart /></span>
                                            <div>
                                                <strong>{currentShopCartCount} {currentShopCartCount === 1 ? "item" : "items"} in cart</strong>
                                                <span className="sticky-cart-sub">Total: ₹{currentShopCartTotal.toLocaleString()}</span>
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            className="cart-checkout-btn"
                                            onClick={() => setShowCartModal(true)}
                                        >
                                            View Cart & Order <FaArrowRight />
                                        </button>
                                    </div>
                                )}
                            </aside>
                            ) : (
                                <aside className="profile-panel empty-profile">
                                    <FaStore />
                                    <strong>Select a listing</strong>
                                    <p>Once admin adds a business, its full profile will appear here.</p>
                                </aside>
                            )}
                        </section>
                        )}

                        {/* Merchant Free Listing Onboarding Banner */}
                        <section className="marketplace-merchant-banner">
                            <div className="merchant-banner-content">
                                <div className="merchant-banner-text">
                                    <span className="merchant-banner-tag">
                                        <IoSparkles /> For Business Owners & Local Vendors
                                    </span>
                                    <h2>Grow Your Business In Ahmedabad With 0% Commission</h2>
                                    <p>
                                        List your shop, restaurant, salon, or service on VyaparHub in 2 minutes. Get direct buyer WhatsApp inquiries and take 100% of your earnings home.
                                    </p>
                                    <div className="merchant-banner-perks">
                                        <span><FaCheckCircle /> 100% Free Forever</span>
                                        <span><FaCheckCircle /> Instant WhatsApp Connect</span>
                                        <span><FaCheckCircle /> Official Verified Badge</span>
                                    </div>
                                </div>
                                <div className="merchant-banner-cta">
                                    <button
                                        type="button"
                                        className="merchant-banner-btn-primary"
                                        onClick={() => setShowFreeListing(true)}
                                    >
                                        <FaRocket /> List Your Business Free
                                    </button>
                                    <button
                                        type="button"
                                        className="merchant-banner-btn-secondary"
                                        onClick={() => setShowLogin(true)}
                                    >
                                        <FaUserTie /> Merchant / Admin Login
                                    </button>
                                </div>
                            </div>
                        </section>

                        {/* Comprehensive Marketplace Footer */}
                        <footer className="marketplace-footer">
                            <div className="footer-top-grid">
                                <div className="footer-col brand-col">
                                    <div className="footer-brand" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>
                                        <span className="vyapar">Vyapar</span>
                                        <span className="hub">Hub</span>
                                        <span className="footer-brand-tag">Ahmedabad</span>
                                    </div>
                                    <p className="footer-desc">
                                        India's modern hyperlocal B2B and consumer marketplace connecting local merchants with conscious neighborhood buyers.
                                    </p>
                                    <div className="footer-contact-info">
                                        <p><FaPhoneAlt /> Merchant Helpline: +91 7435004158</p>
                                        <p><FaMapMarkerAlt /> Navrangpura & SG Highway, Ahmedabad</p>
                                    </div>
                                </div>

                                <div className="footer-col">
                                    <h4>Top Categories</h4>
                                    <ul>
                                        {categories.filter(c => c.id !== "all").slice(0, 5).map(cat => (
                                            <li key={cat.id}>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setActiveCategory(cat.id);
                                                        resultsRef.current?.scrollIntoView({ behavior: "smooth" });
                                                    }}
                                                >
                                                    {cat.label}
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                </div>

                                <div className="footer-col">
                                    <h4>For Merchants</h4>
                                    <ul>
                                        <li>
                                            <button type="button" onClick={() => setShowFreeListing(true)}>
                                                ✨ Free Business Listing
                                            </button>
                                        </li>
                                        <li>
                                            <button type="button" onClick={() => setShowLogin(true)}>
                                                Shop Owner Portal
                                            </button>
                                        </li>
                                        <li>
                                            <button type="button" onClick={handleAdminLogin}>
                                                Admin Dashboard
                                            </button>
                                        </li>
                                    </ul>
                                </div>

                                <div className="footer-col">
                                    <h4>Customer Care</h4>
                                    <ul>
                                        <li>
                                            <button type="button" onClick={() => {
                                                if (!currentUser) {
                                                    toast.warning("Please log in to track your orders.");
                                                    setShowLogin(true);
                                                } else {
                                                    setShowMyOrders(true);
                                                }
                                            }}>
                                                📦 Track My Orders
                                            </button>
                                        </li>
                                        <li>
                                            <button type="button" onClick={handleOpenLikedShops}>
                                                ❤️ Saved Favourite Shops
                                            </button>
                                        </li>
                                        <li>
                                            <a
                                                href="https://wa.me/917435004158?text=Hi%20VyaparHub,%20I%20need%20help"
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="footer-wa-link"
                                            >
                                                <FaWhatsapp /> WhatsApp Support
                                            </a>
                                        </li>
                                    </ul>
                                </div>
                            </div>

                            <div className="footer-bottom-bar">
                                <p>© 2026 VyaparHub. Designed with ❤️ for Indian Local Merchants.</p>
                                <div className="footer-bottom-badges">
                                    <span><FaShieldAlt /> 100% Verified Merchants</span>
                                    <span><FaStar style={{ color: "#f59e0b" }} /> 4.9 Average Buyer Satisfaction</span>
                                </div>
                            </div>
                        </footer>
                    </main>
                </section>
            )}

            {showLogin && (
                <Login
                    inputPhoneNumber={inputPhoneNumber}
                    setPhoneNumber={setPhoneNumber}
                    handleOnChangeNumber={setPhoneNumber}
                    inputPassword={inputPassword}
                    handleOnChangePassword={setPassword}
                    onAdminLogin={handleAdminLogin}
                    onUserLogin={handleUserLogin}
                    onShopOwnerLogin={handleShopOwnerLogin}
                    onClose={() => setShowLogin(false)}
                    onOpenSignUp={handleOpenSignUp}
                />
            )}
            {showSignUp && (
                <SignUp
                    onClose={() => setShowSignUp(false)}
                    onBackToLogin={() => {
                        setShowSignUp(false);
                        setShowLogin(true);
                    }}
                    onSignUpSuccess={handleSignUpSuccess}
                />
            )}
            {showCartModal && (
                <div className="cart-modal-backdrop" onClick={() => setShowCartModal(false)}>
                    <div className="cart-modal-dialog" onClick={(e) => e.stopPropagation()}>
                        <div className="cart-modal-header">
                            <div>
                                <h3><FaShoppingCart /> {selectedVendor?.name} Cart</h3>
                                <p>{currentShopCartCount} {currentShopCartCount === 1 ? "item" : "items"} selected from this store</p>
                            </div>
                            <button type="button" className="close-modal-btn" onClick={() => setShowCartModal(false)} aria-label="Close cart">✕</button>
                        </div>

                        <div className="cart-modal-items">
                            {currentShopCart.length === 0 ? (
                                <div className="cart-empty-state">
                                    <FaShoppingCart />
                                    <p>Your cart is empty.</p>
                                </div>
                            ) : (
                                currentShopCart.map((cItem) => (
                                    <div key={cItem.id} className="cart-item-row">
                                        <span className="cart-item-thumb" style={getImageBackground(cItem.image)}></span>
                                        <div className="cart-item-details">
                                            <strong>{cItem.name}</strong>
                                            {Object.entries(cItem.selectedOptions || {}).length > 0 && (
                                                <small className="cart-item-options">
                                                    {Object.entries(cItem.selectedOptions).map(([k, v]) => `${k}: ${v}`).join(" • ")}
                                                </small>
                                            )}
                                            <span className="cart-item-price">{cItem.price}</span>
                                        </div>
                                        <div className="cart-item-stepper">
                                            <button type="button" onClick={() => handleUpdateCartItemQty(cItem.id, -1)} aria-label="Decrease quantity"><FaMinus /></button>
                                            <span>{cItem.quantity}</span>
                                            <button type="button" onClick={() => handleUpdateCartItemQty(cItem.id, 1)} aria-label="Increase quantity"><FaPlus /></button>
                                        </div>
                                        <div className="cart-item-subtotal">
                                            <strong>₹{((cItem.priceAmount || 0) * (cItem.quantity || 1)).toLocaleString()}</strong>
                                            <button type="button" className="cart-remove-btn" onClick={() => handleRemoveFromCart(cItem.id)} title="Remove item">
                                                <FaTrash />
                                            </button>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>

                        {currentShopCart.length > 0 && (
                            <form onSubmit={handlePlaceCartOrder} className="cart-checkout-section">
                                <div className="cart-summary-total">
                                    <span>Combined Order Total ({currentShopCartCount} items):</span>
                                    <strong>₹{currentShopCartTotal.toLocaleString()}</strong>
                                </div>

                                <AddressInputGroup
                                    draft={cartOrderDraft}
                                    setDraft={setCartOrderDraft}
                                    currentUser={currentUser}
                                />

                                <div className="cart-modal-footer">
                                    <button
                                        type="button"
                                        className="cart-clear-btn"
                                        onClick={() => handleClearShopCart(selectedVendor?.id)}
                                    >
                                        <FaTrash /> Clear Cart
                                    </button>
                                    <button type="submit" className="primary-action cart-submit-btn">
                                        <FaBolt /> Place Order (₹{currentShopCartTotal.toLocaleString()})
                                    </button>
                                </div>
                            </form>
                        )}
                    </div>
                </div>
            )}
            {showFreeListing && (
                <FreeListing
                    inputPhoneNumber={inputPhoneNumber}
                    setPhoneNumber={setPhoneNumber}
                    handleOnChangeNumber={setPhoneNumber}
                    onBackToHome={() => setShowFreeListing(false)}
                    onOpenLogin={() => {
                        setShowFreeListing(false);
                        setShowLogin(true);
                    }}
                />
            )}
        </>
    );
};