import { expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { deflateRawSync } from 'node:zlib';
import { BALANCE } from '@mong-racing/shared';
import { harness } from './harness.js';
it('records normal and cap-sized actual WS envelopes separately from compression estimates',async()=>{
  const h=await harness();
  try{
    const session=await h.create(),clients=[await h.connect(session)];
    for(let i=1;i<8;i++)clients.push(await h.connect(await(await h.join(session.inviteCode,i)).json()));
    await h.prepare(clients);await h.loaded(clients);await h.advance(3100);
    const race=h.server.rooms.get(session.roomId)!.race!;
    const normalStart=clients[0]!.messages.length;await h.advance(10_000);
    const summarize=(rows:unknown[])=>{const sizes=rows.map(m=>Buffer.byteLength(JSON.stringify(m))),compressed=rows.map(m=>deflateRawSync(JSON.stringify(m)).byteLength);
      return {messages:rows.length,averageBytes:sizes.reduce((a,b)=>a+b,0)/(sizes.length||1),maxBytes:Math.max(0,...sizes),offlineIndependentDeflate:{averageBytes:compressed.reduce((a,b)=>a+b,0)/(compressed.length||1),maxBytes:Math.max(0,...compressed)}};};
    const normal=clients[0]!.messages.slice(normalStart),normalSnapshots=summarize(normal.filter(m=>m.type==='race.snapshot'));
    race.party.entities.inks=Array.from({length:BALANCE.items.maxRoomInk},(_,i)=>({entityId:randomUUID(),ownerId:race.players[i%8]!.memberId,s:200+i,d:0,radiusM:1.4,createdTick:race.tick,expiresTick:race.tick+180}));
    race.party.entities.wisps=Array.from({length:BALANCE.items.maxRoomWisps},(_,i)=>({entityId:randomUUID(),ownerId:race.players[i%8]!.memberId,targetId:race.players[(i+1)%8]!.memberId,launchS:200,launchD:0,launchTick:race.tick,impactTick:race.tick+30}));
    const maximumStart=clients[0]!.messages.length;await h.advance(900);
    const maximum=clients[0]!.messages.slice(maximumStart),burstStart=clients[0]!.messages.length;
    await h.advance(200);const impact=clients[0]!.messages.slice(burstStart);
    const report={method:'actual HTTP/WS, injected clock and capped entities; single recipient envelope sizes',compression:'WS perMessageDeflate=false; deflate below is offline per-message estimate, excludes WS/TCP/TLS headers',normal:{simulationMs:10000,snapshot:normalSnapshots,events:summarize(normal.filter(m=>m.type==='race.event'))},maximum:{simulationMs:900,inks:32,wisps:16,snapshot:summarize(maximum.filter(m=>m.type==='race.snapshot')),events:summarize(maximum.filter(m=>m.type==='race.event')),impactBurst:{simulationMs:200,events:summarize(impact.filter(m=>m.type==='race.event'))}}};
    expect(report.maximum.impactBurst.events.messages).toBeGreaterThan(0);expect(normalSnapshots.messages).toBeGreaterThan(100);expect(report.maximum.snapshot.maxBytes).toBeGreaterThan(normalSnapshots.maxBytes);
  }finally{await h.close();}
});
