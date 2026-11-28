export const getListingName = (listing) => listing?.busnsName || listing?.name || "Your Shop";
export const getOwnerName = (listing) => listing?.businessOwnerName || listing?.owner || "Shop Owner";
export const getPhone = (listing) => listing?.businessMoNumber || listing?.phone || "";
export const getCity = (listing) => listing?.businessCityInput || listing?.area || "Local";
export const getAddress = (listing) => listing?.busnsAddress || listing?.about || "Address not added";
export const getShopImage = (listing) => listing?.profileImage || listing?.photo || listing?.image || "";

export const resolveItemActionType = (item, vendorCategory = "") => {
    if (item?.actionType) return item.actionType;
    if (item?.type) return item.type;

    const cat = String(vendorCategory || "").toLowerCase();
    const name = String(item?.name || "").toLowerCase();
    const meta = String(item?.meta || item?.time || "").toLowerCase();

    // Showcase / Post keywords
    if (/portfolio|showcase|gallery|lookbook|post|work/i.test(name + " " + meta)) {
        return "showcase";
    }

    // Booking keywords
    const isBookingCat = /fitness|yoga|gym|salon|spa|doctor|health|clinic|hospital|services|home/i.test(cat);
    const isBookingWord = /class|pass|session|sound bath|retreat|workshop|appointment|consult|booking|batch|yoga|therapy|massage|haircut|facial|repair|service|cleaning|visit/i.test(name + " " + meta);

    if (isBookingCat || isBookingWord) {
        return "booking";
    }

    return "order";
};

export const getDefaultActionLabel = (item, vendorCategory = "") => {
    if (item?.actionLabel) return item.actionLabel;
    const type = resolveItemActionType(item, vendorCategory);

    if (type === "booking") {
        const name = String(item?.name || "").toLowerCase();
        const cat = String(vendorCategory || "").toLowerCase();
        if (/class/i.test(name) || /yoga/i.test(cat)) return "Book Class";
        if (/pass|retreat|workshop|session/i.test(name)) return "Book Slot";
        if (/consult|doctor|clinic/i.test(name + " " + cat)) return "Book Slot";
        if (/spa|massage|facial|haircut|salon/i.test(name + " " + cat)) return "Book Now";
        return "Book Now";
    }

    if (type === "showcase") {
        return "View & Contact";
    }

    return "Order";
};

export const getListingProducts = (listing) => {
    const catalog = listing?.products || listing?.menu || listing?.services || [];

    return catalog.map((item, index) => {
        const itemImages = Array.isArray(item.images) && item.images.length > 0
            ? item.images.filter(Boolean)
            : (item.image || item.photo ? [item.image || item.photo] : []);

        const mainImage = itemImages[0] || item.image || item.photo || getShopImage(listing);

        return {
            id: item.id || `${listing?.id || "shop"}-product-${index}`,
            name: item.name || "Product",
            price: item.price || "Ask for price",
            meta: item.meta || item.time || "Available",
            image: mainImage,
            images: itemImages.length > 0 ? itemImages : (mainImage ? [mainImage] : []),
            options: Array.isArray(item.options) ? item.options : [],
            actionType: item.actionType || item.type || resolveItemActionType(item, listing?.category),
            actionLabel: item.actionLabel || getDefaultActionLabel(item, listing?.category),
            description: item.description || "",
        };
    });
};

export const getRupeeAmount = (price = "") => {
    const amount = String(price).replace(/,/g, "").match(/\d+/);
    return amount ? Number(amount[0]) : 0;
};

// Client-side image optimizer: keeps photos crisp and lightweight
export const readImageFile = (file, onLoad, maxWidth = 1200, maxHeight = 1200, quality = 0.85) => {
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement("canvas");
            let { width, height } = img;

            if (width > maxWidth || height > maxHeight) {
                if (width > height) {
                    height = Math.round((height * maxWidth) / width);
                    width = maxWidth;
                } else {
                    width = Math.round((width * maxHeight) / height);
                    height = maxHeight;
                }
            }

            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext("2d");
            ctx.drawImage(img, 0, 0, width, height);
            const mimeType = file.type && file.type.includes("png") ? "image/png" : "image/jpeg";
            const dataUrl = canvas.toDataURL(mimeType, quality);
            onLoad(dataUrl);
        };
        img.onerror = () => {
            onLoad(e.target.result);
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
};
