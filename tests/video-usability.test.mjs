import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("usability enhancement is wired to marketing and account pages",()=>{
  for(const page of ["index","contact","ai-receptionist","privacy","thanks","client","payment","admin","operator","onboarding","lead-demo"]){
    const html=read("public/"+page+".html");
    assert.match(html,/\/usability\.js\?/);assert.match(html,/\/usability\.css\?/);
  }
});
test("search FAQ targets exist, no private search index or password storage",()=>{
  const js=read("public/usability.js");
  for(const match of js.matchAll(/"\/(ai-receptionist\.html)?#((?:receptionist-)?faq-\d+)"/g)){
    assert.ok(read("public/"+(match[1]||"index.html")).includes('id="'+match[2]+'"'));
  }
  assert.doesNotMatch(js,/localStorage\.setItem\([^)]*password/i);
  assert.match(read("public/site-analytics.js"),/calvren-metrics-preference/);
  assert.match(read("public/usability.css"),/@media print/);
});

test("mobile navigation keeps utility controls within the accessible menu",()=>{
  assert.match(read("public/usability.js"),/menu\.before\(mobileTools\)/);
  assert.match(read("public/usability.js"),/\(nav\|\|header\)\?\.append\(controls\)/);
});
