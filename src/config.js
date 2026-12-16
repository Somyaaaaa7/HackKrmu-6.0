import aboutPhoto1 from "./assets/about/1.jpg";
import hackKrmuLogo from "./assets/logos/HackKrmuLogo.jpeg";
import krmuBannerLogo from "./assets/logos/krmu-banner.png";
import psPdf from "./assets/pdfs/ps.pdf";
import sponsorPdf from "./assets/pdfs/brochure.pdf";
import selectionCriteriaPdf from "./assets/pdfs/selection-criteria.pdf";
import teamPhoto1 from "./assets/team/1.jpg";
import teamPhoto2 from "./assets/team/2.jpg";
import teamPhoto3 from "./assets/team/3.jpg";
import teamPhoto4 from "./assets/team/4.jpg";
import teamPhoto5 from "./assets/team/5.jpg";
import teamPhoto6 from "./assets/team/6.jpg";
import teamPhoto7 from "./assets/team/7.jpg";
import venueCampusPhoto from "./assets/venue/1.webp";

// Auto-loads numbered files placed in src/assets/gallery/ (e.g. 1.jpg, 2.jpg, ...)
const GALLERY_FILES = import.meta.glob("./assets/gallery/*.{jpg,jpeg,png,webp}", {
  eager: true,
  import: "default",
});

// Auto-loads sponsor logos placed in src/assets/sponsors/ by exact name (e.g. azure.png, codingninjas.png)
const SPONSOR_FILES = import.meta.glob("./assets/sponsors/*.{png,jpg,jpeg,webp,svg}", {
  eager: true,
  import: "default",
});

function findNumberedAsset(globMap, num) {
  const re = new RegExp(`/${num}\\.(jpg|jpeg|png|webp|svg)$`, "i");
  const entry = Object.entries(globMap).find(([path]) => re.test(path));
  return entry ? entry[1] : "";
}

function findNamedAsset(globMap, nameOrFile) {
  const raw = String(nameOrFile || "").trim().toLowerCase();
  if (!raw) return "";
  const clean = raw.split(/[\\/]/).pop();
  for (const [path, modUrl] of Object.entries(globMap)) {
    const file = path.split("/").pop().toLowerCase();
    const stem = file.replace(/\.[^.]+$/, "");
    if (file === clean || stem === clean || (file.length >= 5 && raw.endsWith(file))) {
      return modUrl;
    }
  }
  return "";
}

export function resolveGalleryPhoto(entry) {
  if (typeof entry === "number" || typeof entry === "string") {
    if (
      typeof entry === "string" &&
      (entry.startsWith("http") || entry.startsWith("/") || entry.startsWith("data:"))
    ) {
      return entry;
    }
    return findNumberedAsset(GALLERY_FILES, entry);
  }
  return entry?.src || "";
}

export function resolveSponsorLogo(logo) {
  if (!logo) return "";
  const str = String(logo).trim();
  if (str.startsWith("http") || str.startsWith("/") || str.startsWith("data:")) {
    return str;
  }
  return findNamedAsset(SPONSOR_FILES, str);
}

/* =================================================
🔴 CHANGE EVENT TIMERS & DATES HERE
-------------------------------------------------
Timezone: +05:30 (India Standard Time)
================================================= */

// Hackathon starts on: 25 FEB 2027 — 09:00 AM IST
export const START_DATE = new Date("2027-02-25T09:00:00+05:30");

// Hackathon ends on: 27 FEB 2027 — 12:00 PM IST
export const END_DATE = new Date("2027-02-27T12:00:00+05:30");

// Problem Statements reveal date/time (set to a past date to preview revealed buttons)
export const PS_REVEAL_DATE = new Date("2027-02-25T09:00:00+05:30");

// Selection Criteria auto-hide date/time (hides Selection Criteria notice & PDF on Themes after 20 Feb 2027,
// or automatically once PS_REVEAL_DATE unlocks)
export const SELECTION_CRITERIA_END_DATE = new Date("2027-02-20T23:59:59+05:30");

