import {env} from "cloudflare:workers";
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
const valid=(id:unknown)=>typeof id==="string" && /^[a-zA-Z0-9_-]{43}$/.test(id);
export async function POST(req:Request){
 const db=env.DB;
 if(!db)return reply(null,503);
 if(!req.headers.get("content-type")?.startsWith("application/json") || Number(req.headers.get("content-length"))>250000)return reply(null,400);
 const data=await req.json().catch(()=>null) as any;
 const now=Date.now();
 if(valid(data?.id)){
   const hit=await db.prepare("DELETE FROM tickets WHERE id=? AND expires>? RETURNING payload").bind(data.id,now).first<{payload:string}>();
   return hit?reply(hit):reply(null,410);
 }
 const rows=data?.rows;
 if(!Array.isArray(rows)||!rows.length||rows.length>100||!rows.every(r=>valid(r?.id)&&typeof r.payload==="string"&&/^[\w-]{38,2000}$/.test(r.payload)))return reply(null,400);
 await db.batch([db.prepare("DELETE FROM tickets WHERE expires<=?").bind(now),...rows.map(r=>db.prepare("INSERT INTO tickets(id,payload,expires) VALUES(?,?,?)").bind(r.id,r.payload,now+30*86400000))]);
 return reply(true);
}
