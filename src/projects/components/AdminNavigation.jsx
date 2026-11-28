import "./AdminNavigation.css"
import { useState } from "react"
import { AdminDashBoard } from "./AdminDashBoard";
import { AdminHomePage } from "./AdminHomePage";
import { AdminListings } from "./AdminListings";
import { AdminUsers } from "./AdminUsers";

export const AdminNavigation = ({ onLogout }) =>
{
    const [activePage, setActivePage] = useState("adminHome");

    const renderPage = () => {
        if (activePage === "adminHome") {
            return <AdminHomePage />;
        } else if (activePage === "dashboard") {
            return <AdminDashBoard />;
        } else if (activePage === "listings") {
            return <AdminListings />;
        } else if (activePage === "users") {
            return <AdminUsers />;
        }
        return <AdminHomePage />;
    }

    const handleLogout = () => 
    {
        if (typeof onLogout === "function") {
            onLogout();
        }
    }

    return(
        <section className="adminListingsPage">
            <section className="nav">
                <h2 className="web-name item">
                    <span className="vyapar">Vyapar</span>
                    <span className="hub">Hub</span>    
                </h2> 
                
                <div className="adminHome">
                    <button 
                        className={`navigateHomeBtn ${activePage === "adminHome" ? "active" : ""}`}
                        onClick={() => setActivePage("adminHome")}>
                            Home
                    </button>
                </div>

                <div className="dashboard">
                    <button
                        className={`navigateDashBoardBtn ${activePage === "dashboard" ? "active" : ""}`}
                        onClick={() => setActivePage("dashboard")}
                        > 
                        Dashboard 
                    </button>           
                </div>
                               
                <div className="listings">
                    <button 
                        className={`navigateListingsBtn ${activePage === "listings" ? "active" : ""}`}
                        onClick={() => setActivePage("listings")}
                        > 
                        Listings 
                    </button>           
                </div>
            
                <div className="users">
                    <button 
                        className={`usersPageBtn ${activePage === "users" ? "active" : ""}`}
                        onClick={() => setActivePage("users")}
                    > Users </button>
                </div>
            
                <div className="adminLogout">
                    <button className="adminLogoutBtn" onClick={handleLogout}> Logout </button>
                </div>
            </section>

             <section className="adminPageContent">
                {renderPage()}
            </section> 
        </section>
    )
}
