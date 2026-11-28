import React from "react";
import { FaStore, FaMapMarkerAlt, FaUtensils, FaStar, FaChevronRight, FaDatabase } from "react-icons/fa";
import "./SearchSuggestions.css";

// Helper to highlight matching prefix or word
export const HighlightText = ({ text = "", query = "" }) => {
    if (!query || !text) return <span>{text}</span>;
    const q = query.trim();
    if (!q) return <span>{text}</span>;

    // Split text into tokens keeping separators to highlight matched letters
    const escapedQuery = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(${escapedQuery})`, "gi");
    const parts = text.split(regex);

    return (
        <span>
            {parts.map((part, index) =>
                regex.test(part) ? (
                    <mark key={index} className="search-match-highlight">
                        {part}
                    </mark>
                ) : (
                    <span key={index}>{part}</span>
                )
            )}
        </span>
    );
};

// Main matching utility function
export const getSearchSuggestions = (vendors = [], rawQuery = "") => {
    if (!rawQuery || typeof rawQuery !== "string") {
        return { all: [], products: [], shops: [], locations: [], total: 0 };
    }
    const query = rawQuery.trim().toLowerCase();
    if (!query) {
        return { all: [], products: [], shops: [], locations: [], total: 0 };
    }

    const matchesPrefix = (text) => {
        if (!text) return false;
        const lower = text.toLowerCase();
        if (lower.startsWith(query)) return true;
        const words = lower.split(/[\s,./\-_&()+]+/);
        return words.some((w) => w.startsWith(query));
    };

    const getScore = (text) => {
        if (!text) return 999;
        const lower = text.toLowerCase();
        if (lower.startsWith(query)) return 1;
        const words = lower.split(/[\s,./\-_&()+]+/);
        if (words.some((w) => w.startsWith(query))) return 2;
        if (lower.includes(query)) return 3;
        return 999;
    };

    const shopList = [];
    const productList = [];
    const locationMap = new Map();

    vendors.forEach((vendor) => {
        if (!vendor) return;
        const shopName = vendor.name || vendor.busnsName || "";
        const shopArea = vendor.area || vendor.busnsAddress || "";
        const shopCity = vendor.businessCityInput || vendor.city || "";

        // 1. Match Shop Names from Software
        if (shopName && matchesPrefix(shopName)) {
            shopList.push({
                type: "shop",
                id: `shop-${vendor.id}`,
                title: shopName,
                subtitle: [shopArea, vendor.categoryName || vendor.category].filter(Boolean).join(" • "),
                rating: vendor.rating || 4.5,
                image: vendor.profileImage || vendor.image,
                vendor,
                score: getScore(shopName),
            });
        }

        // 2. Match Locations (Area & City) from Software
        [shopArea, shopCity].forEach((loc) => {
            if (!loc) return;
            const cleanLoc = loc.trim();
            if (!cleanLoc) return;
            const locKey = cleanLoc.toLowerCase();
            if (matchesPrefix(cleanLoc)) {
                if (locationMap.has(locKey)) {
                    const entry = locationMap.get(locKey);
                    entry.count += 1;
                    if (!entry.sampleShops.includes(shopName) && entry.sampleShops.length < 2) {
                        entry.sampleShops.push(shopName);
                    }
                } else {
                    locationMap.set(locKey, {
                        type: "location",
                        id: `loc-${locKey}`,
                        title: cleanLoc,
                        count: 1,
                        sampleShops: shopName ? [shopName] : [],
                        score: getScore(cleanLoc),
                    });
                }
            }
        });

        // 3. Match Products / Menu / Services from Software
        const allItems = [
            ...(Array.isArray(vendor.products) ? vendor.products : []),
            ...(Array.isArray(vendor.menu) ? vendor.menu : []),
            ...(Array.isArray(vendor.services) ? vendor.services : []),
        ];

        const seenProductsInShop = new Set();
        allItems.forEach((item) => {
            if (!item || !item.name) return;
            const itemName = item.name.trim();
            if (!itemName) return;
            const itemKey = itemName.toLowerCase();
            if (seenProductsInShop.has(itemKey)) return;
            seenProductsInShop.add(itemKey);

            if (matchesPrefix(itemName)) {
                productList.push({
                    type: "product",
                    id: `prod-${vendor.id}-${itemName}`,
                    title: itemName,
                    price: item.price || item.priceAmount,
                    subtitle: `Shop: ${shopName}${shopArea ? ` (${shopArea})` : ""}`,
                    image: item.image || vendor.profileImage || vendor.image,
                    vendor,
                    product: item,
                    score: getScore(itemName),
                });
            }
        });
    });

    const locationList = Array.from(locationMap.values()).map((loc) => ({
        ...loc,
        subtitle: `${loc.count} shop${loc.count > 1 ? "s" : ""} in this area${
            loc.sampleShops.length > 0 ? ` (e.g. ${loc.sampleShops.join(", ")})` : ""
        }`,
    }));

    // Sort: exact startsWith (score 1) first, then word startsWith (score 2)
    shopList.sort((a, b) => a.score - b.score || a.title.localeCompare(b.title));
    locationList.sort((a, b) => a.score - b.score || a.title.localeCompare(b.title));
    productList.sort((a, b) => a.score - b.score || a.title.localeCompare(b.title));

    // Combine all suggestions sorted by score
    const all = [...productList, ...shopList, ...locationList].sort((a, b) => a.score - b.score);

    return {
        all,
        products: productList,
        shops: shopList,
        locations: locationList,
        total: all.length,
    };
};

export const SearchSuggestions = ({
    suggestions,
    query,
    isOpen,
    activeTab,
    setActiveTab,
    activeIndex,
    onSelectSuggestion,
}) => {
    if (!isOpen || !query || !query.trim()) return null;

    const { all = [], products = [], shops = [], locations = [], total = 0 } = suggestions || {};

    const displayedItems =
        activeTab === "products"
            ? products
            : activeTab === "shops"
            ? shops
            : activeTab === "locations"
            ? locations
            : all;

    return (
        <div className="search-suggestions-container" role="listbox" aria-label="Search suggestions">
            {/* Header with filter tabs */}
            <div className="suggestions-header">
                <div className="suggestions-tabs">
                    <button
                        type="button"
                        className={`tab-btn ${activeTab === "all" ? "active" : ""}`}
                        onClick={(e) => {
                            e.stopPropagation();
                            setActiveTab("all");
                        }}
                    >
                        All <span className="tab-count">{total}</span>
                    </button>
                    {products.length > 0 && (
                        <button
                            type="button"
                            className={`tab-btn ${activeTab === "products" ? "active" : ""}`}
                            onClick={(e) => {
                                e.stopPropagation();
                                setActiveTab("products");
                            }}
                        >
                            Products <span className="tab-count">{products.length}</span>
                        </button>
                    )}
                    {shops.length > 0 && (
                        <button
                            type="button"
                            className={`tab-btn ${activeTab === "shops" ? "active" : ""}`}
                            onClick={(e) => {
                                e.stopPropagation();
                                setActiveTab("shops");
                            }}
                        >
                            Shops <span className="tab-count">{shops.length}</span>
                        </button>
                    )}
                    {locations.length > 0 && (
                        <button
                            type="button"
                            className={`tab-btn ${activeTab === "locations" ? "active" : ""}`}
                            onClick={(e) => {
                                e.stopPropagation();
                                setActiveTab("locations");
                            }}
                        >
                            Locations <span className="tab-count">{locations.length}</span>
                        </button>
                    )}
                </div>
            </div>

            {/* Suggestions list */}
            <div className="suggestions-body">
                {displayedItems.length === 0 ? (
                    <div className="no-suggestions-msg">
                        <FaDatabase className="empty-icon" />
                        <strong>No match starting with "{query}"</strong>
                        <p>Showing only verified items, shops, and locations contained in our software.</p>
                    </div>
                ) : (
                    displayedItems.map((item, index) => {
                        const isFocused = index === activeIndex;

                        return (
                            <div
                                key={item.id || index}
                                className={`suggestion-row ${isFocused ? "focused" : ""}`}
                                onClick={() => onSelectSuggestion(item)}
                                role="option"
                                aria-selected={isFocused}
                            >
                                <div className="suggestion-icon-wrap">
                                    {item.type === "product" && (
                                        <span className="type-icon-box product">
                                            <FaUtensils />
                                        </span>
                                    )}
                                    {item.type === "shop" && (
                                        <span className="type-icon-box shop">
                                            <FaStore />
                                        </span>
                                    )}
                                    {item.type === "location" && (
                                        <span className="type-icon-box location">
                                            <FaMapMarkerAlt />
                                        </span>
                                    )}
                                </div>

                                <div className="suggestion-details">
                                    <div className="suggestion-title-row">
                                        <span className="suggestion-title">
                                            <HighlightText text={item.title} query={query} />
                                        </span>
                                        <span className={`suggestion-tag ${item.type}`}>
                                            {item.type === "product"
                                                ? "Product"
                                                : item.type === "shop"
                                                ? "Shop"
                                                : "Location"}
                                        </span>
                                    </div>
                                    <div className="suggestion-subtitle">{item.subtitle}</div>
                                </div>

                                <div className="suggestion-meta">
                                    {item.type === "product" && item.price && (
                                        <span className="item-price-tag">{item.price}</span>
                                    )}
                                    {item.type === "shop" && item.rating && (
                                        <span className="shop-rating-tag">
                                            <FaStar /> {item.rating}
                                        </span>
                                    )}
                                    <FaChevronRight className="suggestion-arrow" />
                                </div>
                            </div>
                        );
                    })
                )}
            </div>

            {/* Footer notice */}
            <div className="suggestions-footer">
                <span>
                    <FaDatabase style={{ marginRight: "5px", verticalAlign: "middle" }} />
                    Live results from VyaparHub database • Use <kbd>↑</kbd> <kbd>↓</kbd> to navigate, <kbd>Enter</kbd> to select
                </span>
            </div>
        </div>
    );
};
