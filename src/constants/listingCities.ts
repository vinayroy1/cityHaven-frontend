export interface ListingCity {
  slug: string;
  city: string;
  state: string;
  country: "India" | "Nepal" | "Bangladesh" | "Sri Lanka" | "UAE";
}

/**
 * Top 30 Indian cities + key cities in Nepal, Bangladesh, Sri Lanka, and UAE
 * used for city-specific listing landing pages (e.g. /post-property-free/lucknow).
 */
export const LISTING_CITIES: readonly ListingCity[] = [
  // Top 30 Indian Cities
  { slug: "mumbai", city: "Mumbai", state: "Maharashtra", country: "India" },
  { slug: "new-delhi", city: "New Delhi", state: "Delhi", country: "India" },
  { slug: "bengaluru", city: "Bengaluru", state: "Karnataka", country: "India" },
  { slug: "hyderabad", city: "Hyderabad", state: "Telangana", country: "India" },
  { slug: "ahmedabad", city: "Ahmedabad", state: "Gujarat", country: "India" },
  { slug: "chennai", city: "Chennai", state: "Tamil Nadu", country: "India" },
  { slug: "kolkata", city: "Kolkata", state: "West Bengal", country: "India" },
  { slug: "pune", city: "Pune", state: "Maharashtra", country: "India" },
  { slug: "jaipur", city: "Jaipur", state: "Rajasthan", country: "India" },
  { slug: "surat", city: "Surat", state: "Gujarat", country: "India" },
  { slug: "lucknow", city: "Lucknow", state: "Uttar Pradesh", country: "India" },
  { slug: "kanpur", city: "Kanpur", state: "Uttar Pradesh", country: "India" },
  { slug: "nagpur", city: "Nagpur", state: "Maharashtra", country: "India" },
  { slug: "indore", city: "Indore", state: "Madhya Pradesh", country: "India" },
  { slug: "thane", city: "Thane", state: "Maharashtra", country: "India" },
  { slug: "bhopal", city: "Bhopal", state: "Madhya Pradesh", country: "India" },
  { slug: "visakhapatnam", city: "Visakhapatnam", state: "Andhra Pradesh", country: "India" },
  { slug: "patna", city: "Patna", state: "Bihar", country: "India" },
  { slug: "vadodara", city: "Vadodara", state: "Gujarat", country: "India" },
  { slug: "ghaziabad", city: "Ghaziabad", state: "Uttar Pradesh", country: "India" },
  { slug: "ludhiana", city: "Ludhiana", state: "Punjab", country: "India" },
  { slug: "agra", city: "Agra", state: "Uttar Pradesh", country: "India" },
  { slug: "nashik", city: "Nashik", state: "Maharashtra", country: "India" },
  { slug: "faridabad", city: "Faridabad", state: "Haryana", country: "India" },
  { slug: "noida", city: "Noida", state: "Uttar Pradesh", country: "India" },
  { slug: "gurugram", city: "Gurugram", state: "Haryana", country: "India" },
  { slug: "chandigarh", city: "Chandigarh", state: "Chandigarh", country: "India" },
  { slug: "kochi", city: "Kochi", state: "Kerala", country: "India" },
  { slug: "coimbatore", city: "Coimbatore", state: "Tamil Nadu", country: "India" },
  { slug: "bhubaneswar", city: "Bhubaneswar", state: "Odisha", country: "India" },

  // Jharkhand
  { slug: "ranchi", city: "Ranchi", state: "Jharkhand", country: "India" },
  { slug: "jamshedpur", city: "Jamshedpur", state: "Jharkhand", country: "India" },
  { slug: "dhanbad", city: "Dhanbad", state: "Jharkhand", country: "India" },
  { slug: "bokaro", city: "Bokaro Steel City", state: "Jharkhand", country: "India" },
  { slug: "deoghar", city: "Deoghar", state: "Jharkhand", country: "India" },
  { slug: "hazaribagh", city: "Hazaribagh", state: "Jharkhand", country: "India" },

  // Nepal
  { slug: "kathmandu", city: "Kathmandu", state: "Bagmati", country: "Nepal" },
  { slug: "pokhara", city: "Pokhara", state: "Gandaki", country: "Nepal" },
  { slug: "lalitpur", city: "Lalitpur", state: "Bagmati", country: "Nepal" },

  // Bangladesh
  { slug: "dhaka", city: "Dhaka", state: "Dhaka Division", country: "Bangladesh" },
  { slug: "chattogram", city: "Chattogram", state: "Chattogram Division", country: "Bangladesh" },
  { slug: "sylhet", city: "Sylhet", state: "Sylhet Division", country: "Bangladesh" },

  // Sri Lanka
  { slug: "colombo", city: "Colombo", state: "Western Province", country: "Sri Lanka" },
  { slug: "kandy", city: "Kandy", state: "Central Province", country: "Sri Lanka" },
  { slug: "galle", city: "Galle", state: "Southern Province", country: "Sri Lanka" },

  // UAE
  { slug: "dubai", city: "Dubai", state: "Dubai", country: "UAE" },
  { slug: "abu-dhabi", city: "Abu Dhabi", state: "Abu Dhabi", country: "UAE" },
  { slug: "sharjah", city: "Sharjah", state: "Sharjah", country: "UAE" },
] as const;

