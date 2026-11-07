import { expect, it } from 'vitest';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { WebSocket } from 'ws';
import type { CreateRoomResponse, RoomState, ServerMessage } from '@mong-racing/shared';
const base='http://127.0.0.1:3313';
const poll=async(condition:()=>boolean|Promise<boolean>)=>expect.poll(condition,{interval:20,timeout:5000}).toBe(true);
function launch(){
  const child=spawn(process.execPath,['--import','tsx','apps/server/src/main.ts'],{env:{...process.env,PORT:'3313',HOST:'127.0.0.1'},stdio:['ignore','pipe','pipe']});
  let logs='';child.stdout.on('data',data=>{logs+=data.toString();});child.stderr.on('data',()=>{});
  return {child,exited:once(child,'exit'),logs:()=>logs};
}
async function connect(session:CreateRoomResponse){
  const ws=new WebSocket(base.replace('http:','ws:')+'/ws',{origin:'http://localhost:5273'}),messages:ServerMessage[]=[];
  ws.on('message',data=>messages.push(JSON.parse(data.toString())));await once(ws,'open');
  ws.send(JSON.stringify({v:1,type:'hello',roomId:session.roomId,memberId:session.memberId,resumeToken:session.resumeToken,clientBuild:'process-test'}));
  await poll(()=>messages.some(m=>m.type==='welcome'||m.type==='error'));
  return {ws,messages};
}
it('SIGTERM drains a real process, preserves race and reconnect, notifies close, restart loses old rooms',async()=>{
  let process=launch();const clients:Awaited<ReturnType<typeof connect>>[]=[];
  try{
    await poll(async()=>{try{return(await fetch(base+'/healthz')).ok;}catch{return false;}});
    const session=await(await fetch(base+'/api/rooms',{method:'POST',body:JSON.stringify({nickname:'process',vehicleId:'car'})})).json() as CreateRoomResponse;
    let c=await connect(session);clients.push(c);
    const state=()=>c.messages.filter(m=>m.type==='room.state').at(-1)?.roomState??(c.messages.find(m=>m.type==='welcome') as Extract<ServerMessage,{type:'welcome'}>).roomState;
    const command=async(name:string,payload:unknown={},race=false)=>{
      const requestId=randomUUID(),welcome=c.messages.find(m=>m.type==='welcome') as Extract<ServerMessage,{type:'welcome'}>;
      c.ws.send(JSON.stringify({v:1,type:'command',connectionId:welcome.connectionId,requestId,name,payload,raceId:race?state().raceContext?.raceId:null,expectedRoomRevision:state().revision}));
      await poll(()=>c.messages.some(m=>m.type==='command.result'&&m.requestId===requestId&&m.ok));
    };
    await command('member.ready',{ready:true});await command('room.start',{mode:'practice'});const ctx=state().raceContext!;
    await command('member.loaded',{configVersion:ctx.configVersion,courseVersion:ctx.courseVersion,assetManifestHash:ctx.assetManifestHash},true);
    await poll(()=>state().phase==='RACING');process.child.kill('SIGTERM');
    await poll(async()=>(await fetch(base+'/readyz')).status===503);
    expect((await fetch(base+'/healthz')).status).toBe(200);
    expect((await fetch(base+'/api/rooms',{method:'POST',body:'{}'})).status).toBe(503);
    c=await connect(session);clients.push(c);expect(state().raceContext!.raceId).toBe(ctx.raceId);
    await command('practice.stop',{},true);await process.exited;
    expect(c.messages.some(m=>m.type==='session.closed'&&m.code==='ROOM_CLOSED')).toBe(true);
    const firstLogs=process.logs();expect(firstLogs).not.toContain(session.resumeToken);
    process=launch();await poll(async()=>{try{return(await fetch(base+'/healthz')).ok;}catch{return false;}});
    expect((await fetch(base+session.invitePath.replace('/r/','/api/rooms/'))).status).toBe(404);
    const stale=await connect(session);clients.push(stale);expect(stale.messages.some(m=>m.type==='error'&&m.code==='ROOM_NOT_FOUND')).toBe(true);
  }finally{clients.forEach(c=>c.ws.terminate());process.child.kill('SIGTERM');await process.exited;}
},25_000);