// Registration closing date & reminder window on Home page ("Registrations Closing Soon" popup)
// Popup appears ONLY during the final REGISTRATION_CLOSING_DAYS days before REGISTRATION_CLOSE_DATE
// Example: Close = 15 Feb 2027 & Days = 5  ==>  active 10 Feb – 15 Feb 2027; after closing ×, Walkthrough opens
export const REGISTRATION_CLOSE_DATE = new Date("2027-02-15T23:59:59+05:30");
export const REGISTRATION_CLOSING_DAYS = 5;

// Slight warning activates when <= 24 hours remain
export const WARNING_HOURS = 24;

export function isSelectionCriteriaActive(nowMs = Date.now()) {
  return (
    nowMs < SELECTION_CRITERIA_END_DATE.getTime() &&
    nowMs < PS_REVEAL_DATE.getTime()
  );
}

export function isRegistrationClosingSoon(nowMs = Date.now()) {
  const closeMs = REGISTRATION_CLOSE_DATE.getTime();
  const days = Math.max(0, Number(REGISTRATION_CLOSING_DAYS) || 0);
  if (days <= 0) return false;
  const windowStartMs = closeMs - days * 24 * 60 * 60 * 1000;
  return nowMs >= windowStartMs && nowMs <= closeMs;
}

/* =================================================
🔴 CHANGE GOOGLE FORMS & PDFs HERE
-------------------------------------------------
- Replace src/assets/pdfs/ps.pdf & src/assets/pdfs/brochure.pdf anytime
================================================= */

// Registration Google Form link (Home page "Register Now" button)
export const REGISTER_GOOGLE_FORM_URL =
  "https://unstop.com/hackathons/hack-krmu-60-kr-mangalam-university-1867659x`";

// Official Instagram profile link (Home page Instagram button beside Register Now)
export const INSTAGRAM_URL = "https://www.instagram.com/hackkrmu.official?fqnt=bnp4bzV0MGZjenNn";

// Problem Statements PDF (src/assets/pdfs/ps.pdf)
export const PS_PDF_URL = psPdf;

// Separate Google Form link for "Select Your PS" button (revealed after PS_REVEAL_DATE)
export const SELECT_PS_GOOGLE_FORM_URL =
  "https://docs.google.com/forms/d/e/YOUR_SELECT_PS_GOOGLE_FORM_ID/viewform";

// Sponsorship Brochure PDF (src/assets/pdfs/brochure.pdf — opens on "Become a Sponsor")
export const SPONSOR_PDF_URL = sponsorPdf;

// Selection Criteria PDF (src/assets/pdfs/selection-criteria.pdf — shown after leaving Themes)
export const SELECTION_CRITERIA_PDF_URL = selectionCriteriaPdf;

/* =================================================
🔴 CHANGE HERO & ABOUT US CONTENT HERE
-------------------------------------------------
- Replace src/assets/about/1.jpg to update the About Us photo
================================================= */

export const HERO_LOGOS = [
  { src: hackKrmuLogo, alt: "Hack KRMU 6.0" },
  { src: krmuBannerLogo, alt: "K.R. Mangalam University" },
];

export const EVENT_INFO = {
  title: "HACK KRMU 6.0",
  kicker: "{ Flagship 54-Hour Hackathon • KRMU 6.0 ® }",
  datesLabel: "25TH – 27TH FEB 2027",
  venueLabel: "K.R. MANGALAM UNIVERSITY",
};

export const ABOUT_INFO = {
  photo: aboutPhoto1,
  photoAlt: "Hack-KRMU organizing team and participants",
  photoCaptionLeft: "HACK-KRMU // K.R. MANGALAM UNIVERSITY",
  photoCaptionRight: "EDITION 6.0",
  paragraphs: [
    "Hack-KRMU is the flagship annual hackathon hosted by K.R. Mangalam University, bringing together innovators, developers, designers, and problem-solvers from across the country under one roof.",
    "With the 6th iteration, HackKRMU is set to mark its biggest and most ambitious edition ever. What started as a campus initiative has now grown into a large-scale innovation festival with 1200+ participants and 200+ teams.",
    "Hack-KRMU 6.0 is more than just a hackathon — it's a 54-hour journey of creativity, collaboration, and innovation where ideas turn into real-world impact.",
  ],
  stats: [
    { value: "54 HRS", label: "NON-STOP JOURNEY" },
    { value: "1200+", label: "PARTICIPANTS" },
    { value: "200+", label: "TEAMS" },
  ],
};

