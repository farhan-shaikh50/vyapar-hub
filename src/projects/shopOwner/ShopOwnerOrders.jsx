import { useState } from "react";
import {
    FaBan,
    FaBox,
    FaCalendarAlt,
    FaCalendarCheck,
    FaCheck,
    FaComments,
    FaMapMarkerAlt,
    FaPhoneAlt,
    FaTruck,
    FaWhatsapp,
} from "react-icons/fa";

export const ShopOwnerOrders = ({ shopOrders = [], onOrderDone, onOrderCancel }) => {
    const [orderFilter, setOrderFilter] = useState("all");

    const filteredOrders = shopOrders.filter((order) => {
        if (orderFilter === "pending") return order.status !== "done" && order.status !== "completed" && order.status !== "cancelled";
        if (orderFilter === "completed") return order.status === "done" || order.status === "completed";
        if (orderFilter === "cancelled") return order.status === "cancelled";
        return true;
    });

    return (
        <section className="ownerPanel">
            <div className="ownerPanelHeader">
                <div>
                    <span>Customer requests & bookings ({shopOrders.length})</span>
                    <h2>Orders, Bookings & Inquiries</h2>
                </div>
                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginTop: "8px" }}>
                    {["all", "pending", "completed", "cancelled"].map((f) => (
                        <button
                            key={f}
                            type="button"
                            onClick={() => setOrderFilter(f)}
                            style={{
                                padding: "4px 10px",
                                borderRadius: "20px",
                                border: orderFilter === f ? "1px solid #2563eb" : "1px solid #e2e8f0",
                                background: orderFilter === f ? "#2563eb" : "#f8fafc",
                                color: orderFilter === f ? "#fff" : "#64748b",
                                fontSize: "12px",
                                fontWeight: 600,
                                textTransform: "capitalize",
                                cursor: "pointer",
                            }}
                        >
                            {f}
                        </button>
                    ))}
                </div>
            </div>
            <div className="ownerOrderList">
                {filteredOrders.length === 0 ? (
                    <p className="ownerMuted">
                        No orders in this view. When customers book a class, place an order, or inquire about your showcase posts, they will appear right here.
                    </p>
                ) : (
                    filteredOrders.map((order) => {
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

                        const cleanPhone = String(order.customerPhone || "").replace(/\D/g, "");
                        const waReplyText = encodeURIComponent(
                            isBooking
                                ? `Hello ${order.customerName || "Customer"}, confirming your booking for "${order.productName}" at our center. Looking forward to seeing you!`
                                : isInquiry
                                ? `Hello ${order.customerName || "Customer"}, regarding your inquiry for "${order.productName}" on VyaparHub, here are the details:`
                                : `Hello ${order.customerName || "Customer"}, updating you regarding your order for "${order.productName}".`
                        );

                        return (
                            <article className={`${isDone ? "done" : isCancelled ? "cancelled" : ""} order-type-${isBooking ? "booking" : isInquiry ? "inquiry" : "order"}`} key={order.id}>
                                <div>
                                    <div className="ownerOrderHeaderLine">
                                        <strong>{order.productName}</strong>
                                        {isBooking ? (
                                            <span className="ownerOrderPill booking">
                                                <FaCalendarCheck /> Class / Appointment Booking
                                            </span>
                                        ) : isInquiry ? (
                                            <span className="ownerOrderPill inquiry">
                                                <FaComments /> Showcase Inquiry / Callback
                                            </span>
                                        ) : (
                                            <span className="ownerOrderPill order">
                                                <FaBox /> Delivery Order
                                            </span>
                                        )}
                                    </div>

                                    <div className="ownerCustomerInfoRow">
                                        <span>From <b>{order.customerName}</b> (+91 {order.customerPhone})</span>
                                        <div className="ownerDirectContactLinks">
                                            {cleanPhone && (
                                                <>
                                                    <a
                                                        href={`https://wa.me/91${cleanPhone}?text=${waReplyText}`}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="ownerWaLink"
                                                        title="Message customer on WhatsApp"
                                                    >
                                                        <FaWhatsapp /> WhatsApp
                                                    </a>
                                                    <a
                                                        href={`tel:+91${cleanPhone}`}
                                                        className="ownerCallLink"
                                                        title="Call customer"
                                                    >
                                                        <FaPhoneAlt /> Call
                                                    </a>
                                                </>
                                            )}
                                        </div>
                                    </div>

                                    <p className="ownerAddressOrSchedule">
                                        {isBooking ? (
                                            <FaCalendarAlt style={{ color: "#059669" }} />
                                        ) : isInquiry ? (
                                            <FaComments style={{ color: "#7c3aed" }} />
                                        ) : (
                                            <FaMapMarkerAlt style={{ color: "#2563eb" }} />
                                        )}
                                        {" "}
                                        {order.deliveryAddress}
                                    </p>

                                    {order.cancelReason && (
                                        <p style={{ color: "#dc2626", fontSize: "12px", margin: "4px 0", display: "flex", alignItems: "center", gap: "6px" }}>
                                            <FaBan /> Cancel reason: {order.cancelReason}
                                        </p>
                                    )}

                                    {order.selectedOptions && Object.keys(order.selectedOptions).length > 0 && (
                                        <div className="ownerOrderOptionsTag">
                                            <b>Selections:</b>{" "}
                                            {Object.entries(order.selectedOptions)
                                                .filter(([k]) => k !== "Type")
                                                .map(([name, value]) => `${name}: ${value}`)
                                                .join(" • ")}
                                        </div>
                                    )}

                                    <p className="ownerOrderQtyPrice">
                                        {isBooking ? (
                                            <span><FaCalendarCheck /> 1 Session / Pass • Fee: {order.price}</span>
                                        ) : isInquiry ? (
                                            <span><FaComments /> Inquiry Callback Request</span>
                                        ) : (
                                            <span><FaTruck /> Qty: {order.quantity} • Total: ₹{order.totalAmount || order.price}</span>
                                        )}
                                    </p>
                                </div>

                                <div className="ownerOrderActionButtons" style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                                    {isCancelled ? (
                                        <span className="orderStatus cancelled" style={{ background: "#fee2e2", color: "#dc2626" }}>
                                            <FaBan /> Cancelled
                                        </span>
                                    ) : isDone ? (
                                        <span className="orderStatus done">
                                            <FaCheck /> {isBooking ? "Confirmed" : isInquiry ? "Contacted" : "Completed"}
                                        </span>
                                    ) : (
                                        <>
                                            <button
                                                type="button"
                                                className="ownerDoneBtn"
                                                onClick={() => onOrderDone(order.id)}
                                            >
                                                <FaCheck />{" "}
                                                {isBooking ? "Confirm Slot" : isInquiry ? "Mark Contacted" : "Order Done"}
                                            </button>
                                            {onOrderCancel && (
                                                <button
                                                    type="button"
                                                    style={{
                                                        padding: "6px 12px",
                                                        background: "#fff",
                                                        color: "#dc2626",
                                                        border: "1px solid #fca5a5",
                                                        borderRadius: "6px",
                                                        fontSize: "12px",
                                                        fontWeight: 600,
                                                        cursor: "pointer",
                                                        display: "inline-flex",
                                                        alignItems: "center",
                                                        gap: "4px",
                                                    }}
                                                    onClick={() => {
                                                        const reason = window.prompt("Reason for cancelling order (optional):", "Rejected / Cancelled by shop owner");
                                                        if (reason !== null) {
                                                            onOrderCancel(order.id, reason || "Cancelled by vendor");
                                                        }
                                                    }}
                                                    title="Cancel / Reject this order"
                                                >
                                                    <FaBan /> Cancel
                                                </button>
                                            )}
                                        </>
                                    )}
                                </div>
                            </article>
                        );
                    })
                )}
            </div>
        </section>
    );
};
