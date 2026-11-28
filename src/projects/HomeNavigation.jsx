import { useState, useRef, useEffect, useMemo } from "react";
import { IoSearch } from "react-icons/io5";
import { IoIosTrendingUp, IoMdClose } from "react-icons/io";
import { FaBox, FaCog, FaHeart, FaSignOutAlt, FaUserCircle } from "react-icons/fa";
import { SearchSuggestions, getSearchSuggestions } from "./components/SearchSuggestions";

export const HomeNavigation = ({
    inputValue,
    handleKeyPress,
    handlSearch,
    handleInputChange,
    setShowLogin,
    setShowFreeListing,
    currentUser,
    onLogout,
    onOpenLikedShops,
    onOpenMyOrders,
    likedCount = 0,
    myOrdersCount = 0,
    vendors = [],
    onSelectSuggestion,
}) => {
    const [showSettings, setShowSettings] = useState(false);
    const [isSuggestionsOpen, setIsSuggestionsOpen] = useState(false);
    const [activeTab, setActiveTab] = useState("all");
    const [activeIndex, setActiveIndex] = useState(-1);
    const searchContainerRef = useRef(null);

    const suggestions = useMemo(() => {
        return getSearchSuggestions(vendors, inputValue);
    }, [vendors, inputValue]);

    // Close suggestions dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (searchContainerRef.current && !searchContainerRef.current.contains(e.target)) {
                setIsSuggestionsOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    // Get displayed items according to the active tab
    const displayedItems = useMemo(() => {
        if (!suggestions) return [];
        if (activeTab === "products") return suggestions.products;
        if (activeTab === "shops") return suggestions.shops;
        if (activeTab === "locations") return suggestions.locations;
        return suggestions.all;
    }, [suggestions, activeTab]);

    const handleKeyDown = (e) => {
        if (!isSuggestionsOpen && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
            if (inputValue && inputValue.trim()) {
                setIsSuggestionsOpen(true);
                return;
            }
        }

        if (e.key === "ArrowDown") {
            if (displayedItems.length > 0) {
                e.preventDefault();
                setActiveIndex((prev) => (prev < displayedItems.length - 1 ? prev + 1 : 0));
            }
        } else if (e.key === "ArrowUp") {
            if (displayedItems.length > 0) {
                e.preventDefault();
                setActiveIndex((prev) => (prev > 0 ? prev - 1 : displayedItems.length - 1));
            }
        } else if (e.key === "Enter") {
            if (isSuggestionsOpen && activeIndex >= 0 && displayedItems[activeIndex]) {
                e.preventDefault();
                handleSelectSuggestionItem(displayedItems[activeIndex]);
            } else {
                setIsSuggestionsOpen(false);
                if (handleKeyPress) handleKeyPress(e);
                else if (handlSearch) handlSearch();
            }
        } else if (e.key === "Escape") {
            setIsSuggestionsOpen(false);
        }
    };

    const handleSelectSuggestionItem = (item) => {
        setIsSuggestionsOpen(false);
        setActiveIndex(-1);
        if (onSelectSuggestion) {
            onSelectSuggestion(item);
        } else if (handleInputChange) {
            handleInputChange(item.title);
        }
    };

    const handleClear = () => {
        handleInputChange("");
        setIsSuggestionsOpen(false);
        setActiveIndex(-1);
    };

    return (
        <section className="nav">
            <h2 className="web-name item" style={{ cursor: "pointer" }} onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>
                <span className="vyapar">Vyapar</span>
                <span className="hub">Hub</span>
                <span style={{ fontSize: "11px", marginLeft: "6px", background: "#ecfdf5", color: "#059669", padding: "2px 8px", borderRadius: "12px", fontWeight: 700, border: "1px solid #a7f3d0" }}>
                    PRO
                </span>
            </h2>

            <div className="search-item" ref={searchContainerRef}>
                <input
                    type="text"
                    className="items-input item"
                    value={inputValue}
                    onChange={(e) => {
                        handleInputChange(e.target.value);
                        setIsSuggestionsOpen(true);
                        setActiveIndex(-1);
                    }}
                    onFocus={() => {
                        if (inputValue && inputValue.trim()) {
                            setIsSuggestionsOpen(true);
                        }
                    }}
                    onKeyDown={handleKeyDown}
                    placeholder="Search 150+ shops, food, salons, services..."
                    autoComplete="off"
                    spellCheck="false"
                />
                {inputValue && (
                    <button
                        type="button"
                        className="search-clear-btn"
                        onClick={handleClear}
                        title="Clear search"
                        aria-label="Clear search"
                    >
                        <IoMdClose />
                    </button>
                )}
                <IoSearch
                    className="srch-btn"
                    onClick={() => {
                        setIsSuggestionsOpen(false);
                        handlSearch();
                    }}
                    title="Search"
                />

                <SearchSuggestions
                    suggestions={suggestions}
                    query={inputValue}
                    isOpen={isSuggestionsOpen && Boolean(inputValue && inputValue.trim())}
                    activeTab={activeTab}
                    setActiveTab={setActiveTab}
                    activeIndex={activeIndex}
                    onSelectSuggestion={handleSelectSuggestionItem}
                />
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <button className="freeListing" onClick={() => setShowFreeListing(true)} type="button" title="List your shop on VyaparHub for free">
                    <h5 className="listing item">
                        <IoIosTrendingUp className="listupLogo" /> Free Listing
                        <span className="freeListingTag">0% Fee</span>
                    </h5>
                </button>

                {currentUser && (
                    <button
                        className="my-orders-nav-btn"
                        type="button"
                        onClick={onOpenMyOrders}
                        style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "6px",
                            padding: "8px 14px",
                            background: "#eff6ff",
                            color: "#1d4ed8",
                            border: "1px solid #bfdbfe",
                            borderRadius: "50px",
                            fontWeight: 600,
                            fontSize: "13.5px",
                            cursor: "pointer",
                            transition: "all 0.2s",
                        }}
                    >
                        <FaBox /> Orders {myOrdersCount > 0 && <span style={{ background: "#2563eb", color: "#fff", padding: "1px 6px", borderRadius: "10px", fontSize: "11px" }}>{myOrdersCount}</span>}
                    </button>
                )}

                {currentUser ? (
                    <div className="settingsMenu" style={{ position: "relative" }}>
                        <button
                            className="settingsButton"
                            type="button"
                            onClick={() => setShowSettings((value) => !value)}
                            aria-label="Open settings"
                            style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "6px",
                                background: "#f8fafc",
                                border: "1px solid #cbd5e1",
                                padding: "8px 12px",
                                borderRadius: "50px",
                                cursor: "pointer",
                            }}
                        >
                            <FaUserCircle style={{ color: "#3b82f6", fontSize: "18px" }} />
                            <span style={{ fontSize: "13px", fontWeight: 600, color: "#1e293b", maxWidth: "90px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                {currentUser.name?.split(" ")[0] || "Account"}
                            </span>
                        </button>

                        {showSettings && (
                            <div className="settingsDropdown" style={{ zIndex: 10001 }}>
                                <div className="settingsUser">
                                    <FaUserCircle className="settingsUserIcon" />
                                    <div>
                                        <strong>{currentUser.name}</strong>
                                        <span>+91 {currentUser.phone}</span>
                                    </div>
                                </div>

                                <div className="settingsTraits">
                                    {currentUser.characteristics?.map((item) => (
                                        <span key={item}>{item}</span>
                                    ))}
                                </div>

                                <button
                                    className="settingsLiked"
                                    onClick={() => {
                                        setShowSettings(false);
                                        onOpenMyOrders();
                                    }}
                                    type="button"
                                >
                                    <FaBox /> My Orders ({myOrdersCount})
                                </button>

                                <button
                                    className="settingsLiked"
                                    onClick={() => {
                                        setShowSettings(false);
                                        onOpenLikedShops();
                                    }}
                                    type="button"
                                >
                                    <FaHeart /> Liked Shops ({likedCount})
                                </button>

                                <button
                                    className="settingsLogout"
                                    onClick={() => {
                                        setShowSettings(false);
                                        onLogout();
                                    }}
                                    type="button"
                                >
                                    <FaSignOutAlt /> Logout
                                </button>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="logSign">
                        <button className="signUp item" onClick={() => setShowLogin(true)}>
                            Login / Sign Up
                        </button>
                    </div>
                )}
            </div>
        </section>
    );
};
