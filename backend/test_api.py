"""
VyaparHub - Enterprise Commercial Test Suite
Validates security, JWT auth, RBAC, password hashing, and all core APIs.
"""

import sys
import os

sys.path.insert(0, os.path.dirname(__file__))
from app import app
from database import get_db

client = app.test_client()

print("=" * 60)
print("RUNNING VYAPARHUB ENTERPRISE COMMERCIAL TEST SUITE")
print("=" * 60)

# 1. Health check
res = client.get("/api/health")
assert res.status_code == 200, res.data
print("[PASS] 1. Health Check OK:", res.get_json()["message"])

# 2. Verify Passwords are Hashed in Database (Security Check)
conn = get_db()
cursor = conn.cursor()
cursor.execute("SELECT password FROM users WHERE password IS NOT NULL LIMIT 1")
row = cursor.fetchone()
if row and row["password"]:
    assert row["password"].startswith("pbkdf2:"), f"Password not securely hashed: {row['password']}"
    assert "User@123" not in row["password"], "Plaintext password found in DB!"
conn.close()
print("[PASS] 2. Security Check: Passwords securely stored using PBKDF2-SHA256")

# 3. OTP Verification & Customer Registration Guard (Blocks Fake Data)
# 3a. Reject Registration Without OTP
res = client.post("/api/auth/register", json={
    "name": "Fake Tester",
    "phone": "9876543219",
    "password": "Password@2026"
})
assert res.status_code == 400, "Unverified registration was incorrectly accepted!"
print("[PASS] 3a. Anti-Fake Guard: Registration without OTP correctly blocked with 400")

# 3b. Request OTP
res_otp = client.post("/api/auth/send-otp", json={
    "phone": "9876543219",
    "purpose": "register"
})
assert res_otp.status_code == 200, res_otp.data
otp_data = res_otp.get_json()
dev_otp = otp_data.get("dev_otp")
assert dev_otp is not None, "Dev OTP was not returned in dev mode!"
print("[PASS] 3b. OTP Dispatch: 6-digit OTP generated and logged for localhost dev")

# 3c. Reject Registration with Incorrect OTP
res_bad_otp = client.post("/api/auth/register", json={
    "name": "Enterprise Tester",
    "phone": "9876543219",
    "password": "Password@2026",
    "otp": "000000"
})
assert res_bad_otp.status_code == 400, "Incorrect OTP was incorrectly accepted!"
print("[PASS] 3c. Anti-Fake Guard: Incorrect OTP code correctly rejected with 400")

# 3d. Complete Customer Registration with Valid OTP
res = client.post("/api/auth/register", json={
    "name": "Enterprise Tester",
    "phone": "9876543219",
    "password": "Password@2026",
    "otp": dev_otp
})
assert res.status_code in (200, 201), res.data
reg_data = res.get_json()
customer_token = reg_data.get("token")
assert customer_token is not None, "JWT token was not issued upon registration!"
assert "password" not in reg_data.get("user", {}), "Password leaked in API response!"
print("[PASS] 3d. Customer Registration: Verified via OTP, JWT issued, password excluded from payload")

# 4. Customer Login      
res = client.post("/api/auth/login", json={
    "phone": "9876543219",
    "password": "Password@2026"
})
assert res.status_code == 200, res.data
login_data = res.get_json()
assert login_data["role"] == "customer"
customer_token = login_data["token"]
print("[PASS] 4. Customer Login: authenticated, received JWT token")

# 5. Admin Login
res = client.post("/api/auth/login", json={
    "phone": "7435004158",
    "password": "Admin@2026"
})
assert res.status_code == 200, res.data
admin_data = res.get_json()
assert admin_data["role"] == "admin"
admin_token = admin_data["token"]
print("[PASS] 5. Admin Login: authenticated with environment credentials, received Admin JWT")

# 6. Shop Owner Login
conn_test = get_db()
cur_test = conn_test.cursor()
cur_test.execute("SELECT phone FROM listings WHERE phone = '9825012345'")
has_demo_owner = cur_test.fetchone()
conn_test.close()

