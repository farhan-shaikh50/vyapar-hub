"""
VyaparHub - Production Flask REST API
=====================================
Security:  JWT authentication, bcrypt password hashing, rate limiting
Scale:     SQLite WAL mode, DB indexes, paginated endpoints
Config:    All secrets loaded from backend/.env
"""

import os
import json
import logging
from datetime import datetime, timedelta, timezone
from functools import wraps

import jwt                           # PyJWT
from dotenv import load_dotenv
from flask import Flask, request, jsonify, g
from flask_cors import CORS
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address

from database import (
    init_db,
    get_db,
    hash_password,
    verify_password,
    format_listing_row,
    format_category_row,
    format_user_row,
    format_order_row,
    backup_database,
    sync_shop_owners_to_users,
    save_otp,
    verify_otp_code,
    is_phone_verified,
    consume_phone_verification,
)

# ---------------------------------------------------------------------------
# Load environment variables from backend/.env
# ---------------------------------------------------------------------------
_env_path = os.path.join(os.path.dirname(__file__), ".env")
load_dotenv(_env_path)

ADMIN_PHONE    = os.environ.get("ADMIN_PHONE", "7435004158")
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "Admin@2026")
JWT_SECRET     = os.environ.get("JWT_SECRET_KEY", "change-me-in-production")
JWT_EXPIRY_HRS = 24   # token valid for 24 hours

# SMS Gateway settings (works without hosting: Fast2SMS, 2Factor, TextBee, Twilio, or console log for local dev)
FAST2SMS_API_KEY    = os.environ.get("FAST2SMS_API_KEY", "").strip()
TWOFACTOR_API_KEY   = os.environ.get("TWOFACTOR_API_KEY", "").strip()
TEXTBEE_API_KEY     = os.environ.get("TEXTBEE_API_KEY", "").strip()
TEXTBEE_DEVICE_ID   = os.environ.get("TEXTBEE_DEVICE_ID", "").strip()
TWILIO_ACCOUNT_SID  = os.environ.get("TWILIO_ACCOUNT_SID", "").strip()
TWILIO_AUTH_TOKEN   = os.environ.get("TWILIO_AUTH_TOKEN", "").strip()
TWILIO_PHONE_NUMBER = os.environ.get("TWILIO_PHONE_NUMBER", "").strip()
DEV_MODE            = os.environ.get("DEV_MODE", "true").lower() in ("true", "1", "yes")

# ---------------------------------------------------------------------------
# Logging (ASCII-safe for Windows cp1252 console)
# ---------------------------------------------------------------------------
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s  %(levelname)-8s  %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
    handlers=[
        logging.StreamHandler(),
        logging.FileHandler(os.path.join(os.path.dirname(__file__), "server.log"), encoding="utf-8"),
    ],
)
logger = logging.getLogger("vyaparhub")

# ---------------------------------------------------------------------------
# Flask app
# ---------------------------------------------------------------------------
app = Flask(__name__)
CORS(app, resources={r"/api/*": {"origins": "*"}})

# Rate limiting -- protects login, register from brute-force
limiter = Limiter(
    key_func=get_remote_address,
    app=app,
    default_limits=["500 per hour"],
    storage_uri="memory://",
)

# Initialize DB tables and seed sample data
init_db()

# ---------------------------------------------------------------------------
# JWT helpers
# ---------------------------------------------------------------------------

def create_token(payload: dict) -> str:
    """Issue a signed JWT that expires in JWT_EXPIRY_HRS hours."""
    expiry = datetime.now(tz=timezone.utc) + timedelta(hours=JWT_EXPIRY_HRS)
    payload = {**payload, "exp": expiry, "iat": datetime.now(tz=timezone.utc)}
    return jwt.encode(payload, JWT_SECRET, algorithm="HS256")


def decode_token(token: str) -> dict | None:
    """Return decoded payload or None if invalid/expired."""
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=["HS256"])
    except jwt.ExpiredSignatureError:
        return None
    except jwt.InvalidTokenError:
        return None

verify_jwt_token = decode_token


def token_required(f):
    """Decorator: require a valid Bearer JWT on the Authorization header."""
    @wraps(f)
    def decorated(*args, **kwargs):
        auth = request.headers.get("Authorization", "")
        if not auth.startswith("Bearer "):
            return jsonify({"error": "Authorization token required"}), 401
        token = auth[7:]
        payload = decode_token(token)
        if not payload:
            return jsonify({"error": "Token is invalid or has expired. Please log in again."}), 401
        g.current_user = payload
        return f(*args, **kwargs)
    return decorated


def admin_required(f):
    """Decorator: require the caller to have role=='admin' in their JWT."""
    @wraps(f)
    @token_required
    def decorated(*args, **kwargs):
        if g.current_user.get("role") != "admin":
            return jsonify({"error": "Admin access required"}), 403
        return f(*args, **kwargs)
    return decorated

# ---------------------------------------------------------------------------
# Input helpers
# ---------------------------------------------------------------------------

def normalize_phone(phone) -> str:
    digits = "".join(c for c in str(phone or "") if c.isdigit())
    if len(digits) > 10 and digits.startswith("91"):
        digits = digits[2:]
    return digits


def sanitize_str(value, max_len=500) -> str:
    """Strip and truncate a string input."""
    return (str(value or "")).strip()[:max_len]

# ---------------------------------------------------------------------------
# Error handlers
# ---------------------------------------------------------------------------

@app.errorhandler(404)
def not_found(e):
    return jsonify({"error": "Endpoint not found"}), 404


@app.errorhandler(405)
def method_not_allowed(e):
    return jsonify({"error": "Method not allowed"}), 405


@app.errorhandler(429)
def ratelimit_handler(e):
    return jsonify({"error": "Too many requests. Please slow down."}), 429


