import { useState, useEffect, useId } from "react";
import {
    FaCheck,
    FaCheckCircle,
    FaStar,
    FaStore,
    FaPhoneAlt,
    FaWhatsapp,
    FaShieldAlt,
    FaRocket,
    FaMapMarkerAlt,
    FaArrowRight,
    FaTimes,
    FaHandshake,
    FaAward,
    FaBolt,
    FaQuestionCircle,
    FaUserTie,
    FaTools,
    FaLaptop,
    FaDumbbell,
    FaShoppingBag,
    FaTags,
} from "react-icons/fa";
import {
    IoBagHandle,
    IoCut,
    IoRestaurant,
    IoShieldCheckmark,
    IoSparkles,
} from "react-icons/io5";
import { api } from "../../api";
import "./FreeListing.css";

const CATEGORY_PRESETS = [
    { id: "food", label: "Food & Restaurant", icon: IoRestaurant, image: "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=800&auto=format&fit=crop&q=80" },
    { id: "fashion", label: "Fashion & Clothing", icon: IoBagHandle, image: "https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=800&auto=format&fit=crop&q=80" },
    { id: "salon", label: "Salon & Spa Care", icon: IoCut, image: "https://images.unsplash.com/photo-1560066984-138dadb4c035?w=800&auto=format&fit=crop&q=80" },
    { id: "electronics", label: "Electronics & Repair", icon: FaLaptop, image: "https://images.unsplash.com/photo-1550009158-9ebf69173e03?w=800&auto=format&fit=crop&q=80" },
    { id: "services", label: "Home & Local Services", icon: FaTools, image: "https://images.unsplash.com/photo-1581578731548-c64695cc6952?w=800&auto=format&fit=crop&q=80" },
    { id: "fitness", label: "Fitness & Gym", icon: FaDumbbell, image: "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=800&auto=format&fit=crop&q=80" },
];

const LOCALITY_CHIPS = ["Navrangpura", "Satellite", "CG Road", "Bodakdev", "Maninagar", "Vastrapur", "Prahlad Nagar"];

const FAQ_ITEMS = [
    {
        q: "Is listing my business on VyaparHub really 100% free?",
        a: "Yes, absolutely! There are zero registration fees, zero annual maintenance charges, and zero commissions on customer orders or inquiries. You keep 100% of your earnings.",
    },
    {
        q: "How will local customers contact my shop?",
        a: "Customers browse your profile in Ahmedabad local searches and can instantly click to send you an inquiry on WhatsApp, make a direct phone call, or order products directly.",
    },
    {
        q: "Can I add product photos, prices, and salon services later?",
        a: "Yes! Once your listing is registered, you can log in to your dedicated Shop Owner Dashboard anytime to update catalog items, prices, timings, and business photos.",
    },
    {
        q: "How long does verification and listing activation take?",
        a: "Most businesses go live within 2 to 24 hours. Our onboarding team verifies your details and WhatsApp number so you can begin receiving customer inquiries right away.",
    },
    {
        q: "Do I need a GST number or computer to list?",
        a: "No! Any local store, salon, home business, boutique, or repair shop can register using just an active mobile or WhatsApp number. The entire platform works smoothly on any smartphone.",
    },
];

const SUCCESS_STORIES = [
    {
        name: "Ramesh Sharma",
        shop: "Sharma Sweets & Farsan",
        area: "Navrangpura, Ahmedabad",
        category: "Food & Sweets",
        growth: "+240% Inquiries",
        avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80",
        quote: "Listing on VyaparHub was the best decision for our sweet shop. We get 20+ direct party and catering inquiries on WhatsApp every week with zero commissions!",
    },
    {
        name: "Pooja Mehta",
        shop: "Aashna Designer Studio",
        area: "CG Road, Ahmedabad",
        category: "Fashion & Couture",
        growth: "65+ Orders/Mo",
        avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80",
        quote: "Local shoppers discover our designer kurtis through VyaparHub search. Customers love having the direct WhatsApp button to chat and check sizes.",
    },
    {
        name: "Keval Patel",
        shop: "iTech Apple & Gadget Care",
        area: "Vastrapur, Ahmedabad",
        category: "Electronics",
        growth: "4.9 ★ (110+ Reviews)",
        avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80",
        quote: "The Verified Merchant badge gives first-time customers huge confidence. Setup took under 2 minutes and support helped us get verified immediately.",
    },
];

