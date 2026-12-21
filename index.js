import "dotenv/config";
import express from "express";
import cors from "cors";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import db from "./db.js";
import {auth, optionalAuth} from "./middleware.js";

const app = express();
app.use(cors({origin:process.env.CLIENT_ORIGIN || "http://localhost:5173"}));
app.use(express.json({limit:"1mb"}));
const secret = process.env.JWT_SECRET || "dev-only-change-me";

const publicUser = u => ({id:u.id,name:u.name,email:u.email,role:u.role,phone:u.phone,bio:u.bio,verified:!!u.verified,verificationStatus:u.verification_status});
const parse = (v, fallback=[]) => { try{return JSON.parse(v || "[]")}catch{return fallback} };

app.get("/api/health",(req,res)=>res.json({ok:true,service:"Daki API"}));

app.post("/api/auth/register",(req,res)=>{
 const {name,email,password,role,phone} = req.body || {};
 if(!name || !email || !password || !["tenant","landlord","agent"].includes(role)) return res.status(400).json({error:"Name, email, password and a valid account type are required."});
 if(password.length<8) return res.status(400).json({error:"Password must be at least 8 characters."});
 try {
  const hash=bcrypt.hashSync(password,12);
  const result=db.prepare("INSERT INTO users(name,email,password_hash,role,phone) VALUES(?,?,?,?,?)").run(name.trim(),email.toLowerCase().trim(),hash,role,phone||"");
  const user=db.prepare("SELECT * FROM users WHERE id=?").get(result.lastInsertRowid);
  const token=jwt.sign({id:user.id,role:user.role},secret,{expiresIn:"7d"});
  res.status(201).json({token,user:publicUser(user)});
 } catch(e){res.status(409).json({error:"An account with this email may already exist."});}
});

app.post("/api/auth/login",(req,res)=>{
 const {email,password}=req.body||{};
 const user=db.prepare("SELECT * FROM users WHERE email=?").get((email||"").toLowerCase().trim());
 if(!user || !bcrypt.compareSync(password||"",user.password_hash)) return res.status(401).json({error:"Incorrect email or password."});
 const token=jwt.sign({id:user.id,role:user.role},secret,{expiresIn:"7d"});
 res.json({token,user:publicUser(user)});
});
app.get("/api/me",auth,(req,res)=>{
 const u=db.prepare("SELECT * FROM users WHERE id=?").get(req.user.id);
 if(!u) return res.status(404).json({error:"Account not found."});
 res.json({user:publicUser(u)});
});

// Development placeholder: records a request only. It does NOT verify identity.
app.post("/api/verification/request",auth,(req,res)=>{
 const u=db.prepare("SELECT * FROM users WHERE id=?").get(req.user.id);
 if(!["landlord","agent"].includes(u.role)) return res.status(403).json({error:"Only landlords and agents need listing verification."});
 db.prepare("UPDATE users SET verification_status='pending' WHERE id=?").run(u.id);
 res.json({message:"Verification request submitted for review.",verificationStatus:"pending"});
});