@app.errorhandler(500)
def internal_error(e):
    import traceback
    tb = traceback.format_exc()
    logger.error("Internal server error: %s\n%s", str(e), tb)
    orig = getattr(e, "original_exception", e)
    if DEV_MODE:
        return jsonify({"error": f"{str(orig)}"}), 500
    return jsonify({"error": "An internal server error occurred"}), 500

# ---------------------------------------------------------------------------
# Health check
# ---------------------------------------------------------------------------

@app.route("/api/health", methods=["GET"])
def health_check():
    return jsonify({"status": "ok", "message": "VyaparHub Backend is running"})

# ---------------------------------------------------------------------------
# Authentication
# ---------------------------------------------------------------------------

@app.route("/api/auth/login", methods=["POST"])
@limiter.limit("20 per minute")
def login():
    data     = request.get_json() or {}
    phone    = normalize_phone(data.get("phone"))
    password = sanitize_str(data.get("password"), max_len=200)

    if not phone or not password:
        return jsonify({"error": "Phone and password are required"}), 400

    # 1. Admin check (password compared directly -- stored only in .env)
    if phone == normalize_phone(ADMIN_PHONE) and password == ADMIN_PASSWORD:
        token = create_token({"role": "admin", "phone": phone, "id": "admin"})
        logger.info("Admin login: %s", phone)
        return jsonify({
            "role": "admin",
            "token": token,
            "user": {"id": "admin", "name": "VyaparHub Admin", "phone": phone, "role": "Admin"},
        })

    conn   = get_db()
    cursor = conn.cursor()

    # 2. Shop owner check
    cursor.execute(
        "SELECT * FROM listings WHERE business_mo_number = ? OR phone = ?",
        (phone, phone)
    )
    owner_match = None
    for row in cursor.fetchall():
        if verify_password(password, row["owner_password"] or ""):
            owner_match = format_listing_row(row)
            break

    if owner_match:
        conn.close()
        token = create_token({"role": "shopOwner", "phone": phone, "listingId": owner_match["id"]})
        logger.info("Shop owner login: %s", phone)
        return jsonify({"role": "shopOwner", "token": token, "listing": owner_match})

    # 3. Customer check
    cursor.execute("SELECT * FROM users WHERE phone = ?", (phone,))
    user_row = cursor.fetchone()
    conn.close()

    if user_row and verify_password(password, user_row["password"] or ""):
        user_data = format_user_row(user_row)
        token     = create_token({"role": "customer", "phone": phone, "id": user_row["id"]})
        logger.info("Customer login: %s", phone)
        return jsonify({"role": "customer", "token": token, "user": user_data})

    logger.warning("Failed login attempt: %s", phone)
    return jsonify({"error": "Invalid mobile number or password"}), 401


# ---------------------------------------------------------------------------
# OTP Verification System (Blocks Fake Data & Registrations)
# ---------------------------------------------------------------------------

def send_sms_otp(phone: str, otp: str, purpose: str = "verification") -> dict:
    """
    Sends OTP via SMS Gateway to any 10-digit mobile number if configured;
    Supports 2Factor.in, Fast2SMS, TextBee, and Twilio.
    If no gateway is configured or sending fails, gracefully falls back
    to clear terminal logging for development.
    """
    import requests

    # 1. 2Factor.in (Direct OTP delivery for Indian numbers)
    if TWOFACTOR_API_KEY:
        try:
            url = f"https://2factor.in/API/V1/{TWOFACTOR_API_KEY}/SMS/{phone}/{otp}/OTP1"
            res = requests.get(url, timeout=5)
            logger.info("2Factor OTP response: status=%s body=%s", res.status_code, res.text[:100])
            if res.status_code == 200 and "Status" in res.text and "Success" in res.text:
                return {"provider": "2factor", "sent": True}
        except Exception as e:
            logger.error("2Factor sending error: %s", e)

    # 2. Fast2SMS (Indian SMS Gateway - simple HTTP POST)
    if FAST2SMS_API_KEY:
        try:
            url = "https://www.fast2sms.com/dev/bulkV2"
            headers = {
                "authorization": FAST2SMS_API_KEY,
                "Content-Type": "application/json",
            }
            # Attempt 1: route "otp"
            payload = {
                "route": "otp",
                "variables_values": otp,
                "numbers": phone,
            }
            res = requests.post(url, json=payload, headers=headers, timeout=5)
            logger.info("Fast2SMS OTP sent to %s, status=%s", phone, res.status_code)
            res_json = {}
            try:
                res_json = res.json()
            except Exception:
                pass
            if res.status_code == 200 and res_json.get("return", True):
                return {"provider": "fast2sms", "sent": True}

            # Attempt 2: fallback to route "q" (Quick message)
            payload_q = {
                "route": "q",
                "message": f"Your VyaparHub OTP code is {otp}. Valid for 5 minutes.",
                "language": "english",
                "flash": 0,
                "numbers": phone,
            }
            res_q = requests.post(url, json=payload_q, headers=headers, timeout=5)
            if res_q.status_code == 200:
                return {"provider": "fast2sms", "sent": True}
        except Exception as e:
            logger.error("Fast2SMS sending error: %s", e)

    # 3. TextBee (Free SMS via own Android phone SIM)
    if TEXTBEE_API_KEY and TEXTBEE_DEVICE_ID:
        try:
            url = "https://api.textbee.dev/api/v1/gateway/send-sms"
            headers = {
                "x-api-key": TEXTBEE_API_KEY,
                "Content-Type": "application/json",
            }
            payload = {
                "device_id": TEXTBEE_DEVICE_ID,
                "recipients": [f"+91{phone}"],
                "message": f"Your VyaparHub OTP code is {otp}. Valid for 5 minutes.",
            }
            res = requests.post(url, json=payload, headers=headers, timeout=5)
            logger.info("TextBee OTP sent to %s, status=%s", phone, res.status_code)
            if res.status_code in (200, 201):
                return {"provider": "textbee", "sent": True}
        except Exception as e:
            logger.error("TextBee sending error: %s", e)

    # 4. Twilio (Global SMS Gateway)
    if TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN and TWILIO_PHONE_NUMBER:
        try:
            url = f"https://api.twilio.com/2010-04-01/Accounts/{TWILIO_ACCOUNT_SID}/Messages.json"
            data = {
                "From": TWILIO_PHONE_NUMBER,
                "To": f"+91{phone}",
                "Body": f"Your VyaparHub OTP code is {otp}. Valid for 5 minutes.",
            }
            res = requests.post(url, data=data, auth=(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN), timeout=5)
            logger.info("Twilio OTP sent to %s, status=%s", phone, res.status_code)
            if res.status_code in (200, 201):
                return {"provider": "twilio", "sent": True}
        except Exception as e:
            logger.error("Twilio sending error: %s", e)

    # 5. Default: Localhost Dev Mode (Host kiye bina testing)
    banner = f"""
============================================================
 [VYAPARHUB OTP] LOCALHOST DEV MODE (Real SMS or Dev Fallback)
 Phone Number : +91 {phone}
 OTP Code     : {otp}
 Purpose      : {purpose.upper()}
 Valid For    : 5 Minutes
 Info         : Real SMS skipped (No active SMS Gateway API key configured in .env).
                Enter this OTP on the frontend to verify!
============================================================
"""
    print(banner, flush=True)
    logger.info("[OTP GENERATED] Phone: %s | OTP: %s | Purpose: %s", phone, otp, purpose)
    return {"provider": "console", "sent": True}