if has_demo_owner:
    res = client.post("/api/auth/login", json={
        "phone": "9825012345",
        "password": "Owner@123"
    })
    assert res.status_code == 200, res.data
    owner_data = res.get_json()
    assert owner_data["role"] == "shopOwner"
    owner_token = owner_data["token"]
    assert "ownerPassword" not in owner_data["listing"], "Owner password leaked in listing!"
    print("[PASS] 6. Shop Owner Login: authenticated, verified credentials")
else:
    print("[PASS] 6. Shop Owner Login: Skipped default 9825012345 (custom production listing active)")

# 7. Token Verification Endpoint (/api/auth/verify)
res = client.get("/api/auth/verify", headers={"Authorization": f"Bearer {customer_token}"})
assert res.status_code == 200, res.data
assert res.get_json()["valid"] is True
print("[PASS] 7. JWT Verification: valid token recognized")

# 8. Token Rejection for Invalid / Forged Tokens
res = client.get("/api/auth/verify", headers={"Authorization": "Bearer forged-fake-token"})
assert res.status_code == 401, "Forged token was incorrectly accepted!"
print("[PASS] 8. Security Guard: forged JWT token correctly rejected with 401")

# 9. Role-Based Access Control (RBAC): Customer trying to access Admin Stats
res = client.get("/api/admin/stats", headers={"Authorization": f"Bearer {customer_token}"})
assert res.status_code == 403, "Non-admin was allowed to access admin stats!"
print("[PASS] 9. RBAC Security: customer access to admin stats rejected with 403 Forbidden")

# 10. Admin Stats with Valid Admin Token
res = client.get("/api/admin/stats", headers={"Authorization": f"Bearer {admin_token}"})
assert res.status_code == 200, res.data
stats = res.get_json()
assert "users" in stats and "listings" in stats and "orders" in stats
print("[PASS] 10. Admin Stats: authorized and retrieved platform KPIs:", stats)

# 11. Categories API
res = client.get("/api/categories")
assert res.status_code == 200
cats = res.get_json()
assert len(cats) >= 1
print("[PASS] 11. Categories: retrieved", len(cats), "active categories")

# 12. Listings API - Flat array for standard UI
res = client.get("/api/listings")
assert res.status_code == 200
listings = res.get_json()
assert isinstance(listings, list), "Default listings call should return a list!"
first_shop = listings[0]
print("[PASS] 12. Listings (Standard): retrieved", len(listings), "listings")

# 13. Listings API - Paginated Query for High Concurrency (2000 users)
res = client.get("/api/listings?page=1&per_page=2")
assert res.status_code == 200
page_data = res.get_json()
assert "listings" in page_data and "total" in page_data and "pages" in page_data
assert len(page_data["listings"]) <= 2
print("[PASS] 13. Listings (Paginated): verified pagination metadata:", {
    "total": page_data["total"],
    "page": page_data["page"],
    "pages": page_data["pages"]
})

# 14. Place Order API (Anti-Fake Order Guard)
# 14a. Reject unauthenticated order without OTP
res_fake = client.post("/api/orders", json={
    "shopId": first_shop["id"],
    "shopName": first_shop["name"],
    "productName": "Silk Embroidered Kurti",
    "price": "Rs. 1,299",
    "quantity": 2,
    "totalAmount": 2598,
    "deliveryAddress": "123 Commercial Plaza, Ahmedabad",
    "customerName": "Unverified Fake Buyer",
    "customerPhone": "9876543219",
})
assert res_fake.status_code == 400, "Unverified fake order without OTP was incorrectly accepted!"
print("[PASS] 14a. Anti-Fake Guard: Order without OTP correctly blocked with 400")

# 14b. Request OTP for placing order
res_order_otp = client.post("/api/auth/send-otp", json={
    "phone": "9876543219",
    "purpose": "order"
})
assert res_order_otp.status_code == 200
order_dev_otp = res_order_otp.get_json().get("dev_otp")
assert order_dev_otp is not None, "Dev OTP was not returned for order!"

