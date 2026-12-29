import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("reference video libraries are pinned and built locally",()=>{
 const p=JSON.parse(read("package.json"));
 assert.equal(p.dependencies.gsap,"3.13.0");assert.equal(p.dependencies.lenis,"1.3.26");
 assert.match(p.scripts.build,/build-motion\.mjs/);
 assert.match(read("scripts/build-motion.mjs"),/gsap-3\.13\.0\.min\.js/);
 assert.match(read("scripts/build-motion.mjs"),/lenis-1\.3\.26\.min\.js/);
});
test("example is public, interactive, illustrative and not a real backend action",()=>{
 const html=read("public/index.html"),js=read("public/studio.js");
 assert.match(html,/id="workflow-preview"/);
 for(const key of ["quote","call","booking"])assert.match(html,new RegExp('data-studio-example="'+key+'"'));
 assert.match(html,/Choose a sample call/);
 assert.doesNotMatch(html,/Example only. No messages or bookings are sent/);
 for(const key of ["call","quote","booking"]){
  assert.ok(html.includes('for="scene-'+key+'"'));
  assert.ok(html.includes('class="call-scene call-scene-'+key+'"'));
 }
 assert.match(js,/prefers-reduced-motion/);assert.match(js,/syncTouch:false/);
 assert.doesNotMatch(js,/\bfetch\(|innerHTML|https?:\/\//);
 assert.doesNotMatch(read("public/payment.html"),/studio\.js/);
});