@app.route("/api/auth/send-otp", methods=["POST"])
@limiter.limit("15 per minute")
def send_otp():
    data = request.get_json() or {}
    phone = normalize_phone(data.get("phone"))
    purpose = sanitize_str(data.get("purpose") or "register", 30)

    if not phone or len(phone) != 10:
        return jsonify({"error": "A valid 10-digit mobile number is required"}), 400

    import secrets
    otp = f"{secrets.randbelow(900000) + 100000}"

    save_otp(phone, otp, purpose=purpose, validity_minutes=5)
    result = send_sms_otp(phone, otp, purpose=purpose)

    response = {
        "success": True,
        "message": f"OTP sent to +91 ******{phone[-4:]}",
        "phone": phone,
        "expires_in": 300,
    }

    if DEV_MODE or result.get("provider") == "console":
        response["dev_otp"] = otp
        response["dev_note"] = "Local dev mode: OTP is also logged in your backend server terminal"

    return jsonify(response), 200


@app.route("/api/auth/verify-otp", methods=["POST"])
@limiter.limit("25 per minute")
def verify_otp():
    data = request.get_json() or {}
    phone = normalize_phone(data.get("phone"))
    otp = sanitize_str(data.get("otp") or "", 10)
    purpose = sanitize_str(data.get("purpose") or "register", 30)

    if not phone or len(phone) != 10:
        return jsonify({"error": "Valid 10-digit mobile number is required"}), 400
    if not otp:
        return jsonify({"error": "OTP is required"}), 400

    ok, msg = verify_otp_code(phone, otp, purpose=purpose)
    if not ok:
        return jsonify({"error": msg}), 400

    return jsonify({"success": True, "message": "Mobile number verified successfully"}), 200


@app.route("/api/auth/register", methods=["POST"])
@limiter.limit("10 per minute")
def register():
    data     = request.get_json() or {}
    phone    = normalize_phone(data.get("phone"))
    name     = sanitize_str(data.get("name"), max_len=100)
    password = sanitize_str(data.get("password"), max_len=200)
    otp      = sanitize_str(data.get("otp") or "", max_len=10)

    if not phone or len(phone) != 10:
        return jsonify({"error": "A valid 10-digit phone number is required"}), 400
    if not name:
        return jsonify({"error": "Name is required"}), 400
    if not password or len(password) < 6:
        return jsonify({"error": "Password must be at least 6 characters"}), 400

    # Prevent fake registrations: Require valid OTP verification
    if otp:
        ok, msg = verify_otp_code(phone, otp, purpose="register")
        if not ok:
            return jsonify({"error": msg}), 400
    else:
        if not is_phone_verified(phone, purpose="register"):
            return jsonify({"error": "Mobile number must be verified with OTP before registering."}), 400

    consume_phone_verification(phone, purpose="register")

    now            = datetime.now()
    user_id        = f"customer-{phone}"
    joined_on      = now.strftime("%d %b %Y")
    characteristics = json.dumps(["Verified mobile", "Local buyer", "Can shortlist vendors"])
    created_at     = now.isoformat()
    hashed_pw      = hash_password(password)

    conn   = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT id FROM users WHERE phone = ?", (phone,))
    existing = cursor.fetchone()

    if existing:
        cursor.execute(
            "UPDATE users SET name = ?, password = ?, role = 'Customer', joined_on = ?, characteristics = ? WHERE phone = ?",
            (name, hashed_pw, joined_on, characteristics, phone)
        )
    else:
        cursor.execute(
            "INSERT INTO users (id, phone, name, password, role, badge, status, joined_on, characteristics, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (user_id, phone, name, hashed_pw, "Customer", "Verified customer", "Active", joined_on, characteristics, created_at)
        )

    conn.commit()
    cursor.execute("SELECT * FROM users WHERE phone = ?", (phone,))
    row = cursor.fetchone()
    conn.close()

    user_data = format_user_row(row)
    token     = create_token({"role": "customer", "phone": phone, "id": row["id"]})
    logger.info("New registration: %s (%s)", name, phone)
    return jsonify({"token": token, "user": user_data}), 201


@app.route("/api/auth/verify", methods=["GET"])
@token_required
def verify_token():
    """Let the frontend check if its stored token is still valid."""
    return jsonify({"valid": True, "user": g.current_user})

# ---------------------------------------------------------------------------
# Categories
# ---------------------------------------------------------------------------

@app.route("/api/categories", methods=["GET"])
def get_categories():
    conn   = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM categories ORDER BY created_at ASC")
    categories = [format_category_row(r) for r in cursor.fetchall()]
    conn.close()
    return jsonify(categories)


