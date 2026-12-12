import json
import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).parent / "bucketlistt.db"


def get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def _fmt_count(n: int) -> str:
    if n >= 1_000_000:
        return f"{n / 1_000_000:.1f}M"
    if n >= 1_000:
        return f"{n / 1_000:.1f}K"
    return str(n)


def init_db(reset: bool = False) -> None:
    """Initialize SQLite schema and seed real Bucketlistt + Instagram Reel data."""
    conn = get_conn()
    cur = conn.cursor()

    if reset:
        for tbl in [
            "events",
            "unmatched_demand",
            "squad_polls",
            "okghumo_slots",
            "monthly_pricing",
            "holidays",
            "experiences",
            "ig_reels",
        ]:
            cur.execute(f"DROP TABLE IF EXISTS {tbl}")

    cur.executescript(
        """
        CREATE TABLE IF NOT EXISTS experiences (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            hub TEXT NOT NULL,
            category TEXT NOT NULL,
            verified_price INTEGER NOT NULL,
            gopro_addon INTEGER DEFAULT 600,
            inclusions TEXT NOT NULL,
            eligibility_rules TEXT NOT NULL,
            closed_months TEXT NOT NULL,
            keywords TEXT NOT NULL,
            image_url TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS monthly_pricing (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            experience_id TEXT NOT NULL,
            month INTEGER NOT NULL,
            month_name TEXT NOT NULL,
            season_type TEXT NOT NULL,
            avg_price INTEGER NOT NULL,
            savings_pct INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS holidays (
            id TEXT PRIMARY KEY,
            label TEXT NOT NULL,
            date_range TEXT NOT NULL,
            start_date TEXT NOT NULL,
            leaves_required INTEGER NOT NULL,
            month INTEGER NOT NULL,
            tag TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS okghumo_slots (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            experience_id TEXT NOT NULL,
            holiday_id TEXT NOT NULL,
            slots_left INTEGER NOT NULL,
            dynamic_price INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS ig_reels (
            id TEXT PRIMARY KEY,
            creator TEXT NOT NULL,
            title TEXT NOT NULL,
            caption TEXT NOT NULL,
            sample_comments TEXT NOT NULL,
            video_url TEXT NOT NULL,
            thumb_url TEXT NOT NULL,
            likes TEXT NOT NULL,
            comments_count TEXT NOT NULL,
            target_experience_id TEXT
        );

        CREATE TABLE IF NOT EXISTS squad_polls (
            id TEXT PRIMARY KEY,
            experience_id TEXT NOT NULL,
            reel_title TEXT NOT NULL,
            source_channel TEXT NOT NULL,
            confidence REAL NOT NULL,
            needs_disambiguation INTEGER DEFAULT 0,
            is_unmatched INTEGER DEFAULT 0,
            candidate_ids_json TEXT DEFAULT '[]',
            claimed_price INTEGER,
            extracted_clues_json TEXT DEFAULT '[]',
            votes_json TEXT NOT NULL,
            lock_status TEXT DEFAULT 'open',
            lock_type TEXT,
            locked_holiday_id TEXT,
            simulated_offset_days INTEGER DEFAULT 0,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            event_type TEXT NOT NULL,
            squad_id TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS unmatched_demand (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            raw_title TEXT NOT NULL,
            detected_hub TEXT,
            source_url TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        """
    )

    poll_cols = {row[1] for row in cur.execute("PRAGMA table_info(squad_polls)").fetchall()}
    if "is_unmatched" not in poll_cols:
        cur.execute("ALTER TABLE squad_polls ADD COLUMN is_unmatched INTEGER DEFAULT 0")

    if cur.execute("SELECT COUNT(*) FROM experiences").fetchone()[0] == 0:
        experiences = [
            (
                "rk-bungee",
                "Rishikesh Bungee Jump (83m–117m)",
                "Rishikesh",
                "bungee",
                3700,
                800,
                "Certified jump master, full harness, ₹5L adventure insurance",
                "40–110 kg | Age 12+ | Closed Tuesdays",
                "[7,8]",
                "bungee jump bungy rishikesh mohan chatti adventure island uttrakhand",
                "https://images.unsplash.com/photo-1522163182402-834f871fd851?auto=format&fit=crop&w=900&q=80",
            ),
            (
                "rk-rafting-36",
                "36 KM Ganga River Rafting (Kaudiyala → Rishikesh)",
                "Rishikesh",
                "rafting",
                3500,
                600,
                "Life jacket, helmet, paddle, dry bag, certified river guide",
                "Age 15+ | Grade 3–4 Rapids | Closed Jul–Aug (Monsoon)",
                "[7,8]",
                "36 km 36km kaudiyala ganga river rafting rishikesh whitewaterrafting uk",
                "https://images.unsplash.com/photo-1530866495561-507c9faab2ed?auto=format&fit=crop&w=900&q=80",
            ),
            (
                "rk-rafting-16",
                "16 KM Shivpuri River Rafting + Cliff Jump",
                "Rishikesh",
                "rafting",
                1200,
                500,
                "Life jacket, helmet, dry bag, certified guide & return shuttle",
                "Age 14+ | Non-swimmers allowed | Closed Jul–Aug (Monsoon)",
                "[7,8]",
                "16 km 16km shivpuri brahmpuri marine drive rafting stretches rishikesh",
                "https://images.unsplash.com/photo-1530866495561-507c9faab2ed?auto=format&fit=crop&w=900&q=80",
            ),
            (
                "rk-rafting-70",
                "70 KM Ganga Expedition (Devprayag → Nim Beach + Camp)",
                "Rishikesh",
                "rafting",
                5500,
                800,
                "2-day expedition, 1-night riverside camp, meals, bonfire & guides",
                "Age 16+ | 2D/1N Expedition | Closed Jul–Sep (Monsoon)",
                "[7,8,9]",
                "70km 100km devprayag nim beach expedition camping poolside rishikesh",
                "https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?auto=format&fit=crop&w=900&q=80",
            ),
            (
                "jc-bungee",
                "Jim Corbett Free Style Bungee (101m / 147m)",
                "Jim Corbett",
                "bungee",
                3000,
                600,
                "Certified operator, safety harness, video & jump certificate",
                "40–105 kg | Age 12+ | Open year-round (weather permitting)",
                "[7,8]",
                "jim corbett bungee jumping bungy freestyle 101m 147m uttarakhand",
                "https://images.unsplash.com/photo-1522163182402-834f871fd851?auto=format&fit=crop&w=900&q=80",
            ),
            (
                "jawai-safari",
                "Jawai Leopard Safari — Private 4x4 Gypsy (Up to 6)",
                "Jawai, Rajasthan",
                "safari",
                4000,
                0,
                "Private 4x4 Gypsy (up to 6 guests), tracker guide, sunrise/sunset slot",
                "All ages | Per Gypsy rate (₹667/head for 6) | Open year-round",
                "[]",
                "jawai leopard safari rajasthan masai mara gypsy bera sena wildlife",
                "https://images.unsplash.com/photo-1516426122078-c23e76319801?auto=format&fit=crop&w=900&q=80",
            ),
            (
                "ranthambore-safari",
                "Ranthambore Tiger Safari (Canter / Gypsy Zone)",
                "Ranthambore",
                "safari",
                1700,
                0,
                "Forest permit, shared Canter seat (Gypsy ₹5,000+), naturalist guide",
                "ID proof mandatory | Core zones closed Jul–Sep (Monsoon)",
                "[7,8,9]",
                "ranthambore tiger safari national park jaipur sawaimadhopur tigers",
                "https://images.unsplash.com/photo-1561731216-c3a4d99437d5?auto=format&fit=crop&w=900&q=80",
            ),
            (
                "tehri-watersports",
                "Tehri Lake Parasailing & Water Sports Combo",
                "Tehri Lake",
                "watersports",
                2500,
                500,
                "Parasailing / Jet Ski / Banana ride + life jacket & lake safety crew",
                "Age 10+ | Weight <100 kg for parasailing | Floating huts nearby",
                "[7,8]",
                "tehri lake floating huts dobra chanti bridge water sports parasailing jet ski",
                "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=80",
            ),
        ]
        cur.executemany(
            "INSERT INTO experiences VALUES (?,?,?,?,?,?,?,?,?,?,?)",
            experiences,
        )

        months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
        for exp in experiences:
            exp_id, base_price, closed = exp[0], exp[4], json.loads(exp[8])
            for m_idx, m_name in enumerate(months, start=1):
                if m_idx in closed:
                    season, price, save = "closed", 0, 0
                elif m_idx in (5, 6, 12, 1):
                    season, price, save = "peak", base_price, 0
                else:
                    season = "shoulder"
                    price = round(base_price * 0.8 / 50) * 50
                    save = 20
                cur.execute(
                    """
                    INSERT INTO monthly_pricing
                    (experience_id, month, month_name, season_type, avg_price, savings_pct)
                    VALUES (?,?,?,?,?,?)
                    """,
                    (exp_id, m_idx, m_name, season, price, save),
                )

        holidays = [
            ("hol-xmas", "Christmas Long Weekend", "Dec 25–27 (Fri–Sun)", "2026-12-25", 0, 12, "0 Leaves"),
            ("hol-ny", "New Year Weekend", "Jan 1–3 (Fri–Sun)", "2027-01-01", 0, 1, "0 Leaves"),
            ("hol-pongal", "Sankranti / Pongal", "Jan 14–17 (Thu–Sun)", "2027-01-14", 1, 1, "1 Leave → 4 Days"),
            ("hol-rep", "Republic Day Weekend", "Jan 23–26 (Sat–Tue)", "2027-01-23", 1, 1, "1 Leave → 4 Days"),
            ("hol-shiv", "Maha Shivratri Break", "Mar 6–8 (Sat–Mon)", "2027-03-06", 0, 3, "0 Leaves"),
            ("hol-holi", "Holi Long Weekend", "Mar 20–22 (Sat–Mon)", "2027-03-20", 0, 3, "0 Leaves"),
        ]
        cur.executemany("INSERT INTO holidays VALUES (?,?,?,?,?,?,?)", holidays)

        for exp in experiences:
            for hol in holidays:
                slots = 4 if hol[5] in (12, 1) else 9
                mult = 1.0 if hol[5] in (12, 1) else 0.8
                cur.execute(
                    "INSERT INTO okghumo_slots (experience_id, holiday_id, slots_left, dynamic_price) VALUES (?,?,?,?)",
                    (exp[0], hol[0], slots, round(exp[4] * mult / 50) * 50),
                )

        reels = [
            (
                "reel-1",
                "@adventure_island_rishikesh",
                "Rishikesh Bungee Jump",
                "Wait for the end 😂 [bungee jump, Rishikesh, uttrakhand, adventure]",
                json.dumps([
                    "that \"Thud\" sound in the end, was it for a karma reply?",
                    "MC was personal 😂",
                    "Weight limit & real price on Bucketlistt?",
                ]),
                "/static/reels/reel1.mp4",
                "https://images.unsplash.com/photo-1522163182402-834f871fd851?auto=format&fit=crop&w=700&q=80",
                _fmt_count(2155805),
                _fmt_count(19479),
                "rk-bungee",
            ),
            (
                "reel-2",
                "@outdoorindia_12",
                "Rishikesh 36 KM Ganga River Rafting",
                "Rishikesh river rafting 36 km Ganga river #utrakhand #whitewaterrafting #outdoorfun #india",
                json.dumps([
                    "@the_gopro_guide_rishikesh",
                    "36 km stretch takes how many hours?",
                    "Let's book this for Republic Day weekend!",
                ]),
                "/static/reels/reel2.mp4",
                "https://images.unsplash.com/photo-1530866495561-507c9faab2ed?auto=format&fit=crop&w=700&q=80",
                _fmt_count(2218563),
                _fmt_count(10887),
                "rk-rafting-36",
            ),
            (
                "reel-3",
                "@adventure_dude001",
                "Rishikesh Adventure Goals",
                "One day for sure 🫂❤️",
                json.dumps([
                    "Rishikesh is full of adventure and full of peace 😍",
                    "It's already done...🔥🔥🔥🔥",
                    "@v3riderluffy nanba polama?",
                ]),
                "/static/reels/reel3.mp4",
                "https://images.unsplash.com/photo-1522163182402-834f871fd851?auto=format&fit=crop&w=700&q=80",
                _fmt_count(1175996),
                _fmt_count(1520),
                "rk-bungee",
            ),
            (
                "reel-4",
                "@rishaab",
                "Rishikesh Rafting Cost Breakdown",
                "Save this before you plan a Rishikesh trip! 9 KM Brahmpuri ₹600–1000 | 16 KM Shivpuri ₹850–1200 | 25 KM Marine Drive ₹1500–2500 | 36 KM Kaudiyala ₹2500–3500",
                json.dumps([
                    "Bhai 16 kilometer wala Mein video ka Kitna Paisa lagta hai",
                    "Koi safe stay suggest karsakte ho please",
                    "Price compare karna hi sabse bada headache hota hai 😅",
                ]),
                "/static/reels/reel4.mp4",
                "https://images.unsplash.com/photo-1530866495561-507c9faab2ed?auto=format&fit=crop&w=700&q=80",
                "638",
                "11",
                "rk-rafting-16",
            ),
            (
                "reel-5",
                "@rishaab",
                "16 KM Shivpuri Stretch Guide",
                "I tried the 16 KM Shivpuri stretch and it was absolutely worth it! Wear shorts, carry towel & book only with an authorised operator.",
                json.dumps([
                    "Bhai 16 kilometer wala Mein video ka Kitna Paisa lagta hai",
                    "Share your rafting details",
                ]),
                "/static/reels/reel5.mp4",
                "https://images.unsplash.com/photo-1530866495561-507c9faab2ed?auto=format&fit=crop&w=700&q=80",
                "638",
                "11",
                "rk-rafting-16",
            ),
            (
                "reel-6",
                "@riverraftingexpiditions_india",
                "70 KM Ganga Expedition (Devprayag → Nim Beach)",
                "Ever heard of 70km rafting? 2-day expedition | 1-night riverside camp | Devprayag to Nim Beach | Bonfire & weekend departures!",
                json.dumps([
                    "70 and 100 kms rafting details",
                    "100km charges?",
                    "Yes you can come solo ❤️",
                ]),
                "/static/reels/reel6.mp4",
                "https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?auto=format&fit=crop&w=700&q=80",
                _fmt_count(10071),
                _fmt_count(1240),
                "rk-rafting-70",
            ),
            (
                "reel-7",
                "@adventures_with_aditya_2.0",
                "Jim Corbett Bungee Jumping",
                "Jim Corbett bungee jumping 🔥 #jimcorbett #bungeejumping #uttarakhand",
                json.dumps([
                    "How many meters is Jim Corbett bungee?",
                    "Better than Rishikesh or same?",
                ]),
                "/static/reels/reel7.mp4",
                "https://images.unsplash.com/photo-1522163182402-834f871fd851?auto=format&fit=crop&w=700&q=80",
                "224",
                "12",
                "jc-bungee",
            ),
            (
                "reel-8",
                "@this_is_kitu",
                "Jawai — Masai Mara of India",
                "Jawai - Masai Mara of India 🐆🌟🐾 #JawaiLeopardSafari #JawaiRajasthan #WildlifeRajasthan",
                json.dumps([
                    "Kaun bola Africa aisa lagta hain?",
                    "And did you get to see leopard there?",
                    "Which zone safari is this — Bera or Sena?",
                ]),
                "/static/reels/reel8.mp4",
                "https://images.unsplash.com/photo-1516426122078-c23e76319801?auto=format&fit=crop&w=700&q=80",
                _fmt_count(8498),
                "26",
                "jawai-safari",
            ),
            (
                "reel-9",
                "@whereisshivv",
                "Ranthambore — The Land of Tigers",
                "The land of tigers 🐅 #ranthambore #ranthamborenationalpark #jaipur #sawaimadhopur",
                json.dumps([
                    "Ranthambore the land of tigers ⚡🐯",
                    "Canter vs Gypsy price?",
                ]),
                "/static/reels/reel9.mp4",
                "https://images.unsplash.com/photo-1561731216-c3a4d99437d5?auto=format&fit=crop&w=700&q=80",
                "3.2K",
                "68",
                "ranthambore-safari",
            ),
            (
                "reel-10",
                "@____saurabh___singh_____",
                "Tehri Lake Floating Huts & Water Sports",
                "Tehri lake, Floating huts, Dobra Chanti bridge, Tehri lake suspension bridge & water sports 🌊",
                json.dumps([
                    "This is my hometown New Tehri ❤️",
                    "Jet ski & parasailing rates?",
                ]),
                "/static/reels/reel10.mp4",
                "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=700&q=80",
                _fmt_count(7574),
                "30",
                "tehri-watersports",
            ),
        ]
        cur.executemany("INSERT INTO ig_reels VALUES (?,?,?,?,?,?,?,?,?,?)", reels)

    conn.commit()
    conn.close()


if __name__ == "__main__":
    init_db(reset=True)
    print(f"Database initialized at {DB_PATH}")
