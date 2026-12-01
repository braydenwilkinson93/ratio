import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createHmac, randomUUID, timingSafeEqual } from "crypto";
import { corydonDb } from "@/lib/corydon-db";
export const dynamic = "force-dynamic";
const name = "ratio_corydon_session";
const allowed = new Set(["approve","conditions","oppose","unsure"]);
function digest(value:string){
 const secret=process.env.IP_SALT;
 if(!secret) throw Error("Missing pilot security configuration");
 return createHmac("sha256",secret).update(value).digest("hex");
}
function signedId(id:string){return id+"."+digest("corydon-session:"+id);}
function verifiedId(value:string|undefined){
 if(!value)return null;
 const parts=value.split(".");
 if(parts.length!==2)return null;
 const [id,mac]=parts;
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)||!/^[0-9a-f]{64}$/.test(mac))return null;
 const expected=digest("corydon-session:"+id);
 return timingSafeEqual(Buffer.from(mac,"hex"),Buffer.from(expected,"hex"))?id:null;
}
async function withinLimit(req:Request){
 const ip=req.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() || "unknown";
 const window=new Date(Math.floor(Date.now()/3600000)*3600000);
 const actorHash="corydon:"+digest("corydon-rate:"+ip);
 const row=await corydonDb().rateLimit.upsert({
  where:{actorHash_window:{actorHash,window}},
  create:{actorHash,window,count:1},
  update:{count:{increment:1}}
 });
 return row.count<=60;
}
const reply = (data: unknown, status=200) => NextResponse.json(data,{status,headers:{"Cache-Control":"no-store"}});
export async function GET(){
 try {
 const jar=await cookies(); const id=verifiedId(jar.get(name)?.value)??randomUUID();
 const row=await corydonDb().corydonBallot.findUnique({where:{sessionId:id},select:{before:true,after:true}});
 const res=reply({before:row?.before??null,after:row?.after??null});
 res.cookies.set(name,signedId(id),{httpOnly:true,sameSite:"strict",secure:process.env.NODE_ENV==="production",path:"/",maxAge:31536000});
 return res;
 } catch {return reply({error:"Voting temporarily unavailable"},503);}
}
export async function POST(req:Request){
 try{
 const origin=req.headers.get("origin");
 if(!origin || new URL(origin).host!==req.headers.get("host")) return reply({error:"Invalid origin"},403);
 const raw=await req.text(); if(raw.length>1024)return reply({error:"Invalid body"},413);
 let body;try{body=JSON.parse(raw);}catch{return reply({error:"Invalid JSON"},400);}
 if(!body||!allowed.has(body.choice)||![1,2].includes(body.round))return reply({error:"Invalid vote"},400);
 const id=verifiedId((await cookies()).get(name)?.value);
 if(!id)return reply({error:"Reload the ballot first"},409);
 if(!await withinLimit(req))return reply({error:"Too many requests. Try again later."},429);
 if(body.round===1){
 await corydonDb().corydonBallot.createMany({data:[{sessionId:id,before:body.choice}],skipDuplicates:true});
 }else{
 await corydonDb().corydonBallot.updateMany({where:{sessionId:id,after:null},data:{after:body.choice,finishedAt:new Date()}});
 }
 const row=await corydonDb().corydonBallot.findUnique({where:{sessionId:id},select:{before:true,after:true}});
 if(!row)return reply({error:"Complete round one first"},409);
 if((body.round===1?row.before:row.after)!==body.choice)return reply({error:"A different vote was already recorded",...row},409);
 return reply(row);
 }catch{return reply({error:"Voting temporarily unavailable"},503);}
}