@app.route("/api/categories", methods=["POST"])
@admin_required
def create_category():
    data = request.get_json() or {}
    name = sanitize_str(data.get("name"), max_len=100)
    if not name:
        return jsonify({"error": "Category name is required"}), 400

    slug      = sanitize_str(data.get("slug") or name.lower().replace(" ", "-"))
    cat_id    = sanitize_str(data.get("id") or str(int(datetime.now().timestamp() * 1000)))
    image     = data.get("image")
    image_prev = data.get("imagePreview")
    created_at = datetime.now().isoformat()

    conn   = get_db()
    cursor = conn.cursor()
    try:
        cursor.execute(
            "INSERT INTO categories (id, name, slug, image, image_preview, created_at) VALUES (?, ?, ?, ?, ?, ?)",
            (cat_id, name, slug, image, image_prev, created_at)
        )
        conn.commit()
    except Exception as e:
        conn.rollback()
        conn.close()
        return jsonify({"error": f"Failed to create category: {str(e)}"}), 400

    cursor.execute("SELECT * FROM categories WHERE id = ?", (cat_id,))
    row = cursor.fetchone()
    conn.close()
    return jsonify(format_category_row(row)), 201


@app.route("/api/categories/<cat_id>", methods=["DELETE"])
@admin_required
def delete_category(cat_id):
    conn   = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT slug FROM categories WHERE id = ?", (cat_id,))
    row = cursor.fetchone()
    if not row:
        conn.close()
        return jsonify({"error": "Category not found"}), 404

    cursor.execute("DELETE FROM listings WHERE category = ?", (row["slug"],))
    cursor.execute("DELETE FROM categories WHERE id = ?", (cat_id,))
    conn.commit()
    backup_database()
    conn.close()
    return jsonify({"success": True, "message": "Category and linked listings deleted"})

# ---------------------------------------------------------------------------
# Listings / Shops  (paginated)
# ---------------------------------------------------------------------------

@app.route("/api/listings", methods=["GET"])
def get_listings():
    category = request.args.get("category")
    search   = sanitize_str(request.args.get("search", "")).lower()
    page     = max(1, int(request.args.get("page", 1) or 1))
    per_page = min(100, int(request.args.get("per_page", 50) or 50))
    offset   = (page - 1) * per_page

    conn   = get_db()
    cursor = conn.cursor()

    conditions, params = [], []
    if category and category != "all":
        conditions.append("category = ?")
        params.append(category)
    if search:
        conditions.append(
            "(LOWER(name) LIKE ? OR LOWER(area) LIKE ? OR LOWER(category_name) LIKE ?)"
        )
        like = f"%{search}%"
        params.extend([like, like, like])

    where = "WHERE " + " AND ".join(conditions) if conditions else ""
    cursor.execute(f"SELECT COUNT(*) FROM listings {where}", params)
    total = cursor.fetchone()[0]

    if request.args.get("page") or request.args.get("per_page") or request.args.get("paged"):
        cursor.execute(
            f"SELECT * FROM listings {where} ORDER BY created_at DESC LIMIT ? OFFSET ?",
            params + [per_page, offset]
        )
        listings = [format_listing_row(r) for r in cursor.fetchall()]
        conn.close()
        return jsonify({
            "listings": listings,
            "total": total,
            "page": page,
            "per_page": per_page,
            "pages": (total + per_page - 1) // per_page,
        })

    cursor.execute(f"SELECT * FROM listings {where} ORDER BY created_at DESC", params)
    listings = [format_listing_row(r) for r in cursor.fetchall()]
    conn.close()
    return jsonify(listings)


@app.route("/api/listings/<listing_id>", methods=["GET"])
def get_listing(listing_id):
    conn   = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM listings WHERE id = ?", (listing_id,))
    row = cursor.fetchone()
    conn.close()
    if not row:
        return jsonify({"error": "Listing not found"}), 404
    return jsonify(format_listing_row(row))


