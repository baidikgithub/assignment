import type { Company, CompanyTier } from "./types";

export const DAY_COUNT = 4;
export const DAY_START_MIN = 9 * 60;
export const DAY_END_MIN = 18 * 60;
export const SLOT_MIN = 5;
export const ROOM_COUNT = 20;
export const STUDENT_COUNT = 800;

export const BRANCHES = [
  "CSE",
  "ECE",
  "EE",
  "ME",
  "CE",
  "CHE",
  "META",
  "ICE",
] as const;

export const BRANCH_WEIGHTS: Record<(typeof BRANCHES)[number], number> = {
  CSE: 0.28,
  ECE: 0.18,
  EE: 0.12,
  ME: 0.15,
  CE: 0.1,
  CHE: 0.07,
  META: 0.05,
  ICE: 0.05,
};

export const TIER_LABEL: Record<CompanyTier, string> = {
  super_dream: "Super Dream",
  dream: "Dream",
  mass: "Mass Recruiter",
  core: "Core",
  startup: "Startup / Consulting",
};

export const TIER_COLOR: Record<CompanyTier, string> = {
  super_dream: "#A78BFA",
  dream: "#60A5FA",
  mass: "#34D399",
  core: "#FBBF24",
  startup: "#FB7185",
};

export const DAY_NAMES = ["Day 1", "Day 2", "Day 3", "Day 4"] as const;

export const FIRST_NAMES = [
  "Aarav", "Aditi", "Ananya", "Arjun", "Diya", "Ishaan", "Kavya", "Rohan",
  "Sneha", "Vihaan", "Meera", "Kabir", "Priya", "Dev", "Nisha", "Rahul",
  "Anika", "Siddharth", "Pooja", "Krishna", "Isha", "Vikram", "Tanvi", "Ayaan",
  "Riya", "Harsh", "Sanjana", "Nikhil", "Aisha", "Yash", "Neha", "Karthik",
  "Shreya", "Manav", "Divya", "Aryan", "Kritika", "Samar", "Anjali", "Ritvik",
  "Myra", "Aditya", "Sana", "Varun", "Ira", "Kunal", "Tara", "Om",
];

export const LAST_NAMES = [
  "Sharma", "Patel", "Reddy", "Iyer", "Nair", "Gupta", "Khan", "Mehta",
  "Joshi", "Chopra", "Desai", "Kulkarni", "Banerjee", "Mukherjee", "Singh",
  "Das", "Pillai", "Rao", "Menon", "Agarwal", "Malhotra", "Bhat", "Ghosh",
  "Kapoor", "Verma", "Jain", "Choudhary", "Naidu", "Shetty", "Bose",
];

export const COMPANY_BLUEPRINTS: Array<
  Omit<Company, "id"> & { slug: string }
