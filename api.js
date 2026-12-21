const BASE = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
export function getToken(){return localStorage.getItem("daki_token");}
export async function api(path, options={}){
 const headers={"Content-Type":"application/json",...(options.headers||{})};
 if(getToken())headers.Authorization=`Bearer ${getToken()}`;
 const res=await fetch(`${BASE}${path}`,{...options,headers});
 const data=await res.json().catch(()=>({}));
 if(!res.ok)throw new Error(data.error||"Something went wrong");
 return data;
}
export function money(n){return `₦${Number(n||0).toLocaleString("en-NG")}`;}
