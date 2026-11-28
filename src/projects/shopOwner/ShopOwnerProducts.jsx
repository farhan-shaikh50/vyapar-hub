import { useState } from "react";
import {
    FaCalendarCheck,
    FaCheck,
    FaEye,
    FaImages,
    FaInfoCircle,
    FaPlus,
    FaShoppingBag,
    FaTrash,
    FaUpload,
    FaWhatsapp,
} from "react-icons/fa";
import { ImageLightboxModal } from "../components/ImageLightboxModal";
import { getDefaultActionLabel, readImageFile, resolveItemActionType } from "./shopOwnerUtils";

const TYPE_CONFIGS = {
    order: {
        id: "order",
        label: "Order / Product",
        badge: "📦 Order Product",
        icon: FaShoppingBag,
        color: "#2563eb",
        bg: "#eff6ff",
        border: "#bfdbfe",
        titlePlaceholder: "Product name (e.g. Pure Cotton Kurti, Protein Shake, Yoga Mat)",
        pricePlaceholder: "Price (e.g. Rs. 499)",
        metaPlaceholder: "Details (e.g. 500g / 100% Cotton / In Stock)",
        actionSuggestions: ["Order", "Order Now", "Buy Now", "Order Item"],
        defaultActionLabel: "Order",
        descriptionHint: "Customers can select options, enter delivery address, and place an instant order.",
    },
    booking: {
        id: "booking",
        label: "Book Class / Service",
        badge: "📅 Bookable Service / Class",
        icon: FaCalendarCheck,
        color: "#059669",
        bg: "#ecfdf5",
        border: "#a7f3d0",
        titlePlaceholder: "Class or Service name (e.g. 10-Class Yoga Studio Pass, Doctor Consultation)",
        pricePlaceholder: "Fee / Price (e.g. Rs. 1,800 or Rs. 500/visit)",
        metaPlaceholder: "Timing / Duration (e.g. 60 mins / Valid 60 days / Mon-Sat 7 AM)",
        actionSuggestions: ["Book Class", "Book Slot", "Book Appointment", "Consult Now", "Book Now"],
        defaultActionLabel: "Book Class",
        descriptionHint: "Customers book a date and time slot instead of placing a delivery order.",
    },
    showcase: {
        id: "showcase",
        label: "Showcase Post / Portfolio",
        badge: "🖼️ Showcase Post",
        icon: FaImages,
        color: "#7c3aed",
        bg: "#f5f3ff",
        border: "#ddd6fe",
        titlePlaceholder: "Post or Showcase title (e.g. Studio Ambience, Clinic Setup, Work Portfolio)",
        pricePlaceholder: "Price / Starting from (Optional, e.g. Rs. 999 onwards or leave empty)",
        metaPlaceholder: "Caption / Specialization (e.g. Certified Facility / Award Winning)",
        actionSuggestions: ["View & Contact", "WhatsApp Us", "Inquire Now", "Contact Vendor"],
        defaultActionLabel: "View & Contact",
        descriptionHint: "Showcase photos and details only. Customers view them and contact you directly via WhatsApp or Call.",
    },
};

