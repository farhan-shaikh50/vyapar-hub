import { FaBan, FaCheck, FaPhoneAlt, FaStore, FaUserCircle } from "react-icons/fa";
import { getListingName, getOwnerName, getPhone, getShopImage } from "./shopOwnerUtils";

export const ShopOwnerDashboard = ({ shopProfile, pendingOrders = [], onOrderDone, onOrderCancel }) => (
    <section className="ownerContentGrid">
        <article className="ownerPanel">
            <div className="ownerPanelHeader">
                <span>Today</span>
                <h2>Shop Owner Dashboard</h2>
            </div>
            <div className="ownerShopCard">
                <div
                    className="ownerShopArt"
                    style={{ backgroundImage: getShopImage(shopProfile) ? `url(${getShopImage(shopProfile)})` : undefined }}
                ></div>
                <div>
                    <h3>{getListingName(shopProfile)}</h3>
                    <p>{shopProfile.about || "Add your shop description from Profile so customers understand what you sell."}</p>
                    <div className="ownerContactRows">
                        <span><FaUserCircle /> {getOwnerName(shopProfile)}</span>
                        <span><FaPhoneAlt /> +91 {getPhone(shopProfile)}</span>
                        <span><FaStore /> {shopProfile.categoryName || shopProfile.category || "General"}</span>
                    </div>
                </div>
            </div>
        </article>

        <aside className="ownerPanel">
            <div className="ownerPanelHeader">
                <span>Action needed</span>
                <h2>Pending Orders ({pendingOrders.length})</h2>
            </div>
            <div className="ownerCompactList">
                {pendingOrders.length === 0 ? (
                    <p className="ownerMuted">No pending orders or bookings right now.</p>
                ) : pendingOrders.slice(0, 4).map((order) => {
                    const isBooking = order.source?.toLowerCase().includes("booking") || order.id?.startsWith("booking");
                    const isInquiry = order.source?.toLowerCase().includes("inquiry") || order.id?.startsWith("inquiry");

                    return (
                        <div key={order.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
                            <div>
                                <strong>{order.productName}</strong>
                                <span>
                                    {order.customerName} -{" "}
                                    {isBooking ? "📅 Slot Booking" : isInquiry ? "💬 Inquiry" : `Qty ${order.quantity}`}
                                </span>
                            </div>
                            <div style={{ display: "flex", gap: "6px" }}>
                                <button type="button" onClick={() => onOrderDone(order.id)} title="Mark as done / confirmed">
                                    <FaCheck /> {isBooking ? "Confirm" : "Done"}
                                </button>
                                {onOrderCancel && (
                                    <button
                                        type="button"
                                        style={{ background: "#fee2e2", color: "#dc2626", border: "1px solid #fca5a5" }}
                                        onClick={() => {
                                            const reason = window.prompt("Reason for cancelling:", "Rejected / Cancelled by shop owner");
                                            if (reason !== null) {
                                                onOrderCancel(order.id, reason || "Cancelled by vendor");
                                            }
                                        }}
                                        title="Cancel / Reject"
                                    >
                                        <FaBan />
                                    </button>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </aside>
    </section>
);
