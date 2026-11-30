import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
export const dynamic="force-dynamic";
export async function GET(){
 try {
 const groups=await prisma.corydonBallot.groupBy({by:["before","after"],where:{after:{not:null}},_count:{_all:true}});
 const completed=groups.reduce((n,g)=>n+g._count._all,0);
 const headers={"Cache-Control":"no-store"};
 if(completed<10)return NextResponse.json({available:false,minimum:10},{headers});
 const changed=groups.reduce((n,g)=>n+(g.before!==g.after?g._count._all:0),0);
 return NextResponse.json({available:true,completed,changed},{headers});
 }catch{return NextResponse.json({error:"Results temporarily unavailable"},{status:503});}
}
