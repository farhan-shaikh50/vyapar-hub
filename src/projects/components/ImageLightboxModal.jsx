import { useEffect, useState } from "react";
import { FaChevronLeft, FaChevronRight, FaTimes, FaRupeeSign, FaShoppingBag } from "react-icons/fa";
import "./ImageLightboxModal.css";

export const ImageLightboxModal = ({
    isOpen,
    onClose,
    images = [],
    initialIndex = 0,
    title = "",
    price = "",
    meta = "",
    onOrder,
    orderButtonText = "Order",
}) => {
    const [currentIndex, setCurrentIndex] = useState(initialIndex);

    // Normalize images list
    const validImages = Array.isArray(images)
        ? images.filter(Boolean)
        : (images ? [images] : []);

    useEffect(() => {
        setCurrentIndex(initialIndex || 0);
    }, [initialIndex, isOpen]);

    // Keyboard navigation: Escape to close, Left/Right arrow keys to navigate
    useEffect(() => {
        if (!isOpen) return;

        const handleKeyDown = (e) => {
            if (e.key === "Escape") {
                onClose();
            } else if (e.key === "ArrowLeft") {
                setCurrentIndex((prev) => (prev > 0 ? prev - 1 : validImages.length - 1));
            } else if (e.key === "ArrowRight") {
                setCurrentIndex((prev) => (prev < validImages.length - 1 ? prev + 1 : 0));
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [isOpen, validImages.length, onClose]);

    if (!isOpen || validImages.length === 0) return null;

    const handlePrev = (e) => {
        e.stopPropagation();
        setCurrentIndex((prev) => (prev > 0 ? prev - 1 : validImages.length - 1));
    };

    const handleNext = (e) => {
        e.stopPropagation();
        setCurrentIndex((prev) => (prev < validImages.length - 1 ? prev + 1 : 0));
    };

    const currentImage = validImages[currentIndex] || validImages[0];

    return (
        <div className="image-lightbox-overlay" onClick={onClose} role="dialog" aria-modal="true">
            <div className="image-lightbox-modal" onClick={(e) => e.stopPropagation()}>
                {/* Header */}
                <div className="lightbox-header">
                    <div className="lightbox-title-area">
                        {title && <h3 className="lightbox-title">{title}</h3>}
                        {meta && <span className="lightbox-meta">{meta}</span>}
                    </div>
                    <div className="lightbox-header-actions">
                        {validImages.length > 1 && (
                            <span className="lightbox-counter">
                                {currentIndex + 1} / {validImages.length}
                            </span>
                        )}
                        <button
                            type="button"
                            className="lightbox-close-btn"
                            onClick={onClose}
                            aria-label="Close image preview"
                        >
                            <FaTimes />
                        </button>
                    </div>
                </div>

                {/* Main Image Stage */}
                <div className="lightbox-stage">
                    {validImages.length > 1 && (
                        <button
                            type="button"
                            className="lightbox-nav-btn prev"
                            onClick={handlePrev}
                            aria-label="Previous image"
                        >
                            <FaChevronLeft />
                        </button>
                    )}

                    <div className="lightbox-image-wrapper">
                        <img
                            key={currentIndex}
                            src={currentImage}
                            alt={`${title || "Product"} - View ${currentIndex + 1}`}
                            className="lightbox-main-image"
                        />
                    </div>

                    {validImages.length > 1 && (
                        <button
                            type="button"
                            className="lightbox-nav-btn next"
                            onClick={handleNext}
                            aria-label="Next image"
                        >
                            <FaChevronRight />
                        </button>
                    )}
                </div>

                {/* Thumbnails strip if multiple photos */}
                {validImages.length > 1 && (
                    <div className="lightbox-thumbnails-strip">
                        {validImages.map((img, idx) => (
                            <button
                                type="button"
                                key={idx}
                                className={`lightbox-thumb-btn ${idx === currentIndex ? "active" : ""}`}
                                onClick={() => setCurrentIndex(idx)}
                                aria-label={`View photo ${idx + 1}`}
                            >
                                <img src={img} alt={`Thumb ${idx + 1}`} />
                            </button>
                        ))}
                    </div>
                )}

                {/* Footer with Price and Order / Action Button */}
                {(price || onOrder) && (
                    <div className="lightbox-footer">
                        {price && (
                            <div className="lightbox-price-tag">
                                <span className="lightbox-price-label">Price:</span>
                                <strong>
                                    <FaRupeeSign /> {String(price).replace(/Rs\.\s*/i, "")}
                                </strong>
                            </div>
                        )}
                        {onOrder && (
                            <button
                                type="button"
                                className="lightbox-order-btn"
                                onClick={() => {
                                    onClose();
                                    onOrder();
                                }}
                            >
                                <FaShoppingBag /> {orderButtonText}
                            </button>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};
