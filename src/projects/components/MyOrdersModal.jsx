import { useState } from "react";
import { FaBan, FaBox, FaCalendarCheck, FaCheck, FaClock, FaComments, FaTimes, FaTrash, FaWhatsapp } from "react-icons/fa";
import "./MyOrdersModal.css";

export const MyOrdersModal = ({ isOpen, onClose, orders = [], customerPhone, onExplore, onCancelOrder, onDeleteOrder }) => {
    const [confirmCancelId, setConfirmCancelId] = useState(null);
    const [selectedReason, setSelectedReason] = useState("Changed my mind");
    const [submittingCancel, setSubmittingCancel] = useState(false);

    if (!isOpen) return null;

    // Filter orders belonging to this customer
    const normPhone = String(customerPhone || "").replace(/\D/g, "");
    const myOrders = orders.filter((o) => {
        const orderPhone = String(o.customerPhone || "").replace(/\D/g, "");
        return orderPhone === normPhone || !normPhone; // if phone matches or all
    });

    const handleConfirmCancel = async (orderId) => {
        if (!onCancelOrder) return;
        setSubmittingCancel(true);
        try {
            await onCancelOrder(orderId, selectedReason);
            setConfirmCancelId(null);
        } finally {
            setSubmittingCancel(false);
        }
    };

    return (
        <div className="orders-modal-backdrop" onClick={onClose}>
            <div className="orders-modal-dialog" onClick={(e) => e.stopPropagation()}>
                <div className="orders-modal-header">
                    <h3>
                        <FaCalendarCheck style={{ color: "#3b82f6" }} /> My Orders, Bookings & Inquiries ({myOrders.length})
                    </h3>
                    <button className="orders-modal-close" onClick={onClose} aria-label="Close modal">
                        <FaTimes />
                    </button>
                </div>

                <div className="orders-modal-body">
                    {myOrders.length === 0 ? (
                        <div className="orders-empty">
                            <FaBox className="orders-empty-icon" />
                            <h4>No orders or bookings placed yet</h4>
                            <p>Discover top local businesses, book classes, or place an order!</p>
                            <button
                                style={{
                                    marginTop: "16px",
                                    padding: "10px 20px",
                                    background: "#3b82f6",
                                    color: "white",
                                    border: "none",
                                    borderRadius: "10px",
                                    cursor: "pointer",
                                    fontWeight: 600,
                                }}
                                onClick={() => {
                                    onClose();
                                    if (onExplore) onExplore();
                                }}
                            >
                                Browse Local Shops & Services
                            </button>
                        </div>
                    ) : (
                        myOrders.map((order) => {
                            const isCancelled = order.status === "cancelled";
                            const isDone = order.status === "done" || order.status === "completed";
                            const isBooking =
                                order.source?.toLowerCase().includes("booking") ||
                                order.id?.startsWith("booking") ||
                                order.selectedOptions?.Type === "Booking / Appointment";
                            const isInquiry =
                                order.source?.toLowerCase().includes("inquiry") ||
                                order.id?.startsWith("inquiry") ||
                                order.selectedOptions?.Type === "Showcase Inquiry";

                            const waText = encodeURIComponent(
                                isBooking
                                    ? `Hello ${order.shopName || "Vendor"}, I requested a booking for "${order.productName}" on VyaparHub. Could you please confirm my slot?`
                                    : isInquiry
                                    ? `Hello ${order.shopName || "Vendor"}, I sent an inquiry for "${order.productName}" on VyaparHub. Could you share more details?`
                                    : `Hello ${order.shopName || "Vendor"}, I placed Order #${order.id?.slice(-6) || ""} on VyaparHub for ${order.productName}. Could you share an update?`
                            );
                            const waUrl = `https://wa.me/919825012345?text=${waText}`;

                            return (
                                <div key={order.id} className={`order-card ${isCancelled ? "order-card-cancelled" : ""}`}>
                                    <div className="order-card-header">
                                        <div>
                                            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                                                <span className="order-shop-name">{order.shopName || "Local Merchant"}</span>
                                            </div>
                                            <div style={{ fontSize: "12px", color: "#64748b", marginTop: "2px" }}>
                                                ID: #{order.id?.slice(-8) || order.id} • {order.createdAt ? new Date(order.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "Recent"}
                                            </div>
                                        </div>
                                        <span className={`order-badge-status status-${isCancelled ? "cancelled" : isDone ? "completed" : "pending"}`}>
                                            {isCancelled ? (
                                                <><FaBan /> Cancelled</>
                                            ) : isDone ? (
                                                isBooking ? "Slot Confirmed" : isInquiry ? "Contacted" : "Delivered"
                                            ) : (
                                                isBooking ? "Booking Requested" : isInquiry ? "Inquiry Sent" : "Processing"
                                            )}
                                        </span>
                                    </div>

                                    <div className="order-details-row">
                                        <span className="order-product-name">
                                            {isBooking ? "📅 " : isInquiry ? "💬 " : "📦 "}
                                            {order.productName}
                                            {!isBooking && !isInquiry && ` × ${order.quantity || 1}`}
                                        </span>
                                        <span className="order-total-price">
                                            {isBooking
                                                ? `Fee: ${order.price || "Free"}`
                                                : isInquiry
                                                ? "Inquiry"
                                                : `₹${order.totalAmount || order.price || "Contact"}`}
                                        </span>
                                    </div>

                                    {order.deliveryAddress && (
                                        <div style={{ fontSize: "13px", color: "#475569", margin: "6px 0", background: "#f8fafc", padding: "8px 10px", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
                                            <strong>{isBooking ? "📅 Schedule & Notes:" : isInquiry ? "💬 Inquiry:" : "📍 Deliver to:"}</strong> {order.deliveryAddress}
                                        </div>
                                    )}

                                    {/* Stepper or Cancelled box */}
                                    {isCancelled ? (
                                        <div className="order-cancelled-box">
                                            <FaBan style={{ fontSize: "20px", flexShrink: 0 }} />
                                            <div>
                                                <strong>Order has been cancelled</strong>
                                                <p>{order.cancelReason ? `Reason: ${order.cancelReason}` : "Cancelled upon customer request"}</p>
                                            </div>
                                        </div>
                                    ) : isBooking ? (
                                        <div className="order-stepper">
                                            <div className="stepper-step completed">
                                                <div className="stepper-circle"><FaCheck /></div>
                                                <span>Requested</span>
                                            </div>
                                            <div className="stepper-step completed">
                                                <div className="stepper-circle"><FaCheck /></div>
                                                <span>Sent to Studio</span>
                                            </div>
                                            <div className={`stepper-step ${isDone ? "completed" : "active"}`}>
                                                <div className="stepper-circle">{isDone ? <FaCheck /> : <FaClock />}</div>
                                                <span>{isDone ? "Confirmed" : "Awaiting Slot"}</span>
                                            </div>
                                            <div className={`stepper-step ${isDone ? "completed" : ""}`}>
                                                <div className="stepper-circle"><FaCheck /></div>
                                                <span>Attended</span>
                                            </div>
                                        </div>
                                    ) : isInquiry ? (
                                        <div className="order-stepper">
                                            <div className="stepper-step completed">
                                                <div className="stepper-circle"><FaCheck /></div>
                                                <span>Inquiry Sent</span>
                                            </div>
                                            <div className="stepper-step completed">
                                                <div className="stepper-circle"><FaCheck /></div>
                                                <span>Vendor Notified</span>
                                            </div>
                                            <div className={`stepper-step ${isDone ? "completed" : "active"}`}>
                                                <div className="stepper-circle">{isDone ? <FaCheck /> : <FaClock />}</div>
                                                <span>{isDone ? "Contacted" : "Callback Pending"}</span>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="order-stepper">
                                            <div className="stepper-step completed">
                                                <div className="stepper-circle"><FaCheck /></div>
                                                <span>Placed</span>
                                            </div>
                                            <div className="stepper-step completed">
                                                <div className="stepper-circle"><FaCheck /></div>
                                                <span>Confirmed</span>
                                            </div>
                                            <div className={`stepper-step ${isDone ? "completed" : "active"}`}>
                                                <div className="stepper-circle">{isDone ? <FaCheck /> : <FaClock />}</div>
                                                <span>{isDone ? "Packed" : "Preparing"}</span>
                                            </div>
                                            <div className={`stepper-step ${isDone ? "completed" : ""}`}>
                                                <div className="stepper-circle"><FaCheck /></div>
                                                <span>{isDone ? "Delivered" : "On the way"}</span>
                                            </div>
                                        </div>
                                    )}

                                    {/* Cancellation dialog if active for this order */}
                                    {confirmCancelId === order.id && (
                                        <div className="order-cancel-confirm-dialog">
                                            <div style={{ fontWeight: 600, fontSize: "13px", color: "#b91c1c" }}>
                                                Select cancellation reason:
                                            </div>
                                            <select
                                                value={selectedReason}
                                                onChange={(e) => setSelectedReason(e.target.value)}
                                            >
                                                <option value="Changed my mind">Changed my mind</option>
                                                <option value="Placed by mistake">Placed by mistake</option>
                                                <option value="Ordered wrong item / size">Ordered wrong item / size</option>
                                                <option value="Delivery time too long">Delivery time too long</option>
                                                <option value="Found a better price / alternative">Found a better price / alternative</option>
                                                <option value="Other">Other</option>
                                            </select>
                                            <div className="order-cancel-confirm-actions">
                                                <button
                                                    type="button"
                                                    className="btn-dismiss-cancel"
                                                    onClick={() => setConfirmCancelId(null)}
                                                    disabled={submittingCancel}
                                                >
                                                    Keep Order
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn-confirm-cancel"
                                                    onClick={() => handleConfirmCancel(order.id)}
                                                    disabled={submittingCancel}
                                                >
                                                    {submittingCancel ? "Cancelling..." : "Confirm Cancel"}
                                                </button>
                                            </div>
                                        </div>
                                    )}

                                    <div className="order-card-actions">
                                        {!isCancelled && (
                                            <button
                                                type="button"
                                                className="btn-cancel-order"
                                                onClick={() => {
                                                    setConfirmCancelId(order.id);
                                                    setSelectedReason("Changed my mind");
                                                }}
                                                title="Cancel this order"
                                            >
                                                <FaBan /> Cancel Order
                                            </button>
                                        )}

                                        {isCancelled && onDeleteOrder && (
                                            <button
                                                type="button"
                                                className="btn-delete-order"
                                                onClick={() => onDeleteOrder(order.id)}
                                                title="Remove from history"
                                            >
                                                <FaTrash /> Remove
                                            </button>
                                        )}

                                        <a
                                            href={waUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="btn-whatsapp-track"
                                        >
                                            <FaWhatsapp /> {isBooking ? "Chat with Studio on WhatsApp" : isInquiry ? "Chat on WhatsApp" : isCancelled ? "Message Vendor" : "Track on WhatsApp"}
                                        </a>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>
            </div>
        </div>
    );
};
