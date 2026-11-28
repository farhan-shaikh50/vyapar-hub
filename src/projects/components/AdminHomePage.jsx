import { useState, useEffect } from "react";
import { api } from "../../api";
import "./AdminDashBoard.css";

export const AdminHomePage = () => {
    const [stats, setStats] = useState({
        categories: 0,
        listings: 0,
        users: 0,
    });
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let isMounted = true;
        const loadStats = async () => {
            try {
                const [categories, listings, users] = await Promise.all([
                    api.getCategories().catch(() => []),
                    api.getListings().catch(() => []),
                    api.getUsers().catch(() => []),
                ]);

                if (isMounted) {
                    setStats({
                        categories: categories.length,
                        listings: listings.length,
                        users: users.length,
                    });
                }
            } catch (err) {
                console.error("Error loading admin stats:", err);
            } finally {
                if (isMounted) setLoading(false);
            }
        };

        loadStats();
        return () => {
            isMounted = false;
        };
    }, []);

    return (
        <section className="adminHome">
            <div className="adminHomeHeader">
                <h1>Welcome back, Admin</h1>
                <p>Here is the current platform overview.</p>
            </div>
            <div className="adminHomeStats">
                <div className="statCard">
                    <h2>{loading ? "..." : stats.categories}</h2>
                    <p>Business categories</p>
                </div>
                <div className="statCard">
                    <h2>{loading ? "..." : stats.listings}</h2>
                    <p>Active listings</p>
                </div>
                <div className="statCard">
                    <h2>{loading ? "..." : stats.users}</h2>
                    <p>Users / agents</p>
                </div>
            </div>
        </section>
    );
};
