import Database from "better-sqlite3";
import bcrypt from "bcryptjs";

const db = new Database("daki.sqlite");
db.pragma("journal_mode = WAL");
db.exec(`
CREATE TABLE IF NOT EXISTS users (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 name TEXT NOT NULL,
 email TEXT NOT NULL UNIQUE,
 password_hash TEXT NOT NULL,
 role TEXT NOT NULL CHECK(role IN ('tenant','landlord','agent')),
 phone TEXT,
 bio TEXT DEFAULT '',
 verified INTEGER DEFAULT 0,
 verification_status TEXT DEFAULT 'not_submitted',
 created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS listings (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 user_id INTEGER NOT NULL REFERENCES users(id),
 title TEXT NOT NULL,
 description TEXT NOT NULL,
 location TEXT NOT NULL,
 area TEXT NOT NULL,
 rent INTEGER NOT NULL,
 bedrooms INTEGER NOT NULL,
 bathrooms INTEGER DEFAULT 1,
 property_type TEXT DEFAULT 'Apartment',
 amenities TEXT DEFAULT '[]',
 rules TEXT DEFAULT '[]',
 image_url TEXT DEFAULT '',
 available INTEGER DEFAULT 1,
 created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS roommate_posts (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 user_id INTEGER NOT NULL REFERENCES users(id),
 type TEXT NOT NULL CHECK(type IN ('looking','takeover','offering')),
 title TEXT NOT NULL,
 description TEXT NOT NULL,
 location TEXT NOT NULL,
 budget INTEGER,
 move_date TEXT,
 interests TEXT DEFAULT '[]',
 rules TEXT DEFAULT '[]',
 created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS likes (
 user_id INTEGER NOT NULL REFERENCES users(id),
 post_id INTEGER NOT NULL REFERENCES roommate_posts(id),
 PRIMARY KEY(user_id, post_id)
);
CREATE TABLE IF NOT EXISTS contacts (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 name TEXT NOT NULL,
 email TEXT NOT NULL,
 subject TEXT NOT NULL,
 message TEXT NOT NULL,
 created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
`);

const count = db.prepare("SELECT COUNT(*) AS n FROM listings").get().n;
if (!count) {
  const landlord = db.prepare(`INSERT OR IGNORE INTO users(name,email,password_hash,role,phone,verified,verification_status)
    VALUES(?,?,?,?,?,?,?)`).run("Daki Demo Homes","demo@daki.ng",bcrypt.hashSync("DakiDemo123!",10),"landlord","08000000000",1,"approved");
  const uid = db.prepare("SELECT id FROM users WHERE email=?").get("demo@daki.ng").id;
  const insert = db.prepare(`INSERT INTO listings(user_id,title,description,location,area,rent,bedrooms,bathrooms,property_type,amenities,rules,image_url)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`);
  const rows = [
    ["Bright self-contained apartment","A tidy, well-ventilated space with water and secure access. Arrange a viewing before payment.","Kano","Hotoro",450000,1,1,"Self-contained",["Water","Wardrobe","Prepaid meter","Secure compound"],["No smoking indoors","Keep shared areas clean"],"https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=1200"],
    ["Two-bedroom family apartment","Spacious apartment in a calm compound, suitable for students sharing or a small family.","Kano","Tarauni",850000,2,2,"Apartment",["Parking","Water","Kitchen","Balcony"],["No loud music after 10pm","Pets by agreement"],"https://images.unsplash.com/photo-1493809842364-78817add7ffb?w=1200"],
    ["Affordable room in shared flat","A room in a shared flat with access to kitchen and common sitting area.","Kano","Zaria Road",300000,1,1,"Room",["Kitchen access","Water","Electricity"],["No smoking","Respect quiet hours"],"https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?w=1200"]
  ];
  for (const r of rows) insert.run(uid,...r.slice(0,8),JSON.stringify(r[8]),JSON.stringify(r[9]),r[10]);
}
const postCount = db.prepare("SELECT COUNT(*) AS n FROM roommate_posts").get().n;
if (!postCount) {
  const uid = db.prepare("SELECT id FROM users WHERE email='demo@daki.ng'").get().id;
  const ins = db.prepare(`INSERT INTO roommate_posts(user_id,type,title,description,location,budget,move_date,interests,rules)
    VALUES(?,?,?,?,?,?,?,?,?)`);
  ins.run(uid,"looking","Looking for a tidy roommate in Tarauni","I'm looking for a considerate roommate to share a two-bedroom apartment. I enjoy reading, cooking and keeping shared spaces neat.","Tarauni",400000,"Flexible",JSON.stringify(["Reading","Cooking","Quiet lifestyle"]),JSON.stringify(["No smoking indoors","Share cleaning duties"]));
  ins.run(uid,"takeover","Apartment takeover near Hotoro","Moving out soon and looking for someone to take over my room. Message to arrange a viewing and discuss details.","Hotoro",350000,"2027-01-15",JSON.stringify(["Studying","Fitness"]),JSON.stringify(["No loud music","No smoking"]));
}
export default db;