app.get("/api/listings",(req,res)=>{
 const {location="",minRent="",maxRent="",bedrooms="",amenities=""}=req.query;
 let sql=`SELECT l.*,u.name AS owner_name,u.role AS owner_role,u.verified AS owner_verified FROM listings l JOIN users u ON u.id=l.user_id WHERE l.available=1`;
 const args=[];
 if(location){sql+=" AND (l.location LIKE ? OR l.area LIKE ?)";args.push(`%${location}%`,`%${location}%`);}
 if(minRent){sql+=" AND l.rent>=?";args.push(Number(minRent));}
 if(maxRent){sql+=" AND l.rent<=?";args.push(Number(maxRent));}
 if(bedrooms){sql+=" AND l.bedrooms>=?";args.push(Number(bedrooms));}
 sql+=" ORDER BY l.created_at DESC";
 const data=db.prepare(sql).all(...args).map(x=>({...x,amenities:parse(x.amenities),rules:parse(x.rules),owner_verified:!!x.owner_verified}));
 const filtered=amenities?data.filter(x=>amenities.split(",").every(a=>x.amenities.some(v=>v.toLowerCase().includes(a.trim().toLowerCase())))):data;
 res.json({listings:filtered});
});
app.get("/api/listings/:id",(req,res)=>{
 const x=db.prepare(`SELECT l.*,u.name AS owner_name,u.role AS owner_role,u.phone AS owner_phone,u.verified AS owner_verified FROM listings l JOIN users u ON u.id=l.user_id WHERE l.id=?`).get(req.params.id);
 if(!x)return res.status(404).json({error:"Listing not found."});
 res.json({listing:{...x,amenities:parse(x.amenities),rules:parse(x.rules),owner_verified:!!x.owner_verified}});
});
app.post("/api/listings",auth,(req,res)=>{
 const u=db.prepare("SELECT * FROM users WHERE id=?").get(req.user.id);
 if(!["landlord","agent"].includes(u.role))return res.status(403).json({error:"Only landlord and agent accounts can publish properties."});
 if(!u.verified || u.verification_status!=="approved")return res.status(403).json({error:"Your account must be verified and approved before you can publish a property."});
 const {title,description,location,area,rent,bedrooms,bathrooms,propertyType,amenities,rules,imageUrl}=req.body||{};
 if(!title||!description||!location||!area||!rent||!bedrooms)return res.status(400).json({error:"Please complete all required property fields."});
 const result=db.prepare(`INSERT INTO listings(user_id,title,description,location,area,rent,bedrooms,bathrooms,property_type,amenities,rules,image_url) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`)
 .run(u.id,title,description,location,area,Number(rent),Number(bedrooms),Number(bathrooms||1),propertyType||"Apartment",JSON.stringify(amenities||[]),JSON.stringify(rules||[]),imageUrl||"");
 res.status(201).json({id:result.lastInsertRowid,message:"Property published."});
});
app.get("/api/my/listings",auth,(req,res)=>{
 const listings=db.prepare("SELECT * FROM listings WHERE user_id=? ORDER BY created_at DESC").all(req.user.id).map(x=>({...x,amenities:parse(x.amenities),rules:parse(x.rules)}));
 res.json({listings});
});

app.get("/api/roommates",(req,res)=>{
 const rows=db.prepare(`SELECT p.*,u.name AS author_name,u.role AS author_role FROM roommate_posts p JOIN users u ON u.id=p.user_id ORDER BY p.created_at DESC`).all()
 .map(x=>({...x,interests:parse(x.interests),rules:parse(x.rules),liked:!!(req.user&&db.prepare("SELECT 1 FROM likes WHERE user_id=? AND post_id=?").get(req.user.id,x.id)),likes:db.prepare("SELECT COUNT(*) n FROM likes WHERE post_id=?").get(x.id).n}));
 res.json({posts:rows});
});
app.post("/api/roommates",auth,(req,res)=>{
 const {type,title,description,location,budget,moveDate,interests,rules}=req.body||{};
 if(!["looking","takeover","offering"].includes(type)||!title||!description||!location)return res.status(400).json({error:"Please complete the required post details."});
 const r=db.prepare("INSERT INTO roommate_posts(user_id,type,title,description,location,budget,move_date,interests,rules) VALUES(?,?,?,?,?,?,?,?,?)")
 .run(req.user.id,type,title,description,location,budget?Number(budget):null,moveDate||"",JSON.stringify(interests||[]),JSON.stringify(rules||[]));
 res.status(201).json({id:r.lastInsertRowid,message:"Your post is live."});
});
app.post("/api/roommates/:id/like",auth,(req,res)=>{
 const id=Number(req.params.id);
 const exists=db.prepare("SELECT 1 FROM likes WHERE user_id=? AND post_id=?").get(req.user.id,id);
 if(exists)db.prepare("DELETE FROM likes WHERE user_id=? AND post_id=?").run(req.user.id,id);
 else db.prepare("INSERT OR IGNORE INTO likes(user_id,post_id) VALUES(?,?)").run(req.user.id,id);
 res.json({liked:!exists});
});
app.post("/api/contact",(req,res)=>{
 const {name,email,subject,message}=req.body||{};
 if(!name||!email||!subject||!message)return res.status(400).json({error:"Please fill in every field."});
 db.prepare("INSERT INTO contacts(name,email,subject,message) VALUES(?,?,?,?)").run(name,email,subject,message);
 res.status(201).json({message:"Thanks for contacting Daki. Your message has been received."});
});
app.get("/api/dashboard",auth,(req,res)=>{
 const user=db.prepare("SELECT * FROM users WHERE id=?").get(req.user.id);
 const listings=db.prepare("SELECT COUNT(*) n FROM listings WHERE user_id=?").get(user.id).n;
 const posts=db.prepare("SELECT COUNT(*) n FROM roommate_posts WHERE user_id=?").get(user.id).n;
 res.json({user:publicUser(user),listings,posts});
});

app.use((err,req,res,next)=>{console.error(err);res.status(500).json({error:"Something went wrong. Please try again."});});
const port=process.env.PORT||5000;
app.listen(port,()=>console.log(`Daki API running on http://localhost:${port}`));
