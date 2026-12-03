// 通用截图自检：起本地服务加载查看器，渲染对照色/官方色多角度图。
// 用法: node shot_check.cjs <根目录> <查看器.html> <输出目录> [端口=8810]
const http=require('http'),fs=require('fs'),path=require('path')
const {chromium}=require('E:/AiPackage/node_modules/playwright-core')
const ROOT=process.argv[2]||'E:/AiPackage/gpw1-recolor-delivery'
const VIEWER=process.argv[3]||'查看器.html'
const OUT=process.argv[4]||path.join(ROOT,'自检图')
const PORT=+(process.argv[5]||8810)
const EDGE='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
fs.mkdirSync(OUT,{recursive:true})
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript','.glb':'model/gltf-binary','.png':'image/png'}
const server=http.createServer((req,res)=>{
  const u=decodeURIComponent(req.url.split('?')[0])
  const rel=(u==='/'?'/'+VIEWER:u).replace(/^\/+/,'')
  const p=path.join(ROOT,rel)
  if(!fs.existsSync(p)){res.writeHead(404);res.end();return}
  res.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'application/octet-stream'})
  fs.createReadStream(p).pipe(res)})
;(async()=>{
  await new Promise(r=>server.listen(PORT,'127.0.0.1',r))
  const b=await chromium.launch({headless:true,executablePath:EDGE,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader']})
  const p=await b.newPage({viewport:{width:1400,height:900},deviceScaleFactor:2})
  const errs=[];p.on('pageerror',e=>errs.push(e.message))
  await p.goto(`http://127.0.0.1:${PORT}/`)
  await p.waitForFunction(()=>window.__ready===true,{timeout:60000})
  const parts=await p.evaluate(()=>Array.from(document.querySelectorAll('#parts .nm')).map(e=>e.textContent))
  console.log('PARTS_LOADED',parts.length,JSON.stringify(parts))
  const shots=[
    {scheme:'contrast',view:'hero',file:'对照色_斜视.png'},
    {scheme:'contrast',view:'top',file:'对照色_俯视.png'},
    {scheme:'contrast',view:'bottom',file:'对照色_底视.png'},
    {scheme:'official',view:'hero',file:'官方色_斜视.png'},
  ]
  for(const s of shots){
    await p.evaluate(x=>window.__applyScheme(x),s.scheme)
    await p.evaluate(v=>window.__setView(v),s.view)
    await p.waitForTimeout(500)
    await p.screenshot({path:path.join(OUT,s.file)})
    console.log('SHOT',s.file)}
  console.log('ERRORS',JSON.stringify(errs))
  await b.close();server.close()
})().catch(e=>{console.error('FATAL',e.message);server.close();process.exit(1)})
