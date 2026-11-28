import sqlite3

import json

import os

from datetime import datetime, timedelta

from werkzeug.security import generate_password_hash, check_password_hash



DB_PATH = os.path.join(os.path.dirname(__file__), "vyaparhub.db")



# ---------------------------------------------------------------------------

# Connection helpers

# ---------------------------------------------------------------------------



def get_db():

    conn = sqlite3.connect(DB_PATH, timeout=30.0, check_same_thread=False)

    conn.row_factory = sqlite3.Row

    # WAL mode: allows concurrent reads while a write is in progress.

    # Critical for handling 2000 simultaneous users on SQLite.

    conn.execute("PRAGMA journal_mode=WAL")

    conn.execute("PRAGMA synchronous=FULL")

    conn.execute("PRAGMA wal_autocheckpoint=100")

    conn.execute("PRAGMA cache_size=-16000")   # 16 MB page cache

    conn.execute("PRAGMA foreign_keys=ON")

    conn.execute("PRAGMA busy_timeout=30000")

    return conn



# ---------------------------------------------------------------------------

# Password helpers (bcrypt-style via werkzeug)

# ---------------------------------------------------------------------------



def hash_password(plain_text: str) -> str:

    """Return a secure bcrypt hash of the plain-text password."""

    return generate_password_hash(plain_text, method="pbkdf2:sha256", salt_length=16)



def verify_password(plain_text: str, hashed: str) -> bool:

    """Return True if plain_text matches the stored hash."""

    if not plain_text or not hashed:

        return False

    # Support legacy plain-text passwords stored before hashing was added

    if not hashed.startswith("pbkdf2:"):

        return plain_text == hashed

    return check_password_hash(hashed, plain_text)



# ---------------------------------------------------------------------------

# Schema creation

# ---------------------------------------------------------------------------



def check_and_restore_backup():

    """If vyaparhub.db is missing or empty, restore from vyaparhub_backup.db automatically."""

    backup_path = os.path.join(os.path.dirname(__file__), "vyaparhub_backup.db")

    if (not os.path.exists(DB_PATH) or os.path.getsize(DB_PATH) == 0) and os.path.exists(backup_path) and os.path.getsize(backup_path) > 0:

        import shutil

        try:

            shutil.copyfile(backup_path, DB_PATH)

            print("Successfully restored database from backup.")

        except Exception as e:

            print(f"Failed to restore DB backup: {e}")