export const PAGES = [
  { id: "home", label: "Home" },
  { id: "about", label: "About" },
  { id: "sponsors", label: "Sponsors" },
  { id: "themes", label: "Themes" },
  { id: "timeline", label: "Timeline" },
  { id: "gallery", label: "Gallery" },
  { id: "prizes", label: "Prizes" },
  { id: "team", label: "Our Team" },
  { id: "faq", label: "FAQ'S" },
  { id: "venue", label: "Venue" },
];

export const PAGE_SCROLL_STEP = 900;

/* =================================================
🔴 CHANGE SPONSORS HERE
-------------------------------------------------
- Drop named logos (e.g. IFFCO.png, codingninjas.png) inside src/assets/sponsors/
  and set `logo: "IFFCO.png"` (just the filename, or `"src/assets/sponsors/IFFCO.png"`) below.
  (PAID_SPONSORS = fixed glowing row, ORBIT_SPONSORS = orbiting planets)
- Replace src/assets/pdfs/sponsor.pdf for Become a Sponsor
================================================= */

export const SPONSORS_CTA_URL = SPONSOR_PDF_URL;

export const PAID_SPONSORS = [
  { name: "IFFCO", url: "https://www.iffco.in/en/corporate", logo: "iffco.png" },
  { name: "Suzuki", url: "https://www.suzuki.co.in", logo: "suzuki.png" },
  { name: "91mobiles Tech Tribe", url: "https://www.91mobiles.com", logo: "91.png" },
  { name: "OMI", url: "https://www.omi.me", logo: "omi.png" },
  { name: "Avishkaar", url: "https://avishkaar.cc", logo: "avishkaar.png" },
];

export const ORBIT_SPONSORS = [
  { name: "Coding Ninjas", url: "https://www.codingninjas.com", logo: "" },
  { name: "CodeOnCampus", url: "#", logo: "" },
  { name: "Hack The League", url: "#", logo: "" },
  { name: "Give My Certificate", url: "#", logo: "" },
  { name: "OCD", url: "#", logo: "" },
  { name: "BlockseBlock", url: "#", logo: "" },
  { name: "GDG New Delhi", url: "#", logo: "" },
  { name: "GDG Cloud Noida", url: "#", logo: "" },
  { name: "Commudle", url: "#", logo: "" },
  { name: "CodeCrafters", url: "#", logo: "" },
  { name: "Balsamiq", url: "#", logo: "" },
  { name: "Interview Buddy", url: "#", logo: "" },
  { name: ".xyz", url: "#", logo: "" },
  { name: "Gramax", url: "#", logo: "" },
  { name: "Coyolia", url: "#", logo: "" },
  { name: "Digitowork", url: "#", logo: "" },
];

export const SPONSORS_LIST = PAID_SPONSORS;

/* =================================================
🔴 CHANGE HACKATHON THEMES HERE (6 FIXED ROCKS)
================================================= */

export const THEMES_LIST = [
  { rank: "01", title: "EdTech", tag: "Learning & Skill Tech" },
  { rank: "02", title: "Cybersecurity & Threat Detection", tag: "Defense & Privacy" },
  { rank: "03", title: "HealthTech & MedTech", tag: "Care & Diagnostics" },
  { rank: "04", title: "AgriTech & Rural Development", tag: "Sustainability" },
  { rank: "05", title: "Crypto & Blockchain", tag: "Web3 & Trust" },
  { rank: "06", title: "Open Innovation", tag: "Wildcard Track" },
];

/* =================================================
🔴 CHANGE TIMELINE SCHEDULE HERE
================================================= */

