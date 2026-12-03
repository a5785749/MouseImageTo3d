// 通用 GLB 核验：逐部件 boundary/nonman/尺寸/材质独立性。
// 用法: node verify_custom.mjs <glb路径> [mm比例，默认48.077]
import fs from 'fs'
const P=process.argv[2]
const MM=+(process.argv[3]||48.077)
if(!P){console.error('用法: node verify_custom.mjs <glb路径> [mm比例]');process.exit(1)}
const buf=fs.readFileSync(P),jl=buf.readUInt32LE(12),j=JSON.parse(buf.toString('utf8',20,20+jl))
console.log('FILE',P,'bytes',buf.length,'meshes',j.meshes.length,'nodes',j.nodes.length,'materials',j.materials.length)
function readAcc(ai){const bo=20+jl+8,A=j.accessors,V=j.bufferViews
  const a=A[ai],v=V[a.bufferView],base=bo+(v.byteOffset||0)+(a.byteOffset||0)
  const n=a.type==='VEC3'?3:a.type==='VEC2'?2:1
  const sz={5126:4,5125:4,5123:2,5121:1}[a.componentType],out=[]
  for(let i=0;i<a.count;i++){const row=[];for(let c=0;c<n;c++){const o=base+i*n*sz+c*sz
    row.push(a.componentType===5126?buf.readFloatLE(o):a.componentType===5125?buf.readUInt32LE(o):buf.readUInt16LE(o))}out.push(row)}return out}
let allClean=true
const report=[]
j.nodes.forEach(nd=>{
  if(nd.mesh===undefined)return
  const pr=j.meshes[nd.mesh].primitives[0]
  const pos=readAcc(pr.attributes.POSITION),idx=readAcc(pr.indices).map(x=>x[0])
  let bad=0;const nv=pos.length;for(const v of idx)if(v>=nv)bad++
  const cnt=new Map()
  for(let t=0;t<idx.length;t+=3)for(const [u,v] of [[idx[t],idx[t+1]],[idx[t+1],idx[t+2]],[idx[t+2],idx[t]]]){
    const k=u<v?`${u}_${v}`:`${v}_${u}`;cnt.set(k,(cnt.get(k)||0)+1)}
  let boundary=0,nonman=0;for(const n of cnt.values()){if(n===1)boundary++;if(n>2)nonman++}
  const mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9]
  pos.forEach(p=>p.forEach((v,k)=>{if(v<mn[k])mn[k]=v;if(v>mx[k])mx[k]=v}))
  const size=mx.map((v,k)=>+((v-mn[k])*MM).toFixed(1))
  const ok=boundary===0&&nonman===0&&bad===0
  if(!ok)allClean=false
  report.push({name:nd.name,verts:pos.length,tris:idx.length/3,badIdx:bad,boundary,nonman,size,ok})
  console.log(String(nd.name).padEnd(10),'v',String(pos.length).padStart(6),'bad',bad,'boundary',boundary,'nonman',nonman,'size',size.join('x'),ok?'OK':'<-- CHECK')
})
console.log('\nALL_CLEAN',allClean)
const matIdx=j.meshes.filter((_,i)=>j.nodes.some(n=>n.mesh===i)).map(m=>m.primitives[0].material)
console.log('MATERIALS_UNIQUE',new Set(matIdx).size===matIdx.length,'unique',new Set(matIdx).size,'of',matIdx.length)
fs.writeFileSync(P.replace('.glb','_核验.json'),JSON.stringify({file:P,bytes:buf.length,parts:report,allClean,materialsUnique:new Set(matIdx).size===matIdx.length},null,2))