@app.route("/api/listings", methods=["POST"])
@admin_required
def create_listing():
    data  = request.get_json() or {}
    name  = sanitize_str(data.get("name") or data.get("busnsName"), max_len=200)
    phone = normalize_phone(data.get("phone") or data.get("businessMoNumber"))

    if not name or not phone:
        return jsonify({"error": "Business name and phone number are required"}), 400

    otp = sanitize_str(data.get("otp") or "", 10)
    if otp:
        ok, msg = verify_otp_code(phone, otp, purpose="listing")
        if not ok and not is_phone_verified(phone, purpose="listing"):
            return jsonify({"error": msg}), 400
        consume_phone_verification(phone, purpose="listing")

    listing_id           = sanitize_str(data.get("id") or f"listing-{int(datetime.now().timestamp() * 1000)}")
    busns_name           = sanitize_str(data.get("busnsName") or name)
    owner                = sanitize_str(data.get("owner") or data.get("businessOwnerName") or "Shop Owner")
    business_owner_name  = sanitize_str(data.get("businessOwnerName") or owner)
    raw_pw               = sanitize_str(data.get("ownerPassword") or "")
    owner_password       = hash_password(raw_pw) if raw_pw else hash_password("Owner@123")
    area                 = sanitize_str(data.get("area") or data.get("businessCityInput") or "Ahmedabad")
    busns_address        = sanitize_str(data.get("busnsAddress") or data.get("about") or "")
    business_city_input  = sanitize_str(data.get("businessCityInput") or area)
    state                = sanitize_str(data.get("state") or data.get("businessStateInput") or "Gujarat")
    business_state_input = sanitize_str(data.get("businessStateInput") or state)
    category             = sanitize_str(data.get("category") or "general")
    category_name        = sanitize_str(data.get("categoryName") or "General")
    distance             = sanitize_str(data.get("distance") or "Local")
    tag                  = sanitize_str(data.get("tag") or f"{category_name} special")
    price                = sanitize_str(data.get("price") or data.get("businessPriceTag") or "Contact for price")
    rating               = float(data.get("rating") or 4.6)
    reviews              = sanitize_str(str(data.get("reviews") or "12 reviews"))
    open_status          = sanitize_str(data.get("open") or "Open now")
    about                = sanitize_str(data.get("about") or busns_address, max_len=2000)
    action               = sanitize_str(data.get("action") or "Contact Shop")
    profile_image        = data.get("profileImage")
    image                = data.get("image") or profile_image
    site_join_date       = sanitize_str(data.get("siteJoinDate") or datetime.now().strftime("%d %b %Y"))
    highlights           = json.dumps(data.get("highlights") or ["Verified local business", "Fast response"])
    products             = json.dumps(data.get("products") or [])
    services             = json.dumps(data.get("services") or [])
    menu                 = json.dumps(data.get("menu") or [])
    slots                = json.dumps(data.get("slots") or [])
    selected_categories  = json.dumps(data.get("selectedCategories") or [category_name])
    created_at           = datetime.now().isoformat()

    conn   = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT id FROM listings WHERE id = ?", (listing_id,))
    existing = cursor.fetchone()

    if existing:
        cursor.execute("""
        UPDATE listings SET
            name=?, busns_name=?, owner=?, business_owner_name=?,
            phone=?, business_mo_number=?, owner_password=?, area=?,
            busns_address=?, business_city_input=?, state=?, business_state_input=?, category=?, category_name=?,
            distance=?, tag=?, price=?, rating=?, reviews=?,
            open_status=?, about=?, action=?, profile_image=?, image=?,
            site_join_date=?, highlights=?, products=?, services=?, menu=?,
            slots=?, selected_categories=?
        WHERE id=?
        """, (
            name, busns_name, owner, business_owner_name,
            phone, phone, owner_password, area,
            busns_address, business_city_input, state, business_state_input, category, category_name,
            distance, tag, price, rating, reviews,
            open_status, about, action, profile_image, image,
            site_join_date, highlights, products, services, menu,
            slots, selected_categories, listing_id
        ))
    else:
        cursor.execute("""
        INSERT INTO listings (
            id, name, busns_name, owner, business_owner_name, phone, business_mo_number,
            owner_password, area, busns_address, business_city_input, state, business_state_input, category, category_name,
            distance, tag, price, rating, reviews, open_status, about, action, profile_image,
            image, site_join_date, highlights, products, services, menu, slots, selected_categories, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            listing_id, name, busns_name, owner, business_owner_name, phone, phone,
            owner_password, area, busns_address, business_city_input, state, business_state_input, category, category_name,
            distance, tag, price, rating, reviews, open_status, about, action, profile_image,
            image, site_join_date, highlights, products, services, menu, slots, selected_categories, created_at
        ))

    # Ensure owner user record exists
    cursor.execute("SELECT id FROM users WHERE phone = ?", (phone,))
    if not cursor.fetchone():
        cursor.execute(
            "INSERT INTO users (id, phone, name, password, role, badge, status, joined_on, characteristics, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (
                f"owner-{phone}", phone, owner, owner_password,
                "Business Owner", "Verified owner", "Active",
                site_join_date, json.dumps(["Business Owner", "Verified listing"]), created_at
            )
        )

    conn.commit()
    backup_database()
    cursor.execute("SELECT * FROM listings WHERE id = ?", (listing_id,))
    row = cursor.fetchone()
    conn.close()
    return jsonify(format_listing_row(row)), 201


@app.route("/api/listings/<listing_id>", methods=["PUT"])
@token_required
def update_listing(listing_id):
    data   = request.get_json() or {}
    caller = g.current_user

    conn   = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM listings WHERE id = ?", (listing_id,))
    existing = cursor.fetchone()
    if not existing:
        conn.close()
        return jsonify({"error": "Listing not found"}), 404

    # Only admin or the shop owner of this listing may update it
    if caller.get("role") not in ("admin", "shopOwner") or (
        caller.get("role") == "shopOwner" and caller.get("listingId") != listing_id
    ):
        conn.close()
        return jsonify({"error": "Permission denied"}), 403

    current = format_listing_row(existing)

    name                = sanitize_str(data.get("name") or current.get("name"), 200)
    busns_name          = sanitize_str(data.get("busnsName") or name)
    owner               = sanitize_str(data.get("owner") or current.get("owner"))
    business_owner_name = sanitize_str(data.get("businessOwnerName") or owner)
    phone               = normalize_phone(data.get("phone") or current.get("phone"))
    area                = sanitize_str(data.get("address") or data.get("area") or current.get("area"))
    busns_address       = sanitize_str(data.get("address") or data.get("busnsAddress") or current.get("busnsAddress"))
    business_city_input = sanitize_str(data.get("businessCityInput") or current.get("businessCityInput") or area)
    state                = sanitize_str(data.get("state") or data.get("businessStateInput") or current.get("state") or "")
    business_state_input = state
    about               = sanitize_str(data.get("about") if "about" in data else current.get("about"), 2000)
    profile_image       = data.get("image") or data.get("profileImage") or current.get("profileImage")
    products            = json.dumps(data.get("products") if "products" in data else current.get("products", []))
    services            = json.dumps(data.get("services") if "services" in data else current.get("services", []))
    menu                = json.dumps(data.get("menu") if "menu" in data else current.get("menu", []))
    slots               = json.dumps(data.get("slots") if "slots" in data else current.get("slots", []))
    highlights          = json.dumps(data.get("highlights") if "highlights" in data else current.get("highlights", []))
    category            = sanitize_str(data.get("category") or current.get("category"))
    category_name       = sanitize_str(data.get("categoryName") or current.get("categoryName"))

    # Only update password if a new one was explicitly provided
    raw_pw = sanitize_str(data.get("ownerPassword") or "", 200)
    if raw_pw:
        owner_password = hash_password(raw_pw)
    else:
        owner_password = existing["owner_password"]

    cursor.execute("""
    UPDATE listings SET
        name=?, busns_name=?, owner=?, business_owner_name=?,
        phone=?, business_mo_number=?, owner_password=?, area=?,
        busns_address=?, business_city_input=?, state=?, business_state_input=?, category=?, category_name=?,
        about=?, profile_image=?, image=?,
        highlights=?, products=?, services=?, menu=?, slots=?
    WHERE id=?
    """, (
        name, busns_name, owner, business_owner_name,
        phone, phone, owner_password, area,
        busns_address, business_city_input, state, business_state_input, category, category_name,
        about, profile_image, profile_image,
        highlights, products, services, menu, slots,
        listing_id
    ))

    # Keep users table in sync for this shop owner
    cursor.execute("SELECT id FROM users WHERE phone = ?", (phone,))
    existing_user = cursor.fetchone()
    if existing_user:
        cursor.execute("UPDATE users SET name = ?, password = ? WHERE phone = ?", (owner, owner_password, phone))
    else:
        cursor.execute(
            "INSERT INTO users (id, phone, name, password, role, badge, status, joined_on, characteristics, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (f"owner-{phone}", phone, owner, owner_password, "Business Owner", "Verified owner", "Active", datetime.now().strftime("%d %b %Y"), json.dumps(["Business Owner", "Verified listing"]), datetime.now().isoformat())
        )

    conn.commit()
    backup_database()
    cursor.execute("SELECT * FROM listings WHERE id = ?", (listing_id,))
    row = cursor.fetchone()
    conn.close()
    return jsonify(format_listing_row(row))


@app.route("/api/listings/<listing_id>", methods=["DELETE"])
@admin_required
def delete_listing(listing_id):
    conn   = get_db()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM listings WHERE id = ?", (listing_id,))
    cursor.execute("DELETE FROM liked_shops WHERE shop_id = ?", (listing_id,))
    conn.commit()
    backup_database()
    conn.close()
    return jsonify({"success": True, "message": "Listing deleted successfully"})

# ---------------------------------------------------------------------------
# Users (admin only for listing/deleting)
# ---------------------------------------------------------------------------

@app.route("/api/users", methods=["GET"])
@admin_required
def get_users():
    page     = max(1, int(request.args.get("page", 1) or 1))
    per_page = min(200, int(request.args.get("per_page", 100) or 100))
    offset   = (page - 1) * per_page

    conn   = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT COUNT(*) FROM users")
    total = cursor.fetchone()[0]
    if request.args.get("page") or request.args.get("per_page") or request.args.get("paged"):
        cursor.execute("SELECT * FROM users ORDER BY created_at DESC LIMIT ? OFFSET ?", (per_page, offset))
        users = [format_user_row(r) for r in cursor.fetchall()]
        conn.close()
        return jsonify({
            "users": users,
            "total": total,
            "page": page,
            "per_page": per_page,
            "pages": (total + per_page - 1) // per_page,
        })

    cursor.execute("SELECT * FROM users ORDER BY created_at DESC")
    users = [format_user_row(r) for r in cursor.fetchall()]
    conn.close()
    return jsonify(users)


@app.route("/api/users/<user_id_or_phone>", methods=["DELETE"])
@admin_required
def delete_user(user_id_or_phone):
    phone  = normalize_phone(user_id_or_phone)
    conn   = get_db()
    cursor = conn.cursor()
    if phone:
        cursor.execute("DELETE FROM users WHERE phone = ? OR id = ?", (phone, user_id_or_phone))
    else:
        cursor.execute("DELETE FROM users WHERE id = ?", (user_id_or_phone,))
    conn.commit()
    backup_database()
    conn.close()
    return jsonify({"success": True, "message": "User deleted successfully"})

# ---------------------------------------------------------------------------
# Orders
# ---------------------------------------------------------------------------

@app.route("/api/orders", methods=["GET"])
def get_orders():
    shop_id      = request.args.get("shopId")
    include_test = request.args.get("includeTest", "false").lower() in ("true", "1")
    page         = max(1, int(request.args.get("page", 1) or 1))
    per_page     = min(200, int(request.args.get("per_page", 100) or 100))
    offset       = (page - 1) * per_page

    conn   = get_db()
    cursor = conn.cursor()

    # When shop_id is provided (vendor dashboard), strictly hide test orders unless includeTest=true
    where_clause = ""
    params = []
    if shop_id:
        if include_test:
            where_clause = "WHERE shop_id = ?"
            params.append(shop_id)
        else:
            where_clause = "WHERE shop_id = ? AND (is_test = 0 OR is_test IS NULL)"
            params.append(shop_id)

    cursor.execute(f"SELECT COUNT(*) FROM orders {where_clause}", tuple(params))
    total = cursor.fetchone()[0]

    if request.args.get("page") or request.args.get("per_page") or request.args.get("paged"):
        cursor.execute(
            f"SELECT * FROM orders {where_clause} ORDER BY created_at DESC LIMIT ? OFFSET ?",
            tuple(params + [per_page, offset])
        )
        orders = [format_order_row(r) for r in cursor.fetchall()]
        conn.close()
        return jsonify({
            "orders": orders,
            "total": total,
            "page": page,
            "per_page": per_page,
            "pages": (total + per_page - 1) // per_page,
        })

    cursor.execute(f"SELECT * FROM orders {where_clause} ORDER BY created_at DESC", tuple(params))
    orders = [format_order_row(r) for r in cursor.fetchall()]
    conn.close()
    return jsonify(orders)


@app.route("/api/orders", methods=["POST"])
@limiter.limit("20 per minute")
def place_order():
    data         = request.get_json() or {}
    shop_id      = sanitize_str(data.get("shopId") or "")
    product_name = sanitize_str(data.get("productName") or "")

    if not shop_id or not product_name:
        return jsonify({"error": "Shop and product are required"}), 400

    customer_phone = normalize_phone(data.get("customerPhone"))
    if not customer_phone or len(customer_phone) != 10:
        return jsonify({"error": "A valid 10-digit mobile number is required"}), 400

    otp = sanitize_str(data.get("otp") or "", max_len=10)
    auth_header = request.headers.get("Authorization")

    is_authenticated = False
    if auth_header and auth_header.startswith("Bearer "):
        token = auth_header.split(" ", 1)[1].strip()
        payload = decode_token(token)
        if payload and (normalize_phone(payload.get("phone")) == customer_phone or payload.get("role") in ("Admin", "admin")):
            is_authenticated = True

    # Anti-fake guard: Require OTP verification for unauthenticated customer orders to prevent unauthentic data insert
    if not is_authenticated:
        if otp:
            ok, msg = verify_otp_code(customer_phone, otp, purpose="order")
            if not ok:
                return jsonify({"error": msg}), 400
            consume_phone_verification(customer_phone, purpose="order")
        else:
            if not is_phone_verified(customer_phone, purpose="order"):
                return jsonify({"error": "Mobile number must be verified with OTP before placing an order."}), 400
            consume_phone_verification(customer_phone, purpose="order")

    is_test = 1 if (
        data.get("isTest") or
        data.get("is_test") or
        customer_phone in ("9876543219", "9876543210")
    ) else 0

    order_id         = sanitize_str(data.get("id") or f"order-{int(datetime.now().timestamp() * 1000)}")
    shop_name        = sanitize_str(data.get("shopName") or "")
    price            = sanitize_str(data.get("price") or "Ask for price")
    quantity         = max(1, int(data.get("quantity") or 1))
    selected_options = json.dumps(data.get("selectedOptions") or {})
    total_amount     = float(data.get("totalAmount") or 0)
    delivery_address = sanitize_str(data.get("deliveryAddress") or "", 500)
    customer_name    = sanitize_str(data.get("customerName") or "")
    customer_phone   = normalize_phone(data.get("customerPhone"))
    source           = sanitize_str(data.get("source") or "Customer listing")
    status           = sanitize_str(data.get("status") or "pending")
    cancel_reason    = sanitize_str(data.get("cancelReason") or "")
    created_at       = datetime.now().isoformat()

    conn   = get_db()
    cursor = conn.cursor()
    cursor.execute("""
    INSERT INTO orders (
        id, shop_id, shop_name, product_name, price, quantity,
        selected_options, total_amount, delivery_address,
        customer_name, customer_phone, source, status, is_test, cancel_reason, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        order_id, shop_id, shop_name, product_name, price, quantity,
        selected_options, total_amount, delivery_address,
        customer_name, customer_phone, source, status, is_test, cancel_reason, created_at
    ))
    conn.commit()
    cursor.execute("SELECT * FROM orders WHERE id = ?", (order_id,))
    row = cursor.fetchone()
    conn.close()
    res_data = format_order_row(row)
    if not is_authenticated:
        fresh_token = create_token({
            "id": f"customer-{customer_phone}",
            "phone": customer_phone,
            "name": customer_name,
            "role": "Customer"
        })
        res_data["token"] = fresh_token
    return jsonify(res_data), 201


