import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { randomUUID } from "crypto";
import { corydonDb } from "@/lib/corydon-db";
export const dynamic = "force-dynamic";
const name = "ratio_corydon_session";
const allowed = new Set(["approve","conditions","oppose","unsure"]);
const validId = (s: string | undefined): s is string => !!s && /^[0-9a-f-]{36}$/i.test(s);
const reply = (data: unknown, status=200) => NextResponse.json(data,{status,headers:{"Cache-Control":"no-store"}});
export async function GET(){
 try {
 const jar=await cookies(); const prior=jar.get(name)?.value; const id=validId(prior)?prior:randomUUID();
 const row=await corydonDb().corydonBallot.findUnique({where:{sessionId:id},select:{before:true,after:true}});
 const res=reply({before:row?.before??null,after:row?.after??null});
 res.cookies.set(name,id,{httpOnly:true,sameSite:"strict",secure:process.env.NODE_ENV==="production",path:"/",maxAge:31536000});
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
 const id=(await cookies()).get(name)?.value;
 if(!validId(id))return reply({error:"Reload the ballot first"},409);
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
