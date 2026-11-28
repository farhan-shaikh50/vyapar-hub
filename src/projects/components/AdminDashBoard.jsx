import { useEffect, useMemo, useState } from "react";
import { FaBriefcase, FaChartLine, FaCity, FaLayerGroup, FaStore, FaUsers } from "react-icons/fa";
import { api } from "../../api";
import "./AdminDashBoard.css";

const getCategorySlug = (category) => {
    if (!category) return "";
    if (typeof category.slug === "string") return category.slug;
    return (category.name || "").trim().toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
};

const getListingName = (listing) => listing.busnsName || listing.name || "Unnamed business";
const getListingCity = (listing) => listing.businessCityInput || listing.area || "Unknown";
const getListingOwner = (listing) => listing.businessOwnerName || listing.owner || "Not added";
const getListingPhone = (listing) => listing.businessMoNumber || listing.phone || "-";
const getListingCategory = (listing) => listing.selectedCategories?.[0] || listing.categoryName || listing.category || "General";

export const AdminDashBoard = () => {
    const [activePanel, setActivePanel] = useState("customers");
    const [categories, setCategories] = useState([]);
    const [listings, setListings] = useState([]);
    const [freeListingRequests, setFreeListingRequests] = useState([]);
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const loadDashboardData = async () => {
            try {
                const [cats, lists, reqs, usrs] = await Promise.all([
                    api.getCategories().catch(() => []),
                    api.getListings().catch(() => []),
                    api.getFreeListings().catch(() => []),
                    api.getUsers().catch(() => []),
                ]);
                setCategories(cats);
                setListings(lists);
                setFreeListingRequests(reqs);
                setUsers(usrs);
            } catch (err) {
                console.error("Error loading dashboard data:", err);
            } finally {
                setLoading(false);
            }
        };

        loadDashboardData();
    }, []);

    const customers = users.filter((user) => (user.role || "").toLowerCase().includes("customer"));
    const owners = users.filter((user) => (user.role || "").toLowerCase().includes("owner"));
    const agents = users.filter((user) => (user.role || "").toLowerCase().includes("agent"));

    const categoryRows = categories.map((category) => {
        const slug = getCategorySlug(category);
        const linkedListings = listings.filter((listing) => listing.category === slug || getListingCategory(listing) === category.name);

        return {
            ...category,
            listingsCount: linkedListings.length,
        };
    });

    const cityRows = Object.entries(
        listings.reduce((cityMap, listing) => {
            const city = getListingCity(listing);
            cityMap[city] = (cityMap[city] || 0) + 1;
            return cityMap;
        }, {})
    ).map(([city, count]) => ({ city, count }));

    const recentListings = [...listings].slice(-5).reverse();

    const stats = [
        {
            id: "customers",
            label: "Customers",
            value: customers.length,
            note: "Click to view customer list",
            icon: FaUsers,
        },
        {
            id: "categories",
            label: "Categories",
            value: categories.length,
            note: "Click to view category list",
            icon: FaLayerGroup,
        },
        {
            id: "listings",
            label: "Business Listings",
            value: listings.length,
            note: "Active businesses on home page",
            icon: FaStore,
        },
        {
            id: "freeRequests",
            label: "Free Listing Requests",
            value: freeListingRequests.length,
            note: "Users waiting for admin contact",
            icon: FaBriefcase,
        },
        {
            id: "cities",
            label: "Cities Covered",
            value: cityRows.length,
            note: "Location-wise business spread",
            icon: FaCity,
        },
    ];

    const renderPanel = () => {
        if (loading) {
            return <p className="dashboardEmptyText">Loading dashboard data...</p>;
        }

        if (activePanel === "customers") {
            return (
                <div className="dashboardTableWrap">
                    <table className="dashboardTable">
                        <thead>
                            <tr>
                                <th>#</th>
                                <th>Customer Name</th>
                                <th>Phone</th>
                                <th>Role</th>
                                <th>Joined</th>
                            </tr>
                        </thead>
                        <tbody>
                            {customers.length === 0 ? (
                                <tr>
                                    <td colSpan="5" className="dashboardEmptyCell">No customers found yet.</td>
                                </tr>
                            ) : (
                                customers.map((customer, index) => (
                                    <tr key={customer.id || customer.phone || customer.name}>
                                        <td>{index + 1}</td>
                                        <td>{customer.name}</td>
                                        <td>{customer.phone ? `+91 ${customer.phone}` : "-"}</td>
                                        <td>{customer.role}</td>
                                        <td>{customer.joinedOn || customer.joined_on || "Not available"}</td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            );
        }

        if (activePanel === "categories") {
            return (
                <div className="dashboardListGrid">
                    {categoryRows.length === 0 ? (
                        <p className="dashboardEmptyText">No categories added yet.</p>
                    ) : (
                        categoryRows.map((category) => (
                            <article className="dashboardCategoryItem" key={category.id || category.name}>
                                {category.imagePreview || category.image_preview ? (
                                    <img src={category.imagePreview || category.image_preview} alt={category.name} />
                                ) : (
                                    <span>{category.name?.charAt(0).toUpperCase() || "C"}</span>
                                )}
                                <div>
                                    <h3>{category.name}</h3>
                                    <p>{category.listingsCount} listing{category.listingsCount === 1 ? "" : "s"}</p>
                                </div>
                            </article>
                        ))
                    )}
                </div>
            );
        }

        if (activePanel === "cities") {
            return (
                <div className="dashboardListGrid compact">
                    {cityRows.length === 0 ? (
                        <p className="dashboardEmptyText">No city data available yet.</p>
                    ) : (
                        cityRows.map((row) => (
                            <article className="dashboardMiniItem" key={row.city}>
                                <strong>{row.city}</strong>
                                <span>{row.count} business{row.count === 1 ? "" : "es"}</span>
                            </article>
                        ))
                    )}
                </div>
            );
        }

        if (activePanel === "freeRequests") {
            return (
                <div className="dashboardTableWrap">
                    <table className="dashboardTable">
                        <thead>
                            <tr>
                                <th>#</th>
                                <th>Phone</th>
                                <th>Message</th>
                                <th>Status</th>
                                <th>Requested On</th>
                            </tr>
                        </thead>
                        <tbody>
                            {freeListingRequests.length === 0 ? (
                                <tr>
                                    <td colSpan="5" className="dashboardEmptyCell">No free listing requests yet.</td>
                                </tr>
                            ) : (
                                [...freeListingRequests].reverse().map((request, index) => (
                                    <tr key={request.id || request.phone}>
                                        <td>{index + 1}</td>
                                        <td>{request.phone}</td>
                                        <td>{request.message || "Please contact this user soon."}</td>
                                        <td>{request.status || "New"}</td>
                                        <td>{request.joinedOn || request.joined_on || "Not available"}</td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            );
        }

        return (
            <div className="dashboardTableWrap">
                <table className="dashboardTable">
                    <thead>
                        <tr>
                            <th>#</th>
                            <th>Business</th>
                            <th>Owner</th>
                            <th>Phone</th>
                            <th>Category</th>
                            <th>City</th>
                        </tr>
                    </thead>
                    <tbody>
                        {listings.length === 0 ? (
                            <tr>
                                <td colSpan="6" className="dashboardEmptyCell">No listings added yet.</td>
                            </tr>
                        ) : (
                            listings.map((listing, index) => (
                                <tr key={listing.id || `${getListingName(listing)}-${index}`}>
                                    <td>{index + 1}</td>
                                    <td>{getListingName(listing)}</td>
                                    <td>{getListingOwner(listing)}</td>
                                    <td>{getListingPhone(listing)}</td>
                                    <td>{getListingCategory(listing)}</td>
                                    <td>{getListingCity(listing)}</td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
        );
    };

    return (
        <section className="adminDashBoard">
            <div className="dashboardHero">
                <div>
                    <span>Admin overview</span>
                    <h1>Dashboard</h1>
                    <p>Customers, categories, business listings and city coverage stored in Python SQLite database.</p>
                </div>
                <div className="dashboardPulse">
                    <FaChartLine />
                    <strong>{listings.length}</strong>
                    <small>Total listings</small>
                </div>
            </div>

            <div className="dashboardStatsGrid">
                {stats.map((stat) => {
                    const Icon = stat.icon;

                    return (
                        <button
                            className={`dashboardStatCard ${activePanel === stat.id ? "active" : ""}`}
                            key={stat.id}
                            type="button"
                            onClick={() => setActivePanel(stat.id)}
                        >
                            <span className="statIcon"><Icon /></span>
                            <strong>{stat.value}</strong>
                            <span>{stat.label}</span>
                            <small>{stat.note}</small>
                        </button>
                    );
                })}
            </div>

            <div className="dashboardQuickStats">
                <article>
                    <FaBriefcase />
                    <div>
                        <strong>{owners.length}</strong>
                        <span>Business owners</span>
                    </div>
                </article>
                <article>
                    <FaUsers />
                    <div>
                        <strong>{agents.length}</strong>
                        <span>Field agents</span>
                    </div>
                </article>
                <article>
                    <FaStore />
                    <div>
                        <strong>{recentListings.length}</strong>
                        <span>Recent records</span>
                    </div>
                </article>
            </div>

            <section className="dashboardDetailPanel">
                <div className="dashboardPanelHeader">
                    <div>
                        <span>Details</span>
                        <h2>{stats.find((stat) => stat.id === activePanel)?.label || "Business Listings"}</h2>
                    </div>
                </div>
                {renderPanel()}
            </section>

            <section className="dashboardRecentPanel">
                <div className="dashboardPanelHeader">
                    <div>
                        <span>Latest</span>
                        <h2>Recently Added Businesses</h2>
                    </div>
                </div>
                <div className="recentBusinessList">
                    {recentListings.length === 0 ? (
                        <p className="dashboardEmptyText">No recent businesses yet.</p>
                    ) : (
                        recentListings.map((listing, index) => (
                            <article key={listing.id || `${getListingName(listing)}-${index}`}>
                                <div>
                                    <strong>{getListingName(listing)}</strong>
                                    <span>{getListingCategory(listing)} - {getListingCity(listing)}</span>
                                </div>
                                <small>{listing.siteJoinDate || "Date not added"}</small>
                            </article>
                        ))
                    )}
                </div>
            </section>
        </section>
    );
};