def init_db():

    check_and_restore_backup()

    conn = get_db()

    cursor = conn.cursor()



    # 1. Categories

    cursor.execute("""

    CREATE TABLE IF NOT EXISTS categories (

        id TEXT PRIMARY KEY,

        name TEXT NOT NULL,

        slug TEXT UNIQUE NOT NULL,

        image TEXT,

        image_preview TEXT,

        created_at TEXT

    )

    """)



    # 2. Listings

    cursor.execute("""

    CREATE TABLE IF NOT EXISTS listings (

        id TEXT PRIMARY KEY,

        name TEXT NOT NULL,

        busns_name TEXT,

        owner TEXT,

        business_owner_name TEXT,

        phone TEXT,

        business_mo_number TEXT,

        owner_password TEXT,

        area TEXT,

        busns_address TEXT,

        business_city_input TEXT,
        state TEXT,
        business_state_input TEXT,

        category TEXT,

        category_name TEXT,

        distance TEXT,

        tag TEXT,

        price TEXT,

        rating REAL DEFAULT 4.5,

        reviews TEXT DEFAULT '12 reviews',

        open_status TEXT DEFAULT 'Open now',

        about TEXT,

        action TEXT DEFAULT 'Contact Shop',

        profile_image TEXT,

        image TEXT,

        site_join_date TEXT,

        highlights TEXT,

        products TEXT,

        services TEXT,

        menu TEXT,

        slots TEXT,

        selected_categories TEXT,

        created_at TEXT

    )

    """)



    # 3. Users

    cursor.execute("""

    CREATE TABLE IF NOT EXISTS users (

        id TEXT PRIMARY KEY,

        phone TEXT UNIQUE NOT NULL,

        name TEXT NOT NULL,

        password TEXT,

        role TEXT DEFAULT 'Customer',

        badge TEXT DEFAULT 'Verified customer',

        status TEXT DEFAULT 'Active',

        joined_on TEXT,

        characteristics TEXT,

        created_at TEXT

    )

    """)



    # 4. Orders

    cursor.execute("""

    CREATE TABLE IF NOT EXISTS orders (

        id TEXT PRIMARY KEY,

        shop_id TEXT NOT NULL,

        shop_name TEXT,

        product_name TEXT NOT NULL,

        price TEXT,

        quantity INTEGER DEFAULT 1,

        selected_options TEXT,

        total_amount REAL DEFAULT 0,

        delivery_address TEXT,

        customer_name TEXT,

        customer_phone TEXT,

        source TEXT DEFAULT 'Customer listing',

        status TEXT DEFAULT 'pending',

        is_test INTEGER DEFAULT 0,

        cancel_reason TEXT,

        created_at TEXT

    )

    """)

    try:
        cursor.execute("ALTER TABLE orders ADD COLUMN is_test INTEGER DEFAULT 0")
    except Exception:
        pass

    try:
        cursor.execute("ALTER TABLE orders ADD COLUMN cancel_reason TEXT")
    except Exception:
        pass



    # 5. Liked Shops

    cursor.execute("""

    CREATE TABLE IF NOT EXISTS liked_shops (

        id INTEGER PRIMARY KEY AUTOINCREMENT,

        user_phone TEXT NOT NULL,

        shop_id TEXT NOT NULL,

        created_at TEXT,

        UNIQUE(user_phone, shop_id)

    )

    """)



    # 6. Free listing requests

    cursor.execute("""

    CREATE TABLE IF NOT EXISTS free_listing_requests (

        id TEXT PRIMARY KEY,

        phone TEXT NOT NULL,

        message TEXT,

        status TEXT DEFAULT 'New',

        joined_on TEXT,

        created_at TEXT

    )

    """)



    # Indexes for performance at 2000+ users

    # 7. OTP Verifications (blocks fake registrations and fake listings)
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS otp_verifications (
        phone TEXT NOT NULL,
        purpose TEXT NOT NULL DEFAULT 'general',
        otp TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        verified INTEGER DEFAULT 0,
        created_at TEXT NOT NULL,
        PRIMARY KEY (phone, purpose)
    )
    """)

    cursor.execute("CREATE INDEX IF NOT EXISTS idx_listings_category ON listings(category)")

    cursor.execute("CREATE INDEX IF NOT EXISTS idx_orders_shop_id ON orders(shop_id)")

    cursor.execute("CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at)")

    cursor.execute("CREATE INDEX IF NOT EXISTS idx_liked_shops_phone ON liked_shops(user_phone)")

    cursor.execute("CREATE INDEX IF NOT EXISTS idx_users_phone ON users(phone)")
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_otp_phone_purpose ON otp_verifications(phone, purpose)")



    conn.commit()

    conn.close()



    seed_default_data()

    sync_shop_owners_to_users()

    upgrade_legacy_passwords()

    backup_database()



def sync_shop_owners_to_users():

    """Ensure every shop owner from listings is registered as a user."""

    conn = get_db()

    cursor = conn.cursor()

    try:

        cursor.execute("SELECT id, name, owner, business_owner_name, phone, business_mo_number, owner_password, site_join_date, created_at FROM listings")

        listings = cursor.fetchall()

        for item in listings:

            phone = item["phone"] or item["business_mo_number"]

            if not phone:

                continue

            name = item["owner"] or item["business_owner_name"] or item["name"] or "Shop Owner"

            password = item["owner_password"] or hash_password("Owner@123")

            site_join_date = item["site_join_date"] or datetime.now().strftime("%d %b %Y")

            created_at = item["created_at"] or datetime.now().isoformat()

            characteristics = json.dumps(["Business Owner", "Verified Merchant", item["name"]])



            # Check if user already exists with this phone

            cursor.execute("SELECT id FROM users WHERE phone = ?", (phone,))

            existing = cursor.fetchone()

            if not existing:

                cursor.execute(

                    """

                    INSERT INTO users (id, phone, name, password, role, badge, status, joined_on, characteristics, created_at)

                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)

                    """,

                    (

                        f"owner-{phone}", phone, name, password,

                        "Business Owner", "Verified owner", "Active",

                        site_join_date, characteristics, created_at

                    )

                )

        conn.commit()

    except Exception as e:

        print(f"Error syncing shop owners to users: {e}")

    finally:

        conn.close()



def backup_database():

    """Create a persistent snapshot backup of vyaparhub.db using SQLite native backup API."""

    try:

        source = get_db()

        backup_path = os.path.join(os.path.dirname(__file__), "vyaparhub_backup.db")

        dest = sqlite3.connect(backup_path)

        with dest:

            source.backup(dest, pages=100)

        dest.close()

        source.close()

    except Exception as e:

        print(f"Backup warning: {e}")



def upgrade_legacy_passwords():

    """Migrate any plaintext passwords in existing DB to secure hashes."""

    conn = get_db()

    cursor = conn.cursor()

    try:

        cursor.execute("SELECT id, owner_password FROM listings WHERE owner_password IS NOT NULL AND owner_password != ''")

        for row in cursor.fetchall():

            pw = row["owner_password"]

            if pw and not pw.startswith("pbkdf2:"):

                cursor.execute("UPDATE listings SET owner_password = ? WHERE id = ?", (hash_password(pw), row["id"]))



        cursor.execute("SELECT id, password FROM users WHERE password IS NOT NULL AND password != ''")

        for row in cursor.fetchall():

            pw = row["password"]

            if pw and not pw.startswith("pbkdf2:"):

                cursor.execute("UPDATE users SET password = ? WHERE id = ?", (hash_password(pw), row["id"]))

        conn.commit()

    except Exception:

        pass

    finally:

        conn.close()



# ---------------------------------------------------------------------------

# Row formatters

# ---------------------------------------------------------------------------



def parse_json_safely(value, fallback=None):

    if value is None:

        return fallback if fallback is not None else []

    if isinstance(value, (list, dict)):

        return value

    try:

        return json.loads(value)

    except Exception:

        return fallback if fallback is not None else []





def format_listing_row(row):

    d = dict(row)

    d["highlights"] = parse_json_safely(d.get("highlights"), [])

    d["products"] = parse_json_safely(d.get("products"), [])

    d["services"] = parse_json_safely(d.get("services"), [])

    d["menu"] = parse_json_safely(d.get("menu"), [])

    d["slots"] = parse_json_safely(d.get("slots"), [])

    d["selectedCategories"] = parse_json_safely(d.get("selected_categories"), [])

    d["profileImage"] = d.get("profile_image")

    d["busnsName"] = d.get("busns_name")

    d["businessOwnerName"] = d.get("business_owner_name")

    d["businessMoNumber"] = d.get("business_mo_number")

    d["businessCityInput"] = d.get("business_city_input")
    d["state"] = d.get("state") or d.get("business_state_input") or ""
    d["businessStateInput"] = d.get("business_state_input") or d.get("state") or ""

    d["busnsAddress"] = d.get("busns_address")

    d["categoryName"] = d.get("category_name")

    d["siteJoinDate"] = d.get("site_join_date")

    d["open"] = d.get("open_status")

    # Never expose the hashed password to the frontend

    d.pop("owner_password", None)

    d.pop("ownerPassword", None)

    return d





def format_category_row(row):

    d = dict(row)

    d["imagePreview"] = d.get("image_preview")

    return d





def format_user_row(row):

    d = dict(row)

    d["characteristics"] = parse_json_safely(

        d.get("characteristics"),

        ["Verified mobile", "Local buyer", "Can shortlist vendors"]

    )

    d["joinedOn"] = d.get("joined_on")

    # Never expose the password hash to the frontend

    d.pop("password", None)

    return d





def format_order_row(row):

    d = dict(row)

    d["shopId"] = d.get("shop_id")

    d["shopName"] = d.get("shop_name")

    d["productName"] = d.get("product_name")

    d["totalAmount"] = d.get("total_amount")

    d["deliveryAddress"] = d.get("delivery_address")

    d["customerName"] = d.get("customer_name")

    d["customerPhone"] = d.get("customer_phone")

    d["createdAt"] = d.get("created_at")

    d["selectedOptions"] = parse_json_safely(d.get("selected_options"), {})

    d["isTest"] = bool(d.get("is_test", 0))

    d["cancelReason"] = d.get("cancel_reason") or ""

    return d



# ---------------------------------------------------------------------------

# Seeder

# ---------------------------------------------------------------------------



def seed_default_data():

    conn = get_db()

    cursor = conn.cursor()



    cursor.execute("""
    CREATE TABLE IF NOT EXISTS system_metadata (
        key TEXT PRIMARY KEY,
        value TEXT
    )
    """)

    # 1. Categories (Only seed once on initial fresh installation!)
    cursor.execute("SELECT value FROM system_metadata WHERE key = 'categories_seeded'")
    seeded_cat = cursor.fetchone()
    if not seeded_cat:
        cursor.execute("SELECT COUNT(*) FROM categories")
        if cursor.fetchone()[0] == 0:
            default_categories = [
                ("fashion", "Fashion & Boutique", "fashion", "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=400&q=80", "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=400&q=80", datetime.now().isoformat()),
                ("food",    "Food & Dining",      "food",    "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=400&q=80", "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=400&q=80", datetime.now().isoformat()),
                ("salon",   "Salon & Spa",        "salon",   "https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=400&q=80", "https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=400&q=80", datetime.now().isoformat()),
                ("electronics", "Electronics & Tech", "electronics", "https://images.unsplash.com/photo-1588508065123-287b28e013da?auto=format&fit=crop&w=400&q=80", "https://images.unsplash.com/photo-1588508065123-287b28e013da?auto=format&fit=crop&w=400&q=80", datetime.now().isoformat()),
                ("services", "Home & Pro Services", "services", "https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=400&q=80", "https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=400&q=80", datetime.now().isoformat()),
                ("fitness",  "Fitness & Wellness",  "fitness",  "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=400&q=80", "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=400&q=80", datetime.now().isoformat()),
                ("healthcare", "Doctors & Healthcare", "healthcare", "https://images.unsplash.com/photo-1629909613654-28e377c37b09?auto=format&fit=crop&w=400&q=80", "https://images.unsplash.com/photo-1629909613654-28e377c37b09?auto=format&fit=crop&w=400&q=80", datetime.now().isoformat()),
            ]
            for cat in default_categories:
                cursor.execute("""
                INSERT OR IGNORE INTO categories (id, name, slug, image, image_preview, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """, cat)
        cursor.execute("INSERT OR REPLACE INTO system_metadata (key, value) VALUES ('categories_seeded', 'true')")
        conn.commit()



    # 2. Rich Commercial Listings (14 Businesses)

    cursor.execute("SELECT COUNT(*) FROM listings")

    if cursor.fetchone()[0] == 0:

        hashed = hash_password("Owner@123")

        sample_listings = [

            (

                "listing-1", "Shreeji Ethnic Studio", "Shreeji Ethnic Studio",

                "Rajesh Patel", "Rajesh Patel", "9825012345", "9825012345", hashed,

                "C.G. Road", "Shop 14, Heritage Square, C.G. Road, Ahmedabad", "Ahmedabad",

                "fashion", "Fashion & Boutique", "1.2 km", "Designer Kurti & Sarees", "Rs. 899 onwards",

                4.9, "182 reviews", "Open now",

                "Premium designer festive wear, handloom cotton kurtis, chaniya choli and bridal collections in the heart of Ahmedabad.",

                "Order Now", "https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80",

                "https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80", "15 Jan 2025",

                json.dumps(["Certified Pure Fabric", "In-house Alteration", "Custom Tailoring", "UPI / Card Accepted"]),

                json.dumps([

                    {"name": "Silk Embroidered Festive Kurti", "price": "Rs. 1,299", "meta": "Best Seller", "options": [{"name": "Size", "values": ["M", "L", "XL", "XXL"]}]},

                    {"name": "Designer Bandhani Dupatta Suit", "price": "Rs. 2,499", "meta": "Festive wear", "options": [{"name": "Size", "values": ["Free Size", "Stitched M", "Stitched L"]}]},

                    {"name": "Pure Handloom Daily Office Kurti", "price": "Rs. 799", "meta": "Pure cotton", "options": [{"name": "Size", "values": ["S", "M", "L", "XL"]}]}

                ]),

                json.dumps([]), json.dumps([]), json.dumps([]),

                json.dumps(["Fashion & Boutique"]), datetime.now().isoformat()

            ),

            (

                "listing-2", "Urban Vogue Men's Atelier", "Urban Vogue Men's Atelier",

                "Vikramaditya Singh", "Vikramaditya Singh", "9825022334", "9825022334", hashed,

                "Sindhu Bhavan", "3rd Floor, Palladium Mall, Sindhu Bhavan Road, Ahmedabad", "Ahmedabad",

                "fashion", "Fashion & Boutique", "2.1 km", "Bespoke Suits & Casuals", "Rs. 1,899 onwards",

                4.9, "145 reviews", "Open now",

                "Luxury menswear atelier specializing in Italian cut blazers, bespoke formal suits, bandhgalas, and pure linen shirts.",

                "Book Fitting", "https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=800&q=80",

                "https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=800&q=80", "10 Feb 2025",

                json.dumps(["Italian Imported Wool", "Custom Measurement Service", "Express 48hr Tailoring", "Complimentary Alterations"]),

                json.dumps([

                    {"name": "Italian Wool 2-Piece Classic Suit", "price": "Rs. 8,999", "meta": "Bespoke Cut", "options": [{"name": "Fit", "values": ["Slim Fit", "Classic Fit", "Tailored"]}]},

                    {"name": "Pure French Linen Casual Shirt", "price": "Rs. 1,899", "meta": "100% Linen", "options": [{"name": "Size", "values": ["38", "40", "42", "44"]}]},

                    {"name": "Handmade Full-Grain Leather Oxford Belt", "price": "Rs. 849", "meta": "Top Grain", "options": []}

                ]),

                json.dumps([]), json.dumps([]), json.dumps([]),

                json.dumps(["Fashion & Boutique"]), datetime.now().isoformat()

            ),

            (

                "listing-3", "SoleCraft Premium Sneaker Lounge", "SoleCraft Premium Sneaker Lounge",

                "Aman Khurana", "Aman Khurana", "9825033445", "9825033445", hashed,

                "Vastrapur", "Ground Floor, AlphaOne Mall Vicinity, Vastrapur, Ahmedabad", "Ahmedabad",

                "fashion", "Fashion & Boutique", "3.0 km", "Limited Kicks & Care", "Rs. 499 onwards",

                4.8, "240 reviews", "Open now",

                "Ahmedabad's prime sneaker community hub. 100% verified authentic streetwear sneakers, deep cleaning spa, and custom laces.",

                "Browse Kicks", "https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=800&q=80",

                "https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=800&q=80", "20 Jan 2025",

                json.dumps(["100% Authentic Guarantee", "Sneaker Deep Clean Spa", "Same-Day Delivery", "Sneakerhead Community Events"]),

                json.dumps([

                    {"name": "Air Retro Street Low Edition", "price": "Rs. 4,499", "meta": "Trending Kicks", "options": [{"name": "UK Size", "values": ["UK 7", "UK 8", "UK 9", "UK 10"]}]},

                    {"name": "Deep Foam Sneaker Cleaning & Shield Kit", "price": "Rs. 699", "meta": "Complete Care", "options": []},

                    {"name": "Reflective 3M Premium Flat Rope Laces", "price": "Rs. 299", "meta": "Accessories", "options": []}

                ]),

                json.dumps([]), json.dumps([]), json.dumps([]),

                json.dumps(["Fashion & Boutique"]), datetime.now().isoformat()

            ),

            (

                "listing-4", "The Urban Bean Specialty Cafe", "The Urban Bean Specialty Cafe",

                "Harshil Mehta", "Harshil Mehta", "9727099881", "9727099881", hashed,

                "Sindhu Bhavan", "Ground Floor, Time Square, Sindhu Bhavan Road, Ahmedabad", "Ahmedabad",

                "food", "Food & Dining", "1.5 km", "Artisan Coffee & Thin Crust Pizza", "Rs. 150 onwards",

                4.8, "310 reviews", "Open now",

                "A cozy aesthetic cafe serving pour-over single origin coffee, fresh thin-crust Neapolitan pizzas, sourdough sandwiches, and cheesecakes.",

                "Order Food", "https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=800&q=80",

                "https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=800&q=80", "10 Jan 2025",

                json.dumps(["Free High Speed Wi-Fi", "Outdoor Seating", "Live Brew Bar", "Pet Friendly", "Co-working friendly"]),

                json.dumps([

                    {"name": "Iced Spanish Latte", "price": "Rs. 220", "meta": "Specialty Roast", "options": [{"name": "Milk", "values": ["Regular", "Oat (+Rs. 40)", "Almond (+Rs. 40)"]}]},

                    {"name": "Four Cheese Sourdough Pizza", "price": "Rs. 380", "meta": "Fresh Dough", "options": [{"name": "Crust", "values": ["Thin Crust", "Cheese Burst (+Rs. 50)"]}]},

                    {"name": "Avocado & Tomato Bruschetta", "price": "Rs. 260", "meta": "Chef Special", "options": []}

                ]),

                json.dumps([]), json.dumps([]), json.dumps([]),

                json.dumps(["Food & Dining"]), datetime.now().isoformat()

            ),

            (

                "listing-5", "Royal Kathiyawadi Heritage Thali", "Royal Kathiyawadi Heritage Thali",

                "Jignesh Patel", "Jignesh Patel", "9825044556", "9825044556", hashed,

                "S.G. Highway", "Near Vaishnodevi Circle, S.G. Highway, Ahmedabad", "Ahmedabad",

                "food", "Food & Dining", "4.2 km", "Authentic Unlimited Thali", "Rs. 399 onwards",

                4.9, "520 reviews", "Open now",

                "Legendary authentic Kathiyawadi dining experience featuring Ringna no Olo, Bajra no Rotlo with white butter, Sev Tameta, and Churma Ladoo.",

                "Reserve Table", "https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=800&q=80",

                "https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=800&q=80", "01 Jan 2025",

                json.dumps(["Pure Desi Ghee", "Clay Pot Cooking", "Unlimited Royal Service", "AC Family Dining"]),

                json.dumps([

                    {"name": "Traditional Gujarati Daal & Steamed Jeera Rice", "price": "Rs. 190", "meta": "Desi Ghee Tadka", "options": [{"name": "Flavor", "values": ["Mild Sweet & Sour", "Kathiyawadi Spicy"]}]},

                    {"name": "Kathiyawadi Daal Dhokli Claypot Special", "price": "Rs. 210", "meta": "Slow Cooked in Clay Pot", "options": []},

                    {"name": "Unlimited Royal Kathiyawadi Thali", "price": "Rs. 399", "meta": "Full spread with Dal, Kadhi, Rotla", "options": []},

                    {"name": "Ringna No Olo & 2 Bajra Rotla", "price": "Rs. 220", "meta": "Winter special", "options": []},

                    {"name": "Fresh Kesar Shrikhand Pot", "price": "Rs. 140", "meta": "Dessert", "options": []}

                ]),

                json.dumps([]), json.dumps([]), json.dumps([]),

                json.dumps(["Food & Dining"]), datetime.now().isoformat()

            ),

            (

                "listing-6", "Bella Crust Woodfired Pizzeria", "Bella Crust Woodfired Pizzeria",

                "Marco Fernandes", "Marco Fernandes", "9825055667", "9825055667", hashed,

                "Bodakdev", "Judges Bungalow Rd, Bodakdev, Ahmedabad", "Ahmedabad",

                "food", "Food & Dining", "2.8 km", "Gourmet Woodfired Pies", "Rs. 350 onwards",

                4.7, "195 reviews", "Open now",

                "Handcrafted authentic Neapolitan style pizzas fermented for 48 hours and baked in a 450-degree oak woodfired oven.",

                "Order Pizza", "https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=800&q=80",

                "https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=800&q=80", "18 Feb 2025",

                json.dumps(["48-hr Fermented Dough", "Imported San Marzano Tomatoes", "Fresh Buffalo Mozzarella", "Takeaway & Delivery"]),

                json.dumps([

                    {"name": "Truffle Burrata Supreme Pizza", "price": "Rs. 480", "meta": "Chef Signature", "options": [{"name": "Size", "values": ["10 inch", "12 inch (+Rs. 100)"]}]},

                    {"name": "Woodfired Margherita Di Bufala", "price": "Rs. 360", "meta": "Classic Italian", "options": []},

                    {"name": "Classic Venetian Tiramisu Jar", "price": "Rs. 240", "meta": "Dessert", "options": []}

                ]),

                json.dumps([]), json.dumps([]), json.dumps([]),

                json.dumps(["Food & Dining"]), datetime.now().isoformat()

            ),

            (

                "listing-7", "Looks & Glow Unisex Salon & Academy", "Looks & Glow Unisex Salon & Academy",

                "Priya Sharma", "Priya Sharma", "9898011223", "9898011223", hashed,

                "Bodakdev", "Opp. Judges Bungalow Road, Bodakdev, Ahmedabad", "Ahmedabad",

                "salon", "Salon & Spa", "2.6 km", "Hair, Skin & Bridal Experts", "Rs. 299 onwards",

                4.9, "160 reviews", "Open now",

                "Premier unisex salon and academy offering international hair styling, Brazilian keratin treatments, hydra facials, and bridal makeovers.",

                "Book Appointment", "https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=800&q=80",

                "https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=800&q=80", "02 Feb 2025",

                json.dumps(["Certified Stylists", "Sterilized Tools", "L'Oreal & Dyson Tech", "Private VIP Bridal Suites"]),

                json.dumps([

                    {"name": "Men Haircut & Beard Grooming", "price": "Rs. 349", "meta": "35 min", "options": []},

                    {"name": "Advanced Keratin Hair Spa", "price": "Rs. 999", "meta": "50 min", "options": []},

                    {"name": "Hydra Glow Oxygen Facial", "price": "Rs. 1,799", "meta": "60 min", "options": []}

                ]),

                json.dumps([]), json.dumps([]), json.dumps([]),

                json.dumps(["Salon & Spa"]), datetime.now().isoformat()

            ),

            (

                "listing-8", "Aura Ayurvedic Wellness & Luxury Spa", "Aura Ayurvedic Wellness & Luxury Spa",

                "Dr. Ananya Trivedi", "Dr. Ananya Trivedi", "9825066778", "9825066778", hashed,

                "Prahladnagar", "Near Anandnagar Cross Roads, Prahladnagar, Ahmedabad", "Ahmedabad",

                "salon", "Salon & Spa", "3.2 km", "Authentic Kerala Ayurvedic Therapy", "Rs. 1,299 onwards",

                4.9, "215 reviews", "Open now",

                "Experience deep holistic rejuvenation. Certified Kerala Vaidyas providing therapeutic Abhyanga oil massages, Shirodhara, and detoxification herbal steam.",

                "Book Spa", "https://images.unsplash.com/photo-1544161515-4ab6ce6db874?auto=format&fit=crop&w=800&q=80",

                "https://images.unsplash.com/photo-1544161515-4ab6ce6db874?auto=format&fit=crop&w=800&q=80", "12 Jan 2025",

                json.dumps(["Pure Herbals from Kerala", "Qualified Ayurvedic Doctors", "Private Steam Showers", "Couple Spa Suites"]),

                json.dumps([

                    {"name": "60-min Deep Tissue Herbal Abhyanga", "price": "Rs. 1,599", "meta": "Rejuvenation", "options": []},

                    {"name": "Shirodhara Stress & Insomnia Relief", "price": "Rs. 1,899", "meta": "45 min", "options": []},

                    {"name": "Full Body Himalayan Salt Detox Scrub", "price": "Rs. 1,299", "meta": "Skin revival", "options": []}

                ]),

                json.dumps([]), json.dumps([]), json.dumps([]),

                json.dumps(["Salon & Spa"]), datetime.now().isoformat()

            ),

            (

                "listing-9", "iFixTech Certified Apple & Android Lab", "iFixTech Certified Apple & Android Lab",

                "Sameer Vora", "Sameer Vora", "9825077889", "9825077889", hashed,

                "Drive-In Road", "Shop 8, Sunset Arcade, Drive-In Road, Ahmedabad", "Ahmedabad",

                "electronics", "Electronics & Tech", "1.9 km", "Expert Micro-Soldering & Repairs", "Rs. 499 onwards",

                4.8, "340 reviews", "Open now",

                "Certified technicians for Apple iPhone, iPad, MacBook, and flagship Android devices. Same-day OLED screen replacement, battery health fixes, and motherboard logic repair.",

                "Repair Device", "https://images.unsplash.com/photo-1588508065123-287b28e013da?auto=format&fit=crop&w=800&q=80",

                "https://images.unsplash.com/photo-1588508065123-287b28e013da?auto=format&fit=crop&w=800&q=80", "05 Jan 2025",

                json.dumps(["OEM Grade Original Parts", "90-Day Warranty on Repairs", "Same-Day 45-Min Fixes", "Free Diagnostic Audit"]),

                json.dumps([

                    {"name": "iPhone OLED Screen Replacement", "price": "Rs. 3,499", "meta": "90-day warranty", "options": [{"name": "Model", "values": ["iPhone 12/13", "iPhone 14/15 (+Rs. 1,000)"]}]},

                    {"name": "High-Density Battery Replacement", "price": "Rs. 1,299", "meta": "100% Health", "options": []},

                    {"name": "MacBook Thermal Cleaning & Fan Service", "price": "Rs. 899", "meta": "Performance boost", "options": []}

                ]),

                json.dumps([]), json.dumps([]), json.dumps([]),

                json.dumps(["Electronics & Tech"]), datetime.now().isoformat()

            ),

            (

                "listing-10", "SoundWave Audiophile & Home Cinema", "SoundWave Audiophile & Home Cinema",

                "Karan Soni", "Karan Soni", "9825088990", "9825088990", hashed,

                "Prahladnagar", "Titanium City Center, Prahladnagar, Ahmedabad", "Ahmedabad",

                "electronics", "Electronics & Tech", "3.4 km", "Hi-Fi Audio & Smart Theater", "Rs. 1,499 onwards",

                4.8, "110 reviews", "Open now",

                "Exclusive boutique showroom for high-fidelity audio equipment, Dolby Atmos home theater installations, studio monitors, and multi-room wireless audio.",

                "Experience Audio", "https://images.unsplash.com/photo-1545454675-3531b543be5d?auto=format&fit=crop&w=800&q=80",

                "https://images.unsplash.com/photo-1545454675-3531b543be5d?auto=format&fit=crop&w=800&q=80", "15 Feb 2025",

                json.dumps(["Acoustic Demo Studio", "Authorized Warranty Dealer", "On-site Home Calibration", "Custom Wiring Architecture"]),

                json.dumps([

                    {"name": "Dolby Atmos 5.1 Wireless Soundbar Hub", "price": "Rs. 14,999", "meta": "Cinematic Sound", "options": []},

                    {"name": "Studio Grade Active Noise Cancelling Headphones", "price": "Rs. 3,999", "meta": "Hi-Res Audio", "options": []},

                    {"name": "Hexagonal Acoustic Wall Sound Absorber (Pack of 6)", "price": "Rs. 1,499", "meta": "Acoustic Prep", "options": []}

                ]),

                json.dumps([]), json.dumps([]), json.dumps([]),

                json.dumps(["Electronics & Tech"]), datetime.now().isoformat()

            ),

            (

                "listing-11", "UrbanFix On-Demand Home Care", "UrbanFix On-Demand Home Care",

                "Rajeshwari Iyer", "Rajeshwari Iyer", "9825099001", "9825099001", hashed,

                "Satellite", "Shivranjani Cross Roads, Satellite, Ahmedabad", "Ahmedabad",

                "services", "Home & Pro Services", "1.7 km", "Verified Electricians & AC Care", "Rs. 199 onwards",

                4.7, "430 reviews", "Open now",

                "Instant, verified on-demand doorstep home maintenance. Trained and background-checked technicians for AC jet service, plumbing leaks, electrical installations, and full home sanitization.",

                "Book Service", "https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=800&q=80",

                "https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=800&q=80", "08 Jan 2025",

                json.dumps(["Police-Verified Technicians", "30-Day Service Guarantee", "Fixed Upfront Pricing", "Arrival Within 60 Minutes"]),

                json.dumps([

                    {"name": "Split AC Jet Deep Wash & Gas Audit", "price": "Rs. 599", "meta": "Summer special", "options": []},

                    {"name": "Complete Home Deep Sanitization & Cleaning", "price": "Rs. 1,999", "meta": "Full house", "options": [{"name": "Property", "values": ["2 BHK", "3 BHK (+Rs. 500)"]}]},

                    {"name": "Emergency Plumber or Electrician Visit", "price": "Rs. 199", "meta": "Immediate visit", "options": []}

                ]),

                json.dumps([]), json.dumps([]), json.dumps([]),

                json.dumps(["Home & Pro Services"]), datetime.now().isoformat()

            ),

            (

                "listing-12", "Studio Habitat Architects & Interior Design", "Studio Habitat Architects & Interior Design",

                "Ar. Neha Chawla", "Ar. Neha Chawla", "9825011992", "9825011992", hashed,

                "Thaltej", "Sindhu Bhavan Extn, Thaltej, Ahmedabad", "Ahmedabad",

                "services", "Home & Pro Services", "2.9 km", "Luxury Residential Interiors", "Rs. 999 onwards",

                4.9, "88 reviews", "Open now",

                "Award-winning residential and commercial interior design practice. Transforming luxury apartments and villas into bespoke sanctuaries with custom furniture, smart lighting, and 3D VR previews.",

                "Consult Architect", "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=800&q=80",

                "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=800&q=80", "22 Jan 2025",

                json.dumps(["Complete Turnkey Execution", "Photorealistic 3D VR Renders", "Custom Modular Woodcraft", "Material Procurement at Trade Rates"]),

                json.dumps([

                    {"name": "Full Apartment 3D Virtual Walkthrough Package", "price": "Rs. 4,999", "meta": "Photorealistic", "options": []},

                    {"name": "Modular Kitchen Ergonomic Layout & Bill of Quantities", "price": "Rs. 2,499", "meta": "Detailed CAD", "options": []},

                    {"name": "On-Site Architectural Lighting & Decor Audit", "price": "Rs. 999", "meta": "Site visit", "options": []}

                ]),

                json.dumps([]), json.dumps([]), json.dumps([]),

                json.dumps(["Home & Pro Services"]), datetime.now().isoformat()

            ),

            (

                "listing-13", "IronCore 24/7 CrossFit & Strength Gym", "IronCore 24/7 CrossFit & Strength Gym",

                "Devendra Rathi", "Devendra Rathi", "9825022883", "9825022883", hashed,

                "S.G. Highway", "Near YMCA Club, S.G. Highway, Ahmedabad", "Ahmedabad",

                "fitness", "Fitness & Wellness", "3.6 km", "Elite Strength & Conditioning", "Rs. 199 onwards",

                4.9, "310 reviews", "Open now",

                "15,000 sq.ft state-of-the-art strength training playground. Featuring Olympic lifting platforms, Roguetm rigs, recovery ice baths, certified strength coaches, and a clean protein shake bar.",

                "Get Pass", "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=800&q=80",

                "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=800&q=80", "01 Feb 2025",

                json.dumps(["Open 24/7 with Bio-metric Access", "Cold Plunge & Finnish Sauna", "Certified Sports Nutritionist On-Site", "CrossFit Certified Coaches"]),

                json.dumps([

                    {"name": "1-Month Unlimited CrossFit & Strength Access", "price": "Rs. 2,199", "meta": "Unlimited", "options": []},

                    {"name": "12-Session Personal Transformation Coaching", "price": "Rs. 5,999", "meta": "1-on-1 coach", "options": []},

                    {"name": "1-Day Full Day Trial All-Access Pass", "price": "Rs. 199", "meta": "Trial pass", "options": []}

                ]),

                json.dumps([]), json.dumps([]), json.dumps([]),

                json.dumps(["Fitness & Wellness"]), datetime.now().isoformat()

            ),

            (

                "listing-14", "Prana Flow Yoga & Mindfulness Sanctuary", "Prana Flow Yoga & Mindfulness Sanctuary",

                "Shreya Goswami", "Shreya Goswami", "9825033774", "9825033774", hashed,

                "Navrangpura", "Opposite Ahmedabad University, Navrangpura, Ahmedabad", "Ahmedabad",

                "fitness", "Fitness & Wellness", "1.8 km", "Ashtanga, Yin & Sound Baths", "Rs. 650 onwards",

                4.9, "175 reviews", "Open now",

                "A peaceful urban sanctuary dedicated to mindful living. Daily guided Hatha, Vinyasa, and Yin Yoga classes, Pranayama breathwork, sound healing meditation, and organic herbal tea bar.",

                "Join Class", "https://images.unsplash.com/photo-1545205597-3d9d02c29597?auto=format&fit=crop&w=800&q=80",

                "https://images.unsplash.com/photo-1545205597-3d9d02c29597?auto=format&fit=crop&w=800&q=80", "14 Jan 2025",

                json.dumps(["Air-Purified Bamboo Flooring Studio", "Complimentary Organic Herbal Tea", "Sound Healing Gongs & Bowls", "Small Batches (Max 12)"]),

                json.dumps([

                    {"name": "10-Class Flexible Yoga Studio Pass", "price": "Rs. 1,800", "meta": "Valid 60 days", "actionType": "booking", "actionLabel": "Book Pass", "options": [{"name": "Batch Time", "values": ["07:00 AM - 08:30 AM", "09:00 AM - 10:30 AM", "06:00 PM - 07:30 PM"]}]},

                    {"name": "Tibetan Singing Bowl Sound Bath (Weekend)", "price": "Rs. 650", "meta": "75 mins", "actionType": "booking", "actionLabel": "Book Session", "options": [{"name": "Slot", "values": ["Saturday 06:00 PM", "Sunday 10:00 AM"]}]},

                    {"name": "Mindful Weekend Meditation & Breathwork Retreat", "price": "Rs. 1,200", "meta": "Workshop", "actionType": "booking", "actionLabel": "Book Retreat", "options": [{"name": "Batch", "values": ["Saturday Batch", "Sunday Batch"]}]},

                    {"name": "Bamboo Studio & Meditation Sanctuary Tour", "price": "Free Visit", "meta": "Facility Tour", "actionType": "showcase", "actionLabel": "View & Contact", "description": "Tour our tranquil air-purified bamboo studio, experience authentic Tibetan singing bowls, and enjoy complimentary organic herbal tea. Direct consultations with Shreya Goswami.", "options": []}

                ]),

                json.dumps([]), json.dumps([]),

                json.dumps(["Morning 07:00 AM", "Mid-Day 10:00 AM", "Evening 06:00 PM"]),

                json.dumps(["Fitness & Wellness"]), datetime.now().isoformat()

            ),

            (

                "listing-15", "Dr. Mehta Multi-Speciality Clinic & Diagnostics", "Dr. Mehta Multi-Speciality Clinic & Diagnostics",

                "Dr. Kunal Mehta", "Dr. Kunal Mehta", "9825099112", "9825099112", hashed,

                "Navrangpura", "Opposite Municipal Market, C.G. Road, Navrangpura, Ahmedabad", "Ahmedabad",

                "healthcare", "Doctors & Healthcare", "1.5 km", "Senior Consultant & Diabetologist", "Rs. 600 onwards",

                4.9, "280 reviews", "Open now",

                "Trusted healthcare clinic led by Dr. Kunal Mehta (MD). Comprehensive preventive health checkups, chronic diabetes management, digital ECG, advanced laboratory diagnostics, and specialized lifestyle counseling.",

                "Book Appointment", "https://images.unsplash.com/photo-1629909613654-28e377c37b09?auto=format&fit=crop&w=800&q=80",

                "https://images.unsplash.com/photo-1629909613654-28e377c37b09?auto=format&fit=crop&w=800&q=80", "18 Jan 2025",

                json.dumps(["MD Senior Physician", "Same-Day Diagnostic Reports", "Digital Health Records", "Dedicated Senior Citizen Care"]),

                json.dumps([

                    {"name": "Doctor In-Clinic Consultation", "price": "Rs. 600", "meta": "20 mins", "actionType": "booking", "actionLabel": "Book Appointment", "options": [{"name": "Slot", "values": ["Morning 10:00 AM - 01:00 PM", "Evening 05:00 PM - 08:30 PM"]}]},

                    {"name": "Executive Comprehensive Health & Blood Panel", "price": "Rs. 1,499", "meta": "64 Tests", "actionType": "booking", "actionLabel": "Book Checkup", "options": []},

                    {"name": "Diabetic Foot & Cardiovascular Risk Assessment", "price": "Rs. 850", "meta": "Specialized", "actionType": "booking", "actionLabel": "Book Slot", "options": []},

                    {"name": "Clinic Tour & Advanced Diagnostic Lab Setup", "price": "Consultation", "meta": "Facility Showcase", "actionType": "showcase", "actionLabel": "View & Contact", "description": "High precision automated pathology analyzers, sterile patient examination chambers, and computerized ECG diagnostics. Chat or call our front desk for appointment guidance.", "options": []}

                ]),

                json.dumps([]), json.dumps([]),

                json.dumps(["Morning 10:30 AM", "Morning 12:00 PM", "Evening 05:30 PM", "Evening 07:00 PM"]),

                json.dumps(["Doctors & Healthcare"]), datetime.now().isoformat()

            ),

            (

                "listing-16", "Gwalia Sweets & North Indian Dhaba", "Gwalia Sweets & North Indian Dhaba",

                "Rajesh Sharma", "Rajesh Sharma", "9825066778", "9825066778", hashed,

                "Vastrapur", "Opp. Vastrapur Lake, Vastrapur, Ahmedabad", "Ahmedabad",

                "food", "Food & Dining", "3.1 km", "Authentic Punjabi & Dhaba Style", "Rs. 220 onwards",

                4.8, "380 reviews", "Open now",

                "Famous for legendary slow-cooked Dal Makhani, Paneer Tikka Masala, Amritsari Kulcha, and traditional pure ghee sweets.",

                "Order Food",

                "https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=800&q=80",

                "https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=800&q=80", "10 Jan 2025",

                json.dumps(["24-Hr Slow Simmered Dal", "Tandoori Specialties", "Pure Desi Ghee", "Zomato Top Rated"]),

                json.dumps([]), json.dumps([]),

                json.dumps([

                    {"name": "Dal Makhani (Slow-Cooked 24 Hrs)", "price": "Rs. 260", "meta": "Pure Amul Butter & Cream", "options": [{"name": "Portion", "values": ["Regular (serves 2)", "Large (+Rs. 100)"]}]},

                    {"name": "Dhabewali Yellow Daal Tadka", "price": "Rs. 195", "meta": "Garlic & Desi Ghee Chhonk", "options": []},

                    {"name": "Paneer Butter Masala & Garlic Naan Combo", "price": "Rs. 290", "meta": "Chef Special", "options": []}

                ]),

                json.dumps([]), json.dumps(["Food & Dining"]), datetime.now().isoformat()

            ),

            (

                "listing-17", "Purohit Thali & Dining Hall", "Purohit Thali & Dining Hall",

                "Mahesh Purohit", "Mahesh Purohit", "9825077889", "9825077889", hashed,

                "Ashram Road", "Near Income Tax Circle, Ashram Road, Ahmedabad", "Ahmedabad",

                "food", "Food & Dining", "1.9 km", "Royal Rajasthani & Marwadi Cuisine", "Rs. 240 onwards",

                4.9, "460 reviews", "Open now",

                "Award-winning Rajasthani dining experience known for Panchmel Daal Baati Churma, Gatte ki Sabzi, and authentic Marwadi spreads.",

                "Order Food",

                "https://images.unsplash.com/photo-1589302168068-964664d93dc0?auto=format&fit=crop&w=800&q=80",

                "https://images.unsplash.com/photo-1589302168068-964664d93dc0?auto=format&fit=crop&w=800&q=80", "15 Jan 2025",

                json.dumps(["Panchmel 5-Lentil Daal", "Authentic Baati Churma", "Royal Heritage Decor", "Unlimited Serving"]),

                json.dumps([]), json.dumps([]),

                json.dumps([

                    {"name": "Rajasthani Panchmel Daal Tadka", "price": "Rs. 185", "meta": "5-Lentil Protein Rich", "options": []},

                    {"name": "Royal Dal Baati Churma Platter", "price": "Rs. 320", "meta": "Served with Garlic Chutney", "options": []},

                    {"name": "Marwadi Gatte Ki Sabzi", "price": "Rs. 210", "meta": "Curd Curry Special", "options": []}

                ]),

                json.dumps([]), json.dumps(["Food & Dining"]), datetime.now().isoformat()

            ),

            (

                "listing-18", "Havmor Heritage Restaurant", "Havmor Heritage Restaurant",

                "Anand Chona", "Anand Chona", "9825088990", "9825088990", hashed,

                "Navrangpura", "C.G. Road, Navrangpura, Ahmedabad", "Ahmedabad",

                "food", "Food & Dining", "2.1 km", "Iconic Ahmedabad Since 1944", "Rs. 250 onwards",

                4.8, "610 reviews", "Open now",

                "Ahmedabad's beloved culinary landmark serving mouthwatering Chana Puri, Dal Tadka, and authentic North Indian specialties.",

                "Order Food",

                "https://images.unsplash.com/photo-1626777552726-4a6b54c97e46?auto=format&fit=crop&w=800&q=80",

                "https://images.unsplash.com/photo-1626777552726-4a6b54c97e46?auto=format&fit=crop&w=800&q=80", "05 Feb 2025",

                json.dumps(["Legendary 1944 Legacy", "Signature Yellow Daal", "Family AC Dining", "Fast Home Delivery"]),

                json.dumps([]), json.dumps([]),

                json.dumps([

                    {"name": "Yellow Daal Double Tadka (Jeera Garlic)", "price": "Rs. 210", "meta": "Crispy Garlic Chhonk", "options": []},

                    {"name": "Famous Havmor Chana Puri Special", "price": "Rs. 230", "meta": "Served with Pickles & Onion", "options": []},

                    {"name": "Dal Fry Butter Jeera Rice Combo", "price": "Rs. 250", "meta": "Comfort Meal", "options": []}

                ]),

                json.dumps([]), json.dumps(["Food & Dining"]), datetime.now().isoformat()

            ),

            (

                "listing-19", "Agashiye Gujarati House", "Agashiye Gujarati House",

                "Abhay Mangaldas", "Abhay Mangaldas", "9825099001", "9825099001", hashed,

                "Lal Darwaja", "The House of MG, Opp. Sidi Saiyyed Mosque, Ahmedabad", "Ahmedabad",

                "food", "Food & Dining", "4.5 km", "Heritage Terrace Dining", "Rs. 350 onwards",

                4.9, "890 reviews", "Open now",

                "World-renowned heritage Gujarati dining on a grand wooden terrace overlooking old Ahmedabad, serving Surati Tuver Daal and royal thali.",

                "Order Food",

                "https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=800&q=80",

                "https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=800&q=80", "01 Jan 2025",

                json.dumps(["Heritage Terraced Seating", "Traditional Surati Daal", "Bronze Plate Service", "Ahmedabad Landmark"]),

                json.dumps([]), json.dumps([]),

                json.dumps([

                    {"name": "Surati Khatti Meethi Tuver Daal", "price": "Rs. 180", "meta": "Jaggery & Kokum Infused", "options": []},

                    {"name": "Vagharli Khichdi & Desi Daal Combo", "price": "Rs. 260", "meta": "Served with Fresh Chaas & Papad", "options": []},

                    {"name": "Royal Gujarati Thali Experience", "price": "Rs. 450", "meta": "Full 14-Item Spread", "options": []}

                ]),

                json.dumps([]), json.dumps(["Food & Dining"]), datetime.now().isoformat()

            )

        ]

        cursor.executemany("""

        INSERT OR IGNORE INTO listings (

            id, name, busns_name, owner, business_owner_name, phone, business_mo_number,

            owner_password, area, busns_address, business_city_input, category, category_name,

            distance, tag, price, rating, reviews, open_status, about, action, profile_image,

            image, site_join_date, highlights, products, services, menu, slots, selected_categories, created_at

        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)

        """, sample_listings)



    # 3. Users

    cursor.execute("SELECT COUNT(*) FROM users")

    if cursor.fetchone()[0] == 0:

        user_hash = hash_password("User@123")

        default_users = [

            (

                "user-9876543210", "9876543210", "Rahul Sharma", user_hash,

                "Business Owner", "Verified owner", "Active", "Existing",

                json.dumps(["Business Owner", "Verified listing"]), datetime.now().isoformat()

            ),

            (

                "user-9123456780", "9123456780", "Pooja Patel", user_hash,

                "Field Agent", "Field Partner", "Active", "Existing",

                json.dumps(["Field Agent", "Area verification"]), datetime.now().isoformat()

            ),

            (

                "user-9988766554", "9988766554", "Neha Joshi", user_hash,

                "Customer", "Verified customer", "Active", "Existing",

                json.dumps(["Verified mobile", "Local buyer", "Can shortlist vendors"]), datetime.now().isoformat()

            ),

        ]

        cursor.executemany(

            "INSERT INTO users (id, phone, name, password, role, badge, status, joined_on, characteristics, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",

            default_users

        )



    conn.commit()

    conn.close()



# ---------------------------------------------------------------------------
# OTP Verification Helpers
# ---------------------------------------------------------------------------

def save_otp(phone: str, otp: str, purpose: str = "general", validity_minutes: int = 5):
    """Save an OTP for a phone number and purpose, overwriting any previous OTP."""
    conn = get_db()
    cursor = conn.cursor()
    now = datetime.now()
    expires_at = (now + timedelta(minutes=validity_minutes)).isoformat()
    created_at = now.isoformat()

    cursor.execute("DELETE FROM otp_verifications WHERE phone = ? AND purpose = ?", (phone, purpose))
    cursor.execute("""
        INSERT INTO otp_verifications (phone, purpose, otp, expires_at, verified, created_at)
        VALUES (?, ?, ?, ?, 0, ?)
    """, (phone, purpose, str(otp).strip(), expires_at, created_at))
    conn.commit()
    conn.close()

def verify_otp_code(phone: str, otp: str, purpose: str = "general") -> tuple[bool, str]:
    """Check if provided OTP is valid and unexpired. Marks phone as verified on success."""
    if not phone or not otp:
        return False, "Mobile number and OTP are required"

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute(
        "SELECT otp, expires_at FROM otp_verifications WHERE phone = ? AND purpose = ?",
        (phone, purpose)
    )
    row = cursor.fetchone()

    if not row:
        conn.close()
        return False, "No OTP was requested for this number. Please click Send OTP first."

    try:
        expires_at = datetime.fromisoformat(row["expires_at"])
    except Exception:
        expires_at = datetime.now()

    if datetime.now() > expires_at:
        conn.close()
        return False, "This OTP has expired. Please request a new OTP."

    if str(row["otp"]).strip() != str(otp).strip():
        conn.close()
        return False, "Incorrect OTP code. Please enter the valid 6-digit code."

    # Mark as verified
    cursor.execute(
        "UPDATE otp_verifications SET verified = 1 WHERE phone = ? AND purpose = ?",
        (phone, purpose)
    )
    conn.commit()
    conn.close()
    return True, "OTP verified successfully"

def is_phone_verified(phone: str, purpose: str = "general", max_age_minutes: int = 15) -> bool:
    """Check if phone number has successfully passed OTP verification recently."""
    if not phone:
        return False

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute(
        "SELECT verified, created_at FROM otp_verifications WHERE phone = ? AND purpose = ?",
        (phone, purpose)
    )
    row = cursor.fetchone()
    conn.close()

    if not row or not row["verified"]:
        return False

    try:
        created_at = datetime.fromisoformat(row["created_at"])
        if datetime.now() - created_at > timedelta(minutes=max_age_minutes):
            return False
        return True
    except Exception:
        return False

def consume_phone_verification(phone: str, purpose: str = "general"):
    """Clear OTP record once the protected action (registration/listing) succeeds."""
    if not phone:
        return
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM otp_verifications WHERE phone = ? AND purpose = ?", (phone, purpose))
    conn.commit()
    conn.close()