export const TIMELINE_DAYS = [
  {
    tab: "Kickoff Day",
    date: "Day 1 - 25 Feb",
    ev: [
      ["8:30 AM", "Check-in Start"],
      ["11:00 AM", "Inauguration"],
      ["12:00 PM", "Hackathon Starts"],
      ["2:00 PM", "Lunch"],
      ["5:00 PM", "Mentor Session"],
      ["8:00 PM", "Dinner"],
      ["10:00 PM", "DJ Night"],
      ["11:00 PM", "Judgement Round 1"],
    ],
  },
  {
    tab: "Development Day",
    date: "Day 2 - 26 Feb",
    ev: [
      ["9:00 AM", "Breakfast"],
      ["12:00 PM", "Mentor Round 2"],
      ["4:00 PM", "Mid Evaluation"],
      ["9:00 PM", "Midnight Snacks"],
    ],
  },
  {
    tab: "Final Showdown",
    date: "Day 3 - 27 Feb",
    ev: [
      ["8:00 AM", "Final Push"],
      ["11:00 AM", "Code Freeze"],
      ["1:00 PM", "Final Pitches"],
      ["5:00 PM", "Prize Distribution"],
    ],
  },
];

/* =================================================
🔴 CHANGE PRIZES HERE
================================================= */

export const PRIZE_POOL = 500000;

export const PRIZES = [
  { rank: "1ST PRIZE", amount: 100000, big: true },
  { rank: "2ND PRIZE", amount: 60000, big: false },
  { rank: "3RD PRIZE", amount: 40000, big: false },
];

export const TRACK_PRIZES_INFO = {
  count: 5,
  label: "5 Track Prizes",
  each: "₹10,000 each",
};

/* =================================================
🔴 CHANGE GALLERY PHOTOS HERE
-------------------------------------------------
- Drop 1.jpg, 2.jpg, 3.jpg... inside src/assets/gallery/
  (supports .jpg, .jpeg, .png, .webp) — auto-loaded by number!
================================================= */

export const GALLERY_IMAGES = [
  1, 2, 3, 4, 5, 6,
  7, 8, 9, 10, 11, 12,
  13, 14, 15, 16, 17, 18,
  19, 20, 21, 22, 23, 24,
];

/* =================================================
🔴 CHANGE TEAM PHOTOS & SOCIAL LINKS HERE
-------------------------------------------------
- Replace 1.jpg .. 7.jpg inside src/assets/team/ anytime
- Edit linkedin / instagram URLs directly (set "" to hide a button)
================================================= */

export const CONVENORS = [
  {
    name: "Prof.(Dr.) Shweta Bansal",
    role: "Convenor",
    photo: teamPhoto1,
    linkedin: "https://www.linkedin.com/in/prof-dr-shweta-a-bansal-a0495b17?utm_source=share_via&utm_content=profile&utm_medium=member_ios",
    instagram: "",
  },
  {
    name: "Dr. Amar Saraswat",
    role: "Convenor",
    photo: teamPhoto2,
    linkedin: "https://www.linkedin.com/in/dr-amar-saraswat-b67453188?utm_source=share_via&utm_content=profile&utm_medium=member_ios",
    instagram: "",
  },
];

export const CO_CONVENORS = [
  {
    name: "Rahul Bachhuwan",
    role: "Co-Convenor",
    photo: teamPhoto7,
    linkedin: "https://www.linkedin.com/in/rahul-b-734bb7119?utm_source=share_via&utm_content=profile&utm_medium=member_ios",
    instagram: "",
  },
];

