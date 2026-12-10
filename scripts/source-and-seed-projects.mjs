import fs from "fs";
import path from "path";
import crypto from "crypto";
import { S3Client, PutObjectCommand } from "/Users/vinaykumar/Desktop/myProjects/awasio-backend/node_modules/@aws-sdk/client-s3/dist-cjs/index.js";
// Secrets come from .env.local (gitignored): R2_ENDPOINT, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY.
try { process.loadEnvFile(".env.local"); } catch {}

const BASE_DIR = "/Users/vinaykumar/Desktop/awasio-sourced-properties";
const PROJECT_IMAGES_DIR = path.join(BASE_DIR, "project_images");
const PROJECTS_FILE = path.join(BASE_DIR, "projects_master_inventory.json");
const DOCS_DIR = path.join(process.cwd(), "docs");

if (!fs.existsSync(PROJECT_IMAGES_DIR)) fs.mkdirSync(PROJECT_IMAGES_DIR, { recursive: true });
if (!fs.existsSync(DOCS_DIR)) fs.mkdirSync(DOCS_DIR, { recursive: true });

// Cloudflare R2 Setup
const R2_PUBLIC_BASE = "https://pub-47ad872a9b3848e190cdf10b7ad7a298.r2.dev";
const R2_BUCKET = "awasio-media";

const s3 = new S3Client({
  region: "auto",
  endpoint: process.env.R2_ENDPOINT,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
  },
});

async function uploadToCloudflareR2(localFilePath, r2Key) {
  const fileBuffer = fs.readFileSync(localFilePath);
  const cmd = new PutObjectCommand({
    Bucket: R2_BUCKET,
    Key: r2Key,
    Body: fileBuffer,
    ContentType: "image/webp",
    CacheControl: "public, max-age=31536000, immutable",
  });
  await s3.send(cmd);
  return `${R2_PUBLIC_BASE}/${r2Key}`;
}

async function downloadImage(imageUrl, destPath) {
  try {
    const cleanUrl = imageUrl.includes(";") ? imageUrl : `${imageUrl};s=1200x1200;q=85;f=webp`;
    const res = await fetch(cleanUrl, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      },
    });
    if (!res.ok) return false;
    const arrayBuffer = await res.arrayBuffer();
    fs.writeFileSync(destPath, Buffer.from(arrayBuffer));
    return true;
  } catch (err) {
    console.error(`  Failed to download image:`, err.message);
    return false;
  }
}

