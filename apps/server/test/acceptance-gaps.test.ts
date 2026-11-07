import { expect, it } from 'vitest';
import { once } from 'node:events';
import { harness, state, waitFor } from './harness.js';
it('keeps a five-racer roster while three newcomers wait and rejects a ninth seat',async()=>{
  const h=await harness();
  try{
    const session=await h.create(),racers=[await h.connect(session)];
    for(let i=1;i<5;i++)racers.push(await h.connect(await(await h.join(session.inviteCode,i)).json()));
    await h.prepare(racers);await h.loaded(racers);await h.advance(3100);
    const roster=[...state(racers[0]!).raceContext!.rosterIds];
    for(let i=5;i<8;i++){
      const waiting=await h.connect(await(await h.join(session.inviteCode,i)).json());
      expect(waiting.welcome.snapshot).toBeNull();expect(state(waiting).members.find(m=>m.memberId===waiting.session.memberId)?.seatState).toBe('waiting');
      expect(state(waiting).raceContext!.rosterIds).toEqual(roster);
    }
    expect((await h.join(session.inviteCode,9)).status).toBe(409);expect(roster).toHaveLength(5);
  }finally{await h.close();}
});
it('restores current inventory, effects and entity state after eight seconds of disconnection',async()=>{
  const h=await harness();
  try{
    const c=await h.connect(await h.create());await h.prepare([c],'practice');await h.loaded([c]);await h.advance(3100);
    const race=h.server.rooms.get(c.session.roomId)!.race!,p=race.players[0]!;
    race.party.inventories.get(p.memberId)!.heldItem={itemId:'cloud',itemInstanceId:'restore-eight-seconds'};
    p.windUntilTick=race.tick+90;p.cloudUntilTick=race.tick+90;p.shieldUntilTick=race.tick+240;p.shieldCharges=1;
    const closed=once(c.ws,'close');c.ws.terminate();await closed;await waitFor(()=>!p.connected);await h.advance(8000);
    const current=race.snapshot(0,p.memberId),restored=await h.connect(c.session),snapshot=restored.welcome.snapshot!;
    expect(snapshot.self?.heldItem).toEqual(current.self?.heldItem);expect(snapshot.inks).toEqual(current.inks);expect(snapshot.wisps).toEqual(current.wisps);
    expect(snapshot.players[0]).toMatchObject({...current.players[0]!,connected:true});
    expect(snapshot.players[0]!.windUntilTick).toBe(0);expect(snapshot.players[0]!.cloudUntilTick).toBe(0);
    expect(restored.messages.some(m=>m.type==='race.event')).toBe(false);
  }finally{await h.close();}
});
it('rejects HTTP Origin and excess commands without affecting a normal shared-NAT peer',async()=>{
  const h=await harness();
  try{
    expect((await fetch(h.base+'/api/rooms',{method:'POST',headers:{origin:'https://evil.example'},body:'{}'})).status).toBe(403);
    const session=await h.create(),a=await h.connect(session),b=await h.connect(await(await h.join(session.inviteCode)).json());
    for(let i=0;i<30;i++)a.ws.send(JSON.stringify({v:1,type:'command',connectionId:a.welcome.connectionId,requestId:`burst-${i}`,name:'member.ready',raceId:null,payload:{ready:true}}));
    await waitFor(()=>a.messages.some(m=>m.type==='error'&&m.code==='RATE_LIMITED'));
    expect((await h.command(b,'member.ready',{ready:true})).ok).toBe(true);
  }finally{await h.close();}
});