@app.route("/api/orders/<order_id>/status", methods=["PUT"])
def update_order_status(order_id):
    data   = request.get_json() or {}
    status = sanitize_str(data.get("status") or "done")
    cancel_reason = sanitize_str(data.get("cancelReason") or data.get("reason") or "", 300)

    conn   = get_db()
    cursor = conn.cursor()
    if status == "cancelled" and cancel_reason:
        cursor.execute("UPDATE orders SET status = ?, cancel_reason = ? WHERE id = ?", (status, cancel_reason, order_id))
    else:
        cursor.execute("UPDATE orders SET status = ? WHERE id = ?", (status, order_id))
    conn.commit()
    cursor.execute("SELECT * FROM orders WHERE id = ?", (order_id,))
    row = cursor.fetchone()
    conn.close()
    if not row:
        return jsonify({"error": "Order not found"}), 404
    return jsonify(format_order_row(row))


@app.route("/api/orders/<order_id>/cancel", methods=["POST", "PUT"])
def cancel_order(order_id):
    data = request.get_json() or {}
    cancel_reason = sanitize_str(data.get("reason") or data.get("cancelReason") or "Cancelled by user", 300)

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("UPDATE orders SET status = 'cancelled', cancel_reason = ? WHERE id = ?", (cancel_reason, order_id))
    conn.commit()
    cursor.execute("SELECT * FROM orders WHERE id = ?", (order_id,))
    row = cursor.fetchone()
    conn.close()
    if not row:
        return jsonify({"error": "Order not found"}), 404
    return jsonify(format_order_row(row))


