import { expect, it } from 'vitest';
import { once } from 'node:events';
import { WebSocket } from 'ws';
import { createGameServer } from '../src/server.js';
it('refuses room eleven and includes unauthenticated sockets in the 160-connection cap',async()=>{
  const server=createGameServer({trustedProxyIps:['127.0.0.1']}),base=`http://127.0.0.1:${await server.listen(0)}`,sockets:WebSocket[]=[];
  try{
    for(let i=0;i<10;i++)expect((await fetch(base+'/api/rooms',{method:'POST',headers:{'x-forwarded-for':`192.0.2.${i+1}`},body:JSON.stringify({nickname:'capacity',vehicleId:'car'})})).status).toBe(201);
    expect((await fetch(base+'/api/rooms',{method:'POST',body:'{}'})).status).toBe(503);
    expect((await fetch(base+'/readyz')).status).toBe(503);expect((await fetch(base+'/healthz')).status).toBe(200);
    const connect=()=>{const ws=new WebSocket(base.replace('http:','ws:')+'/ws',{origin:'http://localhost:5273'});ws.on('error',()=>{});sockets.push(ws);return ws;};
    for(let i=0;i<160;i++)await once(connect(),'open');
    await expect(once(connect(),'open')).rejects.toThrow('403');
  }finally{sockets.forEach(ws=>ws.terminate());await server.close();}
},10_000);
