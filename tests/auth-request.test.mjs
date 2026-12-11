import test from 'node:test';
import assert from 'node:assert/strict';
import {authRequest} from '../public/auth-request.js';
test('returns confirmed SDK results and preserves provider error codes',async()=>{
  const result={data:{session:null},error:null};
  assert.equal(await authRequest(()=>result),result);
  const error={code:'email_not_confirmed',message:'Email not confirmed'};
  await assert.rejects(authRequest(()=>({error})),e=>e===error);
});
test('malformed responses cannot claim an account action succeeded',async()=>{
  for(const result of [null,undefined,[],{},'ok',{data:undefined},{error:undefined},{data:null}])await assert.rejects(authRequest(()=>result),/could not confirm/);
});
test('email network failures preserve uncertainty and never retry',async()=>{
  let calls=0;
  await assert.rejects(authRequest(()=>{calls++;throw new TypeError('Failed to fetch');},{email:true}),/may still arrive/);
  assert.equal(calls,1);
});
test('a stalled action times out once and late success cannot replace its outcome',async()=>{
  let complete,calls=0,success=0;
  const pending=authRequest(()=>{calls++;return new Promise(resolve=>complete=resolve);},{timeoutMs:10,email:true}).then(()=>success++);
  await assert.rejects(pending,/timed out.*email request/);
  complete({error:null});
  await new Promise(resolve=>setTimeout(resolve,5));
  assert.equal(calls,1);assert.equal(success,0);
});
test('a late rejection is consumed after the timeout',async()=>{
  let reject;
  const pending=authRequest(()=>new Promise((_,r)=>reject=r),{timeoutMs:10});
  await assert.rejects(pending,/timed out/);
  reject(new Error('Late provider failure'));
  await new Promise(resolve=>setTimeout(resolve,5));
});
