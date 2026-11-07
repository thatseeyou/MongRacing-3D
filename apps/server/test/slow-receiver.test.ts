import { expect, it } from 'vitest';
import { once } from 'node:events';
import { setImmediate } from 'node:timers/promises';
import { WebSocket } from 'ws';
import { harness, waitFor } from './harness.js';

it('bounds real TCP send backlog for a paused reader while another member responds', async()=>{
  const h=await harness();
  try{
    const session=await h.create(),healthy=await h.connect(session),slow=await h.connect(await(await h.join(session.inviteCode)).json());
    const peer=h.server.rooms.get(session.roomId)!.seats.get(slow.session.memberId)!.peer!;
    slow.ws.pause();const message='x'.repeat(16_000);let attempts=0,maxBacklog=0;
    while(peer.socket.readyState===WebSocket.OPEN&&attempts<8192){
      peer.send('error',{code:'QUEUE_PROBE',message,fatal:false});maxBacklog=Math.max(maxBacklog,peer.socket.bufferedAmount);attempts++;
      if(attempts%8===0)await setImmediate();
    }
    expect(peer.socket.readyState).toBe(WebSocket.CLOSING);expect(maxBacklog).toBeLessThan(1_048_576+17_000);
    healthy.ws.send(JSON.stringify({v:1,type:'ping',connectionId:healthy.welcome.connectionId,pingSeq:123,clientTimeMs:0}));
    await waitFor(()=>healthy.messages.some(m=>m.type==='pong'&&m.pingSeq===123));
    const closed=once(slow.ws,'close');slow.ws.resume();const [code]=await closed;expect(code).toBe(1013);
  }finally{await h.close();}
},10_000);