export const LISTING_STATES: readonly ListingCity[] = [
  // India (28 States + 8 UTs)
  { slug: "andhra-pradesh", city: "", state: "Andhra Pradesh", country: "India" },
  { slug: "arunachal-pradesh", city: "", state: "Arunachal Pradesh", country: "India" },
  { slug: "assam", city: "", state: "Assam", country: "India" },
  { slug: "bihar", city: "", state: "Bihar", country: "India" },
  { slug: "chhattisgarh", city: "", state: "Chhattisgarh", country: "India" },
  { slug: "goa", city: "", state: "Goa", country: "India" },
  { slug: "gujarat", city: "", state: "Gujarat", country: "India" },
  { slug: "haryana", city: "", state: "Haryana", country: "India" },
  { slug: "himachal-pradesh", city: "", state: "Himachal Pradesh", country: "India" },
  { slug: "jharkhand", city: "", state: "Jharkhand", country: "India" },
  { slug: "karnataka", city: "", state: "Karnataka", country: "India" },
  { slug: "kerala", city: "", state: "Kerala", country: "India" },
  { slug: "madhya-pradesh", city: "", state: "Madhya Pradesh", country: "India" },
  { slug: "maharashtra", city: "", state: "Maharashtra", country: "India" },
  { slug: "manipur", city: "", state: "Manipur", country: "India" },
  { slug: "meghalaya", city: "", state: "Meghalaya", country: "India" },
  { slug: "mizoram", city: "", state: "Mizoram", country: "India" },
  { slug: "nagaland", city: "", state: "Nagaland", country: "India" },
  { slug: "odisha", city: "", state: "Odisha", country: "India" },
  { slug: "punjab", city: "", state: "Punjab", country: "India" },
  { slug: "rajasthan", city: "", state: "Rajasthan", country: "India" },
  { slug: "sikkim", city: "", state: "Sikkim", country: "India" },
  { slug: "tamil-nadu", city: "", state: "Tamil Nadu", country: "India" },
  { slug: "telangana", city: "", state: "Telangana", country: "India" },
  { slug: "tripura", city: "", state: "Tripura", country: "India" },
  { slug: "uttar-pradesh", city: "", state: "Uttar Pradesh", country: "India" },
  { slug: "uttarakhand", city: "", state: "Uttarakhand", country: "India" },
  { slug: "west-bengal", city: "", state: "West Bengal", country: "India" },
  { slug: "andaman-and-nicobar-islands", city: "", state: "Andaman and Nicobar Islands", country: "India" },
  { slug: "dadra-and-nagar-haveli-and-daman-and-diu", city: "", state: "Dadra and Nagar Haveli and Daman and Diu", country: "India" },
  { slug: "delhi", city: "", state: "Delhi", country: "India" },
  { slug: "jammu-and-kashmir", city: "", state: "Jammu and Kashmir", country: "India" },
  { slug: "ladakh", city: "", state: "Ladakh", country: "India" },
  { slug: "lakshadweep", city: "", state: "Lakshadweep", country: "India" },
  { slug: "puducherry", city: "", state: "Puducherry", country: "India" },

  // Nepal (7 Provinces)
  { slug: "koshi", city: "", state: "Koshi", country: "Nepal" },
  { slug: "madhesh", city: "", state: "Madhesh", country: "Nepal" },
  { slug: "bagmati", city: "", state: "Bagmati", country: "Nepal" },
  { slug: "gandaki", city: "", state: "Gandaki", country: "Nepal" },
  { slug: "lumbini", city: "", state: "Lumbini", country: "Nepal" },
  { slug: "karnali", city: "", state: "Karnali", country: "Nepal" },
  { slug: "sudurpashchim", city: "", state: "Sudurpashchim", country: "Nepal" },

  // Bangladesh (8 Divisions)
  { slug: "dhaka-division", city: "", state: "Dhaka Division", country: "Bangladesh" },
  { slug: "chattogram-division", city: "", state: "Chattogram Division", country: "Bangladesh" },
  { slug: "rajshahi-division", city: "", state: "Rajshahi Division", country: "Bangladesh" },
  { slug: "khulna-division", city: "", state: "Khulna Division", country: "Bangladesh" },
  { slug: "barishal-division", city: "", state: "Barishal Division", country: "Bangladesh" },
  { slug: "sylhet-division", city: "", state: "Sylhet Division", country: "Bangladesh" },
  { slug: "rangpur-division", city: "", state: "Rangpur Division", country: "Bangladesh" },
  { slug: "mymensingh-division", city: "", state: "Mymensingh Division", country: "Bangladesh" },

  // Sri Lanka (9 Provinces)
  { slug: "western-province", city: "", state: "Western Province", country: "Sri Lanka" },
  { slug: "central-province", city: "", state: "Central Province", country: "Sri Lanka" },
  { slug: "southern-province", city: "", state: "Southern Province", country: "Sri Lanka" },
  { slug: "northern-province", city: "", state: "Northern Province", country: "Sri Lanka" },
  { slug: "eastern-province", city: "", state: "Eastern Province", country: "Sri Lanka" },
  { slug: "north-western-province", city: "", state: "North Western Province", country: "Sri Lanka" },
  { slug: "north-central-province", city: "", state: "North Central Province", country: "Sri Lanka" },
  { slug: "uva-province", city: "", state: "Uva Province", country: "Sri Lanka" },
  { slug: "sabaragamuwa-province", city: "", state: "Sabaragamuwa Province", country: "Sri Lanka" },

  // UAE (remaining Emirates; Dubai, Abu Dhabi, Sharjah are already in LISTING_CITIES)
  { slug: "ajman", city: "", state: "Ajman", country: "UAE" },
  { slug: "umm-al-quwain", city: "", state: "Umm Al Quwain", country: "UAE" },
  { slug: "ras-al-khaimah", city: "", state: "Ras Al Khaimah", country: "UAE" },
  { slug: "fujairah", city: "", state: "Fujairah", country: "UAE" },
] as const;

const CITY_BY_SLUG = new Map<string, ListingCity>(
  [...LISTING_STATES, ...LISTING_CITIES].map((c) => [c.slug, c]),
);

export function getListingCity(slug: string): ListingCity | undefined {
  return CITY_BY_SLUG.get(slug.toLowerCase());
}

/** Top 10 high-intent listing slugs that generate city-level pages. */
export const TOP_LISTING_CITY_PATHS = [
  "/post-property-free",
  "/rent-out-flat",
  "/sell-property-online",
  "/rent-out-house",
  "/list-pg-hostel",
  "/list-commercial-property",
  "/list-office-space",
  "/list-coworking-space",
  "/list-interior-business",
  "/list-architect-naksha-business",
  "/list-plot-for-sale",
  "/list-shop-for-rent",
  "/list-warehouse-godown",
  "/list-builder-floor",
  "/list-farmhouse",
  "/list-1rk-studio",
  "/list-industrial-property",
] as const;