@app.route("/api/orders/<order_id>", methods=["DELETE"])
def delete_order(order_id):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM orders WHERE id = ?", (order_id,))
    conn.commit()
    conn.close()
    return jsonify({"success": True, "message": "Order deleted"})

# ---------------------------------------------------------------------------
# Liked Shops
# ---------------------------------------------------------------------------

@app.route("/api/likes/<phone>", methods=["GET"])
def get_user_likes(phone):
    norm_phone = normalize_phone(phone)
    conn   = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT shop_id FROM liked_shops WHERE user_phone = ?", (norm_phone,))
    shop_ids = [r["shop_id"] for r in cursor.fetchall()]
    conn.close()
    return jsonify(shop_ids)


@app.route("/api/likes", methods=["POST"])
def toggle_like():
    data    = request.get_json() or {}
    phone   = normalize_phone(data.get("phone"))
    shop_id = sanitize_str(data.get("shopId") or "")

    if not phone or not shop_id:
        return jsonify({"error": "User phone and shopId are required"}), 400

    conn   = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT id FROM liked_shops WHERE user_phone = ? AND shop_id = ?", (phone, shop_id))
    existing = cursor.fetchone()

    if existing:
        cursor.execute("DELETE FROM liked_shops WHERE user_phone = ? AND shop_id = ?", (phone, shop_id))
        is_liked = False
    else:
        cursor.execute(
            "INSERT INTO liked_shops (user_phone, shop_id, created_at) VALUES (?, ?, ?)",
            (phone, shop_id, datetime.now().isoformat())
        )
        is_liked = True

    conn.commit()
    cursor.execute("SELECT shop_id FROM liked_shops WHERE user_phone = ?", (phone,))
    shop_ids = [r["shop_id"] for r in cursor.fetchall()]
    conn.close()
    return jsonify({"liked": is_liked, "likedShopIds": shop_ids})

