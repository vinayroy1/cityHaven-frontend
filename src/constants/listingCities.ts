import indiaExtra from "@/data/listing-cities-india-extra.json";
import aeExtra from "@/data/listing-cities-ae-extra.json";
import npExtra from "@/data/listing-cities-np-extra.json";
import ukExtra from "@/data/listing-cities-uk-extra.json";
import myExtra from "@/data/listing-cities-my-extra.json";
import ieExtra from "@/data/listing-cities-ie-extra.json";
import auExtra from "@/data/listing-cities-au-extra.json";
import usExtra from "@/data/listing-cities-us-extra.json";
import chExtra from "@/data/listing-cities-ch-extra.json";
import caExtra from "@/data/listing-cities-ca-extra.json";

export interface ListingCity {
  slug: string;
  city: string;
  state: string;
  country: "India" | "Nepal" | "Bangladesh" | "Sri Lanka" | "UAE" | "United Kingdom" | "Malaysia" | "Ireland" | "Australia" | "United States" | "Switzerland" | "Canada";
  /** Backend locality-guide key when it differs from slug (outside India: "{cc}/{city}"). */
  guideKey?: string;
  /** Has city-level listing pages only: no locality pages (/<path>/<city>/<locality>). */
  cityOnly?: boolean;
}

/**
 * India's top 100 cities (+ Jharkhand extras) + the 30 largest cities each in Nepal, Bangladesh, Sri Lanka and UAE (28 for UAE)
 * used for city-specific listing landing pages (e.g. /post-property-free/lucknow).
 */
