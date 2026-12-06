import {mkdir,copyFile,readFile,writeFile} from "node:fs/promises";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
const root=fileURLToPath(new URL("../",import.meta.url));
const output=join(root,"public","motion-vendor");
await mkdir(output,{recursive:true});
const gsapRoot=join(root,"node_modules","gsap");
const lenisRoot=join(root,"node_modules","lenis");
await copyFile(join(gsapRoot,"dist","gsap.min.js"),join(output,"gsap-3.13.0.min.js"));
await copyFile(join(lenisRoot,"dist","lenis.min.js"),join(output,"lenis-1.3.26.min.js"));
await copyFile(join(lenisRoot,"dist","lenis.css"),join(output,"lenis-1.3.26.css"));
for(const name of ["index","contact","ai-receptionist"]){
 const path=join(root,"public",name+".html");
 const html=await readFile(path,"utf8");
 if(!html.includes('name="calvren-motion-vendor"')){
  const marker='<meta name="calvren-motion-vendor" content="gsap-3.13.0 lenis-1.3.26">';
  const css=name==="index"?'<link rel="stylesheet" href="/motion-vendor/lenis-1.3.26.css">':"";
  await writeFile(path,html.replace("</head>",marker+css+"</head>"));
 }
}
console.log("CALVREN_MOTION_BUILD_PASSED: pinned local GSAP and Lenis assets.");