export const TEAM = [
  {
    name: "Krish Agarwal",
    role: "Event Lead & Operations Lead ",
    photo: teamPhoto3,
    phone: "+91 93101 89324",
    linkedin: "https://www.linkedin.com/in/krish-agarwal-140920301?utm_source=share_via&utm_content=profile&utm_medium=member_ios",
    instagram: "https://www.instagram.com/_aggarwal_krish_?jplx=MXJ4djRoNmdqcHgxbA==",
  },
  {
    name: "Somya Sharma",
    role: "Event & Technical Lead",
    photo: teamPhoto4,
    phone: "+91 9205038742",
    linkedin: "https://www.linkedin.com/in/somya-sharma-486a22305?utm_source=share_via&utm_content=profile&utm_medium=member_ios",
    instagram: "https://www.instagram.com/somyaaaaa.7?evlk=ZXAzbGU0N3I5emt2&utm_source=qr",
  },
  {
    name: "Anuj Narain",
    role: "Sponsorship & Outreach Lead ",
    photo: teamPhoto5,
    linkedin: "https://www.linkedin.com/in/narainanuj?utm_source=share_via&utm_content=profile&utm_medium=member_ios",
    instagram: "https://www.instagram.com/anuj_narain?jplx=MXJ6dWs2ZTRxdnBhag==",
  },
  {
    name: "U. Nijaagna",
    role: "Marketing Lead",
    photo: teamPhoto6,
    linkedin: "https://www.linkedin.com/in/nijaagna-upadhyayula-a79a83340?utm_source=share_via&utm_content=profile&utm_medium=member_ios",
    instagram: "https://www.instagram.com/nijaagna.57?jplx=M3RqbXQ5Mmp3NzBn",
  },
];

/* =================================================
🔴 CHANGE FAQs HERE
================================================= */

export const FAQS_LIST = [
  {
    q: "What is Hack KRMU 6.0?",
    a: "Hack KRMU 6.0 is the flagship 54-hour annual national hackathon hosted by K.R. Mangalam University on 25–27 Feb 2027, bringing together 1200+ innovators, developers, and designers under one roof.",
  },
  {
    q: "Who can participate & team size?",
    a: "Any college or university student with a passion for building can apply. Teams must consist of 2 to 4 members. First-time hackers are warmly encouraged to participate.",
  },
  {
    q: "What should I bring?",
    a: "Bring your valid college ID card, laptop, chargers, extension cords, any specific hardware kits you plan to use, and essential personal items for the 54-hour stay.",
  },
  {
    q: "What is provided during the event?",
    a: "We provide high-speed Wi-Fi, continuous workspace and power backup, regular meals, midnight snacks, beverages, mentorship sessions, DJ night, and resting zones throughout the 54 hours.",
  },
  {
    q: "Can I use pre-built code or libraries?",
    a: "Yes — open-source libraries, frameworks, public APIs, and AI tools are allowed, but the core application and solution must be designed and built from scratch during the hackathon.",
  },
  {
    q: "Is there any registration fee?",
    a: "No. Participation in Hack KRMU 6.0 is completely free of cost, including all meals, swag, sessions, and mentorship.",
  },
  {
    q: "Do I need an idea before arriving?",
    a: "Not necessarily. Explore the 6 tracks in Themes and pick or refine your problem statement when the official Problem Statements unlock on campus.",
  },
  {
    q: "How are projects judged?",
    a: "Submissions are evaluated on innovation, technical depth, feasibility, real-world impact, UI/UX execution, and your live final demo and pitch.",
  },
  {
    q: "Who owns the code and IP?",
    a: "You do. Teams retain 100% ownership and intellectual property rights over everything they create during Hack KRMU 6.0.",
  },
  {
    q: "I have more questions. Who can I contact?",
    a: "Reach out to our Organising Team — Krish (+91 93101 89324) or Somya (+91 9205038742) — or message us via LinkedIn and Instagram in the Our Team section.",
  },
];

/* =================================================
🔴 CHANGE VENUE DETAILS, CAMPUS PHOTO & GOOGLE MAPS LINK HERE
-------------------------------------------------
- Replace src/assets/venue/1.webp to update final campus photo
================================================= */

export const VENUE_INFO = {
  name: "K.R. MANGALAM UNIVERSITY",
  address: "Sohna Road, Gurugram, Haryana 122103",
  lat: 28.271,
  lon: 77.068,
  mapsUrl: "https://maps.google.com/?q=K.R.+Mangalam+University+Sohna+Road+Gurugram",
  campusPhoto: venueCampusPhoto,
};
