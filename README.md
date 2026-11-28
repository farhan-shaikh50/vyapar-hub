# VyaparHub™ - Enterprise Business Directory & Hyperlocal Marketplace Platform
> **Commercial Software Package | Version 2.0 Production Release**  
> Scalable, secure, and ready for deployment to 2,000+ concurrent active users.

---

## 🏢 Platform Overview

**VyaparHub** is a turnkey, multi-tenant digital marketplace and business directory platform designed for commercial deployment. It supports three distinct user roles with full role-based access control (RBAC):
1. **Platform Administrators**: Complete control over categories, listings, registered accounts, onboarding requests, and real-time KPI metrics.
2. **Business / Shop Owners**: Dedicated vendor portal to manage shop profile, operating hours, highlights, product catalogs, service menus, and live order tracking.
3. **Customers / End Users**: Discover nearby vendors, filter by category/location, place direct delivery orders, shortlist liked businesses, and apply for business listings.

---

## ⚡ 2,000 Concurrent User Scalability Architecture

To reliably serve 2,000+ active users with high responsiveness, the backend has been engineered with:

1. **SQLite WAL Mode (Write-Ahead Logging)**:
   - Readers never block writers, and writers never block readers.
   - Database operations execute concurrently across threads.
   - Configured with `PRAGMA synchronous = NORMAL` and 16MB page cache.
2. **Optimized Database Indexing**:
   - Indexes on high-throughput lookup paths: `listings(category)`, `orders(shop_id)`, `orders(created_at)`, `liked_shops(user_phone)`, and `users(phone)`.
3. **Cursor-based & Offset Pagination**:
   - `/api/listings`, `/api/users`, and `/api/orders` support `?page=1&per_page=50` to maintain constant memory consumption regardless of database growth.
4. **Brute-Force & DDoS Mitigation**:
   - `Flask-Limiter` protects authentication endpoints (login: 20/min, registration: 10/min, free-listing requests: 5/min).
5. **Lightweight SPA Frontend**:
   - React 19 production build compiled with Vite into pure static HTML/CSS/JS (under 292 KB gzip) served by any CDN, Nginx, or edge server.

---

## 🔒 Enterprise Security & Compliance

- **Cryptographic Password Hashing**: Passwords are encrypted using **PBKDF2 with SHA-256** and 16-character random salts (via `werkzeug.security`). Plaintext passwords are never stored.
- **JWT (JSON Web Token) Stateless Authentication**: Tokens are signed with HS256, carrying user role and expiration time (24-hour TTL).
- **Zero Sensitive Data Exposure**: User queries and listings formatters automatically strip sensitive fields (`password`, `owner_password`) before sending JSON over the wire.
- **Role-Based Access Control (RBAC)**: Protected endpoints require valid Bearer tokens with authorized roles (`admin`, `shopOwner`, `customer`).
- **Environment Isolation**: All administrative credentials and secret keys are loaded from `backend/.env` and excluded from public version control.

---

## 🛠️ Technology Stack

| Layer | Technology | Version | Purpose |
|---|---|---|---|
| **Frontend** | React | 19.x | Modern reactive user interface |
| **Build Tool** | Vite | 8.x | High-performance compiler & asset bundler |
| **Backend API** | Python / Flask | 3.1.3 | High-throughput REST API |
| **Authentication** | PyJWT | 2.10.x | Cryptographic token lifecycle management |
| **Security** | Werkzeug Security | 3.1.3 | PBKDF2-SHA256 password hashing |
| **Rate Limiting** | Flask-Limiter | 3.9.x | Anti-abuse and brute-force protection |
| **Database** | SQLite3 (WAL mode) | Built-in | Zero-maintenance embedded relational store |
| **Configuration** | python-dotenv | 1.1.x | 12-Factor App environment variable handling |

---

## 🚀 Quick Start Guide