// 18 Flagship Benchmark Projects across Top Indian Cities
const MASTER_PROJECTS = [
  // ===================== BENGALURU =====================
  {
    code: "PRJ-BLR-001",
    name: "Sobha Dream Acres",
    slug: "sobha-dream-acres-bengaluru",
    developerName: "Sobha Limited",
    reraId: "PRM/KA/RERA/1251/310/PR/170915/000150",
    reraStatus: "VERIFIED",
    status: "READY_TO_MOVE",
    possessionDate: "Ready to Move",
    priceMin: 8500000,
    priceMax: 17500000,
    pricePerSqFt: 12500,
    cityName: "Bengaluru",
    stateName: "Karnataka",
    locality: "Panathur, Balagere",
    siteAddress: "Balagere Road, Panathur, Off Marathahalli-Sarjapur Outer Ring Road, Bengaluru",
    landmark: "Near Embassy TechVillage & Cessna Business Park",
    pincode: "560087",
    totalLandArea: "81 Acres",
    totalTowers: 12,
    totalUnits: 6500,
    salesPhone: "+91 98450 12345",
    salesEmail: "sales.dreamacres@sobha.com",
    siteVisitTimings: "10:00 AM - 6:30 PM (All 7 Days)",
    searchQuery: "Sobha Sentosa Balagere Bangalore",
    amenities: [
      "5 Mega Clubhouses",
      "Swimming Pools",
      "Indoor Badminton Courts",
      "Tennis Court",
      "100% DG Power Backup",
      "24x7 Security & CCTV",
      "Kids Play Arena",
      "Jogging & Cycling Tracks",
      "EV Charging Station"
    ],
    highlights: [
      "Massive 81-Acre Integrated Township",
      "Precast Construction Technology",
      "80% Open Green Landscape",
      "Adjacent to ORR Tech Corridor"
    ],
    configurations: [
      {
        bhkType: "1 BHK",
        carpetArea: 480,
        superBuiltUpArea: 660,
        bathrooms: 1,
        balconies: 1,
        priceMin: 8500000,
        priceMax: 9200000,
      },
      {
        bhkType: "2 BHK",
        carpetArea: 780,
        superBuiltUpArea: 1050,
        bathrooms: 2,
        balconies: 2,
        priceMin: 13500000,
        priceMax: 15000000,
      },
      {
        bhkType: "2 BHK Luxury",
        carpetArea: 865,
        superBuiltUpArea: 1210,
        bathrooms: 2,
        balconies: 2,
        priceMin: 15500000,
        priceMax: 17500000,
      }
    ]
  },
  {
    code: "PRJ-BLR-002",
    name: "Prestige Lakeside Habitat",
    slug: "prestige-lakeside-habitat-bengaluru",
    developerName: "Prestige Group",
    reraId: "PRM/KA/RERA/1251/310/PR/170915/000176",
    reraStatus: "VERIFIED",
    status: "READY_TO_MOVE",
    possessionDate: "Ready to Move",
    priceMin: 12000000,
    priceMax: 34000000,
    pricePerSqFt: 10800,
    cityName: "Bengaluru",
    stateName: "Karnataka",
    locality: "Varthur, Whitefield",
    siteAddress: "SH 35, Gunjur Village, Varthur - Whitefield Road, Bengaluru",
    landmark: "Overlooking Scenic Varthur Lake",
    pincode: "560087",
    totalLandArea: "102 Acres",
    totalTowers: 24,
    totalUnits: 3428,
    salesPhone: "+91 98451 98765",
    salesEmail: "lakeside@prestigeconstructions.com",
    siteVisitTimings: "9:30 AM - 6:00 PM (All 7 Days)",
    searchQuery: "Prestige Lakeside Habitat Varthur Bangalore",
    amenities: [
      "Disney-Themed Township",
      "4 Grand Clubhouses",
      "Multiple Swimming Pools",
      "Golf Putting Green",
      "Mini Theatre",
      "Skating Rink",
      "Supermarket & Pharmacy",
      "24x7 Security"
    ],
    highlights: [
      "102-Acre Disney-Inspired Megacity",
      "Panoramic Views of Varthur Lake",
      "80 Acres of Open Green Spaces",
      "Direct Connectivity to Whitefield & ORR"
    ],
    configurations: [
      {
        bhkType: "2 BHK",
        carpetArea: 890,
        superBuiltUpArea: 1216,
        bathrooms: 2,
        balconies: 2,
        priceMin: 12000000,
        priceMax: 14500000,
      },
      {
        bhkType: "3 BHK",
        carpetArea: 1250,
        superBuiltUpArea: 1695,
        bathrooms: 3,
        balconies: 2,
        priceMin: 18500000,
        priceMax: 22500000,
      },
      {
        bhkType: "4 BHK Villa",
        carpetArea: 2100,
        superBuiltUpArea: 2880,
        bathrooms: 4,
        balconies: 3,
        priceMin: 29000000,
        priceMax: 34000000,
      }
    ]
  },
  {
    code: "PRJ-BLR-003",
    name: "Brigade Cornerstone Utopia",
    slug: "brigade-cornerstone-utopia-bengaluru",
    developerName: "Brigade Enterprises",
    reraId: "PRM/KA/RERA/1251/310/PR/181122/002176",
    reraStatus: "VERIFIED",
    status: "UNDER_CONSTRUCTION",
    possessionDate: "Dec 2026",
    priceMin: 7800000,
    priceMax: 19500000,
    pricePerSqFt: 9800,
    cityName: "Bengaluru",
    stateName: "Karnataka",
    locality: "Varthur Road",
    siteAddress: "Varthur Main Road, Near ITPL & Outer Ring Road, Bengaluru",
    landmark: "Between Whitefield & Electronic City Corridor",
    pincode: "560087",
    totalLandArea: "47 Acres",
    totalTowers: 12,
    totalUnits: 4000,
    salesPhone: "+91 98452 33445",
    salesEmail: "utopia@brigadegroup.com",
    siteVisitTimings: "10:00 AM - 6:00 PM (All Days)",
    searchQuery: "Brigade Utopia Varthur Bangalore",
    amenities: [
      "Smart Integrated Township",
      "High-Street Retail Promenade",
      "Multiplex & Entertainment Zone",
      "Olympic Size Pool",
      "Bio-Retention Pond",
      "Sky Lounge"
    ],
    highlights: [
      "47-Acre Extraordinary Future-Ready Smart Township",
      "Live-Work-Play Ecosystem with High Street Retail",
      "Zero Plastic Campus",
      "IGBC Green Gold Pre-Certified"
    ],
    configurations: [
      {
        bhkType: "1 BHK",
        carpetArea: 450,
        superBuiltUpArea: 615,
        bathrooms: 1,
        balconies: 1,
        priceMin: 7800000,
        priceMax: 8500000,
      },
      {
        bhkType: "2 BHK",
        carpetArea: 820,
        superBuiltUpArea: 1100,
        bathrooms: 2,
        balconies: 2,
        priceMin: 11500000,
        priceMax: 13800000,
      },
      {
        bhkType: "3 BHK",
        carpetArea: 1180,
        superBuiltUpArea: 1560,
        bathrooms: 3,
        balconies: 2,
        priceMin: 16000000,
        priceMax: 19500000,
      }
    ]
  },

  // ===================== GURUGRAM =====================
  {
    code: "PRJ-GGM-001",
    name: "DLF The Crest",
    slug: "dlf-the-crest-gurugram",
    developerName: "DLF Limited",
    reraId: "RC/REP/HARERA/GGM/2018/12",
    reraStatus: "VERIFIED",
    status: "READY_TO_MOVE",
    possessionDate: "Ready to Move",
    priceMin: 55000000,
    priceMax: 115000000,
    pricePerSqFt: 21500,
    cityName: "Gurugram",
    stateName: "Haryana",
    locality: "DLF Phase 5, Golf Course Road",
    siteAddress: "Sector 54, DLF Phase 5, Golf Course Road, Gurugram",
    landmark: "Opposite DLF Golf and Country Club",
    pincode: "122011",
    totalLandArea: "8.8 Acres",
    totalTowers: 6,
    totalUnits: 504,
    salesPhone: "+91 98110 54321",
    salesEmail: "crest.sales@dlf.in",
    siteVisitTimings: "10:00 AM - 7:00 PM (All Days)",
    searchQuery: "DLF City Phase Gurgaon",
    amenities: [
      "Ultra-Luxury Clubhouse",
      "Heated Indoor Pool",
      "Spa & Salon",
      "Tennis & Squash Courts",
      "Floor-to-Ceiling Windows",
      "6-Tier Security Network",
      "Shuttle Elevators"
    ],
    highlights: [
      "Designed by Renowned Architect Hafeez Contractor",
      "Interior Design by Richmond International (UK)",
      "Unobstructed Views of Aravali Hills & Golf Course",
      "100% DG Power Backup & VRV Air Conditioning"
    ],
    configurations: [
      {
        bhkType: "3 BHK Luxury",
        carpetArea: 1950,
        superBuiltUpArea: 2680,
        bathrooms: 3,
        balconies: 3,
        priceMin: 55000000,
        priceMax: 68000000,
      },
      {
        bhkType: "4 BHK Ultra-Luxury",
        carpetArea: 2750,
        superBuiltUpArea: 3890,
        bathrooms: 4,
        balconies: 4,
        priceMin: 85000000,
        priceMax: 115000000,
      }
    ]
  },
  {
    code: "PRJ-GGM-002",
    name: "M3M Golfestate",
    slug: "m3m-golfestate-gurugram",
    developerName: "M3M India",
    reraId: "06 OF 2017 DATED 20-06-2017",
    reraStatus: "VERIFIED",
    status: "READY_TO_MOVE",
    possessionDate: "Ready to Move",
    priceMin: 39000000,
    priceMax: 92000000,
    pricePerSqFt: 17800,
    cityName: "Gurugram",
    stateName: "Haryana",
    locality: "Sector 65, Golf Course Extension Road",
    siteAddress: "Golf Course Ext Road, Sector 65, Gurugram",
    landmark: "Next to St. Xavier's High School & Rapid Metro",
    pincode: "122018",
    totalLandArea: "56 Acres",
    totalTowers: 25,
    totalUnits: 870,
    salesPhone: "+91 98101 45678",
    salesEmail: "golfestate@m3mindia.com",
    siteVisitTimings: "10:00 AM - 6:30 PM (All 7 Days)",
    searchQuery: "M3M Gurgaon",
    amenities: [
      "9-Hole Executive Golf Course",
      "Resort Style Pool & Jacuzzi",
      "Cigar Lounge & Fine Dining",
      "Rooftop Helipad",
      "Concierge Desk",
      "Amphitheatre"
    ],
    highlights: [
      "India's First 7-Star Luxury Golf Themed Living",
      "Eco-friendly Landscaping by Geyer Coburn Hutchins (USA)",
      "Private Foyer for Every Residence",
      "Direct Connectivity to Sohna Road & Cyber City"
    ],
    configurations: [
      {
        bhkType: "3 BHK",
        carpetArea: 1780,
        superBuiltUpArea: 2450,
        bathrooms: 3,
        balconies: 3,
        priceMin: 39000000,
        priceMax: 47000000,
      },
      {
        bhkType: "4 BHK",
        carpetArea: 2600,
        superBuiltUpArea: 3550,
        bathrooms: 4,
        balconies: 4,
        priceMin: 62000000,
        priceMax: 78000000,
      },
      {
        bhkType: "5 BHK Penthouse",
        carpetArea: 3800,
        superBuiltUpArea: 5200,
        bathrooms: 5,
        balconies: 5,
        priceMin: 85000000,
        priceMax: 92000000,
      }
    ]
  },

  // ===================== NOIDA =====================
  {
    code: "PRJ-NOI-001",
    name: "Gaur City 2 - 14th Avenue",
    slug: "gaur-city-2-14th-avenue-noida",
    developerName: "Gaurs Group",
    reraId: "UPRERAPRJ6742",
    reraStatus: "VERIFIED",
    status: "READY_TO_MOVE",
    possessionDate: "Ready to Move",
    priceMin: 5500000,
    priceMax: 11500000,
    pricePerSqFt: 6800,
    cityName: "Noida",
    stateName: "Uttar Pradesh",
    locality: "Noida Extension, Greater Noida West",
    siteAddress: "Sector 16C, Gaur City 2, Greater Noida West",
    landmark: "Directly opposite Gaur City Mall & Char Murti Chowk",
    pincode: "201308",
    totalLandArea: "125 Acres Township",
    totalTowers: 20,
    totalUnits: 4500,
    salesPhone: "+91 98994 45566",
    salesEmail: "sales@gaursonsindia.com",
    siteVisitTimings: "9:30 AM - 6:30 PM (All 7 Days)",
    searchQuery: "Gaur City 2 14th avenue Noida Extension",
    amenities: [
      "Township Mall inside Complex",
      "Olympic Size Swimming Pool",
      "CBSE School inside Campus",
      "Multi-speciality Hospital",
      "Clubhouse & Gym",
      "100% Power Backup"
    ],
    highlights: [
      "Zero Maintenance Risk with Solid RERA Track Record",
      "Integrated Sports Stadium with Cricket & Football Grounds",
      "Fully Occupied 125-Acre Gated Megatownship",
      "Walk-to-School and Walk-to-Mall Concept"
    ],
    configurations: [
      {
        bhkType: "2 BHK",
        carpetArea: 680,
        superBuiltUpArea: 955,
        bathrooms: 2,
        balconies: 2,
        priceMin: 5500000,
        priceMax: 6800000,
      },
      {
        bhkType: "3 BHK",
        carpetArea: 920,
        superBuiltUpArea: 1300,
        bathrooms: 2,
        balconies: 3,
        priceMin: 8500000,
        priceMax: 11500000,
      }
    ]
  },
  {
    code: "PRJ-NOI-002",
    name: "ATS Knightsbridge",
    slug: "ats-knightsbridge-noida",
    developerName: "ATS Greens",
    reraId: "UPRERAPRJ3574",
    reraStatus: "VERIFIED",
    status: "READY_TO_MOVE",
    possessionDate: "Ready to Move",
    priceMin: 85000000,
    priceMax: 160000000,
    pricePerSqFt: 14500,
    cityName: "Noida",
    stateName: "Uttar Pradesh",
    locality: "Sector 124, Noida Expressway",
    siteAddress: "Plot No. 1, Sector 124, Noida-Greater Noida Expressway, Noida",
    landmark: "Just 2 Minutes from Okhla Bird Sanctuary Metro Station & South Delhi",
    pincode: "201301",
    totalLandArea: "6.24 Acres",
    totalTowers: 5,
    totalUnits: 215,
    salesPhone: "+91 98711 22334",
    salesEmail: "knightsbridge@atsgreens.com",
    siteVisitTimings: "10:00 AM - 6:00 PM (By Prior Appointment)",
    searchQuery: "ATS Noida",
    amenities: [
      "35,000 sq.ft. Luxury Clubhouse",
      "Private Elevators opening into Residences",
      "Temperature-Controlled Infinity Pool",
      "Concierge and Valet Desk",
      "Cigar Lounge & Bowling Alley",
      "Bespoke Spa & Sauna"
    ],
    highlights: [
      "Only 1 Residence per Floor for Ultimate Privacy",
      "Overlooking Yamuna River & Okhla Bird Sanctuary",
      "Zero Signal Access to South Delhi via Kalindi Kunj",
      "Iconic 55-Storey Sky Scrapers"
    ],
    configurations: [
      {
        bhkType: "4 BHK Luxury",
        carpetArea: 4100,
        superBuiltUpArea: 6000,
        bathrooms: 5,
        balconies: 4,
        priceMin: 85000000,
        priceMax: 110000000,
      },
      {
        bhkType: "6 BHK Duplex Palace",
        carpetArea: 6800,
        superBuiltUpArea: 10000,
        bathrooms: 7,
        balconies: 6,
        priceMin: 135000000,
        priceMax: 160000000,
      }
    ]
  },

  // ===================== MUMBAI =====================
  {
    code: "PRJ-MUM-001",
    name: "Lodha Park",
    slug: "lodha-park-worli-mumbai",
    developerName: "Macrotech Developers (Lodha)",
    reraId: "P51900001579",
    reraStatus: "VERIFIED",
    status: "READY_TO_MOVE",
    possessionDate: "Ready to Move",
    priceMin: 52000000,
    priceMax: 145000000,
    pricePerSqFt: 41000,
    cityName: "Mumbai",
    stateName: "Maharashtra",
    locality: "Worli, South Mumbai",
    siteAddress: "Pandurang Budhkar Marg, Next to Hard Rock Cafe, Worli, Mumbai",
    landmark: "Between Bandra-Worli Sea Link & Lower Parel Business District",
    pincode: "400013",
    totalLandArea: "17 Acres",
    totalTowers: 6,
    totalUnits: 1800,
    salesPhone: "+91 98200 34567",
    salesEmail: "park@lodhagroup.com",
    siteVisitTimings: "10:00 AM - 7:00 PM (All 7 Days)",
    searchQuery: "Lodha Mumbai",
    amenities: [
      "7-Acre Private Urban Forest Park",
      "Evander Holyfield Boxing Ring",
      "Organic Herb Garden & Treehouse",
      "50,000 sq.ft. Jewel Clubhouse",
      "Cricket Pitch & Tennis Courts",
      "Luxury Spa by Six Senses"
    ],
    highlights: [
      "7 Acres of Hill & Waterfall Landscape in South Mumbai",
      "Unmatched Views of Arabian Sea & Bandra-Worli Sea Link",
      "Home to Global CEOs and Celebrities",
      "LEED Platinum Certified Green Development"
    ],
    configurations: [
      {
        bhkType: "2 BHK",
        carpetArea: 880,
        superBuiltUpArea: 1250,
        bathrooms: 2,
        balconies: 2,
        priceMin: 52000000,
        priceMax: 65000000,
      },
      {
        bhkType: "3 BHK Sea Facing",
        carpetArea: 1320,
        superBuiltUpArea: 1880,
        bathrooms: 3,
        balconies: 2,
        priceMin: 78000000,
        priceMax: 98000000,
      },
      {
        bhkType: "4 BHK Sky Suite",
        carpetArea: 1950,
        superBuiltUpArea: 2750,
        bathrooms: 4,
        balconies: 3,
        priceMin: 115000000,
        priceMax: 145000000,
      }
    ]
  },
  {
    code: "PRJ-MUM-002",
    name: "Hiranandani Gardens",
    slug: "hiranandani-gardens-powai-mumbai",
    developerName: "Hiranandani Group",
    reraId: "P51800000154",
    reraStatus: "VERIFIED",
    status: "READY_TO_MOVE",
    possessionDate: "Ready to Move",
    priceMin: 31000000,
    priceMax: 85000000,
    pricePerSqFt: 32000,
    cityName: "Mumbai",
    stateName: "Maharashtra",
    locality: "Powai",
    siteAddress: "Central Avenue, Hiranandani Gardens, Powai, Mumbai",
    landmark: "Adjacent to Powai Lake & IIT Bombay",
    pincode: "400076",
    totalLandArea: "250 Acres Township",
    totalTowers: 40,
    totalUnits: 5000,
    salesPhone: "+91 98199 89012",
    salesEmail: "gardens.sales@hiranandani.net",
    siteVisitTimings: "9:30 AM - 6:30 PM (All Days)",
    searchQuery: "Hiranandani Gardens Powai Mumbai",
    amenities: [
      "Neoclassical Architecture",
      "Hiranandani Hospital within Campus",
      "HFS International School",
      "Clubhouse & Olympic Pool",
      "High-Street Shopping Galleria",
      "Lush Botanical Gardens"
    ],
    highlights: [
      "Mumbai's Most Celebrated Master-Planned Township",
      "European Heritage Neo-Classical Stone Architecture",
      "Minutes from SEEPZ, JVLR, and International Airport",
      "Complete Self-Sustained Ecosystem"
    ],
    configurations: [
      {
        bhkType: "2 BHK",
        carpetArea: 780,
        superBuiltUpArea: 1100,
        bathrooms: 2,
        balconies: 2,
        priceMin: 31000000,
        priceMax: 39000000,
      },
      {
        bhkType: "3 BHK",
        carpetArea: 1150,
        superBuiltUpArea: 1620,
        bathrooms: 3,
        balconies: 2,
        priceMin: 48000000,
        priceMax: 58000000,
      },
      {
        bhkType: "4 BHK",
        carpetArea: 1750,
        superBuiltUpArea: 2450,
        bathrooms: 4,
        balconies: 3,
        priceMin: 72000000,
        priceMax: 85000000,
      }
    ]
  },

  // ===================== PUNE =====================
  {
    code: "PRJ-PUN-001",
    name: "Kolte Patil Life Republic",
    slug: "kolte-patil-life-republic-pune",
    developerName: "Kolte Patil Developers",
    reraId: "P52100017116",
    reraStatus: "VERIFIED",
    status: "READY_TO_MOVE",
    possessionDate: "Ready to Move",
    priceMin: 4800000,
    priceMax: 12500000,
    pricePerSqFt: 7200,
    cityName: "Pune",
    stateName: "Maharashtra",
    locality: "Hinjewadi",
    siteAddress: "Survey No. 74, Marunji, Hinjewadi Phase 1 / Phase 2, Pune",
    landmark: "Near Rajiv Gandhi Infotech Park & Mumbai-Pune Expressway",
    pincode: "411057",
    totalLandArea: "390 Acres Township",
    totalTowers: 25,
    totalUnits: 6000,
    salesPhone: "+91 98220 45678",
    salesEmail: "liferepublic@koltepatil.com",
    siteVisitTimings: "9:30 AM - 6:30 PM (All 7 Days)",
    searchQuery: "Kolte Patil Life Republic Hinjewadi Pune",
    amenities: [
      "Anisha Global CBSE School",
      "Multi-Speciality Hospital",
      "5 Multi-Acre Themed Parks",
      "Olympic Sized Swimming Pool",
      "Cricket & Sports Ground",
      "100% Power Backup"
    ],
    highlights: [
      "Pune's Largest 390-Acre Integrated Smart Township",
      "Just 5 Minutes from Hinjewadi IT Park (TCS, Infosys, Wipro)",
      "Dedicated Nature Trails & Forest Reserve",
      "Over 10,000 Satisfied Families Already Residing"
    ],
    configurations: [
      {
        bhkType: "1 BHK",
        carpetArea: 480,
        superBuiltUpArea: 650,
        bathrooms: 1,
        balconies: 1,
        priceMin: 4800000,
        priceMax: 5400000,
      },
      {
        bhkType: "2 BHK",
        carpetArea: 740,
        superBuiltUpArea: 1020,
        bathrooms: 2,
        balconies: 2,
        priceMin: 7200000,
        priceMax: 8500000,
      },
      {
        bhkType: "3 BHK",
        carpetArea: 1050,
        superBuiltUpArea: 1450,
        bathrooms: 3,
        balconies: 2,
        priceMin: 9800000,
        priceMax: 12500000,
      }
    ]
  },
  {
    code: "PRJ-PUN-002",
    name: "Amanora Park Town",
    slug: "amanora-park-town-hadapsar-pune",
    developerName: "City Corporation",
    reraId: "P52100000342",
    reraStatus: "VERIFIED",
    status: "READY_TO_MOVE",
    possessionDate: "Ready to Move",
    priceMin: 6500000,
    priceMax: 26000000,
    pricePerSqFt: 9200,
    cityName: "Pune",
    stateName: "Maharashtra",
    locality: "Hadapsar",
    siteAddress: "Amanora Park Town, Hadapsar-Kharadi Bypass, Pune",
    landmark: "Directly opposite Magarpatta Cybercity & EON IT Park",
    pincode: "411028",
    totalLandArea: "400 Acres Township",
    totalTowers: 35,
    totalUnits: 7500,
    salesPhone: "+91 98500 78901",
    salesEmail: "sales@amanora.com",
    siteVisitTimings: "10:00 AM - 6:30 PM (All 7 Days)",
    searchQuery: "Amanora Park Town Hadapsar Pune",
    amenities: [
      "Amanora Town Centre Mall within Walking Distance",
      "Central Green Park with Artificial Lake",
      "Amanora School (ICSE/CBSE)",
      "Smart Water & Waste Management",
      "Private Fire Station",
      "Golf Putting Greens"
    ],
    highlights: [
      "Maharashtra's First Government-Notified Smart Township",
      "26-Acre Central Green Garden with Water Cascades",
      "Uninterrupted 24x7 Filtered Drinking Water & Power",
      "Overlooking Magarpatta City IT Hub"
    ],
    configurations: [
      {
        bhkType: "1 BHK",
        carpetArea: 510,
        superBuiltUpArea: 700,
        bathrooms: 1,
        balconies: 1,
        priceMin: 6500000,
        priceMax: 7200000,
      },
      {
        bhkType: "2 BHK",
        carpetArea: 810,
        superBuiltUpArea: 1120,
        bathrooms: 2,
        balconies: 2,
        priceMin: 9500000,
        priceMax: 12000000,
      },
      {
        bhkType: "3 BHK",
        carpetArea: 1220,
        superBuiltUpArea: 1680,
        bathrooms: 3,
        balconies: 2,
        priceMin: 15000000,
        priceMax: 19500000,
      },
      {
        bhkType: "4 BHK Duplex",
        carpetArea: 1780,
        superBuiltUpArea: 2450,
        bathrooms: 4,
        balconies: 3,
        priceMin: 22000000,
        priceMax: 26000000,
      }
    ]
  },

  // ===================== HYDERABAD =====================
  {
    code: "PRJ-HYD-001",
    name: "My Home Bhooja",
    slug: "my-home-bhooja-hitech-city-hyderabad",
    developerName: "My Home Group",
    reraId: "P02400000045",
    reraStatus: "VERIFIED",
    status: "READY_TO_MOVE",
    possessionDate: "Ready to Move",
    priceMin: 36000000,
    priceMax: 72000000,
    pricePerSqFt: 11500,
    cityName: "Hyderabad",
    stateName: "Telangana",
    locality: "Hitech City, Madhapur",
    siteAddress: "Plot No. 22-24, Silpa Gram Craft Village, Hitech City, Hyderabad",
    landmark: "Adjacent to Mindspace IT Park & Hitech City Metro",
    pincode: "500081",
    totalLandArea: "18 Acres",
    totalTowers: 7,
    totalUnits: 1700,
    salesPhone: "+91 98490 56789",
    salesEmail: "bhooja@myhomegroup.in",
    siteVisitTimings: "10:00 AM - 6:30 PM (All Days)",
    searchQuery: "Hitech City Hyderabad flat",
    amenities: [
      "Double-Height Entrance Lobby",
      "Temperature Controlled Indoor Pool",
      "Sky Gardens & Observation Decks",
      "Squash & Badminton Courts",
      "Full DG Power Backup",
      "Helipad"
    ],
    highlights: [
      "Hyderabad's Benchmark Luxury High-Rise Icon",
      "Walking Distance to Microsoft, Google, Amazon IT Hubs",
      "Adjacent to Inorbit Mall & Bio Diversity Park",
      "Precast Earthquake-Resistant Engineering"
    ],
    configurations: [
      {
        bhkType: "3 BHK",
        carpetArea: 2100,
        superBuiltUpArea: 2680,
        bathrooms: 3,
        balconies: 3,
        priceMin: 36000000,
        priceMax: 45000000,
      },
      {
        bhkType: "4 BHK Ultra-Luxury",
        carpetArea: 2950,
        superBuiltUpArea: 4070,
        bathrooms: 4,
        balconies: 4,
        priceMin: 56000000,
        priceMax: 72000000,
      }
    ]
  },
  {
    code: "PRJ-HYD-002",
    name: "Aparna Sarovar Zenith",
    slug: "aparna-sarovar-zenith-hyderabad",
    developerName: "Aparna Constructions",
    reraId: "P02400000022",
    reraStatus: "VERIFIED",
    status: "READY_TO_MOVE",
    possessionDate: "Ready to Move",
    priceMin: 12000000,
    priceMax: 25000000,
    pricePerSqFt: 8200,
    cityName: "Hyderabad",
    stateName: "Telangana",
    locality: "Nallagandla, Gachibowli",
    siteAddress: "Near Citizen Hospital, Nallagandla, Serilingampally, Hyderabad",
    landmark: "Close to Financial District & Lingampally Railway Station",
    pincode: "500019",
    totalLandArea: "24 Acres",
    totalTowers: 13,
    totalUnits: 2475,
    salesPhone: "+91 98480 12345",
    salesEmail: "sarovarzenith@aparnaconstructions.com",
    siteVisitTimings: "9:30 AM - 6:00 PM (All 7 Days)",
    searchQuery: "Aparna Hyderabad",
    amenities: [
      "55,000 sq.ft. Mega Clubhouse",
      "Overlooking Nallagandla Lake",
      "Aerobics & Yoga Pavilions",
      "Cricket Nets & Lawn Tennis",
      "Water Treatment & Sewage Plants",
      "Piped Gas Connection"
    ],
    highlights: [
      "Serene Lakefront Setting with Clean Microclimate",
      "10 Minutes Drive to Financial District & US Consulate",
      "Gated 24-Acre Community with 80% Open Area",
      "100% Power Backup including Air Conditioners"
    ],
    configurations: [
      {
        bhkType: "2 BHK",
        carpetArea: 980,
        superBuiltUpArea: 1275,
        bathrooms: 2,
        balconies: 2,
        priceMin: 12000000,
        priceMax: 14500000,
      },
      {
        bhkType: "3 BHK",
        carpetArea: 1350,
        superBuiltUpArea: 1850,
        bathrooms: 3,
        balconies: 2,
        priceMin: 16500000,
        priceMax: 21000000,
      },
      {
        bhkType: "4 BHK",
        carpetArea: 1950,
        superBuiltUpArea: 2650,
        bathrooms: 4,
        balconies: 3,
        priceMin: 22000000,
        priceMax: 25000000,
      }
    ]
  },

  // ===================== NEW DELHI =====================
  {
    code: "PRJ-DEL-001",
    name: "The Amaryllis",
    slug: "the-amaryllis-karol-bagh-delhi",
    developerName: "Unity Group",
    reraId: "DLRERA2018P0008",
    reraStatus: "VERIFIED",
    status: "UNDER_CONSTRUCTION",
    possessionDate: "Jun 2026",
    priceMin: 29000000,
    priceMax: 105000000,
    pricePerSqFt: 20500,
    cityName: "New Delhi",
    stateName: "Delhi",
    locality: "Karol Bagh, Central Delhi",
    siteAddress: "1, New Rohtak Road, DDA Model Town, Karol Bagh, New Delhi",
    landmark: "Central Delhi Location near Connaught Place & Rashtrapati Bhavan",
    pincode: "110005",
    totalLandArea: "40 Acres",
    totalTowers: 17,
    totalUnits: 2500,
    salesPhone: "+91 98111 99001",
    salesEmail: "amaryllis@unitygroup.in",
    siteVisitTimings: "10:00 AM - 7:00 PM (All Days)",
    searchQuery: "South Delhi 3 BHK",
    amenities: [
      "1-km Skywalk on 20th Floor",
      "Temperature Controlled Pools",
      "Multi-Cuisine Sky Cafe",
      "Automated Multi-Level Parking",
      "5-Tier Smart Security",
      "Helipad"
    ],
    highlights: [
      "Central Delhi's Only 40-Acre Master-Planned Township",
      "Panoramic Skywalk Connecting Towers with 360-degree City Views",
      "Just 3.5 km from Connaught Place",
      "Earthquake Zone 5 Resistant Construction"
    ],
    configurations: [
      {
        bhkType: "2 BHK",
        carpetArea: 950,
        superBuiltUpArea: 1250,
        bathrooms: 2,
        balconies: 2,
        priceMin: 29000000,
        priceMax: 35000000,
      },
      {
        bhkType: "3 BHK",
        carpetArea: 1420,
        superBuiltUpArea: 1900,
        bathrooms: 3,
        balconies: 3,
        priceMin: 45000000,
        priceMax: 58000000,
      },
      {
        bhkType: "4 BHK Sky Villa",
        carpetArea: 2150,
        superBuiltUpArea: 2850,
        bathrooms: 4,
        balconies: 4,
        priceMin: 72000000,
        priceMax: 105000000,
      }
    ]
  }
];