export const FreeListing = ({
    inputPhoneNumber = "",
    handleOnChangeNumber,
    onBackToHome,
    onOpenLogin,
}) => {
    const [businessName, setBusinessName] = useState("");
    const [ownerName, setOwnerName] = useState("");
    const [selectedCategory, setSelectedCategory] = useState("food");
    const [area, setArea] = useState("Navrangpura, Ahmedabad");
    const [tagline, setTagline] = useState("");
    const [notes, setNotes] = useState("");
    const [formMode, setFormMode] = useState("express"); // "express" | "complete"
    const [openFaqIndex, setOpenFaqIndex] = useState(0);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submissionResult, setSubmissionResult] = useState(null);
    const [errorMsg, setErrorMsg] = useState("");

    // OTP verification states for preventing fake listings
    const [showOtpModal, setShowOtpModal] = useState(false);
    const [otpValue, setOtpValue] = useState("");
    const [devOtp, setDevOtp] = useState("");
    const [otpCountdown, setOtpCountdown] = useState(0);
    const [otpError, setOtpError] = useState("");
    const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
    const [pendingPayload, setPendingPayload] = useState(null);

    // Countdown timer for OTP resend
    useEffect(() => {
        let interval = null;
        if (otpCountdown > 0) {
            interval = setInterval(() => {
                setOtpCountdown((prev) => (prev > 0 ? prev - 1 : 0));
            }, 1000);
        }
        return () => {
            if (interval) clearInterval(interval);
        };
    }, [otpCountdown]);

    const currentPreset = CATEGORY_PRESETS.find((c) => c.id === selectedCategory) || CATEGORY_PRESETS[0];

    const handlePhoneChange = (val) => {
        if (handleOnChangeNumber) {
            handleOnChangeNumber(val);
        }
        if (errorMsg) setErrorMsg("");
    };

    const handleFormSubmit = async (e) => {
        e.preventDefault();
        setErrorMsg("");

        const rawDigits = String(inputPhoneNumber || "").replace(/\D/g, "");
        if (!rawDigits) {
            setErrorMsg("Please enter your 10-digit mobile number.");
            return;
        }

        if (rawDigits.length !== 10) {
            setErrorMsg("Please enter a valid 10-digit mobile number (e.g., 9876543210).");
            return;
        }

        if (!businessName.trim()) {
            setErrorMsg("Please enter your Business / Store name.");
            return;
        }

        setIsSubmitting(true);

        const payload = {
            phone: rawDigits,
            businessName: businessName.trim(),
            ownerName: ownerName.trim() || "Store Manager",
            category: currentPreset.label,
            area: area.trim() || "Ahmedabad",
            tagline: tagline.trim(),
            message: notes.trim()
                ? `Tagline: ${tagline} | Note: ${notes}`
                : `User requested a free business listing for ${businessName}.`,
        };

        setPendingPayload(payload);
        setOtpError("");
        setOtpValue("");

        // Trigger OTP to verify genuine business mobile number
        try {
            const res = await api.sendOtp(rawDigits, "listing");
            if (res.dev_otp) {
                setDevOtp(res.dev_otp);
            }
            setOtpCountdown(60);
            setShowOtpModal(true);
        } catch (err) {
            setErrorMsg(err.message || "Could not send OTP verification. Please try again.");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleVerifyAndSubmitListing = async (e) => {
        if (e) e.preventDefault();
        const cleanOtp = otpValue.replace(/\D/g, "");
        if (cleanOtp.length !== 6) {
            setOtpError("Please enter a valid 6-digit OTP code.");
            return;
        }

        if (!pendingPayload) return;

        setIsVerifyingOtp(true);
        setOtpError("");

        try {
            const res = await api.submitFreeListing({
                ...pendingPayload,
                otp: cleanOtp,
            });

            const refId = res?.id || `VBH-${pendingPayload.phone.slice(-4)}-${Math.floor(1000 + Math.random() * 9000)}`;

            setSubmissionResult({
                id: refId,
                businessName: pendingPayload.businessName,
                phone: pendingPayload.phone,
                category: pendingPayload.category,
                area: pendingPayload.area,
            });

            setShowOtpModal(false);
            setOtpValue("");
            if (handleOnChangeNumber) {
                handleOnChangeNumber("");
            }
        } catch (err) {
            setOtpError(err.message || "Invalid OTP code or verification failed. Please try again.");
        } finally {
            setIsVerifyingOtp(false);
        }
    };

    const handleResendListingOtp = async () => {
        if (otpCountdown > 0 || !pendingPayload?.phone) return;
        setOtpError("");
        try {
            const res = await api.sendOtp(pendingPayload.phone, "listing");
            if (res.dev_otp) {
                setDevOtp(res.dev_otp);
            }
            setOtpCountdown(60);
        } catch (err) {
            setOtpError(err.message || "Failed to resend OTP code.");
        }
    };

    const handleResetForm = () => {
        setSubmissionResult(null);
        setBusinessName("");
        setOwnerName("");
        setTagline("");
        setNotes("");
        if (handleOnChangeNumber) handleOnChangeNumber("");
    };

    const scrollToSection = (id) => {
        const el = document.getElementById(id);
        if (el) {
            el.scrollIntoView({ behavior: "smooth" });
        }
    };

    return (
        <div className="fl-wrapper">
            {/* Top Navigation */}
            <header className="fl-navbar">
                <div className="fl-nav-left">
                    <div className="fl-brand" onClick={onBackToHome} role="button" tabIndex={0}>
                        <span className="fl-logo-vyapar">Vyapar</span>
                        <span className="fl-logo-hub">Hub</span>
                        <span className="fl-brand-badge">Free Listing</span>
                    </div>
                </div>

                <nav className="fl-nav-links">
                    <button type="button" className="fl-nav-link" onClick={() => scrollToSection("how-it-works")}>
                        How It Works
                    </button>
                    <button type="button" className="fl-nav-link" onClick={() => scrollToSection("why-vyaparhub")}>
                        Why Us
                    </button>
                    <button type="button" className="fl-nav-link" onClick={() => scrollToSection("spotlights")}>
                        Success Stories
                    </button>
                    <button type="button" className="fl-nav-link" onClick={() => scrollToSection("faq")}>
                        FAQ
                    </button>
                </nav>

                <div className="fl-nav-actions">
                    {onOpenLogin && (
                        <button type="button" className="fl-login-link" onClick={onOpenLogin}>
                            <FaUserTie /> Merchant Login
                        </button>
                    )}
                    <button type="button" className="fl-btn-back" onClick={onBackToHome}>
                        ← Back to Marketplace
                    </button>
                </div>
            </header>

            {/* Hero Section with Form + Live Store Preview */}
            <section className="fl-hero">
                <div className="fl-hero-container">
                    {/* Left: Value Prop & Interactive Registration Form */}
                    <div className="fl-hero-left">
                        <div className="fl-badge-pill">
                            <IoSparkles className="fl-sparkle-icon" />
                            <span>100% Free Forever • 0% Commission • Direct Leads</span>
                        </div>

                        <h1 className="fl-hero-heading">
                            List Your Business <span className="fl-highlight-green">For FREE</span> On VyaparHub
                        </h1>

                        <p className="fl-hero-subheading">
                            Join 150+ verified local merchants across Ahmedabad. Get discovered by thousands of buyers,
                            receive direct WhatsApp inquiries, and grow your sales with zero middleman fees.
                        </p>

                        {/* Trust Badges */}
                        <div className="fl-trust-strip">
                            <div className="fl-trust-item">
                                <FaBolt className="fl-trust-icon bolt" />
                                <div>
                                    <strong>0% Commission</strong>
                                    <span>Keep 100% profit</span>
                                </div>
                            </div>
                            <div className="fl-trust-item">
                                <FaWhatsapp className="fl-trust-icon wa" />
                                <div>
                                    <strong>Direct WhatsApp</strong>
                                    <span>Instant customer chats</span>
                                </div>
                            </div>
                            <div className="fl-trust-item">
                                <FaShieldAlt className="fl-trust-icon shield" />
                                <div>
                                    <strong>Verified Badge</strong>
                                    <span>Build instant buyer trust</span>
                                </div>
                            </div>
                        </div>

                        {/* Form Card */}
                        <div className="fl-form-card" id="listing-form">
                            <div className="fl-form-mode-switch">
                                <button
                                    type="button"
                                    className={`fl-mode-btn ${formMode === "express" ? "active" : ""}`}
                                    onClick={() => setFormMode("express")}
                                >
                                    <FaRocket /> 1-Minute Express Listing
                                </button>
                                <button
                                    type="button"
                                    className={`fl-mode-btn ${formMode === "complete" ? "active" : ""}`}
                                    onClick={() => setFormMode("complete")}
                                >
                                    <FaStore /> Full Digital Storefront
                                </button>
                            </div>

                            <form onSubmit={handleFormSubmit} className="fl-register-form">
                                {errorMsg && (
                                    <div className="fl-error-banner">
                                        <FaTimes className="fl-error-icon" />
                                        <span>{errorMsg}</span>
                                    </div>
                                )}

                                {/* Row 1: Business Name */}
                                <div className="fl-input-group">
                                    <label htmlFor="fl-biz-name">
                                        Business / Store Name <span className="fl-req">*</span>
                                    </label>
                                    <div className="fl-input-with-icon">
                                        <FaStore className="fl-field-icon" />
                                        <input
                                            id="fl-biz-name"
                                            type="text"
                                            value={businessName}
                                            onChange={(e) => setBusinessName(e.target.value)}
                                            placeholder="e.g. Royal Heritage Sweets, Aashna Boutique..."
                                            required
                                        />
                                    </div>
                                </div>

                                {/* Row 2: Category Selector */}
                                <div className="fl-input-group">
                                    <label>
                                        Category <span className="fl-req">*</span>
                                    </label>
                                    <div className="fl-category-grid">
                                        {CATEGORY_PRESETS.map((preset) => {
                                            const IconComponent = preset.icon;
                                            const isSelected = selectedCategory === preset.id;
                                            return (
                                                <button
                                                    type="button"
                                                    key={preset.id}
                                                    className={`fl-cat-pill ${isSelected ? "selected" : ""}`}
                                                    onClick={() => setSelectedCategory(preset.id)}
                                                >
                                                    <IconComponent className="fl-cat-icon" />
                                                    <span>{preset.label.split(" ")[0]}</span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* Row 3: Mobile Phone Number */}
                                <div className="fl-input-group">
                                    <label htmlFor="fl-biz-phone">
                                        WhatsApp / Mobile Number <span className="fl-req">*</span>
                                    </label>
                                    <div className="fl-phone-field">
                                        <span className="fl-phone-prefix">+91</span>
                                        <input
                                            id="fl-biz-phone"
                                            type="tel"
                                            maxLength={10}
                                            value={inputPhoneNumber}
                                            onChange={(e) => handlePhoneChange(e.target.value)}
                                            placeholder="Enter 10-digit mobile number"
                                            required
                                        />
                                    </div>
                                    <span className="fl-input-hint">
                                        Buyers will use this number to call or message you on WhatsApp.
                                    </span>
                                </div>

                                {/* Complete Mode Extra Fields */}
                                {formMode === "complete" && (
                                    <>
                                        <div className="fl-input-group">
                                            <label htmlFor="fl-owner-name">Owner / Contact Name</label>
                                            <div className="fl-input-with-icon">
                                                <FaUserTie className="fl-field-icon" />
                                                <input
                                                    id="fl-owner-name"
                                                    type="text"
                                                    value={ownerName}
                                                    onChange={(e) => setOwnerName(e.target.value)}
                                                    placeholder="e.g. Rajesh Patel"
                                                />
                                            </div>
                                        </div>

                                        <div className="fl-input-group">
                                            <label htmlFor="fl-area">City & Locality</label>
                                            <div className="fl-input-with-icon">
                                                <FaMapMarkerAlt className="fl-field-icon" />
                                                <input
                                                    id="fl-area"
                                                    type="text"
                                                    value={area}
                                                    onChange={(e) => setArea(e.target.value)}
                                                    placeholder="e.g. Navrangpura, Ahmedabad"
                                                />
                                            </div>
                                            <div className="fl-locality-chips">
                                                {LOCALITY_CHIPS.map((chip) => (
                                                    <button
                                                        type="button"
                                                        key={chip}
                                                        className={`fl-chip ${area.includes(chip) ? "active" : ""}`}
                                                        onClick={() => setArea(`${chip}, Ahmedabad`)}
                                                    >
                                                        {chip}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>

                                        <div className="fl-input-group">
                                            <label htmlFor="fl-tagline">Special Offer / Tagline (Optional)</label>
                                            <div className="fl-input-with-icon">
                                                <FaTags className="fl-field-icon" />
                                                <input
                                                    id="fl-tagline"
                                                    type="text"
                                                    value={tagline}
                                                    onChange={(e) => setTagline(e.target.value)}
                                                    placeholder="e.g. 10% Off on First Order • Free Home Delivery"
                                                />
                                            </div>
                                        </div>

                                        <div className="fl-input-group">
                                            <label htmlFor="fl-notes">Additional Business Notes (Optional)</label>
                                            <textarea
                                                id="fl-notes"
                                                rows={2}
                                                value={notes}
                                                onChange={(e) => setNotes(e.target.value)}
                                                placeholder="Tell us about your top products, store timings, or services..."
                                            />
                                        </div>
                                    </>
                                )}

                                <button
                                    type="submit"
                                    className="fl-submit-btn"
                                    disabled={isSubmitting}
                                >
                                    {isSubmitting ? (
                                        <>Submitting Listing...</>
                                    ) : (
                                        <>
                                            <FaRocket /> Submit Free Listing Application <FaArrowRight />
                                        </>
                                    )}
                                </button>

                                <div className="fl-form-guarantee">
                                    <IoShieldCheckmark className="fl-guarantee-icon" />
                                    <span>
                                        100% Free Forever. No credit card required. Zero spam, only genuine buyer inquiries.
                                    </span>
                                </div>
                            </form>
                        </div>
                    </div>

                    {/* Right: Interactive Live Storefront Preview */}
                    <div className="fl-hero-right">
                        <div className="fl-preview-wrapper">
                            <div className="fl-preview-header">
                                <span className="fl-preview-dot pulse"></span>
                                <strong>LIVE STORE PREVIEW</strong>
                                <span className="fl-preview-hint">Updates as you type</span>
                            </div>

                            {/* Simulated Marketplace Store Card */}
                            <div className="fl-store-card">
                                <div
                                    className="fl-store-cover"
                                    style={{
                                        backgroundImage: `linear-gradient(rgba(15, 23, 42, 0.2), rgba(15, 23, 42, 0.8)), url(${currentPreset.image})`,
                                    }}
                                >
                                    <div className="fl-store-badges">
                                        <span className="fl-badge-verified">
                                            <FaCheckCircle /> Verified Merchant
                                        </span>
                                        <span className="fl-badge-cat">
                                            {currentPreset.label}
                                        </span>
                                    </div>
                                    <div className="fl-store-cover-bottom">
                                        <h3 className="fl-store-name">
                                            {businessName.trim() || "Your Business Name"}
                                        </h3>
                                        <p className="fl-store-loc">
                                            <FaMapMarkerAlt /> {area || "Ahmedabad"} • <span>0.8 km away</span>
                                        </p>
                                    </div>
                                </div>

                                <div className="fl-store-body">
                                    <div className="fl-rating-row">
                                        <div className="fl-stars">
                                            <FaStar />
                                            <FaStar />
                                            <FaStar />
                                            <FaStar />
                                            <FaStar />
                                            <strong>5.0</strong>
                                            <span>(New Verified Listing)</span>
                                        </div>
                                        <span className="fl-commission-free">0% Fee</span>
                                    </div>

                                    {tagline && (
                                        <div className="fl-offer-pill">
                                            <FaAward /> {tagline}
                                        </div>
                                    )}

                                    <div className="fl-store-highlights">
                                        <span><FaCheck /> Instant WhatsApp Direct Connect</span>
                                        <span><FaCheck /> 100% Direct Payouts</span>
                                        <span><FaCheck /> Verified Contact Info</span>
                                    </div>

                                    <div className="fl-store-actions">
                                        <button type="button" className="fl-btn-wa">
                                            <FaWhatsapp /> Order on WhatsApp
                                        </button>
                                        <button type="button" className="fl-btn-call">
                                            <FaPhoneAlt /> Call Now
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {/* Live Stats Pill */}
                            <div className="fl-preview-stats">
                                <div className="fl-stat-box">
                                    <strong>2,400+</strong>
                                    <span>Daily Searches</span>
                                </div>
                                <div className="fl-stat-divider"></div>
                                <div className="fl-stat-box">
                                    <strong>150+</strong>
                                    <span>Active Merchants</span>
                                </div>
                                <div className="fl-stat-divider"></div>
                                <div className="fl-stat-box">
                                    <strong>₹0</strong>
                                    <span>Commission</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Section 2: How it Works */}
            <section className="fl-section fl-how-section" id="how-it-works">
                <div className="fl-section-header">
                    <span className="fl-section-tag">Simple & Fast</span>
                    <h2>How Free Listing Works in 3 Steps</h2>
                    <p>Go live in under 24 hours with zero upfront costs and start connecting with local customers.</p>
                </div>

                <div className="fl-steps-grid">
                    <div className="fl-step-card">
                        <div className="fl-step-number">01</div>
                        <div className="fl-step-icon-wrap">
                            <FaStore />
                        </div>
                        <h3>Submit Your Details</h3>
                        <p>
                            Enter your store name, category, and WhatsApp number in less than 2 minutes. No paperwork or credit card needed.
                        </p>
                    </div>

                    <div className="fl-step-card">
                        <div className="fl-step-number">02</div>
                        <div className="fl-step-icon-wrap">
                            <FaShieldAlt />
                        </div>
                        <h3>Instant Verification</h3>
                        <p>
                            Our merchant onboarding team verifies your business details and awards you the official Verified Merchant trust badge.
                        </p>
                    </div>

                    <div className="fl-step-card">
                        <div className="fl-step-number">03</div>
                        <div className="fl-step-icon-wrap">
                            <FaRocket />
                        </div>
                        <h3>Receive Direct Orders</h3>
                        <p>
                            Buyers in Ahmedabad discover your store, order directly on WhatsApp, and pay you directly. 100% profit is yours.
                        </p>
                    </div>
                </div>
            </section>

            {/* Section 3: Why VyaparHub vs Aggregators */}
            <section className="fl-section fl-comparison-section" id="why-vyaparhub">
                <div className="fl-section-header">
                    <span className="fl-section-tag">The VyaparHub Difference</span>
                    <h2>Why VyaparHub Beats Traditional Directories</h2>
                    <p>Stop paying 20-30% commissions or sharing your buyer leads with 10 competitors.</p>
                </div>

                <div className="fl-comparison-table-wrapper">
                    <table className="fl-comp-table">
                        <thead>
                            <tr>
                                <th>Feature</th>
                                <th className="fl-col-hub">VyaparHub</th>
                                <th className="fl-col-other">Zomato / Swiggy / Urban Co</th>
                                <th className="fl-col-other">Justdial / IndiaMART</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td><strong>Commission Rate</strong></td>
                                <td className="fl-td-hub"><FaCheckCircle /> 0% Free Forever</td>
                                <td className="fl-td-other">18% – 30% per order</td>
                                <td className="fl-td-other">Paid lead packages</td>
                            </tr>
                            <tr>
                                <td><strong>Lead Exclusivity</strong></td>
                                <td className="fl-td-hub"><FaCheckCircle /> 100% Exclusive to You</td>
                                <td className="fl-td-other">Platform controls customer</td>
                                <td className="fl-td-other">Shared with 5-10 competitors</td>
                            </tr>
                            <tr>
                                <td><strong>Direct WhatsApp Ordering</strong></td>
                                <td className="fl-td-hub"><FaCheckCircle /> Yes, 1-Click WhatsApp</td>
                                <td className="fl-td-other">Masked IVR / No Direct Chat</td>
                                <td className="fl-td-other">No WhatsApp integration</td>
                            </tr>
                            <tr>
                                <td><strong>Annual Listing Fees</strong></td>
                                <td className="fl-td-hub"><FaCheckCircle /> ₹0 (Completely Free)</td>
                                <td className="fl-td-other">High onboarding charges</td>
                                <td className="fl-td-other">₹15,000 – ₹50,000/year</td>
                            </tr>
                            <tr>
                                <td><strong>Payment Settlement</strong></td>
                                <td className="fl-td-hub"><FaCheckCircle /> Instant (Direct to Merchant)</td>
                                <td className="fl-td-other">Weekly / Delayed settlement</td>
                                <td className="fl-td-other">N/A (Lead directory only)</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </section>

            {/* Section 4: Customer Spotlights */}
            <section className="fl-section fl-spotlights-section" id="spotlights">
                <div className="fl-section-header">
                    <span className="fl-section-tag">Merchant Spotlights</span>
                    <h2>Hear From Fellow Ahmedabad Business Owners</h2>
                    <p>Over 150 local shops and service providers trust VyaparHub for their digital visibility.</p>
                </div>

                <div className="fl-stories-grid">
                    {SUCCESS_STORIES.map((story) => (
                        <div className="fl-story-card" key={story.name}>
                            <div className="fl-story-top">
                                <img src={story.avatar} alt={story.name} className="fl-story-avatar" />
                                <div>
                                    <h4>{story.name}</h4>
                                    <span className="fl-story-shop">{story.shop}</span>
                                    <span className="fl-story-loc"><FaMapMarkerAlt /> {story.area}</span>
                                </div>
                            </div>

                            <p className="fl-story-quote">"{story.quote}"</p>

                            <div className="fl-story-footer">
                                <span className="fl-growth-badge">{story.growth}</span>
                                <div className="fl-story-stars">
                                    <FaStar /><FaStar /><FaStar /><FaStar /><FaStar />
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </section>

            {/* Section 5: FAQ Accordion */}
            <section className="fl-section fl-faq-section" id="faq">
                <div className="fl-section-header">
                    <span className="fl-section-tag">Got Questions?</span>
                    <h2>Frequently Asked Questions</h2>
                    <p>Everything you need to know about listing your business on VyaparHub.</p>
                </div>

                <div className="fl-faq-accordion">
                    {FAQ_ITEMS.map((item, index) => {
                        const isOpen = openFaqIndex === index;
                        return (
                            <div className={`fl-faq-item ${isOpen ? "open" : ""}`} key={item.q}>
                                <button
                                    type="button"
                                    className="fl-faq-question"
                                    onClick={() => setOpenFaqIndex(isOpen ? null : index)}
                                >
                                    <span>{item.q}</span>
                                    <span className="fl-faq-toggle">{isOpen ? "−" : "+"}</span>
                                </button>
                                {isOpen && (
                                    <div className="fl-faq-answer">
                                        <p>{item.a}</p>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </section>

            {/* Section 6: Need Help / Merchant Helpline */}
            <section className="fl-section fl-help-banner">
                <div className="fl-help-content">
                    <div className="fl-help-text">
                        <span className="fl-help-tag">Have questions or need assistance?</span>
                        <h3>Our Merchant Success Team Is Here For You</h3>
                        <p>
                            Get one-on-one help setting up your catalogue, optimizing your profile, or listing multiple locations.
                        </p>
                    </div>

                    <div className="fl-help-actions">
                        <a
                            href="https://wa.me/917435004158?text=Hello%20VyaparHub,%20I%20want%20to%20list%20my%20business!"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="fl-help-btn-wa"
                        >
                            <FaWhatsapp /> Chat on WhatsApp
                        </a>
                        <a href="tel:+917435004158" className="fl-help-btn-call">
                            <FaPhoneAlt /> Call +91 7435004158
                        </a>
                    </div>
                </div>
            </section>

            {/* Bottom Call to Action */}
            <section className="fl-bottom-cta">
                <div className="fl-bottom-cta-inner">
                    <h2>Ready to get more local buyers today?</h2>
                    <p>Takes less than 2 minutes to create your verified free listing.</p>
                    <button
                        type="button"
                        className="fl-cta-scroll-btn"
                        onClick={() => {
                            window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                    >
                        <FaRocket /> Start Free Listing Now
                    </button>
                </div>
            </section>

            {/* Footer */}
            <footer className="fl-footer">
                <div className="fl-footer-content">
                    <div className="fl-brand">
                        <span className="fl-logo-vyapar">Vyapar</span>
                        <span className="fl-logo-hub">Hub</span>
                    </div>
                    <p>© 2026 VyaparHub Commercial Directory • Empowering Local Indian Businesses</p>
                    <button type="button" className="fl-footer-home-btn" onClick={onBackToHome}>
                        Return to Marketplace
                    </button>
                </div>
            </footer>

            {/* OTP Verification Modal to prevent fake business listings */}
            {showOtpModal && (
                <div className="fl-modal-overlay" onClick={() => setShowOtpModal(false)}>
                    <div className="fl-modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "480px" }}>
                        <div style={{ textAlign: "center", marginBottom: "1.5rem" }}>
                            <div style={{ display: "inline-flex", alignItems: "center", gap: "8px", background: "#e0f2fe", color: "#0369a1", padding: "6px 14px", borderRadius: "9999px", fontWeight: 600, fontSize: "13px" }}>
                                <FaShieldAlt /> Mobile Number Verification
                            </div>
                            <h2 style={{ fontSize: "1.35rem", margin: "12px 0 6px", color: "#0f172a" }}>Verify Business Phone</h2>
                            <p style={{ color: "#64748b", fontSize: "14px", margin: 0 }}>
                                We've sent a 6-digit verification code to <strong>+91 {pendingPayload?.phone}</strong> to confirm your shop listing.
                            </p>
                        </div>

                        {otpError && (
                            <p style={{ color: "#b91c1c", background: "#fef2f2", padding: "10px", borderRadius: "8px", fontSize: "13px", textAlign: "center", marginBottom: "14px", border: "1px solid #fecaca" }}>
                                {otpError}
                            </p>
                        )}

                        {/* Dev Mode Banner (Host kiye bina testing ke liye) */}
                        {devOtp && (
                            <div style={{ background: "#ecfdf5", border: "1.5px dashed #10b981", borderRadius: "10px", padding: "12px 14px", marginBottom: "16px", textAlign: "left" }}>
                                <div style={{ fontSize: "12px", fontWeight: 700, color: "#065f46", textTransform: "uppercase", marginBottom: "4px" }}>
                                    🛠️ Local Dev Mode (Host kiye bina)
                                </div>
                                <div style={{ fontSize: "13px", color: "#047857", marginBottom: "8px" }}>
                                    OTP aapke Python terminal window me bhi print ho chuka he!
                                </div>
                                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                                    <span style={{ fontSize: "18px", fontWeight: 800, letterSpacing: "3px", color: "#047857", background: "#d1fae5", padding: "2px 8px", borderRadius: "6px" }}>
                                        {devOtp}
                                    </span>
                                    <button
                                        type="button"
                                        style={{ background: "#059669", color: "white", border: "none", padding: "5px 12px", borderRadius: "6px", fontSize: "12px", fontWeight: 600, cursor: "pointer" }}
                                        onClick={() => setOtpValue(devOtp)}
                                    >
                                        Auto-fill OTP
                                    </button>
                                </div>
                            </div>
                        )}

                        <form onSubmit={handleVerifyAndSubmitListing}>
                            <div style={{ marginBottom: "18px" }}>
                                <input
                                    type="text"
                                    maxLength={6}
                                    value={otpValue}
                                    onChange={(e) => setOtpValue(e.target.value.replace(/\D/g, ""))}
                                    placeholder="• • • • • •"
                                    autoFocus
                                    style={{
                                        width: "100%",
                                        fontSize: "26px",
                                        fontWeight: 700,
                                        letterSpacing: "10px",
                                        textAlign: "center",
                                        padding: "12px",
                                        borderRadius: "10px",
                                        border: "2px solid #cbd5e1",
                                        background: "#f8fafc",
                                        outline: "none",
                                        boxSizing: "border-box"
                                    }}
                                />
                            </div>

                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "13px", color: "#64748b", marginBottom: "20px" }}>
                                <span>Didn't receive code?</span>
                                {otpCountdown > 0 ? (
                                    <span>Resend in {otpCountdown}s</span>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={handleResendListingOtp}
                                        style={{ background: "none", border: "none", color: "#2563eb", fontWeight: 600, cursor: "pointer", textDecoration: "underline" }}
                                    >
                                        Resend OTP
                                    </button>
                                )}
                            </div>

                            <div style={{ display: "flex", gap: "10px" }}>
                                <button
                                    type="submit"
                                    disabled={isVerifyingOtp}
                                    style={{
                                        flex: 2,
                                        background: "#16a34a",
                                        color: "white",
                                        border: "none",
                                        padding: "12px",
                                        borderRadius: "10px",
                                        fontWeight: 700,
                                        fontSize: "15px",
                                        cursor: "pointer"
                                    }}
                                >
                                    {isVerifyingOtp ? "Verifying..." : "Verify & Submit Listing"}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowOtpModal(false)}
                                    style={{
                                        flex: 1,
                                        background: "#f1f5f9",
                                        color: "#475569",
                                        border: "none",
                                        padding: "12px",
                                        borderRadius: "10px",
                                        fontWeight: 600,
                                        cursor: "pointer"
                                    }}
                                >
                                    Cancel
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Submission Celebration Modal */}
            {submissionResult && (
                <div className="fl-modal-overlay" onClick={handleResetForm}>
                    <div className="fl-modal-card" onClick={(e) => e.stopPropagation()}>
                        <div className="fl-modal-celebration">
                            <div className="fl-modal-check-circle">
                                <FaCheck />
                            </div>
                        </div>

                        <h2>🎉 Application Submitted!</h2>
                        <p className="fl-modal-subtitle">
                            Your free listing request for <strong>{submissionResult.businessName}</strong> has been received successfully.
                        </p>

                        <div className="fl-modal-info-box">
                            <div className="fl-info-row">
                                <span>Reference ID:</span>
                                <strong>{submissionResult.id}</strong>
                            </div>
                            <div className="fl-info-row">
                                <span>Category:</span>
                                <strong>{submissionResult.category}</strong>
                            </div>
                            <div className="fl-info-row">
                                <span>Contact Number:</span>
                                <strong>+91 {submissionResult.phone}</strong>
                            </div>
                            <div className="fl-info-row">
                                <span>Status:</span>
                                <span className="fl-status-pill">Pending Verification</span>
                            </div>
                        </div>

                        <div className="fl-modal-next-steps">
                            <h4>What happens next?</h4>
                            <ul>
                                <li>
                                    <FaCheckCircle className="fl-step-check" />
                                    <span>Our merchant team will verify your WhatsApp details within 24 hours.</span>
                                </li>
                                <li>
                                    <FaCheckCircle className="fl-step-check" />
                                    <span>Your digital storefront will go live on Ahmedabad's directory.</span>
                                </li>
                                <li>
                                    <FaCheckCircle className="fl-step-check" />
                                    <span>You can log in to your Shop Owner Dashboard anytime to manage products.</span>
                                </li>
                            </ul>
                        </div>

                        <div className="fl-modal-actions">
                            <button
                                type="button"
                                className="fl-modal-btn-home"
                                onClick={onBackToHome}
                            >
                                Go to Marketplace
                            </button>
                            <button
                                type="button"
                                className="fl-modal-btn-another"
                                onClick={handleResetForm}
                            >
                                Add Another Business
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
