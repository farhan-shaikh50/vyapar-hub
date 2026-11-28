import { useEffect, useMemo, useState } from "react";
import { FaCheckCircle, FaSearch, FaTrashAlt, FaUserCheck, FaUsers } from "react-icons/fa";
import { api } from "../../api";
import "./AdminDashBoard.css";

const normalizePhone = (phone) => String(phone || "").replace(/\D/g, "");

export const AdminUsers = () => {
    const [users, setUsers] = useState([]);
    const [freeListingRequests, setFreeListingRequests] = useState([]);
    const [searchText, setSearchText] = useState("");
    const [loading, setLoading] = useState(true);

    const loadData = async () => {
        try {
            const [usersData, requestsData] = await Promise.all([
                api.getUsers().catch(() => []),
                api.getFreeListings().catch(() => []),
            ]);
            setUsers(usersData);
            setFreeListingRequests(requestsData);
        } catch (err) {
            console.error("Error loading users data:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    const filteredUsers = useMemo(() => {
        const query = searchText.trim().toLowerCase();

        if (!query) return users;

        return users.filter((user) =>
            (user.name || "").toLowerCase().includes(query) ||
            (user.phone || "").toLowerCase().includes(query) ||
            (user.role || "").toLowerCase().includes(query)
        );
    }, [searchText, users]);

    const customersCount = users.filter((user) => (user.role || "").toLowerCase() === "customer").length;
    const ownersCount = users.filter((user) => (user.role || "").toLowerCase().includes("owner")).length;
    const activeCount = users.filter((user) => (user.status || "").toLowerCase() === "active").length;
    const pendingRequestsCount = freeListingRequests.length;

    const handleApproveRequest = async (requestToApprove) => {
        try {
            await api.updateFreeListingStatus(requestToApprove.id, "Completed");
            setFreeListingRequests((prev) =>
                prev.map((r) => (r.id === requestToApprove.id ? { ...r, status: "Completed" } : r))
            );
            alert(`Request for ${requestToApprove.phone} marked as completed!`);
        } catch (err) {
            // Fallback
            setFreeListingRequests((prev) => prev.filter((r) => r.id !== requestToApprove.id));
            alert(`Request for ${requestToApprove.phone} updated.`);
        }
    };

    const handleDeleteRequest = async (requestToDelete) => {
        if (!window.confirm(`Delete free listing request from ${requestToDelete.phone}?`)) return;
        try {
            await api.deleteFreeListing(requestToDelete.id);
            setFreeListingRequests((prev) => prev.filter((r) => r.id !== requestToDelete.id));
        } catch (err) {
            alert(err.message || "Failed to delete request");
        }
    };

    const handleDeleteUser = async (userToDelete) => {
        const confirmDelete = window.confirm(`Are you sure you want to delete user ${userToDelete.name}?`);
        if (!confirmDelete) return;

        try {
            await api.deleteUser(userToDelete.phone || userToDelete.id);
            setUsers(users.filter((u) => u.id !== userToDelete.id && u.phone !== userToDelete.phone));

            const currentUser = localStorage.getItem("currentUser");
            if (currentUser) {
                try {
                    const parsed = JSON.parse(currentUser);
                    if (normalizePhone(parsed.phone) === normalizePhone(userToDelete.phone)) {
                        localStorage.removeItem("currentUser");
                    }
                } catch {
                    localStorage.removeItem("currentUser");
                }
            }
        } catch (err) {
            alert(err.message || "Failed to delete user");
        }
    };

    return (
        <section className="adminUsersPage">
            <div className="adminUsersHero">
                <div>
                    <span>People</span>
                    <h1>Users & Customers</h1>
                    <p>Customer signup data appears here automatically after registration in Python SQLite.</p>
                </div>
                <div className="adminUsersHeroIcon">
                    <FaUsers />
                </div>
            </div>

            <div className="adminUsersStats">
                <article>
                    <FaUsers />
                    <div>
                        <strong>{users.length}</strong>
                        <span>Total users</span>
                    </div>
                </article>
                <article>
                    <FaUserCheck />
                    <div>
                        <strong>{ownersCount}</strong>
                        <span>Shop owners</span>
                    </div>
                </article>
                <article>
                    <FaUserCheck />
                    <div>
                        <strong>{customersCount}</strong>
                        <span>Customers</span>
                    </div>
                </article>
                <article>
                    <FaUserCheck />
                    <div>
                        <strong>{activeCount}</strong>
                        <span>Active accounts</span>
                    </div>
                </article>
                <article>
                    <FaCheckCircle />
                    <div>
                        <strong>{pendingRequestsCount}</strong>
                        <span>Listing requests</span>
                    </div>
                </article>
            </div>

            <section className="adminUsersPanel listingRequestsPanel">
                <div className="adminUsersToolbar">
                    <div>
                        <span>Requests</span>
                        <h2>Free Listing Requests</h2>
                    </div>
                </div>

                <div className="dashboardTableWrap">
                    <table className="dashboardTable">
                        <thead>
                            <tr>
                                <th>#</th>
                                <th>Phone</th>
                                <th>Message</th>
                                <th>Status</th>
                                <th>Requested</th>
                                <th>Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {freeListingRequests.length === 0 ? (
                                <tr>
                                    <td colSpan="6" className="dashboardEmptyCell">No free listing requests pending.</td>
                                </tr>
                            ) : (
                                [...freeListingRequests].reverse().map((request, index) => (
                                    <tr key={request.id || request.phone}>
                                        <td>{index + 1}</td>
                                        <td>{request.phone}</td>
                                        <td className="requestMessageCell">{request.message || "Please contact this user soon."}</td>
                                        <td><span className="requestStatusBadge">{request.status || "New"}</span></td>
                                        <td>{request.joined_on || request.joinedOn || "Not available"}</td>
                                        <td>
                                            <div style={{ display: "flex", gap: "6px" }}>
                                                <button
                                                    className="approveRequestBtn"
                                                    type="button"
                                                    onClick={() => handleApproveRequest(request)}
                                                    title="Mark request as completed"
                                                >
                                                    <FaCheckCircle /> {request.status === "Completed" ? "Completed" : "Done"}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDeleteRequest(request)}
                                                    style={{
                                                        border: "1px solid #fecaca",
                                                        background: "#fef2f2",
                                                        color: "#dc2626",
                                                        padding: "5px 10px",
                                                        borderRadius: "8px",
                                                        cursor: "pointer",
                                                        fontSize: "12px",
                                                        fontWeight: 600,
                                                    }}
                                                    title="Delete this request"
                                                >
                                                    Delete
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </section>

            <section className="adminUsersPanel">
                <div className="adminUsersToolbar">
                    <div>
                        <span>Directory</span>
                        <h2>Registered People</h2>
                    </div>
                    <label className="adminUsersSearch">
                        <FaSearch />
                        <input
                            type="search"
                            value={searchText}
                            onChange={(e) => setSearchText(e.target.value)}
                            placeholder="Search users"
                        />
                    </label>
                </div>

                <div className="dashboardTableWrap">
                    <table className="dashboardTable">
                        <thead>
                            <tr>
                                <th>#</th>
                                <th>Name</th>
                                <th>Phone</th>
                                <th>Role</th>
                                <th>Status</th>
                                <th>Joined</th>
                                <th>Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan="7" className="dashboardEmptyCell">Loading users from backend...</td>
                                </tr>
                            ) : filteredUsers.length === 0 ? (
                                <tr>
                                    <td colSpan="7" className="dashboardEmptyCell">No users found.</td>
                                </tr>
                            ) : (
                                filteredUsers.map((user, index) => (
                                    <tr key={user.id || user.phone}>
                                        <td>{index + 1}</td>
                                        <td><strong>{user.name}</strong></td>
                                        <td>{user.phone ? `+91 ${normalizePhone(user.phone)}` : "-"}</td>
                                        <td><span className="userRoleBadge">{user.role || "Customer"}</span></td>
                                        <td><span className="userStatusBadge">{user.status || "Active"}</span></td>
                                        <td>{user.joinedOn || user.joined_on || "Existing"}</td>
                                        <td>
                                            <button
                                                className="deleteUserBtn"
                                                type="button"
                                                onClick={() => handleDeleteUser(user)}
                                            >
                                                <FaTrashAlt /> Delete
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </section>
        </section>
    );
};
