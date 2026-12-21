import jwt from "jsonwebtoken";
export function auth(req,res,next){
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i,"");
  if(!token) return res.status(401).json({error:"Please log in to continue."});
  try { req.user = jwt.verify(token, process.env.JWT_SECRET || "dev-only-change-me"); next(); }
  catch { return res.status(401).json({error:"Your session has expired. Please log in again."}); }
}
export function optionalAuth(req,res,next){
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i,"");
  try { if(token) req.user = jwt.verify(token, process.env.JWT_SECRET || "dev-only-change-me"); } catch {}
  next();
}
