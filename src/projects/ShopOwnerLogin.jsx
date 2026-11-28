import { useEffect, useMemo, useState } from "react";
import {
    FaBoxOpen,
    FaChartLine,
    FaClipboardList,
    FaMapMarkerAlt,
    FaRupeeSign,
    FaSignOutAlt,
    FaStore,
    FaTruck,
    FaUserCircle,
} from "react-icons/fa";
import { api } from "../api";
import { toast } from "./components/Toast";
import { ShopOwnerDashboard } from "./shopOwner/ShopOwnerDashboard";
import { ShopOwnerOrders } from "./shopOwner/ShopOwnerOrders";
import { ShopOwnerProducts } from "./shopOwner/ShopOwnerProducts";
import { ShopOwnerProfile } from "./shopOwner/ShopOwnerProfile";
import { ShopOwnerSales } from "./shopOwner/ShopOwnerSales";
import {
    getAddress,
    getCity,
    getListingName,
    getListingProducts,
    getOwnerName,
    getPhone,
    getRupeeAmount,
    getShopImage,
} from "./shopOwner/shopOwnerUtils";
import "./ShopOwnerLogin.css";

export const ShopOwnerLogin = ({ listing, onLogout }) => {
    const [activeTab, setActiveTab] = useState("dashboard");
    const [shopProfile, setShopProfile] = useState(() => ({ ...listing }));
    const [products, setProducts] = useState(() => getListingProducts(listing));
    const [orders, setOrders] = useState([]);
    const [profileDraft, setProfileDraft] = useState(() => ({
        name: getListingName(listing),
        owner: getOwnerName(listing),
        phone: getPhone(listing),
        address: getAddress(listing),
        about: listing?.about || "",
        image: getShopImage(listing),
    }));
    const [productDraft, setProductDraft] = useState({
        name: "",
        price: "",
        meta: "",
        image: "",
        images: [],
        options: [],
        actionType: "order",
        actionLabel: "",
        description: "",
    });

    const shopId = shopProfile.id || listing?.id;

    // Load orders from Python backend
    const loadShopOrders = async () => {
        try {
            const data = await api.getOrders(shopId);
            setOrders(data);
        } catch (err) {
            console.error("Error loading orders from backend:", err);
        }
    };

    useEffect(() => {
        loadShopOrders();
    }, [shopId]);

    const shopOrders = useMemo(
        () => orders.filter((order) => String(order.shopId) === String(shopId)),
        [orders, shopId]
    );
    const pendingOrders = shopOrders.filter((order) => order.status !== "done" && order.status !== "completed" && order.status !== "cancelled");
    const doneOrders = shopOrders.filter((order) => order.status === "done" || order.status === "completed");
    const cancelledOrders = shopOrders.filter((order) => order.status === "cancelled");
    const totalSales = doneOrders.reduce((total, order) => {
        const amount = order.totalAmount || getRupeeAmount(order.price) * Number(order.quantity || 1);
        return total + amount;
    }, 0);

    const navItems = [
        { id: "dashboard", label: "Dashboard", icon: FaChartLine },
        { id: "profile", label: "Profile", icon: FaStore },
        { id: "orders", label: "Orders", icon: FaClipboardList },
        { id: "products", label: "Products", icon: FaBoxOpen },
        { id: "sales", label: "Sales", icon: FaRupeeSign },
    ];

    const syncShop = async (nextProfile = {}, nextProducts = products) => {
        const cat = String(shopProfile.category || "").toLowerCase();
        const isServicesCategory = cat === "salon" || cat === "home";
        const isMenuCategory = cat === "food" || cat === "cafe";

        const nextListing = {
            ...shopProfile,
            ...nextProfile,
            name: nextProfile.name || shopProfile.name,
            busnsName: nextProfile.name || shopProfile.busnsName,
            owner: nextProfile.owner || shopProfile.owner,
            businessOwnerName: nextProfile.owner || shopProfile.businessOwnerName,
            phone: nextProfile.phone || shopProfile.phone,
            businessMoNumber: nextProfile.phone || shopProfile.businessMoNumber,
            area: nextProfile.address || shopProfile.area,
            busnsAddress: nextProfile.address || shopProfile.busnsAddress,
            about: nextProfile.about !== undefined ? nextProfile.about : shopProfile.about,
            image: nextProfile.image || shopProfile.image,
            profileImage: nextProfile.image || shopProfile.profileImage,
            products: nextProducts,
            services: isServicesCategory ? nextProducts : (shopProfile.services || []),
            menu: isMenuCategory ? nextProducts : (shopProfile.menu || []),
        };

        try {
            const updated = await api.updateListing(shopId, nextListing);
            setShopProfile(updated);
        } catch (err) {
            console.error("Error updating shop profile on backend:", err);
        }
    };

    const handleProfileSave = async (e) => {
        e.preventDefault();
        await syncShop(profileDraft);
        toast.success("Shop profile updated successfully!");
    };

    const handleAddProduct = async (e) => {
        e.preventDefault();
        const actionType = productDraft.actionType || "order";

        if (!productDraft.name.trim()) {
            toast.error(actionType === "showcase" ? "Post title is required." : "Item name is required.");
            return;
        }

        if (actionType !== "showcase" && !productDraft.price.trim()) {
            toast.error(actionType === "booking" ? "Fee or price is required for bookable class/service." : "Price is required for product.");
            return;
        }

        const productImages = Array.isArray(productDraft.images) && productDraft.images.length > 0
            ? productDraft.images.filter(Boolean)
            : (productDraft.image ? [productDraft.image] : []);

        const mainImage = productImages[0] || productDraft.image || getShopImage(shopProfile);

        const nextProducts = [
            ...products,
            {
                id: `${shopId}-product-${Date.now()}`,
                name: productDraft.name.trim(),
                price: productDraft.price.trim() || (actionType === "showcase" ? "View Details" : "Ask for price"),
                meta: productDraft.meta.trim() || (actionType === "booking" ? "Appointment / Class" : actionType === "showcase" ? "Showcase Post" : "Available"),
                actionType,
                actionLabel: productDraft.actionLabel?.trim() || "",
                description: productDraft.description?.trim() || "",
                image: mainImage,
                images: productImages.length > 0 ? productImages : (mainImage ? [mainImage] : []),
                options: (productDraft.options || [])
                    .map((option) => ({
                        name: option.name.trim(),
                        values: (Array.isArray(option.values) ? option.values : String(option.values || "").split(","))
                            .map((value) => value.trim())
                            .filter(Boolean),
                    }))
                    .filter((option) => option.name && option.values.length),
            },
        ];

        setProducts(nextProducts);
        setProductDraft({
            name: "",
            price: "",
            meta: "",
            image: "",
            images: [],
            options: [],
            actionType: productDraft.actionType || "order",
            actionLabel: "",
            description: "",
        });
        await syncShop({}, nextProducts);
        const typeText = actionType === "booking" ? "Bookable class/service" : actionType === "showcase" ? "Showcase post" : "Product";
        toast.success(`${typeText} "${productDraft.name.trim()}" added to your catalog!`);
    };

    const handleRemoveProduct = async (productId) => {
        const nextProducts = products.filter((product) => product.id !== productId);
        setProducts(nextProducts);
        await syncShop({}, nextProducts);
        toast.info("Product removed from catalog.");
    };

    const handleOrderDone = async (orderId) => {
        try {
            await api.updateOrderStatus(orderId, "done");
            setOrders(
                orders.map((order) =>
                    order.id === orderId
                        ? { ...order, status: "done", doneAt: new Date().toISOString() }
                        : order
                )
            );
            toast.success("Order marked as completed!");
        } catch (err) {
            toast.error(err.message || "Failed to update order status");
        }
    };

    const handleOrderCancel = async (orderId, reason = "Cancelled by vendor") => {
        try {
            await api.cancelOrder(orderId, reason);
            setOrders(
                orders.map((order) =>
                    order.id === orderId
                        ? { ...order, status: "cancelled", cancelReason: reason }
                        : order
                )
            );
            toast.success("Order marked as cancelled!");
        } catch (err) {
            toast.error(err.message || "Failed to cancel order");
        }
    };

    const renderActiveTab = () => {
        if (activeTab === "profile") {
            return (
                <ShopOwnerProfile
                    profileDraft={profileDraft}
                    setProfileDraft={setProfileDraft}
                    onProfileSave={handleProfileSave}
                />
            );
        }

        if (activeTab === "orders") {
            return (
                <ShopOwnerOrders
                    shopOrders={shopOrders}
                    onOrderDone={handleOrderDone}
                    onOrderCancel={handleOrderCancel}
                />
            );
        }

        if (activeTab === "products") {
            return (
                <ShopOwnerProducts
                    products={products}
                    productDraft={productDraft}
                    setProductDraft={setProductDraft}
                    onAddProduct={handleAddProduct}
                    onRemoveProduct={handleRemoveProduct}
                />
            );
        }

        if (activeTab === "sales") {
            return (
                <ShopOwnerSales
                    doneOrders={doneOrders}
                    pendingOrders={pendingOrders}
                    totalSales={totalSales}
                />
            );
        }

        return (
            <ShopOwnerDashboard
                shopProfile={shopProfile}
                pendingOrders={pendingOrders}
                onOrderDone={handleOrderDone}
                onOrderCancel={handleOrderCancel}
            />
        );
    };

    return (
        <section className="shopOwnerPage">
            <nav className="shopOwnerNav">
                <div className="shopOwnerBrand">
                    <h2 className="web-name item">
                        <span className="vyapar">Vyapar</span>
                        <span className="hub">Hub</span>
                    </h2>
                    <small>Shop Owner Panel</small>
                </div>

                <div className="shopOwnerLinks">
                    {navItems.map((item) => {
                        const Icon = item.icon;

                        return (
                            <button
                                key={item.id}
                                className={activeTab === item.id ? "active" : ""}
                                type="button"
                                onClick={() => setActiveTab(item.id)}
                            >
                                <Icon /> {item.label}
                            </button>
                        );
                    })}
                </div>

                <button className="ownerLogoutBtn" type="button" onClick={onLogout}>
                    <FaSignOutAlt /> Logout
                </button>
            </nav>

            <main className="shopOwnerShell">
                <section className="ownerHero">
                    <div>
                        <span>Logged in shop</span>
                        <h1>{getListingName(shopProfile)}</h1>
                        <p><FaMapMarkerAlt /> {getCity(shopProfile)} - {getAddress(shopProfile)}</p>
                    </div>
                    <div className="ownerProfileBadge">
                        <FaUserCircle />
                        <strong>{getOwnerName(shopProfile)}</strong>
                        <span>+91 {getPhone(shopProfile)}</span>
                    </div>
                </section>

                <section className="ownerStatsGrid">
                    <article>
                        <FaClipboardList />
                        <strong>{pendingOrders.length}</strong>
                        <span>New orders</span>
                    </article>
                    <article>
                        <FaBoxOpen />
                        <strong>{products.length}</strong>
                        <span>Products</span>
                    </article>
                    <article>
                        <FaTruck />
                        <strong>{doneOrders.length}</strong>
                        <span>Delivered</span>
                    </article>
                    <article>
                        <FaChartLine />
                        <strong>Rs. {totalSales}</strong>
                        <span>Sales</span>
                    </article>
                </section>

                {renderActiveTab()}
            </main>
        </section>
    );
};