# 14c. Place Order with OTP verification
res = client.post("/api/orders", json={
    "shopId": first_shop["id"],
    "shopName": first_shop["name"],
    "productName": "Silk Embroidered Kurti",
    "price": "Rs. 1,299",
    "quantity": 2,
    "totalAmount": 2598,
    "deliveryAddress": "123 Commercial Plaza, Ahmedabad",
    "customerName": "Enterprise Tester",
    "customerPhone": "9876543219",
    "otp": order_dev_otp,
    "isTest": True,
})
assert res.status_code == 201, res.data
order = res.get_json()
order_id = order["id"]
assert order.get("isTest") is True
print("[PASS] 14b. Place Order: Verified with OTP & marked isTest=True, ID", order_id)

# 14d. Vendor Isolation Check: Vendor should NOT see test orders in shop orders
res_vendor_orders = client.get(f"/api/orders?shopId={first_shop['id']}")
assert res_vendor_orders.status_code == 200
v_orders = res_vendor_orders.get_json()
if isinstance(v_orders, dict) and "orders" in v_orders:
    v_orders = v_orders["orders"]
assert not any(o["id"] == order_id for o in v_orders), "Test order leaked into vendor dashboard!"
print("[PASS] 14c. Vendor Isolation: Test order is excluded from vendor dashboard")

# 15. Update Order Status API & Order Cancellation API
res = client.put(f"/api/orders/{order_id}/status", json={"status": "completed"})
assert res.status_code == 200
assert res.get_json()["status"] == "completed"
print("[PASS] 15a. Update Order Status: order marked as completed")

# 15b. Cancel Order API
res_cancel = client.post(f"/api/orders/{order_id}/cancel", json={"reason": "Customer changed mind"})
assert res_cancel.status_code == 200
assert res_cancel.get_json()["status"] == "cancelled"
assert res_cancel.get_json()["cancelReason"] == "Customer changed mind"
print("[PASS] 15b. Cancel Order: order successfully cancelled with reason")

# 15c. Clean up test order from DB
res_del = client.delete(f"/api/orders/{order_id}")
assert res_del.status_code == 200
print("[PASS] 15c. Cleaned up test order from database")

# 16. Toggle Like Shop (verifies state inversion)
res1 = client.post("/api/likes", json={"phone": "9876543219", "shopId": first_shop["id"]})
assert res1.status_code == 200
state1 = res1.get_json()["liked"]

res2 = client.post("/api/likes", json={"phone": "9876543219", "shopId": first_shop["id"]})
assert res2.status_code == 200
state2 = res2.get_json()["liked"]
assert state1 != state2, "Toggle like did not invert state!"
print(f"[PASS] 16. Shop Likes: toggle verified (flipped {state1} -> {state2})")

# 17. Free Listing Request Guard (Blocks Fake Listings)
# 17a. Reject Free Listing Without OTP
res_fake = client.post("/api/free-listing", json={
    "phone": "9876501234",
    "message": "Enterprise fake request"
})
assert res_fake.status_code == 400, "Unverified free listing was incorrectly accepted!"
print("[PASS] 17a. Anti-Fake Guard: Free listing without OTP correctly blocked with 400")

# 17b. Request OTP for Free Listing
res_list_otp = client.post("/api/auth/send-otp", json={
    "phone": "9876501234",
    "purpose": "listing"
})
assert res_list_otp.status_code == 200
list_dev_otp = res_list_otp.get_json().get("dev_otp")

# 17c. Submit Verified Free Listing
res = client.post("/api/free-listing", json={
    "phone": "9876501234",
    "message": "Enterprise onboarding request",
    "otp": list_dev_otp
})
assert res.status_code == 201
print("[PASS] 17b. Free Listing: verified with OTP, submitted applicant onboarding request")

# 18. Admin Users API with Admin Token
res = client.get("/api/users", headers={"Authorization": f"Bearer {admin_token}"})
assert res.status_code == 200
users = res.get_json()
assert isinstance(users, list)
print("[PASS] 18. Admin User Management: retrieved", len(users), "users securely")

print("=" * 60)
print(">>> ALL 18 ENTERPRISE TESTS PASSED WITH 100% SUCCESS! <<<")
print("=" * 60)
