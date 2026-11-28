import { getRupeeAmount } from "./shopOwnerUtils";

export const ShopOwnerSales = ({ doneOrders, pendingOrders, totalSales }) => (
    <section className="ownerPanel">
        <div className="ownerPanelHeader">
            <span>Completed orders</span>
            <h2>Sales</h2>
        </div>
        <div className="ownerSalesSummary">
            <article><strong>{doneOrders.length}</strong><span>Orders done</span></article>
            <article><strong>Rs. {totalSales}</strong><span>Total sales</span></article>
            <article><strong>{pendingOrders.length}</strong><span>Pending</span></article>
        </div>
        <div className="ownerOrderList compact">
            {doneOrders.length === 0 ? (
                <p className="ownerMuted">Mark delivered orders as done to count them in sales.</p>
            ) : doneOrders.map((order) => (
                <article className="done" key={order.id}>
                    <div>
                        <strong>{order.productName}</strong>
                        <span>{order.customerName} - Qty {order.quantity}</span>
                    </div>
                    <span className="orderStatus">Rs. {order.totalAmount || getRupeeAmount(order.price) * Number(order.quantity || 1)}</span>
                </article>
            ))}
        </div>
    </section>
);
