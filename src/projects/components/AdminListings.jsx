import { useState, useEffect } from "react";
import { api } from "../../api";
import { ToastContainer, toast } from "./Toast";
import { INDIAN_STATES, INDIA_STATES_AND_CITIES } from "../../data/indiaLocations";
import { OtpVerificationModal } from "./OtpVerificationModal";
import "./AdminListings.css";

export const AdminListings = () => {
    const [busnsName, setBusnsName] = useState("");
    const [businessOwnerName, setBusinessOwnerName] = useState("");
    const [businessMoNumber, setBusinessMoNumber] = useState("");
    const [ownerPassword, setOwnerPassword] = useState("");
    const [ownerRePassword, setOwnerRePassword] = useState("");
    const [siteJoinDate, setSiteJoinDate] = useState("");
    const [businessStateInput, setBusinessStateInput] = useState("");
    const [businessCityInput, setBusinessCityInput] = useState("");
    const [customCity, setCustomCity] = useState("");
    const [isCustomCity, setIsCustomCity] = useState(false);
    const [busnsAddress, setBusnsAddress] = useState("");
    const [businessDescription, setBusinessDescription] = useState("");
    const [businessPriceTag, setBusinessPriceTag] = useState("");
    const [businessTag, setBusinessTag] = useState("");
    const [businessHighlights, setBusinessHighlights] = useState("");
    const [businessAction, setBusinessAction] = useState("Contact Shop");
    const [editingListingId, setEditingListingId] = useState(null);

    // OTP verification state for business mobile
    const [showOtpModal, setShowOtpModal] = useState(false);
    const [otpDevCode, setOtpDevCode] = useState("");
    const [pendingListingPayload, setPendingListingPayload] = useState(null);
    const [pendingCategoryNames, setPendingCategoryNames] = useState([]);

    const [categories, setCategories] = useState([]);
    const [businessListings, setBusinessListings] = useState([]);
    const [selectedCategories, setSelectedCategories] = useState([]);
    const [showCategoryModal, setShowCategoryModal] = useState(false);
    const [newCategoryName, setNewCategoryName] = useState("");
    const [newCategoryImage, setNewCategoryImage] = useState(null);
    const [newCategoryImagePreview, setNewCategoryImagePreview] = useState(null);

    const loadData = async () => {
        try {
            const [cats, lists] = await Promise.all([
                api.getCategories().catch(() => []),
                api.getListings().catch(() => []),
            ]);
            setCategories(cats);
            setBusinessListings(lists);
        } catch (err) {
            console.error("Error loading categories or listings:", err);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    // Get available cities for currently selected state
    const availableCities = businessStateInput ? (INDIA_STATES_AND_CITIES[businessStateInput] || []) : [];

    // Helper to detect state for a city name if missing
    const getStateForCity = (cityName) => {
        if (!cityName) return "";
        const cleanCity = cityName.toLowerCase().trim();
        for (const [st, cities] of Object.entries(INDIA_STATES_AND_CITIES)) {
            if (cities.some((c) => c.toLowerCase() === cleanCity || cleanCity.includes(c.toLowerCase()))) {
                return st;
            }
        }
        return "";
    };

    const handleStateChange = (e) => {
        const newState = e.target.value;
        setBusinessStateInput(newState);
        setBusinessCityInput("");
        setIsCustomCity(false);
        setCustomCity("");
    };

    const handleCityChange = (e) => {
        const val = e.target.value;
        if (val === "__other__") {
            setIsCustomCity(true);
            setBusinessCityInput("__other__");
            setCustomCity("");
        } else {
            setIsCustomCity(false);
            setBusinessCityInput(val);
            setCustomCity("");
        }
    };

    const handleCategorySelect = (categoryId) => {
        setSelectedCategories([categoryId]);
    };

    const handleImageUpload = (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = () => {
                setNewCategoryImage(file.name);
                setNewCategoryImagePreview(reader.result);
            };
            reader.readAsDataURL(file);
        }
    };

    const createCategorySlug = (categoryName) => {
        const baseSlug = categoryName.trim().toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
        const alreadyExists = categories.some((category) => category.slug === baseSlug);
        return alreadyExists ? `${baseSlug}-${Date.now()}` : baseSlug;
    };

    // Add new category
    const handleAddNewCategory = async () => {
        if (newCategoryName.trim()) {
            const slug = createCategorySlug(newCategoryName);
            const newCategory = {
                id: String(Date.now()),
                name: newCategoryName.trim(),
                slug,
                image: newCategoryImage,
                imagePreview: newCategoryImagePreview,
            };

            try {
                const savedCategory = await api.createCategory(newCategory);
                setCategories([...categories, savedCategory]);
                setSelectedCategories([savedCategory.id]);
                setNewCategoryName("");
                setNewCategoryImage(null);
                setNewCategoryImagePreview(null);
                setShowCategoryModal(false);
                toast.success(`Category "${savedCategory.name}" created successfully!`);
            } catch (err) {
                toast.error(err.message || "Failed to add category");
            }
        } else {
            toast.warning("Please enter category name");
        }
    };

    const getCategorySlug = (categoryId) => {
        const category = categories.find((cat) => cat.id === categoryId);
        if (!category) return "all";
        if (typeof category.slug === "string") return category.slug;
        return category.name.trim().toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
    };

    const getCategoryGradient = (categoryId) => {
        switch (categoryId) {
            case "fashion":
                return "linear-gradient(135deg, #f97316, #f9a8d4 48%, #0f172a)";
            case "salon":
                return "linear-gradient(135deg, #0f766e, #99f6e4 52%, #111827)";
            case "food":
                return "linear-gradient(135deg, #b91c1c, #fde68a 55%, #166534)";
            case "home":
                return "linear-gradient(135deg, #1d4ed8, #bfdbfe 50%, #334155)";
            case "cafe":
                return "linear-gradient(135deg, #854d0e, #fef3c7 56%, #1f2937)";
            default:
                return "linear-gradient(135deg, #4f46e5, #a78bfa 45%, #0f172a)";
        }
    };

    const resetListingForm = () => {
        setBusnsName("");
        setBusinessOwnerName("");
        setBusinessMoNumber("");
        setOwnerPassword("");
        setOwnerRePassword("");
        setSiteJoinDate("");
        setBusinessStateInput("");
        setBusinessCityInput("");
        setCustomCity("");
        setIsCustomCity(false);
        setBusnsAddress("");
        setBusinessDescription("");
        setBusinessPriceTag("");
        setBusinessTag("");
        setBusinessHighlights("");
        setBusinessAction("Contact Shop");
        setSelectedCategories([]);
        setEditingListingId(null);
    };

    const findCategoryIdFromListing = (listing) => {
        const matchBySlug = categories.find((category) => getCategorySlug(category.id) === listing.category);
        if (matchBySlug) return matchBySlug.id;

        const categoryName = listing.selectedCategories?.[0] || listing.categoryName;
        const matchByName = categories.find((category) => category.name === categoryName);
        return matchByName?.id || "";
    };

    const getListingHighlightsText = (listing) => {
        if (Array.isArray(listing.highlights)) {
            return listing.highlights.join(", ");
        }
        return "";
    };

    const handleEditListing = (listing) => {
        const categoryId = findCategoryIdFromListing(listing);
        const rawCity = listing.businessCityInput || listing.city || listing.area || "";
        const rawState = listing.businessStateInput || listing.state || getStateForCity(rawCity) || "";

        setEditingListingId(listing.id);
        setBusnsName(listing.busnsName || listing.name || "");
        setBusinessOwnerName(listing.businessOwnerName || listing.owner || "");
        setBusinessMoNumber(listing.businessMoNumber || listing.phone || "");
        setSiteJoinDate(listing.siteJoinDate || "");
        setBusinessStateInput(rawState);

        const citiesInState = rawState ? (INDIA_STATES_AND_CITIES[rawState] || []) : [];
        if (rawCity && citiesInState.length > 0 && !citiesInState.includes(rawCity)) {
            setIsCustomCity(true);
            setBusinessCityInput("__other__");
            setCustomCity(rawCity);
        } else {
            setIsCustomCity(false);
            setBusinessCityInput(rawCity);
            setCustomCity("");
        }

        setBusnsAddress(listing.busnsAddress || "");
        setBusinessDescription(listing.about || "");
        setBusinessPriceTag(listing.price || "");
        setBusinessTag(listing.tag || "");
        setBusinessHighlights(getListingHighlightsText(listing));
        setBusinessAction(listing.action || "Contact Shop");
        setOwnerPassword(listing.ownerPassword || "");
        setOwnerRePassword(listing.ownerPassword || "");
        setSelectedCategories(categoryId ? [categoryId] : []);
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const handleDeleteListing = async (listingId) => {
        const shouldDelete = window.confirm("Are you sure you want to delete this listing?");
        if (!shouldDelete) return;

        try {
            await api.deleteListing(listingId);
            setBusinessListings(businessListings.filter((listing) => listing.id !== listingId));
            if (editingListingId === listingId) {
                resetListingForm();
            }
            toast.success("Listing deleted successfully.");
        } catch (err) {
            toast.error(err.message || "Failed to delete listing");
        }
    };

    const handleDeleteCategory = async (categoryToDelete) => {
        const categorySlug = getCategorySlug(categoryToDelete.id);
        const linkedListings = businessListings.filter((listing) => listing.category === categorySlug);
        const message = linkedListings.length
            ? `Delete "${categoryToDelete.name}" category? ${linkedListings.length} listing(s) in this category will also be deleted.`
            : `Delete "${categoryToDelete.name}" category?`;

        const shouldDelete = window.confirm(message);
        if (!shouldDelete) return;

        try {
            await api.deleteCategory(categoryToDelete.id);
            setCategories((prev) => prev.filter((category) => category.id !== categoryToDelete.id));
            setBusinessListings((prev) => prev.filter((listing) => listing.category !== categorySlug));

            if (selectedCategories.includes(categoryToDelete.id)) {
                setSelectedCategories([]);
            }
            toast.success(`Category "${categoryToDelete.name}" deleted.`);
        } catch (err) {
            toast.error(err.message || "Failed to delete category");
        }
    };

    // Form submit
    const handleSubmit = async (e) => {
        e.preventDefault();
        e.stopPropagation();

        // 1. Mandatory Business Name
        if (!busnsName.trim()) {
            toast.warning("Business Name is mandatory.");
            return;
        }

        // 2. Mandatory Business Owner Name
        if (!businessOwnerName.trim()) {
            toast.warning("Business Owner Name is mandatory.");
            return;
        }

        // 3. Mandatory Mobile Number (10 digits)
        const rawDigits = businessMoNumber.replace(/\D/g, "");
        if (!rawDigits) {
            toast.warning("Mobile Number is mandatory.");
            return;
        }
        if (!/^[0-9]{10}$/.test(rawDigits)) {
            toast.warning("Please enter a valid 10-digit mobile number.");
            return;
        }

        // 4. Mandatory Create Password
        if (!ownerPassword.trim()) {
            toast.warning("Create Password is mandatory.");
            return;
        }

        // 5. Mandatory Re-enter Password & Match
        if (!ownerRePassword.trim()) {
            toast.warning("Re-enter Password is mandatory.");
            return;
        }
        if (ownerPassword !== ownerRePassword) {
            toast.warning("Create Password and Re-enter Password must match.");
            return;
        }

        // 6. Mandatory Join Date
        if (!siteJoinDate.trim()) {
            toast.warning("Join Date is mandatory.");
            return;
        }

        // 7. Mandatory State (India)
        if (!businessStateInput.trim()) {
            toast.warning("State is mandatory. Please select an Indian State.");
            return;
        }

        // 8. Mandatory City
        const finalCity = isCustomCity ? customCity.trim() : businessCityInput.trim();
        if (!finalCity || finalCity === "__other__") {
            toast.warning("City is mandatory. Please select or enter a City.");
            return;
        }

        // 9. Mandatory Business Address
        if (!busnsAddress.trim()) {
            toast.warning("Business Address is mandatory.");
            return;
        }

        // 10. Mandatory Select Category
        if (selectedCategories.length === 0) {
            toast.warning("Please select at least one Business Category.");
            return;
        }

        const selectedCategoryNames = categories
            .filter((cat) => selectedCategories.includes(cat.id))
            .map((cat) => cat.name);

        const categoryId = selectedCategories[0];
        const categoryName = getCategoryName(categoryId) || "General";
        const categorySlug = getCategorySlug(categoryId);
        const vendorImage = getCategoryGradient(categorySlug);
        const highlights = businessHighlights
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean);

        const vendorId = editingListingId || `listing-${Date.now()}`;
        const existingListing = editingListingId
            ? businessListings.find((listing) => listing.id === editingListingId)
            : null;

        const vendorData = {
            id: vendorId,
            category: categorySlug,
            categoryName,
            name: busnsName.trim(),
            busnsName: busnsName.trim(),
            owner: businessOwnerName.trim(),
            businessOwnerName: businessOwnerName.trim(),
            phone: rawDigits,
            businessMoNumber: rawDigits,
            ownerPassword,
            siteJoinDate,
            state: businessStateInput.trim(),
            businessStateInput: businessStateInput.trim(),
            city: finalCity,
            businessCityInput: finalCity,
            area: `${finalCity}, ${businessStateInput.trim()}`,
            busnsAddress: busnsAddress.trim(),
            about: businessDescription.trim() || busnsAddress.trim(),
            distance: "Local",
            rating: 4.6,
            reviews: "12 reviews",
            open: "Open now",
            tag: businessTag.trim() || `${categoryName} special`,
            price: businessPriceTag.trim() || "Contact for price",
            image: vendorImage,
            highlights: highlights.length ? highlights : ["Verified local business", "Fast response"],
            action: businessAction.trim() || "Contact Shop",
            // Products/items should only be added by the vendor from the vendor side.
            // When editing an existing listing, preserve any products added by vendor.
            products: existingListing?.products || [],
            menu: existingListing?.menu || [],
            services: existingListing?.services || [],
            slots: existingListing?.slots || [],
            selectedCategories: selectedCategoryNames,
        };

        // If editing an existing listing, save directly without re-verifying
        if (editingListingId) {
            try {
                const savedListing = await api.updateListing(editingListingId, vendorData);
                setBusinessListings(
                    businessListings.map((listing) => (listing.id === editingListingId ? savedListing : listing))
                );
                toast.success(`Business Updated Successfully! (${selectedCategoryNames.join(", ")})`);
                resetListingForm();
            } catch (err) {
                toast.error(err.message || "Failed to save business listing");
            }
            return;
        }

        // New listing: Trigger OTP verification to ensure genuine business mobile number
        try {
            toast.info(`Sending OTP to +91 ${rawDigits}...`);
            const res = await api.sendOtp(rawDigits, "listing");
            if (res.dev_otp) {
                setOtpDevCode(res.dev_otp);
            }
            setPendingListingPayload(vendorData);
            setPendingCategoryNames(selectedCategoryNames);
            setShowOtpModal(true);
        } catch (err) {
            toast.error(err.message || "Failed to send verification OTP");
        }
    };

    // Callback when OTP is confirmed in OtpVerificationModal
    const handleOtpVerified = async (enteredOtp) => {
        if (!pendingListingPayload) return;
        try {
            // Submit new business listing with OTP
            const savedListing = await api.createListing({
                ...pendingListingPayload,
                otp: enteredOtp,
            });

            setBusinessListings([savedListing, ...businessListings]);
            toast.success(`Business Listed Successfully! (${pendingCategoryNames.join(", ")})`);
            setShowOtpModal(false);
            setPendingListingPayload(null);
            setPendingCategoryNames([]);
            resetListingForm();
        } catch (err) {
            throw err;
        }
    };

    // Get category name by id
    const getCategoryName = (id) => {
        const cat = categories.find((c) => c.id === id);
        return cat ? cat.name : "";
    };

    return (
        <section className="adminListingsPage">
            <ToastContainer />
            <section className="listingContent">
                <form className="listingForm" onSubmit={handleSubmit}>
                    <div className="listingFormHeader">
                        <div>
                            <span>Business listing</span>
                            <h2>{editingListingId ? "Edit Listing" : "Add New Listing"}</h2>
                        </div>
                        {editingListingId && (
                            <button type="button" className="cancelEditBtn" onClick={resetListingForm}>
                                Cancel Edit
                            </button>
                        )}
                    </div>
                    <table className="listingTable">
                        <tbody>
                            <tr>
                                <td>
                                    <label className="businessName">
                                        Business Name : <span className="requiredStar">*</span>
                                    </label>
                                </td>
                                <td>
                                    <input
                                        type="text"
                                        className="businessInput"
                                        value={busnsName}
                                        onChange={(e) => setBusnsName(e.target.value)}
                                        placeholder="Enter business name"
                                        required
                                    />
                                </td>
                            </tr>

                            <tr>
                                <td>
                                    <label className="businessOwner">
                                        Business Owner Name : <span className="requiredStar">*</span>
                                    </label>
                                </td>
                                <td>
                                    <input
                                        type="text"
                                        className="ownerInput"
                                        value={businessOwnerName}
                                        onChange={(e) => setBusinessOwnerName(e.target.value)}
                                        placeholder="Enter owner name"
                                        required
                                    />
                                </td>
                            </tr>

                            <tr>
                                <td>
                                    <label className="moNumber">
                                        Mobile No : <span className="requiredStar">*</span>
                                    </label>
                                </td>
                                <td>
                                    <input
                                        type="tel"
                                        maxLength={10}
                                        className="numberInput"
                                        value={businessMoNumber}
                                        onChange={(e) => setBusinessMoNumber(e.target.value)}
                                        placeholder="Enter 10-digit mobile number"
                                        required
                                    />
                                </td>
                            </tr>

                            <tr>
                                <td>
                                    <label className="ownerPassword">
                                        Create Password : <span className="requiredStar">*</span>
                                    </label>
                                </td>
                                <td>
                                    <input
                                        type="password"
                                        className="ownerPasswordInput"
                                        value={ownerPassword}
                                        onChange={(e) => setOwnerPassword(e.target.value)}
                                        placeholder="Create shop owner password"
                                        required
                                    />
                                </td>
                            </tr>

                            <tr>
                                <td>
                                    <label className="ownerRePassword">
                                        Re-enter Password : <span className="requiredStar">*</span>
                                    </label>
                                </td>
                                <td>
                                    <input
                                        type="password"
                                        className="ownerPasswordInput"
                                        value={ownerRePassword}
                                        onChange={(e) => setOwnerRePassword(e.target.value)}
                                        placeholder="Re-enter shop owner password"
                                        required
                                    />
                                </td>
                            </tr>

                            <tr>
                                <td>
                                    <label className="joinDate">
                                        Join Date : <span className="requiredStar">*</span>
                                    </label>
                                </td>
                                <td>
                                    <input
                                        type="date"
                                        className="dateInput"
                                        value={siteJoinDate}
                                        onChange={(e) => setSiteJoinDate(e.target.value)}
                                        required
                                    />
                                </td>
                            </tr>

                            {/* Indian State Selection */}
                            <tr>
                                <td>
                                    <label className="state">
                                        State : <span className="requiredStar">*</span>
                                    </label>
                                </td>
                                <td>
                                    <select
                                        className="stateInput"
                                        value={businessStateInput}
                                        onChange={handleStateChange}
                                        required
                                    >
                                        <option value="">-- Select Indian State --</option>
                                        {INDIAN_STATES.map((st) => (
                                            <option key={st} value={st}>
                                                {st}
                                            </option>
                                        ))}
                                    </select>
                                </td>
                            </tr>

                            {/* Dynamic City Selection based on selected State */}
                            <tr>
                                <td>
                                    <label className="city">
                                        City : <span className="requiredStar">*</span>
                                    </label>
                                </td>
                                <td>
                                    <select
                                        className="cityInput"
                                        value={isCustomCity ? "__other__" : businessCityInput}
                                        onChange={handleCityChange}
                                        required
                                        disabled={!businessStateInput}
                                    >
                                        <option value="">
                                            {businessStateInput ? "-- Select City --" : "-- Select State First --"}
                                        </option>
                                        {availableCities.map((city) => (
                                            <option key={city} value={city}>
                                                {city}
                                            </option>
                                        ))}
                                        {businessCityInput && !isCustomCity && !availableCities.includes(businessCityInput) && (
                                            <option value={businessCityInput}>{businessCityInput}</option>
                                        )}
                                        {businessStateInput && (
                                            <option value="__other__">+ Other (Enter city manually)</option>
                                        )}
                                    </select>
                                    {isCustomCity && (
                                        <input
                                            type="text"
                                            className="cityInput customCityInput"
                                            placeholder="Type your city name here..."
                                            value={customCity}
                                            onChange={(e) => setCustomCity(e.target.value)}
                                            required
                                            autoFocus
                                        />
                                    )}
                                </td>
                            </tr>

                            <tr>
                                <td>
                                    <label className="businessAddress">
                                        Business Address : <span className="requiredStar">*</span>
                                    </label>
                                </td>
                                <td>
                                    <input
                                        type="text"
                                        className="addressInput"
                                        value={busnsAddress}
                                        onChange={(e) => setBusnsAddress(e.target.value)}
                                        placeholder="Shop / office address"
                                        required
                                    />
                                </td>
                            </tr>

                            <tr>
                                <td><label className="businessDescription">Business Description :</label></td>
                                <td>
                                    <textarea
                                        className="descriptionInput"
                                        value={businessDescription}
                                        onChange={(e) => setBusinessDescription(e.target.value)}
                                        placeholder="Describe the business, services and offers"
                                    />
                                </td>
                            </tr>
                            <tr>
                                <td><label className="businessPrice">Price Tag :</label></td>
                                <td>
                                    <input
                                        type="text"
                                        className="priceInput"
                                        value={businessPriceTag}
                                        onChange={(e) => setBusinessPriceTag(e.target.value)}
                                        placeholder="e.g. From Rs. 799"
                                    />
                                </td>
                            </tr>
                            <tr>
                                <td><label className="businessTag">Offer Tag :</label></td>
                                <td>
                                    <input
                                        type="text"
                                        className="tagInput"
                                        value={businessTag}
                                        onChange={(e) => setBusinessTag(e.target.value)}
                                        placeholder="e.g. Verified pro, Festive fits"
                                    />
                                </td>
                            </tr>
                            <tr>
                                <td><label className="businessHighlights">Highlights :</label></td>
                                <td>
                                    <input
                                        type="text"
                                        className="highlightsInput"
                                        value={businessHighlights}
                                        onChange={(e) => setBusinessHighlights(e.target.value)}
                                        placeholder="Comma-separated highlights"
                                    />
                                </td>
                            </tr>
                            <tr>
                                <td><label className="businessAction">Action Button Text :</label></td>
                                <td>
                                    <input
                                        type="text"
                                        className="actionInput"
                                        value={businessAction}
                                        onChange={(e) => setBusinessAction(e.target.value)}
                                        placeholder="e.g. Contact Shop"
                                    />
                                </td>
                            </tr>
                        </tbody>
                    </table>

                    {/* Categories Selection Section */}
                    <div className="categoriesSection">
                        <div className="categoriesHeader">
                            <h3 className="categoriesHeading">
                                Select Business Category <span className="requiredStar">*</span>
                            </h3>
                            <button type="button" className="addNewCategoryBtn" onClick={() => setShowCategoryModal(true)}>
                                + Create New Category
                            </button>
                        </div>

                        {categories.length === 0 ? (
                            <div className="noCategoriesMsg">
                                <p>No categories yet. Click "Create New Category" to add your first category.</p>
                            </div>
                        ) : (
                            <div className="categoriesGrid">
                                {categories.map((category) => (
                                    <div
                                        key={category.id}
                                        className={`categorySquare ${selectedCategories.includes(category.id) ? "selected" : ""}`}
                                        onClick={() => handleCategorySelect(category.id)}
                                    >
                                        <button
                                            type="button"
                                            className="deleteCategoryBtn"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleDeleteCategory(category);
                                            }}
                                        >
                                            Delete
                                        </button>
                                        {(category.imagePreview || category.image_preview) && (
                                            <img src={category.imagePreview || category.image_preview} alt={category.name} className="categorySquareImage" />
                                        )}
                                        <p className="categorySquareName">{category.name}</p>
                                        {selectedCategories.includes(category.id) && (
                                            <div className="selectedCheckmark">✓</div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}

                        {selectedCategories.length > 0 && (
                            <div className="selectedCategoriesInfo">
                                <strong>Selected:</strong> {selectedCategories.map((id) => getCategoryName(id)).join(", ")}
                            </div>
                        )}
                    </div>

                    <button type="submit" className="addListing">
                        {editingListingId ? "Update Business Listing" : "+ Add Business Listing"}
                    </button>
                </form>

                <section className="listingFormData">
                    <div className="listingDataHeader">
                        <div>
                            <span>Saved records</span>
                            <h2>Business Listings</h2>
                        </div>
                        <strong>{businessListings.length} total</strong>
                    </div>
                    <table className="listingTableFormaData">
                        <thead>
                            <tr>
                                <th>No.</th>
                                <th>Business</th>
                                <th>Owner</th>
                                <th>Mobile</th>
                                <th>Password</th>
                                <th>Join Date</th>
                                <th>State</th>
                                <th>City</th>
                                <th>Address</th>
                                <th>Category</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {businessListings.length === 0 ? (
                                <tr>
                                    <td colSpan="11" className="emptyListingsCell">No listings added yet</td>
                                </tr>
                            ) : (
                                businessListings.map((listing, index) => (
                                    <tr key={listing.id} className={editingListingId === listing.id ? "editingRow" : ""}>
                                        <td>{index + 1}</td>
                                        <td>
                                            <div className="businessCell">
                                                <strong>{listing.busnsName || listing.name}</strong>
                                                <span>{listing.tag || "No tag added"}</span>
                                            </div>
                                        </td>
                                        <td>{listing.businessOwnerName || listing.owner}</td>
                                        <td>{listing.businessMoNumber || listing.phone}</td>
                                        <td><span className="passwordStatusBadge">{listing.ownerPassword ? "Set" : "Not set"}</span></td>
                                        <td>{listing.siteJoinDate || "-"}</td>
                                        <td>{listing.businessStateInput || listing.state || "-"}</td>
                                        <td>{listing.businessCityInput || listing.area}</td>
                                        <td className="addressCell">{listing.busnsAddress || listing.about}</td>
                                        <td>
                                            <span className="categoryBadge">{(listing.selectedCategories || [listing.categoryName || listing.category]).join(", ")}</span>
                                        </td>
                                        <td>
                                            <div className="tableActions">
                                                <button type="button" className="editListingBtn" onClick={() => handleEditListing(listing)}>
                                                    Edit
                                                </button>
                                                <button type="button" className="deleteListingBtn" onClick={() => handleDeleteListing(listing.id)}>
                                                    Delete
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </section>
            </section>

            {/* Modal for creating new category */}
            {showCategoryModal && (
                <div className="categoryModal" onClick={() => setShowCategoryModal(false)}>
                    <div className="categoryModalContent" onClick={(e) => e.stopPropagation()}>
                        <h3>Create New Category</h3>

                        <div className="categoryModalImageUpload">
                            {newCategoryImagePreview ? (
                                <img src={newCategoryImagePreview} alt="Preview" className="categoryModalPreview" />
                            ) : (
                                <div className="categoryModalPlaceholder">Image</div>
                            )}
                            <label className="categoryModalUploadBtn">
                                Upload Image
                                <input type="file" accept="image/*" onChange={handleImageUpload} style={{ display: "none" }} />
                            </label>
                        </div>

                        <input
                            type="text"
                            className="categoryModalInput"
                            placeholder="Category Name (e.g., Cafe, Clothing Shop)"
                            value={newCategoryName}
                            onChange={(e) => setNewCategoryName(e.target.value)}
                        />

                        <div className="categoryModalButtons">
                            <button className="categoryModalCancel" onClick={() => setShowCategoryModal(false)}>Cancel</button>
                            <button className="categoryModalAdd" onClick={handleAddNewCategory}>Create & Select</button>
                        </div>
                    </div>
                </div>
            )}

            <OtpVerificationModal
                isOpen={showOtpModal}
                phone={pendingListingPayload?.phone || businessMoNumber}
                purpose="listing"
                title="Verify Business Mobile Number"
                subtitle="Please enter the 6-digit verification code sent to the business owner to confirm this listing."
                submitButtonLabel="Verify & Add Listing"
                initialDevOtp={otpDevCode}
                onVerified={handleOtpVerified}
                onClose={() => {
                    setShowOtpModal(false);
                    setPendingListingPayload(null);
                    setPendingCategoryNames([]);
                }}
            />
        </section>
    );
};