> = [
  { slug: "google", name: "Google", shortName: "GOOG", tier: "super_dream", priority: 100, cgpaCutoff: 8.5, interviewDurationMin: 45, panelCount: 2, allowedDays: [0], targetShortlist: 28, preferredBranches: ["CSE", "ECE"] },
  { slug: "microsoft", name: "Microsoft", shortName: "MSFT", tier: "super_dream", priority: 98, cgpaCutoff: 8.0, interviewDurationMin: 45, panelCount: 2, allowedDays: [0], targetShortlist: 32, preferredBranches: ["CSE", "ECE", "EE"] },
  { slug: "goldman", name: "Goldman Sachs", shortName: "GS", tier: "super_dream", priority: 96, cgpaCutoff: 8.0, interviewDurationMin: 40, panelCount: 2, allowedDays: [0], targetShortlist: 30, preferredBranches: ["CSE", "ECE", "EE", "ME"] },
  { slug: "amazon", name: "Amazon", shortName: "AMZN", tier: "super_dream", priority: 94, cgpaCutoff: 7.5, interviewDurationMin: 40, panelCount: 3, allowedDays: [0], targetShortlist: 45, preferredBranches: ["CSE", "ECE", "EE"] },
  { slug: "uber", name: "Uber", shortName: "UBER", tier: "dream", priority: 88, cgpaCutoff: 8.0, interviewDurationMin: 40, panelCount: 2, allowedDays: [0], targetShortlist: 28, preferredBranches: ["CSE"] },
  { slug: "atlassian", name: "Atlassian", shortName: "TEAM", tier: "dream", priority: 86, cgpaCutoff: 7.5, interviewDurationMin: 35, panelCount: 2, allowedDays: [0], targetShortlist: 35, preferredBranches: ["CSE", "ECE"] },
  { slug: "adobe", name: "Adobe", shortName: "ADBE", tier: "dream", priority: 84, cgpaCutoff: 7.5, interviewDurationMin: 30, panelCount: 2, allowedDays: [0, 1], targetShortlist: 50, preferredBranches: ["CSE", "ECE"] },
  { slug: "jpmorgan", name: "JP Morgan", shortName: "JPM", tier: "dream", priority: 83, cgpaCutoff: 7.5, interviewDurationMin: 35, panelCount: 2, allowedDays: [0, 1], targetShortlist: 40, preferredBranches: ["CSE", "ECE", "EE"] },
  { slug: "flipkart", name: "Flipkart", shortName: "FLPK", tier: "dream", priority: 82, cgpaCutoff: 7.0, interviewDurationMin: 30, panelCount: 3, allowedDays: [0, 1], targetShortlist: 60, preferredBranches: ["CSE", "ECE"] },
  { slug: "salesforce", name: "Salesforce", shortName: "CRM", tier: "dream", priority: 80, cgpaCutoff: 7.5, interviewDurationMin: 30, panelCount: 2, allowedDays: [1], targetShortlist: 40, preferredBranches: ["CSE"] },
  { slug: "qualcomm", name: "Qualcomm", shortName: "QCOM", tier: "dream", priority: 78, cgpaCutoff: 7.0, interviewDurationMin: 30, panelCount: 2, allowedDays: [1], targetShortlist: 45, preferredBranches: ["ECE", "EE", "CSE"] },
  { slug: "tcs", name: "TCS Digital", shortName: "TCS", tier: "mass", priority: 70, cgpaCutoff: 6.0, interviewDurationMin: 15, panelCount: 5, allowedDays: [0, 1], targetShortlist: 180, preferredBranches: ["CSE", "ECE", "EE", "ME", "ICE"] },
  { slug: "infosys", name: "Infosys", shortName: "INFY", tier: "mass", priority: 68, cgpaCutoff: 6.0, interviewDurationMin: 15, panelCount: 5, allowedDays: [0, 1], targetShortlist: 160, preferredBranches: ["CSE", "ECE", "EE", "ME", "CE"] },
  { slug: "wipro", name: "Wipro", shortName: "WIPR", tier: "mass", priority: 64, cgpaCutoff: 6.0, interviewDurationMin: 15, panelCount: 4, allowedDays: [1], targetShortlist: 140, preferredBranches: ["CSE", "ECE", "EE", "ME"] },
  { slug: "cognizant", name: "Cognizant", shortName: "CTSH", tier: "mass", priority: 62, cgpaCutoff: 6.0, interviewDurationMin: 15, panelCount: 4, allowedDays: [1, 2], targetShortlist: 140, preferredBranches: ["CSE", "ECE", "EE", "ICE"] },
  { slug: "accenture", name: "Accenture", shortName: "ACN", tier: "mass", priority: 60, cgpaCutoff: 6.0, interviewDurationMin: 20, panelCount: 4, allowedDays: [1, 2], targetShortlist: 120, preferredBranches: ["CSE", "ECE", "EE", "ME"] },
  { slug: "capgemini", name: "Capgemini", shortName: "CAPG", tier: "mass", priority: 56, cgpaCutoff: 6.0, interviewDurationMin: 15, panelCount: 3, allowedDays: [2], targetShortlist: 100, preferredBranches: ["CSE", "ECE", "ME"] },
  { slug: "ltimindtree", name: "LTIMindtree", shortName: "LTIM", tier: "mass", priority: 54, cgpaCutoff: 6.0, interviewDurationMin: 15, panelCount: 3, allowedDays: [2], targetShortlist: 90, preferredBranches: ["CSE", "ECE", "EE"] },
  { slug: "hcl", name: "HCLTech", shortName: "HCL", tier: "mass", priority: 52, cgpaCutoff: 6.0, interviewDurationMin: 15, panelCount: 3, allowedDays: [2, 3], targetShortlist: 90, preferredBranches: ["CSE", "ECE", "ICE"] },
  { slug: "bosch", name: "Bosch", shortName: "BOSCH", tier: "core", priority: 48, cgpaCutoff: 7.0, interviewDurationMin: 30, panelCount: 2, allowedDays: [1, 2], targetShortlist: 45, preferredBranches: ["ME", "EE", "ECE"] },
  { slug: "slb", name: "Schlumberger", shortName: "SLB", tier: "core", priority: 47, cgpaCutoff: 7.5, interviewDurationMin: 30, panelCount: 2, allowedDays: [1], targetShortlist: 25, preferredBranches: ["ME", "EE", "CHE", "PE"] },
  { slug: "siemens", name: "Siemens", shortName: "SIEM", tier: "core", priority: 46, cgpaCutoff: 7.0, interviewDurationMin: 30, panelCount: 2, allowedDays: [2], targetShortlist: 40, preferredBranches: ["EE", "ECE", "ME"] },
  { slug: "lnt", name: "L&T", shortName: "L&T", tier: "core", priority: 44, cgpaCutoff: 6.5, interviewDurationMin: 25, panelCount: 2, allowedDays: [2, 3], targetShortlist: 50, preferredBranches: ["CE", "ME", "EE"] },
  { slug: "reliance", name: "Reliance", shortName: "RIL", tier: "core", priority: 43, cgpaCutoff: 6.5, interviewDurationMin: 20, panelCount: 3, allowedDays: [2, 3], targetShortlist: 55, preferredBranches: ["CHE", "ME", "EE", "CSE"] },
  { slug: "tatasteel", name: "Tata Steel", shortName: "TATA", tier: "core", priority: 42, cgpaCutoff: 6.5, interviewDurationMin: 25, panelCount: 2, allowedDays: [2, 3], targetShortlist: 40, preferredBranches: ["META", "ME", "CE"] },
  { slug: "hul", name: "Hindustan Unilever", shortName: "HUL", tier: "core", priority: 41, cgpaCutoff: 7.0, interviewDurationMin: 30, panelCount: 2, allowedDays: [2, 3], targetShortlist: 35, preferredBranches: ["CHE", "CSE", "ME"] },
  { slug: "tatamotors", name: "Tata Motors", shortName: "TTMT", tier: "core", priority: 40, cgpaCutoff: 6.5, interviewDurationMin: 25, panelCount: 2, allowedDays: [3], targetShortlist: 40, preferredBranches: ["ME", "EE"] },
  { slug: "itc", name: "ITC", shortName: "ITC", tier: "core", priority: 38, cgpaCutoff: 7.0, interviewDurationMin: 25, panelCount: 2, allowedDays: [3], targetShortlist: 30, preferredBranches: ["CHE", "CSE"] },
  { slug: "phonepe", name: "PhonePe", shortName: "PHPE", tier: "startup", priority: 58, cgpaCutoff: 7.5, interviewDurationMin: 30, panelCount: 2, allowedDays: [1, 2], targetShortlist: 40, preferredBranches: ["CSE"] },
  { slug: "razorpay", name: "Razorpay", shortName: "Razor", tier: "startup", priority: 50, cgpaCutoff: 7.5, interviewDurationMin: 30, panelCount: 2, allowedDays: [2], targetShortlist: 30, preferredBranches: ["CSE"] },
  { slug: "zoho", name: "Zoho", shortName: "ZOHO", tier: "startup", priority: 45, cgpaCutoff: 6.5, interviewDurationMin: 25, panelCount: 3, allowedDays: [2, 3], targetShortlist: 70, preferredBranches: ["CSE", "ECE"] },
  { slug: "freshworks", name: "Freshworks", shortName: "FRSH", tier: "startup", priority: 40, cgpaCutoff: 7.0, interviewDurationMin: 30, panelCount: 2, allowedDays: [3], targetShortlist: 35, preferredBranches: ["CSE"] },
  { slug: "deloitte", name: "Deloitte", shortName: "DELO", tier: "startup", priority: 49, cgpaCutoff: 6.5, interviewDurationMin: 20, panelCount: 3, allowedDays: [2, 3], targetShortlist: 80, preferredBranches: ["CSE", "ECE", "ME", "EE"] },
  { slug: "barclays", name: "Barclays", shortName: "BCS", tier: "startup", priority: 55, cgpaCutoff: 7.0, interviewDurationMin: 30, panelCount: 2, allowedDays: [1, 2], targetShortlist: 45, preferredBranches: ["CSE", "ECE", "EE"] },
  { slug: "wellsfargo", name: "Wells Fargo", shortName: "WFC", tier: "startup", priority: 46, cgpaCutoff: 7.0, interviewDurationMin: 25, panelCount: 2, allowedDays: [2, 3], targetShortlist: 50, preferredBranches: ["CSE", "ECE"] },
];