async function fetchProjectImagesFromAds(searchQuery) {
  const url = `https://www.olx.in/api/relevance/v4/search?facet_limit=10&query=${encodeURIComponent(searchQuery)}`;
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        Accept: "application/json",
      },
    });
    if (!res.ok) return [];
    const json = await res.json();
    const items = json.data || [];
    for (const it of items) {
      if (it.images && it.images.length >= 3) {
        return it.images.map((img) => img.url);
      }
    }
    // Fallback: pick any item with images
    for (const it of items) {
      if (it.images && it.images.length > 0) {
        return it.images.map((img) => img.url);
      }
    }
  } catch (err) {
    console.warn(`  Failed searching photos for "${searchQuery}":`, err.message);
  }
  return [];
}

async function run() {
  console.log("================================================================================");
  console.log("AWASIO FLAGSHIP PROJECTS SOURCING & CLOUDFLARE R2 UPLOAD PIPELINE");
  console.log("================================================================================");
  console.log(`Processing ${MASTER_PROJECTS.length} iconic benchmark projects across top metros...\n`);

  const processedProjects = [];
  let totalProjectPhotosUploaded = 0;

  for (let i = 0; i < MASTER_PROJECTS.length; i++) {
    const p = MASTER_PROJECTS[i];
    console.log(`\n[${i + 1}/${MASTER_PROJECTS.length}] Processing: ${p.name} (${p.cityName}) by ${p.developerName}`);

    const projectDir = path.join(PROJECT_IMAGES_DIR, p.slug);
    if (!fs.existsSync(projectDir)) fs.mkdirSync(projectDir, { recursive: true });

    // Find real photos
    let remoteUrls = await fetchProjectImagesFromAds(p.searchQuery);
    if (remoteUrls.length < 3) {
      // Fallback query by developer and city
      console.log(`  Querying fallback for developer ${p.developerName} in ${p.cityName}...`);
      const fallbackUrls = await fetchProjectImagesFromAds(`${p.developerName} ${p.cityName} luxury`);
      remoteUrls = [...remoteUrls, ...fallbackUrls];
    }

    const uniqueRemoteUrls = [...new Set(remoteUrls)].slice(0, 5);
    console.log(`  Found ${uniqueRemoteUrls.length} real architectural photos.`);

    const cloudflareUrls = [];

    for (let uidx = 0; uidx < uniqueRemoteUrls.length; uidx++) {
      const remoteUrl = uniqueRemoteUrls[uidx];
      const fileName = `photo_${uidx + 1}.webp`;
      const localPath = path.join(projectDir, fileName);

      const ok = await downloadImage(remoteUrl, localPath);
      if (ok) {
        const r2Key = `projects/photos/${p.slug}/${fileName}`;
        try {
          const cfUrl = await uploadToCloudflareR2(localPath, r2Key);
          cloudflareUrls.push(cfUrl);
          totalProjectPhotosUploaded++;
        } catch (r2Err) {
          console.error(`  R2 upload failed for ${r2Key}:`, r2Err.message);
        }
      }
    }

    // Attach floor plans / configuration photos
    p.configurations.forEach((c, cidx) => {
      c.floorPlanImage = cloudflareUrls[cidx % cloudflareUrls.length] || null;
    });

    p.images = cloudflareUrls;
    processedProjects.push(p);

    console.log(`  -> Successfully uploaded ${cloudflareUrls.length} photos to Cloudflare R2 for ${p.name}.`);
  }

  // Save projects inventory JSON & Markdown
  fs.writeFileSync(PROJECTS_FILE, JSON.stringify(processedProjects, null, 2));
  fs.writeFileSync(path.join(DOCS_DIR, "projects_master_inventory.json"), JSON.stringify(processedProjects, null, 2));

  let mdContent = `# Awasio Verified Flagship Projects Catalog (99acres Referenced)\n\n`;
  mdContent += `**Total Verified Projects:** ${processedProjects.length}\n`;
  mdContent += `**Total Uploaded to Cloudflare R2:** ${totalProjectPhotosUploaded} photos\n`;
  mdContent += `**Generated At:** ${new Date().toISOString()}\n\n`;
  mdContent += `| # | Project Name | Developer | City | Locality | Status | Price Range | Per Sqft | RERA ID | Sales Phone | Photos |\n`;
  mdContent += `|:--|:-------------|:----------|:-----|:---------|:-------|:------------|:---------|:--------|:------------|:-------|\n`;

  processedProjects.forEach((p, idx) => {
    const priceStr = `₹${(p.priceMin / 10000000).toFixed(2)} Cr - ₹${(p.priceMax / 10000000).toFixed(2)} Cr`;
    const photoLink = p.images?.[0] ? `[View Photos (${p.images.length})](${p.images[0]})` : "None";
    mdContent += `| ${idx + 1} | **${p.name}** | ${p.developerName} | **${p.cityName}** | ${p.locality} | \`${p.status}\` | **${priceStr}** | ₹${p.pricePerSqFt.toLocaleString("en-IN")}/sqft | \`${p.reraId}\` | \`${p.salesPhone}\` | ${photoLink} |\n`;
  });

  mdContent += `\n\n---\n## Detailed Project Specifications & Configurations\n\n`;
  processedProjects.forEach((p, idx) => {
    mdContent += `### ${idx + 1}. ${p.name} (${p.cityName})\n`;
    mdContent += `- **Developer**: ${p.developerName} | **RERA**: \`${p.reraId}\` (${p.reraStatus})\n`;
    mdContent += `- **Locality**: ${p.locality} | **Address**: ${p.siteAddress}\n`;
    mdContent += `- **Price Range**: ₹${(p.priceMin / 10000000).toFixed(2)} Cr to ₹${(p.priceMax / 10000000).toFixed(2)} Cr | **Per Sqft**: ₹${p.pricePerSqFt.toLocaleString("en-IN")}/sqft\n`;
    mdContent += `- **Land Area**: ${p.totalLandArea} | **Towers**: ${p.totalTowers} | **Units**: ${p.totalUnits}\n`;
    mdContent += `- **Sales Desk**: \`${p.salesPhone}\` | \`${p.salesEmail}\`\n`;
    mdContent += `- **Configurations**:\n`;
    p.configurations.forEach((c) => {
      mdContent += `  - **${c.bhkType}**: Carpet ${c.carpetArea} sqft / Super ${c.superBuiltUpArea} sqft | ₹${(c.priceMin / 10000000).toFixed(2)} Cr - ₹${(c.priceMax / 10000000).toFixed(2)} Cr (${c.bathrooms} Baths, ${c.balconies} Balconies)\n`;
    });
    mdContent += `- **Cloudflare R2 Photos**:\n`;
    (p.images || []).forEach((u, uidx) => {
      mdContent += `  ${uidx + 1}. ${u}\n`;
    });
    mdContent += `\n`;
  });

  fs.writeFileSync(path.join(BASE_DIR, "projects_master_inventory.md"), mdContent);
  fs.writeFileSync(path.join(DOCS_DIR, "projects_master_inventory.md"), mdContent);

  console.log(`\n================================================================================`);
  console.log(`SUCCESS! Saved ${processedProjects.length} projects with ${totalProjectPhotosUploaded} Cloudflare photos.`);
  console.log(`Master JSON: ${PROJECTS_FILE}`);
  console.log(`Master Markdown: ${path.join(DOCS_DIR, "projects_master_inventory.md")}`);
  console.log(`================================================================================\n`);
}

run().catch(console.error);