# ---------------------------------------------------------------------------
# Free Listing Requests
# ---------------------------------------------------------------------------

@app.route("/api/free-listing", methods=["GET"])
@admin_required
def get_free_listings():
    conn   = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM free_listing_requests ORDER BY created_at DESC")
    requests_list = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return jsonify(requests_list)


@app.route("/api/free-listing", methods=["POST"])
@limiter.limit("15 per minute")
def submit_free_listing():
    data    = request.get_json() or {}
    phone   = normalize_phone(data.get("phone"))

    business_name = sanitize_str(data.get("businessName") or data.get("business_name") or "", 150)
    owner_name    = sanitize_str(data.get("ownerName") or data.get("owner_name") or "", 100)
    category      = sanitize_str(data.get("category") or "", 100)
    area          = sanitize_str(data.get("area") or "", 150)
    raw_message   = sanitize_str(data.get("message") or "", 1000)

    # Compose structured message for admin view
    details = []
    if business_name:
        details.append(f"Business: {business_name}")
    if owner_name:
        details.append(f"Owner: {owner_name}")
    if category:
        details.append(f"Category: {category}")
    if area:
        details.append(f"Area: {area}")
    if raw_message and not raw_message.startswith("User requested a free business listing"):
        details.append(f"Notes: {raw_message}")
    elif not details:
        details.append(raw_message or "User requested a free business listing.")

    message = " | ".join(details)

    if not phone or len(phone) != 10:
        return jsonify({"error": "Valid 10-digit phone number is required"}), 400

    otp = sanitize_str(data.get("otp") or "", max_len=10)

    # Prevent fake submissions: Require valid OTP verification
    if otp:
        ok, msg = verify_otp_code(phone, otp, purpose="listing")
        if not ok:
            return jsonify({"error": msg}), 400
    else:
        if not is_phone_verified(phone, purpose="listing"):
            return jsonify({"error": "Mobile number must be verified with OTP before submitting a business listing."}), 400

    consume_phone_verification(phone, purpose="listing")

    req_id     = f"free-listing-{phone}-{int(datetime.now().timestamp())}"
    joined_on  = datetime.now().strftime("%d %b %Y")
    created_at = datetime.now().isoformat()

    conn   = get_db()
    cursor = conn.cursor()
    cursor.execute(
        "INSERT INTO free_listing_requests (id, phone, message, status, joined_on, created_at) VALUES (?, ?, ?, ?, ?, ?)",
        (req_id, f"+91 {phone}", message, "New", joined_on, created_at)
    )

    cursor.execute("SELECT id FROM users WHERE phone = ?", (phone,))
    if not cursor.fetchone():
        display_name = business_name if business_name else f"Listing Request {phone[-4:]}"
        if owner_name and business_name:
            display_name = f"{business_name} ({owner_name})"

        user_characteristics = ["Free listing applicant"]
        if category:
            user_characteristics.append(category)
        if area:
            user_characteristics.append(area)

        cursor.execute(
            "INSERT INTO users (id, phone, name, password, role, badge, status, joined_on, characteristics, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (
                f"free-listing-user-{phone}", phone,
                display_name,
                hash_password("User@123"),
                "Customer", "Listing applicant", "Active",
                joined_on, json.dumps(user_characteristics), created_at
            )
        )

    conn.commit()
    backup_database()
    conn.close()
    logger.info("Free listing request: %s - %s", phone, business_name or 'N/A')
    return jsonify({"success": True, "id": req_id, "message": "Request submitted successfully"}), 201


@app.route("/api/free-listing/<req_id>", methods=["DELETE"])
@admin_required
def delete_free_listing(req_id):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM free_listing_requests WHERE id = ?", (req_id,))
    conn.commit()
    backup_database()
    conn.close()
    return jsonify({"success": True, "message": "Listing request deleted successfully"})


@app.route("/api/free-listing/<req_id>/status", methods=["PUT"])
@admin_required
def update_free_listing_status(req_id):
    data = request.get_json() or {}
    status = sanitize_str(data.get("status") or "Approved", 50)
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("UPDATE free_listing_requests SET status = ? WHERE id = ?", (status, req_id))
    conn.commit()
    backup_database()
    conn.close()
    return jsonify({"success": True, "message": f"Status updated to {status}"})

# ---------------------------------------------------------------------------
# Admin Stats endpoint
# ---------------------------------------------------------------------------

@app.route("/api/admin/stats", methods=["GET"])
@admin_required
def get_admin_stats():
    conn   = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT COUNT(*) FROM users")
    users_count = cursor.fetchone()[0]
    cursor.execute("SELECT COUNT(*) FROM listings")
    listings_count = cursor.fetchone()[0]
    cursor.execute("SELECT COUNT(*) FROM orders")
    orders_count = cursor.fetchone()[0]
    cursor.execute("SELECT COUNT(*) FROM free_listing_requests WHERE status = 'New'")
    pending_requests = cursor.fetchone()[0]
    conn.close()
    return jsonify({
        "users": users_count,
        "listings": listings_count,
        "orders": orders_count,
        "pendingRequests": pending_requests,
    })

# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    port  = int(os.environ.get("PORT", 5000))
    debug = os.environ.get("DEBUG", "False").lower() == "true"
    logger.info("VyaparHub Python Flask Server starting on http://127.0.0.1:%d", port)
    app.run(host="127.0.0.1", port=port, debug=debug)