export const ShopOwnerProducts = ({
    products,
    productDraft,
    setProductDraft,
    onAddProduct,
    onRemoveProduct,
}) => {
    const [catalogFilter, setCatalogFilter] = useState("all");

    const currentType = productDraft.actionType || "order";
    const currentConfig = TYPE_CONFIGS[currentType] || TYPE_CONFIGS.order;

    const handleTypeChange = (typeId) => {
        const config = TYPE_CONFIGS[typeId];
        setProductDraft({
            ...productDraft,
            actionType: typeId,
            actionLabel: productDraft.actionLabel && config.actionSuggestions.includes(productDraft.actionLabel)
                ? productDraft.actionLabel
                : config.defaultActionLabel,
        });
    };

    const [lightboxState, setLightboxState] = useState({
        isOpen: false,
        images: [],
        title: "",
        price: "",
        meta: "",
        initialIndex: 0,
    });

    const handleOpenImagePreview = (product, initialIndex = 0) => {
        const productImages = Array.isArray(product.images) && product.images.length > 0
            ? product.images.filter(Boolean)
            : (product.image ? [product.image] : []);

        if (productImages.length === 0) return;

        setLightboxState({
            isOpen: true,
            images: productImages,
            title: product.name || "Product Image",
            price: product.price || "",
            meta: product.meta || "",
            initialIndex,
        });
    };

    const handleMultipleImagesChange = (e) => {
        const files = Array.from(e.target.files || []);
        if (files.length === 0) return;

        let loadedImages = [];
        let completed = 0;

        files.forEach((file) => {
            readImageFile(file, (dataUrl) => {
                if (dataUrl) {
                    loadedImages.push(dataUrl);
                }
                completed++;
                if (completed === files.length) {
                    const existing = Array.isArray(productDraft.images)
                        ? productDraft.images
                        : (productDraft.image ? [productDraft.image] : []);
                    const merged = [...existing, ...loadedImages];
                    setProductDraft({
                        ...productDraft,
                        images: merged,
                        image: merged[0] || "",
                    });
                }
            });
        });

        e.target.value = "";
    };

    const handleRemovePhotoAt = (removeIndex) => {
        const existing = Array.isArray(productDraft.images)
            ? productDraft.images
            : (productDraft.image ? [productDraft.image] : []);
        const updated = existing.filter((_, idx) => idx !== removeIndex);
        setProductDraft({
            ...productDraft,
            images: updated,
            image: updated[0] || "",
        });
    };

    const handleMakeCover = (coverIndex) => {
        const existing = Array.isArray(productDraft.images) ? productDraft.images : [];
        if (!existing[coverIndex]) return;

        const selected = existing[coverIndex];
        const rest = existing.filter((_, idx) => idx !== coverIndex);
        const reordered = [selected, ...rest];
        setProductDraft({
            ...productDraft,
            images: reordered,
            image: reordered[0] || "",
        });
    };

    const handleClearAllPhotos = () => {
        setProductDraft({
            ...productDraft,
            images: [],
            image: "",
        });
    };

    const handleAddOption = () => {
        setProductDraft({
            ...productDraft,
            options: [...(productDraft.options || []), { name: "", values: [""] }],
        });
    };

    const handleOptionChange = (index, field, value) => {
        const nextOptions = (productDraft.options || []).map((option, optionIndex) => (
            optionIndex === index ? { ...option, [field]: value } : option
        ));

        setProductDraft({ ...productDraft, options: nextOptions });
    };

    const handleOptionValueChange = (optionIndex, valueIndex, value) => {
        const nextOptions = (productDraft.options || []).map((option, currentOptionIndex) => {
            if (currentOptionIndex !== optionIndex) return option;

            const values = Array.isArray(option.values) ? option.values : String(option.values || "").split(",");
            return {
                ...option,
                values: values.map((item, currentValueIndex) => currentValueIndex === valueIndex ? value : item),
            };
        });

        setProductDraft({ ...productDraft, options: nextOptions });
    };

    const handleAddOptionValue = (optionIndex) => {
        const nextOptions = (productDraft.options || []).map((option, currentOptionIndex) => {
            if (currentOptionIndex !== optionIndex) return option;

            const values = Array.isArray(option.values) ? option.values : String(option.values || "").split(",");
            return { ...option, values: [...values, ""] };
        });

        setProductDraft({ ...productDraft, options: nextOptions });
    };

    const handleRemoveOptionValue = (optionIndex, valueIndex) => {
        const nextOptions = (productDraft.options || []).map((option, currentOptionIndex) => {
            if (currentOptionIndex !== optionIndex) return option;

            const values = Array.isArray(option.values) ? option.values : String(option.values || "").split(",");
            return { ...option, values: values.filter((_, currentValueIndex) => currentValueIndex !== valueIndex) };
        });

        setProductDraft({ ...productDraft, options: nextOptions });
    };

    const handleRemoveOption = (index) => {
        setProductDraft({
            ...productDraft,
            options: (productDraft.options || []).filter((_, optionIndex) => optionIndex !== index),
        });
    };

    const filteredProducts = products.filter((p) => {
        if (catalogFilter === "all") return true;
        const type = resolveItemActionType(p);
        return type === catalogFilter;
    });

    return (
        <section className="ownerContentGrid">
            {/* Catalog list on Left */}
            <article className="ownerPanel">
                <div className="ownerPanelHeader">
                    <span>Catalog & Showcase ({products.length})</span>
                    <h2>Your Items & Posts</h2>
                </div>

                {/* Filter pills */}
                <div className="ownerCatalogFilters">
                    <button
                        type="button"
                        className={catalogFilter === "all" ? "active" : ""}
                        onClick={() => setCatalogFilter("all")}
                    >
                        All ({products.length})
                    </button>
                    <button
                        type="button"
                        className={catalogFilter === "order" ? "active" : ""}
                        onClick={() => setCatalogFilter("order")}
                    >
                        📦 Orders ({products.filter((p) => resolveItemActionType(p) === "order").length})
                    </button>
                    <button
                        type="button"
                        className={catalogFilter === "booking" ? "active" : ""}
                        onClick={() => setCatalogFilter("booking")}
                    >
                        📅 Bookable ({products.filter((p) => resolveItemActionType(p) === "booking").length})
                    </button>
                    <button
                        type="button"
                        className={catalogFilter === "showcase" ? "active" : ""}
                        onClick={() => setCatalogFilter("showcase")}
                    >
                        🖼️ Showcase ({products.filter((p) => resolveItemActionType(p) === "showcase").length})
                    </button>
                </div>

                <div className="ownerProductGrid">
                    {filteredProducts.length === 0 ? (
                        <p className="ownerMuted">
                            {products.length === 0
                                ? "Add your products, bookable classes, or showcase posts using the form on the right."
                                : "No items found in this filter."}
                        </p>
                    ) : (
                        filteredProducts.map((product) => {
                            const pType = resolveItemActionType(product);
                            const cfg = TYPE_CONFIGS[pType] || TYPE_CONFIGS.order;
                            const actionText = product.actionLabel || getDefaultActionLabel(product);

                            return (
                                <div className={`ownerProductCard type-${pType}`} key={product.id}>
                                    <div className="ownerProductCardHeader">
                                        <span className={`ownerItemBadge ${pType}`}>
                                            <cfg.icon /> {cfg.label.split("/")[0].trim()}
                                        </span>
                                        <span className="ownerButtonPreviewTag">
                                            Btn: <b>{actionText}</b>
                                        </span>
                                    </div>

                                    <span
                                        className="ownerProductImg has-preview"
                                        style={{ backgroundImage: product.image ? `url(${product.image})` : undefined }}
                                        title="Click to view full photo(s)"
                                        onClick={() => handleOpenImagePreview(product)}
                                    >
                                        {Array.isArray(product.images) && product.images.length > 1 && (
                                            <span className="owner-thumb-multi-badge">
                                                <FaImages /> {product.images.length}
                                            </span>
                                        )}
                                    </span>

                                    <strong>{product.name}</strong>
                                    {product.meta && <small>{product.meta}</small>}
                                    {product.description && (
                                        <p className="ownerProductDesc">{product.description}</p>
                                    )}

                                    {(product.options || []).map((option) => (
                                        <div className="ownerProductOption" key={option.name}>
                                            <em>{option.name}</em>
                                            <span>{(option.values || []).join(", ")}</span>
                                        </div>
                                    ))}

                                    <p className="ownerProductPrice">
                                        {product.price && product.price !== "Ask for price"
                                            ? product.price
                                            : pType === "showcase"
                                            ? "Showcase Post"
                                            : "Contact for price"}
                                    </p>

                                    <button
                                        type="button"
                                        className="ownerDeleteBtn"
                                        onClick={() => onRemoveProduct(product.id)}
                                    >
                                        <FaTrash /> Remove
                                    </button>
                                </div>
                            );
                        })
                    )}
                </div>
            </article>

            {/* Creation Form on Right */}
            <aside className="ownerPanel">
                <div className="ownerPanelHeader">
                    <span>New Item / Post</span>
                    <h2>Add to Catalog</h2>
                </div>

                {/* 1. Item Purpose / Type Switcher */}
                <div className="ownerTypeSelectorSection">
                    <label className="ownerFieldLabel">
                        <b>Choose Item Purpose:</b>
                    </label>
                    <div className="ownerTypeSelectorGrid">
                        {Object.values(TYPE_CONFIGS).map((cfg) => {
                            const Icon = cfg.icon;
                            const isSelected = currentType === cfg.id;

                            return (
                                <button
                                    key={cfg.id}
                                    type="button"
                                    className={`ownerTypeSelectCard ${isSelected ? "selected" : ""}`}
                                    onClick={() => handleTypeChange(cfg.id)}
                                    style={{
                                        borderColor: isSelected ? cfg.color : undefined,
                                        backgroundColor: isSelected ? cfg.bg : undefined,
                                    }}
                                >
                                    <div className="ownerTypeHeader">
                                        <Icon style={{ color: cfg.color }} />
                                        <span style={{ color: isSelected ? cfg.color : "#1e293b", fontWeight: 700 }}>
                                            {cfg.label}
                                        </span>
                                        {isSelected && <FaCheck className="ownerCheckMark" style={{ color: cfg.color }} />}
                                    </div>
                                    <p>{cfg.descriptionHint}</p>
                                </button>
                            );
                        })}
                    </div>
                </div>

                <form className="ownerStackForm" onSubmit={onAddProduct}>
                    {/* Title */}
                    <div>
                        <label className="ownerFieldLabel">
                            <b>Title / Name:</b> *
                        </label>
                        <input
                            placeholder={currentConfig.titlePlaceholder}
                            value={productDraft.name}
                            onChange={(e) => setProductDraft({ ...productDraft, name: e.target.value })}
                            required
                        />
                    </div>

                    {/* Price & Meta row */}
                    <div className="ownerFormRow">
                        <div style={{ flex: 1 }}>
                            <label className="ownerFieldLabel">
                                <b>{currentType === "showcase" ? "Price / Tag (Optional):" : "Price / Fee:"}</b>
                                {currentType !== "showcase" && " *"}
                            </label>
                            <input
                                placeholder={currentConfig.pricePlaceholder}
                                value={productDraft.price}
                                onChange={(e) => setProductDraft({ ...productDraft, price: e.target.value })}
                                required={currentType !== "showcase"}
                            />
                        </div>
                        <div style={{ flex: 1 }}>
                            <label className="ownerFieldLabel">
                                <b>{currentType === "booking" ? "Timing / Validity:" : "Meta / Tagline:"}</b>
                            </label>
                            <input
                                placeholder={currentConfig.metaPlaceholder}
                                value={productDraft.meta}
                                onChange={(e) => setProductDraft({ ...productDraft, meta: e.target.value })}
                            />
                        </div>
                    </div>

                    {/* Action Button Label Customizer */}
                    <div className="ownerActionLabelSection">
                        <label className="ownerFieldLabel">
                            <b>Customer Action Button Text:</b>
                        </label>
                        <div className="ownerActionSuggestionRow">
                            {currentConfig.actionSuggestions.map((suggestion) => (
                                <button
                                    type="button"
                                    key={suggestion}
                                    className={`ownerActionSuggestionChip ${(productDraft.actionLabel || currentConfig.defaultActionLabel) === suggestion ? "selected" : ""}`}
                                    onClick={() => setProductDraft({ ...productDraft, actionLabel: suggestion })}
                                >
                                    {suggestion}
                                </button>
                            ))}
                        </div>
                        <input
                            placeholder={`Or custom button text, e.g. "${currentConfig.defaultActionLabel}"`}
                            value={productDraft.actionLabel || ""}
                            onChange={(e) => setProductDraft({ ...productDraft, actionLabel: e.target.value })}
                        />
                    </div>

                    {/* Detailed description / caption for showcase or booking */}
                    <div>
                        <label className="ownerFieldLabel">
                            <b>{currentType === "showcase" ? "Showcase Caption & Details:" : "Description / Instructions:"}</b>
                        </label>
                        <textarea
                            rows={3}
                            placeholder={
                                currentType === "showcase"
                                    ? "Describe your work, studio facilities, treatment benefits, or specifications. Customers can read this and reach out on WhatsApp/Call directly."
                                    : currentType === "booking"
                                    ? "Describe class schedule, what to bring, beginner suitability, or consultation guidelines."
                                    : "Optional product description..."
                            }
                            value={productDraft.description || ""}
                            onChange={(e) => setProductDraft({ ...productDraft, description: e.target.value })}
                        />
                    </div>

                    {/* Clickable Containers / Options (Available for Order and Booking) */}
                    {currentType !== "showcase" && (
                        <div className="ownerOptionBuilder">
                            <div className="ownerOptionBuilderHeader">
                                <div>
                                    <strong>Clickable Options / Batches</strong>
                                    <small style={{ display: "block", color: "#64748b" }}>
                                        {currentType === "booking"
                                            ? "Add Batch timing, Level (Beginner/Adv), or Trainer/Doctor"
                                            : "Add Size, Color, or Variant"}
                                    </small>
                                </div>
                                <button type="button" onClick={handleAddOption}>
                                    <FaPlus /> Add Container
                                </button>
                            </div>

                            {(productDraft.options || []).length === 0 ? (
                                <small>No options added yet. Click &quot;Add Container&quot; if you want customers to select a batch, size, etc.</small>
                            ) : (
                                (productDraft.options || []).map((option, index) => (
                                    <div className="ownerOptionRow" key={`option-${index}`}>
                                        <div className="ownerOptionNameRow">
                                            <input
                                                placeholder={currentType === "booking" ? "Container name, e.g. Batch Time" : "Container name, e.g. Size"}
                                                value={option.name}
                                                onChange={(e) => handleOptionChange(index, "name", e.target.value)}
                                            />
                                            <button type="button" onClick={() => handleRemoveOption(index)} aria-label="Remove container">
                                                <FaTrash />
                                            </button>
                                        </div>
                                        <div className="ownerOptionValues">
                                            {(Array.isArray(option.values) ? option.values : String(option.values || "").split(",")).map((value, valueIndex) => (
                                                <div className="ownerOptionValueRow" key={`option-${index}-value-${valueIndex}`}>
                                                    <input
                                                        placeholder={currentType === "booking" ? "Option, e.g. 7:00 AM - 8:30 AM" : "Option, e.g. 32"}
                                                        value={value}
                                                        onChange={(e) => handleOptionValueChange(index, valueIndex, e.target.value)}
                                                    />
                                                    <button type="button" onClick={() => handleRemoveOptionValue(index, valueIndex)} aria-label="Remove option">
                                                        <FaTrash />
                                                    </button>
                                                </div>
                                            ))}
                                            <button className="ownerAddDataBtn" type="button" onClick={() => handleAddOptionValue(index)}>
                                                <FaPlus /> Add Value
                                            </button>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    )}

                    {/* Multiple Image Picker & Gallery */}
                    <div className="ownerMultiImageUploadSection">
                        <div className="ownerUploadButtonsRow">
                            <label className="ownerFilePicker multiPicker">
                                <FaUpload />
                                <span>
                                    {productDraft.images && productDraft.images.length > 0
                                        ? "+ Add More Photos"
                                        : (currentType === "showcase" ? "Choose Showcase Photos (Multiple)" : "Choose Photos (Multiple)")}
                                </span>
                                <input
                                    type="file"
                                    accept="image/*"
                                    multiple
                                    onChange={handleMultipleImagesChange}
                                />
                            </label>
                            {productDraft.images && productDraft.images.length > 0 && (
                                <button
                                    type="button"
                                    className="clearAllPhotosBtn"
                                    onClick={handleClearAllPhotos}
                                    title="Remove all photos"
                                >
                                    Clear All ({productDraft.images.length})
                                </button>
                            )}
                        </div>

                        {/* Multiple Image Previews */}
                        {productDraft.images && productDraft.images.length > 0 && (
                            <div className="ownerMultiImageGallery">
                                <div className="ownerMultiImageHeader">
                                    <small>
                                        <strong>{productDraft.images.length} photo{productDraft.images.length > 1 ? "s" : ""} selected</strong> (First photo will be the main cover)
                                    </small>
                                </div>
                                <div className="ownerMultiImageGrid">
                                    {productDraft.images.map((img, idx) => (
                                        <div className={`ownerMultiImageCard ${idx === 0 ? "is-cover" : ""}`} key={idx}>
                                            <img
                                                src={img}
                                                alt={`Preview ${idx + 1}`}
                                                onClick={() => setLightboxState({
                                                    isOpen: true,
                                                    images: productDraft.images,
                                                    title: productDraft.name || "Photo Preview",
                                                    price: productDraft.price || "",
                                                    meta: idx === 0 ? "Main Cover Photo" : `Photo ${idx + 1}`,
                                                    initialIndex: idx,
                                                })}
                                                title="Click to preview enlarged"
                                            />
                                            {idx === 0 && <span className="coverBadge">Cover</span>}
                                            <button
                                                type="button"
                                                className="removePhotoBtn"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    handleRemovePhotoAt(idx);
                                                }}
                                                title="Remove this photo"
                                            >
                                                ✕
                                            </button>
                                            {idx > 0 && (
                                                <button
                                                    type="button"
                                                    className="makeCoverBtn"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        handleMakeCover(idx);
                                                    }}
                                                    title="Set as main cover photo"
                                                >
                                                    Set Cover
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    <button
                        className="ownerPrimaryBtn"
                        type="submit"
                        style={{
                            backgroundColor: currentConfig.color,
                        }}
                    >
                        <FaPlus />{" "}
                        {currentType === "booking"
                            ? "Add Bookable Class / Service"
                            : currentType === "showcase"
                            ? "Publish Showcase Post"
                            : "Add Product to Catalog"}
                    </button>
                </form>
            </aside>

            {/* Image Lightbox Modal for enlarged preview */}
            <ImageLightboxModal
                isOpen={lightboxState.isOpen}
                onClose={() => setLightboxState((prev) => ({ ...prev, isOpen: false }))}
                images={lightboxState.images}
                initialIndex={lightboxState.initialIndex}
                title={lightboxState.title}
                price={lightboxState.price}
                meta={lightboxState.meta}
            />
        </section>
    );
};
