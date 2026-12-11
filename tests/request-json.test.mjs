import test from 'node:test';
import assert from 'node:assert/strict';
import {requestJson} from '../public/request-json.js';

test('confirmed JSON preserves request authorization and disables stale account caching', async () => {
  let observed;
  const result = await requestJson('/api/onboarding', {method:'PUT',headers:{Authorization:'Bearer fixture'},body:'{}'}, {
    fetcher:async (url, options)=>{observed={url,options};return Response.json({record:{status:'draft'}});}
  });
  assert.equal(result.record.status,'draft');
  assert.equal(observed.options.headers.Authorization,'Bearer fixture');
  assert.equal(observed.options.cache,'no-store');
  assert.equal(observed.options.body,'{}');
});

test('malformed successful responses, errors and non-object JSON never report success', async () => {
  for(const body of ['<html>Proxy error</html>','null','[]','"ok"','{"error":"Unavailable"}']) {
    await assert.rejects(requestJson('/api/onboarding',{method:'PUT'},{fetcher:async()=>new Response(body)}));
  }
  await assert.rejects(requestJson('/api/billing/me',{}, {fetcher:async()=>Response.json({error:'Please sign in again.'},{status:401})}),/Please sign in again/);
});

test('stalled writes time out, abort and never automatically retry', async () => {
  let calls=0,signal;
  await assert.rejects(requestJson('/api/billing/checkout',{method:'POST'},{timeoutMs:10,fetcher:async(_url,options)=>{
    calls++;signal=options.signal;return new Promise(()=>{});
  }}),/timed out.*may have reached the server/);
  assert.equal(calls,1);assert.equal(signal.aborted,true);
});

test('deadline covers a response body that stalls after headers', async () => {
  await assert.rejects(requestJson('/api/billing/me',{}, {timeoutMs:10,fetcher:async()=>({ok:true,json:()=>new Promise(()=>{})})}),/timed out.*latest information/);
});

test('ambiguous network failure preserves uncertainty and does not retry', async () => {
  let calls=0;
  await assert.rejects(requestJson('/api/onboarding',{method:'POST'}, {fetcher:async()=>{calls++;throw Error('NetworkError');}}),/may have reached the server/);
  assert.equal(calls,1);
});