export const LISTING_CITIES: readonly ListingCity[] = [
  // India: top cities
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

  // India: rest of the top 100 (same list as the backend's locality guide, GUIDE_TOP_CITIES)
  { slug: "greater-noida", city: "Greater Noida", state: "Uttar Pradesh", country: "India" },
  { slug: "navi-mumbai", city: "Navi Mumbai", state: "Maharashtra", country: "India" },
  { slug: "mohali", city: "Mohali", state: "Punjab", country: "India" },
  { slug: "panchkula", city: "Panchkula", state: "Haryana", country: "India" },
  { slug: "rajkot", city: "Rajkot", state: "Gujarat", country: "India" },
  { slug: "ernakulam", city: "Ernakulam", state: "Kerala", country: "India" },
  { slug: "thiruvananthapuram", city: "Thiruvananthapuram", state: "Kerala", country: "India" },
  { slug: "kozhikode", city: "Kozhikode", state: "Kerala", country: "India" },
  { slug: "thrissur", city: "Thrissur", state: "Kerala", country: "India" },
  { slug: "madurai", city: "Madurai", state: "Tamil Nadu", country: "India" },
  { slug: "tiruchirappalli", city: "Tiruchirappalli", state: "Tamil Nadu", country: "India" },
  { slug: "salem", city: "Salem", state: "Tamil Nadu", country: "India" },
  { slug: "vijayawada", city: "Vijayawada", state: "Andhra Pradesh", country: "India" },
  { slug: "guntur", city: "Guntur", state: "Andhra Pradesh", country: "India" },
  { slug: "warangal", city: "Warangal", state: "Telangana", country: "India" },
  { slug: "secunderabad", city: "Secunderabad", state: "Telangana", country: "India" },
  { slug: "mysuru", city: "Mysuru", state: "Karnataka", country: "India" },
  { slug: "mangaluru", city: "Mangaluru", state: "Karnataka", country: "India" },
  { slug: "hubballi", city: "Hubballi", state: "Karnataka", country: "India" },
  { slug: "belagavi", city: "Belagavi", state: "Karnataka", country: "India" },
  { slug: "cuttack", city: "Cuttack", state: "Odisha", country: "India" },
  { slug: "guwahati", city: "Guwahati", state: "Assam", country: "India" },
  { slug: "dehradun", city: "Dehradun", state: "Uttarakhand", country: "India" },
  { slug: "haridwar", city: "Haridwar", state: "Uttarakhand", country: "India" },
  { slug: "amritsar", city: "Amritsar", state: "Punjab", country: "India" },
  { slug: "jalandhar", city: "Jalandhar", state: "Punjab", country: "India" },
  { slug: "shimla", city: "Shimla", state: "Himachal Pradesh", country: "India" },
  { slug: "jammu", city: "Jammu", state: "Jammu and Kashmir", country: "India" },
  { slug: "srinagar", city: "Srinagar", state: "Jammu and Kashmir", country: "India" },
  { slug: "varanasi", city: "Varanasi", state: "Uttar Pradesh", country: "India" },
  { slug: "prayagraj", city: "Prayagraj", state: "Uttar Pradesh", country: "India" },
  { slug: "meerut", city: "Meerut", state: "Uttar Pradesh", country: "India" },
  { slug: "aligarh", city: "Aligarh", state: "Uttar Pradesh", country: "India" },
  { slug: "bareilly", city: "Bareilly", state: "Uttar Pradesh", country: "India" },
  { slug: "gorakhpur", city: "Gorakhpur", state: "Uttar Pradesh", country: "India" },
  { slug: "aurangabad", city: "Aurangabad", state: "Maharashtra", country: "India" },
  { slug: "kolhapur", city: "Kolhapur", state: "Maharashtra", country: "India" },
  { slug: "solapur", city: "Solapur", state: "Maharashtra", country: "India" },
  { slug: "satara", city: "Satara", state: "Maharashtra", country: "India" },
  { slug: "howrah", city: "Howrah", state: "West Bengal", country: "India" },
  { slug: "durgapur", city: "Durgapur", state: "West Bengal", country: "India" },
  { slug: "siliguri", city: "Siliguri", state: "West Bengal", country: "India" },
  { slug: "raipur", city: "Raipur", state: "Chhattisgarh", country: "India" },
  { slug: "bilaspur", city: "Bilaspur", state: "Chhattisgarh", country: "India" },
  { slug: "jabalpur", city: "Jabalpur", state: "Madhya Pradesh", country: "India" },
  { slug: "gwalior", city: "Gwalior", state: "Madhya Pradesh", country: "India" },
  { slug: "ujjain", city: "Ujjain", state: "Madhya Pradesh", country: "India" },
  { slug: "jodhpur", city: "Jodhpur", state: "Rajasthan", country: "India" },
  { slug: "udaipur", city: "Udaipur", state: "Rajasthan", country: "India" },
  { slug: "kota", city: "Kota", state: "Rajasthan", country: "India" },
  { slug: "ajmer", city: "Ajmer", state: "Rajasthan", country: "India" },
  { slug: "bikaner", city: "Bikaner", state: "Rajasthan", country: "India" },
  { slug: "goa", city: "Goa", state: "Goa", country: "India" },
  { slug: "panaji", city: "Panaji", state: "Goa", country: "India" },
  { slug: "puducherry", city: "Puducherry", state: "Puducherry", country: "India" },
  { slug: "tirupati", city: "Tirupati", state: "Andhra Pradesh", country: "India" },
  { slug: "nellore", city: "Nellore", state: "Andhra Pradesh", country: "India" },
  { slug: "kollam", city: "Kollam", state: "Kerala", country: "India" },
  { slug: "kottayam", city: "Kottayam", state: "Kerala", country: "India" },
  { slug: "kannur", city: "Kannur", state: "Kerala", country: "India" },
  { slug: "tirunelveli", city: "Tirunelveli", state: "Tamil Nadu", country: "India" },
  { slug: "vellore", city: "Vellore", state: "Tamil Nadu", country: "India" },
  { slug: "erode", city: "Erode", state: "Tamil Nadu", country: "India" },
  { slug: "gandhinagar", city: "Gandhinagar", state: "Gujarat", country: "India" },
  { slug: "bhavnagar", city: "Bhavnagar", state: "Gujarat", country: "India" },
  { slug: "jamnagar", city: "Jamnagar", state: "Gujarat", country: "India" },
  { slug: "sonipat", city: "Sonipat", state: "Haryana", country: "India" },

  // Nepal (top 30 by population)
  { slug: "kathmandu", city: "Kathmandu", state: "Bagmati", country: "Nepal", guideKey: "np/kathmandu" },
  { slug: "pokhara", city: "Pokhara", state: "Gandaki", country: "Nepal", guideKey: "np/pokhara" },
  { slug: "lalitpur", city: "Lalitpur", state: "Bagmati", country: "Nepal", guideKey: "np/lalitpur" },
  { slug: "bharatpur-nepal", city: "Bharatpur", state: "Bagmati", country: "Nepal", guideKey: "np/bharatpur" },
  { slug: "biratnagar", city: "Biratnagar", state: "Koshi", country: "Nepal", guideKey: "np/biratnagar" },
  { slug: "birgunj", city: "Birgunj", state: "Madhesh", country: "Nepal", guideKey: "np/birgunj" },
  { slug: "butwal", city: "Butwal", state: "Lumbini", country: "Nepal", guideKey: "np/butwal" },
  { slug: "dharan", city: "Dharan", state: "Koshi", country: "Nepal", guideKey: "np/dharan" },
  { slug: "bhimdatta", city: "Bhimdatta", state: "Sudurpashchim", country: "Nepal", guideKey: "np/bhimdatta" },
  { slug: "hetauda", city: "Hetauda", state: "Bagmati", country: "Nepal", guideKey: "np/hetauda" },
  { slug: "janakpur", city: "Janakpur", state: "Madhesh", country: "Nepal", guideKey: "np/janakpur" },
  { slug: "dhangadhi", city: "Dhangadhi", state: "Sudurpashchim", country: "Nepal", guideKey: "np/dhangadhi" },
  { slug: "itahari", city: "Itahari", state: "Koshi", country: "Nepal", guideKey: "np/itahari" },
  { slug: "nepalgunj", city: "Nepalgunj", state: "Lumbini", country: "Nepal", guideKey: "np/nepalgunj" },
  { slug: "bhaktapur", city: "Bhaktapur", state: "Bagmati", country: "Nepal", guideKey: "np/bhaktapur" },
  { slug: "tulsipur-nepal", city: "Tulsipur", state: "Lumbini", country: "Nepal", guideKey: "np/tulsipur" },
  { slug: "ghorahi", city: "Ghorahi", state: "Lumbini", country: "Nepal", guideKey: "np/ghorahi" },
  { slug: "birendranagar", city: "Birendranagar", state: "Karnali", country: "Nepal", guideKey: "np/birendranagar" },
  { slug: "kirtipur", city: "Kirtipur", state: "Bagmati", country: "Nepal", guideKey: "np/kirtipur" },
  { slug: "siddharthanagar", city: "Siddharthanagar", state: "Lumbini", country: "Nepal", guideKey: "np/siddharthanagar" },
  { slug: "damak", city: "Damak", state: "Koshi", country: "Nepal", guideKey: "np/damak" },
  { slug: "mechinagar", city: "Mechinagar", state: "Koshi", country: "Nepal", guideKey: "np/mechinagar" },
  { slug: "birtamod", city: "Birtamod", state: "Koshi", country: "Nepal", guideKey: "np/birtamod" },
  { slug: "tilottama", city: "Tilottama", state: "Lumbini", country: "Nepal", guideKey: "np/tilottama" },
  { slug: "gorkha", city: "Gorkha", state: "Gandaki", country: "Nepal", guideKey: "np/gorkha" },
  { slug: "rajbiraj", city: "Rajbiraj", state: "Madhesh", country: "Nepal", guideKey: "np/rajbiraj" },
  { slug: "lahan", city: "Lahan", state: "Madhesh", country: "Nepal", guideKey: "np/lahan" },
  { slug: "gaur", city: "Gaur", state: "Madhesh", country: "Nepal", guideKey: "np/gaur" },
  { slug: "kalaiya", city: "Kalaiya", state: "Madhesh", country: "Nepal", guideKey: "np/kalaiya" },
  { slug: "banepa", city: "Banepa", state: "Bagmati", country: "Nepal", guideKey: "np/banepa" },

  // Bangladesh (top 30 by population)
  { slug: "dhaka", city: "Dhaka", state: "Dhaka Division", country: "Bangladesh", guideKey: "bd/dhaka" },
  { slug: "chattogram", city: "Chattogram", state: "Chattogram Division", country: "Bangladesh", guideKey: "bd/chattogram" },
  { slug: "khulna", city: "Khulna", state: "Khulna Division", country: "Bangladesh", guideKey: "bd/khulna" },
  { slug: "rajshahi", city: "Rajshahi", state: "Rajshahi Division", country: "Bangladesh", guideKey: "bd/rajshahi" },
  { slug: "sylhet", city: "Sylhet", state: "Sylhet Division", country: "Bangladesh", guideKey: "bd/sylhet" },
  { slug: "barishal", city: "Barishal", state: "Barishal Division", country: "Bangladesh", guideKey: "bd/barishal" },
  { slug: "rangpur", city: "Rangpur", state: "Rangpur Division", country: "Bangladesh", guideKey: "bd/rangpur" },
  { slug: "mymensingh", city: "Mymensingh", state: "Mymensingh Division", country: "Bangladesh", guideKey: "bd/mymensingh" },
  { slug: "cumilla", city: "Cumilla", state: "Chattogram Division", country: "Bangladesh", guideKey: "bd/cumilla" },
  { slug: "narayanganj", city: "Narayanganj", state: "Dhaka Division", country: "Bangladesh", guideKey: "bd/narayanganj" },
  { slug: "gazipur-bangladesh", city: "Gazipur", state: "Dhaka Division", country: "Bangladesh", guideKey: "bd/gazipur" },
  { slug: "bogura", city: "Bogura", state: "Rajshahi Division", country: "Bangladesh", guideKey: "bd/bogura" },
  { slug: "cox-s-bazar", city: "Cox's Bazar", state: "Chattogram Division", country: "Bangladesh", guideKey: "bd/cox-s-bazar" },
  { slug: "jashore", city: "Jashore", state: "Khulna Division", country: "Bangladesh", guideKey: "bd/jashore" },
  { slug: "dinajpur", city: "Dinajpur", state: "Rangpur Division", country: "Bangladesh", guideKey: "bd/dinajpur" },
  { slug: "brahmanbaria", city: "Brahmanbaria", state: "Chattogram Division", country: "Bangladesh", guideKey: "bd/brahmanbaria" },
  { slug: "tangail", city: "Tangail", state: "Dhaka Division", country: "Bangladesh", guideKey: "bd/tangail" },
  { slug: "savar", city: "Savar", state: "Dhaka Division", country: "Bangladesh", guideKey: "bd/savar" },
  { slug: "tongi", city: "Tongi", state: "Dhaka Division", country: "Bangladesh", guideKey: "bd/tongi" },
  { slug: "narsingdi", city: "Narsingdi", state: "Dhaka Division", country: "Bangladesh", guideKey: "bd/narsingdi" },
  { slug: "pabna", city: "Pabna", state: "Rajshahi Division", country: "Bangladesh", guideKey: "bd/pabna" },
  { slug: "kushtia", city: "Kushtia", state: "Khulna Division", country: "Bangladesh", guideKey: "bd/kushtia" },
  { slug: "feni", city: "Feni", state: "Chattogram Division", country: "Bangladesh", guideKey: "bd/feni" },
  { slug: "noakhali", city: "Noakhali", state: "Chattogram Division", country: "Bangladesh", guideKey: "bd/noakhali" },
  { slug: "sirajganj", city: "Sirajganj", state: "Rajshahi Division", country: "Bangladesh", guideKey: "bd/sirajganj" },
  { slug: "chandpur-bangladesh", city: "Chandpur", state: "Chattogram Division", country: "Bangladesh", guideKey: "bd/chandpur" },
  { slug: "jamalpur-bangladesh", city: "Jamalpur", state: "Mymensingh Division", country: "Bangladesh", guideKey: "bd/jamalpur" },
  { slug: "faridpur", city: "Faridpur", state: "Dhaka Division", country: "Bangladesh", guideKey: "bd/faridpur" },
  { slug: "chapainawabganj", city: "Chapainawabganj", state: "Rajshahi Division", country: "Bangladesh", guideKey: "bd/chapainawabganj" },
  { slug: "saidpur-bangladesh", city: "Saidpur", state: "Rangpur Division", country: "Bangladesh", guideKey: "bd/saidpur" },

  // Sri Lanka (top 30 by population)
  { slug: "colombo", city: "Colombo", state: "Western Province", country: "Sri Lanka", guideKey: "lk/colombo" },
  { slug: "dehiwala", city: "Dehiwala", state: "Western Province", country: "Sri Lanka", guideKey: "lk/dehiwala" },
  { slug: "moratuwa", city: "Moratuwa", state: "Western Province", country: "Sri Lanka", guideKey: "lk/moratuwa" },
  { slug: "negombo", city: "Negombo", state: "Western Province", country: "Sri Lanka", guideKey: "lk/negombo" },
  { slug: "kandy", city: "Kandy", state: "Central Province", country: "Sri Lanka", guideKey: "lk/kandy" },
  { slug: "kalmunai", city: "Kalmunai", state: "Eastern Province", country: "Sri Lanka", guideKey: "lk/kalmunai" },
  { slug: "vavuniya", city: "Vavuniya", state: "Northern Province", country: "Sri Lanka", guideKey: "lk/vavuniya" },
  { slug: "galle", city: "Galle", state: "Southern Province", country: "Sri Lanka", guideKey: "lk/galle" },
  { slug: "trincomalee", city: "Trincomalee", state: "Eastern Province", country: "Sri Lanka", guideKey: "lk/trincomalee" },
  { slug: "batticaloa", city: "Batticaloa", state: "Eastern Province", country: "Sri Lanka", guideKey: "lk/batticaloa" },
  { slug: "jaffna", city: "Jaffna", state: "Northern Province", country: "Sri Lanka", guideKey: "lk/jaffna" },
  { slug: "katunayake", city: "Katunayake", state: "Western Province", country: "Sri Lanka", guideKey: "lk/katunayake" },
  { slug: "dambulla", city: "Dambulla", state: "Central Province", country: "Sri Lanka", guideKey: "lk/dambulla" },
  { slug: "kolonnawa", city: "Kolonnawa", state: "Western Province", country: "Sri Lanka", guideKey: "lk/kolonnawa" },
  { slug: "anuradhapura", city: "Anuradhapura", state: "North Central Province", country: "Sri Lanka", guideKey: "lk/anuradhapura" },
  { slug: "ratnapura", city: "Ratnapura", state: "Sabaragamuwa Province", country: "Sri Lanka", guideKey: "lk/ratnapura" },
  { slug: "badulla", city: "Badulla", state: "Uva Province", country: "Sri Lanka", guideKey: "lk/badulla" },
  { slug: "matara", city: "Matara", state: "Southern Province", country: "Sri Lanka", guideKey: "lk/matara" },
  { slug: "puttalam", city: "Puttalam", state: "North Western Province", country: "Sri Lanka", guideKey: "lk/puttalam" },
  { slug: "chilaw", city: "Chilaw", state: "North Western Province", country: "Sri Lanka", guideKey: "lk/chilaw" },
  { slug: "kurunegala", city: "Kurunegala", state: "North Western Province", country: "Sri Lanka", guideKey: "lk/kurunegala" },
  { slug: "kalutara", city: "Kalutara", state: "Western Province", country: "Sri Lanka", guideKey: "lk/kalutara" },
  { slug: "mannar-sri-lanka", city: "Mannar", state: "Northern Province", country: "Sri Lanka", guideKey: "lk/mannar" },
  { slug: "beruwala", city: "Beruwala", state: "Western Province", country: "Sri Lanka", guideKey: "lk/beruwala" },
  { slug: "matale", city: "Matale", state: "Central Province", country: "Sri Lanka", guideKey: "lk/matale" },
  { slug: "nuwara-eliya", city: "Nuwara Eliya", state: "Central Province", country: "Sri Lanka", guideKey: "lk/nuwara-eliya" },
  { slug: "gampaha", city: "Gampaha", state: "Western Province", country: "Sri Lanka", guideKey: "lk/gampaha" },
  { slug: "hambantota", city: "Hambantota", state: "Southern Province", country: "Sri Lanka", guideKey: "lk/hambantota" },
  { slug: "kegalle", city: "Kegalle", state: "Sabaragamuwa Province", country: "Sri Lanka", guideKey: "lk/kegalle" },
  { slug: "ja-ela", city: "Ja-ela", state: "Western Province", country: "Sri Lanka", guideKey: "lk/ja-ela" },

  // UAE (top 28 by population)
  { slug: "dubai", city: "Dubai", state: "Dubai", country: "UAE", guideKey: "ae/dubai" },
  { slug: "abu-dhabi", city: "Abu Dhabi", state: "Abu Dhabi", country: "UAE", guideKey: "ae/abu-dhabi" },
  { slug: "sharjah", city: "Sharjah", state: "Sharjah", country: "UAE", guideKey: "ae/sharjah" },
  { slug: "al-ain", city: "Al Ain", state: "Abu Dhabi", country: "UAE", guideKey: "ae/al-ain" },
  { slug: "ajman", city: "Ajman", state: "Ajman", country: "UAE", guideKey: "ae/ajman" },
  { slug: "ras-al-khaimah", city: "Ras Al Khaimah", state: "Ras al-Khaimah", country: "UAE", guideKey: "ae/ras-al-khaimah" },
  { slug: "fujairah", city: "Fujairah", state: "Fujairah", country: "UAE", guideKey: "ae/fujairah" },
  { slug: "umm-al-quwain", city: "Umm Al Quwain", state: "Umm al-Quwain", country: "UAE", guideKey: "ae/umm-al-quwain" },
  { slug: "khor-fakkan", city: "Khor Fakkan", state: "Sharjah", country: "UAE", guideKey: "ae/khor-fakkan" },
  { slug: "kalba", city: "Kalba", state: "Sharjah", country: "UAE", guideKey: "ae/kalba" },
  { slug: "dibba-al-fujairah", city: "Dibba Al Fujairah", state: "Fujairah", country: "UAE", guideKey: "ae/dibba-al-fujairah" },
  { slug: "dibba-al-hisn", city: "Dibba Al Hisn", state: "Sharjah", country: "UAE", guideKey: "ae/dibba-al-hisn" },
  { slug: "ghiyathi", city: "Ghiyathi", state: "Abu Dhabi", country: "UAE", guideKey: "ae/ghiyathi" },
  { slug: "liwa", city: "Liwa", state: "Abu Dhabi", country: "UAE", guideKey: "ae/liwa" },
  { slug: "al-dhaid", city: "Al Dhaid", state: "Sharjah", country: "UAE", guideKey: "ae/al-dhaid" },
  { slug: "hatta-uae", city: "Hatta", state: "Dubai", country: "UAE", guideKey: "ae/hatta" },
  { slug: "al-madam", city: "Al Madam", state: "Sharjah", country: "UAE", guideKey: "ae/al-madam" },
  { slug: "dalma", city: "Dalma", state: "Abu Dhabi", country: "UAE", guideKey: "ae/dalma" },
  { slug: "ad-daqdaqah", city: "Ad Daqdaqah", state: "Ras al-Khaimah", country: "UAE", guideKey: "ae/ad-daqdaqah" },
  { slug: "sha-am", city: "Sha'am", state: "Ras al-Khaimah", country: "UAE", guideKey: "ae/sha-am" },
  { slug: "falaj-al-mu-alla", city: "Falaj Al-Mu'alla", state: "Umm al-Quwain", country: "UAE", guideKey: "ae/falaj-al-mu-alla" },
  { slug: "al-hamriyah", city: "Al Hamriyah", state: "Sharjah", country: "UAE", guideKey: "ae/al-hamriyah" },
  { slug: "al-dhannah", city: "Al Dhannah", state: "Abu Dhabi", country: "UAE", guideKey: "ae/al-dhannah" },
  { slug: "mirbah", city: "Mirbah", state: "Fujairah", country: "UAE", guideKey: "ae/mirbah" },
  { slug: "masafi", city: "Masafi", state: "Fujairah", country: "UAE", guideKey: "ae/masafi" },
  { slug: "al-mirfa", city: "Al Mirfa", state: "Abu Dhabi", country: "UAE", guideKey: "ae/al-mirfa" },
  { slug: "sweihan", city: "Sweihan", state: "Abu Dhabi", country: "UAE", guideKey: "ae/sweihan" },
  { slug: "al-wiqan", city: "Al Wiqan", state: "Abu Dhabi", country: "UAE", guideKey: "ae/al-wiqan" },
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

/**
 * Every other Indian city in our database (~7,000, incl. small towns): city pages only, no locality pages.
 * Generated by scripts/build-listing-cities-india.mjs; slugs never clash with LISTING_CITIES / LISTING_STATES.
 */
export const LISTING_CITIES_INDIA_EXTRA: readonly ListingCity[] = (indiaExtra as [string, string, string][]).map(
  ([slug, city, state]) => ({ slug, city, state, country: "India", cityOnly: true }),
);

/**
 * Every other UAE city in our database (103): city pages and a page for every locality.
 * Generated by scripts/build-listing-cities-world.mjs AE; slugs never clash with the lists above.
 */
export const LISTING_CITIES_AE_EXTRA: readonly ListingCity[] = (aeExtra as [string, string, string, string][]).map(
  ([slug, city, state, guideKey]) => ({ slug, city, state, country: "UAE", guideKey }),
);

/**
 * Every other Nepal city in our database (252): city pages only, no locality pages (for now).
 * Generated by scripts/build-listing-cities-world.mjs NP; slugs never clash with the lists above.
 */
export const LISTING_CITIES_NP_EXTRA: readonly ListingCity[] = (npExtra as [string, string, string, string][]).map(
  ([slug, city, state, guideKey]) => ({ slug, city, state, country: "Nepal", guideKey, cityOnly: true }),
);

type ExtraRow = [slug: string, city: string, state: string, guideKey: string];
const cityOnlyList = (rows: unknown, country: ListingCity["country"]): readonly ListingCity[] =>
  (rows as ExtraRow[]).map(([slug, city, state, guideKey]) => ({ slug, city, state, country, guideKey: guideKey || undefined, cityOnly: true }));

/**
 * Every city we have in the UK (1,660), Malaysia (483), Ireland (264) and Australia (1,193): city pages only,
 * no locality pages. Generated by scripts/build-listing-cities-world.mjs GB|MY|IE|AU; slugs never clash.
 */
export const LISTING_CITIES_UK_EXTRA = cityOnlyList(ukExtra, "United Kingdom");
export const LISTING_CITIES_MY_EXTRA = cityOnlyList(myExtra, "Malaysia");
export const LISTING_CITIES_IE_EXTRA = cityOnlyList(ieExtra, "Ireland");
export const LISTING_CITIES_AU_EXTRA = cityOnlyList(auExtra, "Australia");
/** Every US city in the 50 states and DC (7,522): city pages only. */
export const LISTING_CITIES_US_EXTRA = cityOnlyList(usExtra, "United States");
/** Every Swiss city in the 26 cantons (1,112): city pages only. */
export const LISTING_CITIES_CH_EXTRA = cityOnlyList(chExtra, "Switzerland");
/** Every Canadian city in the 13 provinces and territories (1,480): city pages only. */
export const LISTING_CITIES_CA_EXTRA = cityOnlyList(caExtra, "Canada");

const CITY_BY_SLUG = new Map<string, ListingCity>(
  [
    ...LISTING_CITIES_UK_EXTRA,
    ...LISTING_CITIES_MY_EXTRA,
    ...LISTING_CITIES_IE_EXTRA,
    ...LISTING_CITIES_AU_EXTRA,
    ...LISTING_CITIES_US_EXTRA,
    ...LISTING_CITIES_CH_EXTRA,
    ...LISTING_CITIES_CA_EXTRA,
    ...LISTING_CITIES_INDIA_EXTRA,
    ...LISTING_CITIES_AE_EXTRA,
    ...LISTING_CITIES_NP_EXTRA,
    ...LISTING_STATES,
    ...LISTING_CITIES,
  ].map((c) => [c.slug, c]),
);

export function getListingCity(slug: string): ListingCity | undefined {
  return CITY_BY_SLUG.get(slug.toLowerCase());
}

/** Every listing page that has city-level pages (/<path>/<city>). */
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
  "/post-project",
  "/flatmates/post",
  "/list-your-hotel",
  "/list-construction-company",
  "/list-pandit-services",
  "/become-property-advisor",
] as const;

/** Name to show for a listing place: state/province slugs (e.g. /delhi) have an empty city. */
export const listingPlaceName = (c: ListingCity): string => c.city || c.state;