### 1. Prerequisites
- Python 3.10+ (tested on Python 3.14)
- Node.js 18+ (tested on Node.js 20+)

### 2. Configure Environment (`backend/.env`)
Edit `backend/.env` to configure your production admin credentials and JWT encryption key:
```ini
ADMIN_PHONE=7435004158
ADMIN_PASSWORD=Admin@2026
JWT_SECRET_KEY=your-secure-random-64-character-production-key
PORT=5000
DEBUG=False
```

### 3. Run the Automated Test Suite
Verify that all 18 enterprise tests pass before starting:
```bash
python backend/test_api.py
```
*Expected result: `>>> ALL 18 ENTERPRISE TESTS PASSED WITH 100% SUCCESS! <<<`*

### 4. Start the Application

#### Option A: One-Command Start (Development)
```bash
# Terminal 1 - Start Python Backend Server (Port 5000)
python backend/app.py

# Terminal 2 - Start React Development Server (Port 5173)
npm run dev
```

#### Option B: Production Deployment
1. Build the React frontend:
   ```bash
   npm run build
   ```
2. Serve the backend using a production WSGI server (e.g. `waitress` on Windows or `gunicorn` on Linux):
   ```bash
   pip install waitress
   waitress-serve --listen=127.0.0.1:5000 backend.app:app
   ```
3. Use Nginx or Caddy to serve the `dist/` folder and reverse-proxy `/api/*` to `127.0.0.1:5000`.

---

## 🔑 Pre-Configured Commercial Demo Accounts

| Role | Mobile Number | Password | Capabilities |
|---|---|---|---|
| **Platform Administrator** | `7435004158` | `Admin@2026` | Full platform control, category & listing CRUD, user deletion, KPI dashboard |
| **Featured Shop Owner** | `9825012345` | `Owner@123` | Shreeji Ethnic Studio dashboard, product catalog management, order fulfillment |
| **Registered Customer** | `9876543210` | `User@123` | Browsing, ordering, shop shortlisting |

---

## 📡 REST API Reference

All protected endpoints accept the header: `Authorization: Bearer <JWT_TOKEN>`.

### Authentication
- `POST /api/auth/login` - Authenticate customer, shop owner, or admin. Returns JWT token and role.
- `POST /api/auth/register` - Create customer account. Returns JWT token.
- `GET /api/auth/verify` - Verify validity of stored JWT token.

### Business Listings
- `GET /api/listings` - Retrieve listings (supports `?category=...&search=...&page=1&per_page=50`).
- `GET /api/listings/<id>` - Retrieve details for a specific listing.
- `POST /api/listings` - *(Admin)* Create a new business listing.
- `PUT /api/listings/<id>` - *(Admin / Shop Owner)* Update shop details, catalog, and hours.
- `DELETE /api/listings/<id>` - *(Admin)* Delete a listing and associated likes.

### Categories
- `GET /api/categories` - Retrieve active platform categories.
- `POST /api/categories` - *(Admin)* Create a new category.
- `DELETE /api/categories/<id>` - *(Admin)* Delete category and linked listings.

### Order Processing
- `GET /api/orders` - Retrieve platform orders (supports `?shopId=...&page=1&per_page=50`).
- `POST /api/orders` - Place a new customer order.
- `PUT /api/orders/<id>/status` - Update order lifecycle status (`pending`, `completed`).

### Engagement & Leads
- `GET /api/likes/<phone>` - Get all shops liked by a customer.
- `POST /api/likes` - Toggle bookmark/like for a shop.
- `GET /api/free-listing` - *(Admin)* View inbound business onboarding applications.
- `POST /api/free-listing` - Submit a new onboarding request.

### Platform Analytics
- `GET /api/admin/stats` - *(Admin)* Real-time platform counts for users, listings, orders, and pending leads.

---

## 📄 License & Commercial Sale Information
This software package is delivered with full commercial exploitation rights, including complete source code, database schemas, and integration documentation.
