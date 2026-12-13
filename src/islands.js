import * as T from 'three'

const {PI,sin,cos,abs,hypot,min,max}=Math
const tau=2*PI
const smooth=T.MathUtils.smoothstep
const stone=0x626477, black=0x181b2c, ink=0x192638, blue=0x245775
const brass=0xc18239, ivory=0xc3bab3, red=0x922a28, tile=0x184953
const light=0xffb457, pearl=0xffdfa4
const locations=[[-510,185],[-820,310]]

function coast(i,a){
  return 103+6*sin(a*3+i)+4.5*sin(a*7-i)+2.5*cos(a*11+i)
}
function height(i,x,z){
  const r=hypot(x,z)
  if(r<=40) return 0
  const shore=coast(i,Math.atan2(z,x))-r
  if(shore<=0) return -1
  const hill=(cx,cz,width,h)=>h*(1-smooth(hypot(x-cx,z-cz),4,width))
  let y
  if(i===0) {
    y=hill(-68,-43,29,21)+hill(-76,28,23,11)+hill(12,79,24,13)+hill(22,-79,26,14)
    y*=smooth(max(abs(x)-45,abs(z)-56),0,9)
  } else {
    const terrace=min(1-smooth(hypot(x+74,z),15,39),max(0,(-40-x)/19))
    y=hill(-33,-67,31,29)+hill(-22,72,27,24)+hill(45,-65,26,13)+hill(57,48,32,14)
    y*=smooth(min(max(abs(x)-15,abs(z)-62),max(abs(x)-45,abs(z)-45)),0,9)
    y+=12*max(0,terrace)
  }
  return (y+1)*smooth(shore,0,y>0?15:6)-1
}

function ground(x,z){
  for(let i=0;i<2;i++){
    const [cx,cz]=locations[i]
    if(abs(x-cx)>147||abs(z-cz)>121) continue
    const u=x-cx,v=z-cz
    if(i===0 && u>45 && u<146 && (abs(v)<5 || (u>132 && abs(v)<22))) return u<75.5?.05:.065
    return height(i,u,v)
  }
  return -1
}

// A single static mesh per finish, plus individually destructible shop houses.
const boxShape=new T.BoxGeometry()
const pebble=new T.IcosahedronGeometry(1,0)
const orb=new T.SphereGeometry(1,14,10)
const trunk=new T.CylinderGeometry(.8,1,1,6)
const column=new T.CylinderGeometry(1,1,1,28)
const disk=new T.CylinderGeometry(.81,1,1,36)
const roof=new T.CylinderGeometry(.19,.72,1,4,1,false,PI/4)
const hull=new T.CylinderGeometry(.71,.48,1,6)
const torus=new T.TorusGeometry(1,.044,5,60)
const curl=new T.SphereGeometry(1,6,4)
const materials={
  matte:new T.MeshLambertMaterial({vertexColors:true}),
  glow:new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),
  bronze:new T.MeshStandardMaterial({vertexColors:true,metalness:.36,roughness:.4,emissive:0x39200a})
}
function batch(parent){
  const buffers={}
  const m=new T.Matrix4(), n=new T.Matrix3(), v=new T.Vector3(), c=new T.Color()
  const q=new T.Quaternion(), e=new T.Euler(), scale=new T.Vector3()
  function add(g,color,x,y,z,w,h,d,rx=0,ry=0,rz=0,finish='matte'){
    const b=buffers[finish]??={positions:[],normals:[],indices:[],colors:[]}
    const start=b.positions.length/3
    const {position,normal}=g.attributes
    m.compose(v.set(x,y,z),q.setFromEuler(e.set(rx,ry,rz)),scale.set(w,h,d))
    n.getNormalMatrix(m)
    c.setHex(color)
    for(let i=0;i<position.count;i++){
      v.fromBufferAttribute(position,i).applyMatrix4(m)
      b.positions.push(v.x,v.y,v.z)
      v.fromBufferAttribute(normal,i).applyNormalMatrix(n)
      b.normals.push(v.x,v.y,v.z)
      b.colors.push(c.r,c.g,c.b)
    }
    for(let i=0;i<(g.index?.count??position.count);i++) b.indices.push(start+(g.index?.getX(i)??i))
  }
  function box(...args){add(boxShape,...args)}
  function lit(color,x,y,z,w,h,d){add(boxShape,color,x,y,z,w,h,d,0,0,0,'glow')}
  function finish(){
    for(const [key,b] of Object.entries(buffers)){
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(b.positions,3))
      g.setAttribute('normal',new T.Float32BufferAttribute(b.normals,3))
      g.setAttribute('color',new T.Float32BufferAttribute(b.colors,3))
      g.setIndex(b.indices)
      parent.add(new T.Mesh(g,materials[key]))
    }
  }
  return {add,box,lit,finish}
}

function mapCanvas(w,h,paint){
  const canvas=document.createElement('canvas')
  canvas.width=w
  canvas.height=h
  paint(canvas.getContext('2d'))
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return tex
}

function sign(parent,title,english,x,y,z,w,h,rot=0,tone='#a92b24'){
  const map=mapCanvas(512,144,c=>{
    c.fillStyle=tone
    c.fillRect(0,0,512,144)
    c.lineWidth=4
    c.strokeStyle='#ffbd6c'
    c.strokeRect(6,6,500,132)
    c.fillStyle='#fff3c5'
    c.textAlign='center'
    c.shadowColor='#ff7836'
    c.shadowBlur=12
    c.font='900 77px "Noto Sans CJK TC",sans-serif'
    c.fillText(title,256,86,486)
    c.font='bold 30px sans-serif'
    c.fillText(english,256,124,465)
  })
  const obj=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}))
  obj.position.set(x,y,z)
  obj.rotation.y=rot
  parent.add(obj)
}

function plaza(parent,i,random){
  const map=mapCanvas(768,768,c=>{
    c.scale(.5,.5)
    const colors=i?['#515569','#474f62','#424a5f']:['#594855','#65515a','#544854']
    c.fillStyle='#272838'
    c.fillRect(0,0,1536,1536)
    for(let y=0;y<96;y++)for(let x=-1;x<64;x++){
      c.fillStyle=colors[Math.floor(random()*3)]
      c.fillRect(x*24+y%2*12,y*16,23,15)
    }
    c.translate(768,768)
    c.strokeStyle='#c4a87c'
    for(let s of [-1,1]){
      c.fillStyle='#363e50'
      c.fillRect(567*s-20,-768,40,1536)
      c.fillRect(-768,567*s-20,1536,40)
      c.fillStyle='#e0a265'
      for(let j=-768;j<768;j+=60){
        c.fillRect(567*s-3,j,6,16)
        c.fillRect(j,567*s-3,16,6)
      }
    }
    c.lineWidth=4
    for(let r of [120,155,163]){
      c.beginPath()
      c.arc(0,0,r,0,tau)
      c.stroke()
    }
    for(let j=0;j<12;j++){
      c.rotate(PI/6)
      c.beginPath()
      c.ellipse(0,61,14,54,0,0,tau)
      c.stroke()
      c.fillRect(-4,131,8,12)
    }
    const data=c.getImageData(0,0,768,768)
    for(let j=0;j<data.data.length;j+=4){
      const n=13*(random()-.5)
      for(let k=0;k<3;k++) data.data[j+k]+=n
    }
    c.putImageData(data,0,0)
  })
  const floor=new T.Mesh(new T.PlaneGeometry(90,90),new T.MeshBasicMaterial({map,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}))
  floor.rotation.x=-PI/2
  floor.position.y=.014
  parent.add(floor)
}

function terrainMesh(i,segments,random){
  const terrain=new T.PlaneGeometry(248,248,segments,segments)
  terrain.rotateX(-PI/2)
  const p=terrain.attributes.position, colors=[], tint=new T.Color()
  for(let j=0;j<p.count;j++){
    const x=p.getX(j),z=p.getZ(j),y=height(i,x,z)
    const r=hypot(x,z),ds=coast(i,Math.atan2(z,x))-r
    const col=ds<8?0x99806f:ds<12?0x706570:y>13?0x345154:y>1.5?0x24544b:0x244845
    tint.setHex(col).multiplyScalar(.78+random()*.39)
    colors.push(tint.r,tint.g,tint.b)
    p.setY(j,ds<0?-1+.16*ds:y)
  }
  terrain.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  terrain.computeVertexNormals()
  return new T.Mesh(terrain,materials.matte)
}

function landscape(parent,i,b,random){
  parent.add(terrainMesh(i,124,random))
  plaza(parent,i,random)
  for(let j=0;j<152;j++){
    const a=random()*tau,r=coast(i,a)+random()*8-5
    const x=cos(a)*r,z=sin(a)*r
    if(i===0&&x>60&&abs(z)<16) continue
    const size=.36+random()**2*3.25
    b.add(pebble,j%2?0x4a505f:0x565b72,x,-.82,z,size*1.32,size*.9,size*.94,random(),a)
  }
  const foliage=[0x10514a,0x1c6255,0x164445,0x163941,0x234952,0x336449]
  for(let j=0;j<390;j++){
    const a=random()*tau,r=61+random()*35,x=r*cos(a),z=r*sin(a)
    if(i===0 && (abs(z)<16&&x>0 || (abs(x)<45&&abs(z)<60))) continue
    if(i===1 && ((x<0&&abs(z)<21)||abs(z)<11||(abs(x)<25&&abs(z)<58)))continue
    const y=height(i,x,z)
    if(y<-.01) continue
    const s=.7+random()*.99
    b.add(trunk,0x39282d,x,y+.9*s,z,.26*s,3.9*s,.26*s)
    for(let k=-1;k<=1;k++){
      const col=foliage[Math.floor(random()*foliage.length)]
      b.add(pebble,col,x+k*s,y+(4.6-abs(k))*s,z+random()-.5,1.95*s,2.47*s,2.1*s,random(),a)
    }
  }
  // Luminous stone lanterns around the edge of the square.
  for(let side of [-1,1])for(let j of [-34,-17,17,34]){
    for(let [x,z] of [[j,side*40],[side*40,j]]){
      b.box(stone,x,.8,z,.47,1.6,.47)
      b.box(ink,x,1.63,z,.9,.17,.9)
      b.lit(light,x,2.08,z,.55,.82,.55)
      b.add(roof,tile,x,2.75,z,1.2,.61,1.2)
      b.add(pebble,brass,x,3.13,z,.14,.21,.14)
    }
  }
}

const shops=[['長洲海鮮','CHEUNG CHAU SEAFOOD'],['大福餅家','TAI FUK BAKERY'],['漁人冰室','FISHERMAN CAFÉ'],['香港茶樓','HONG KONG TEA HOUSE'],['北社士多','PAK SHE STORE'],['長洲渡假屋','ISLAND LODGE']]
function village(scene,buildings,random){
  const [cx,cz]=locations[0]
  for(let side of [-1,1])for(let j=0;j<6;j++){
    const group=new T.Group(),house=new T.Group(),b=batch(house)
    const x=cx-36+j*13.5,z=cz+side*49,w=11.4,d=9,h=8.4+4*(j%3)
    group.position.set(x,0,z)
    const color=[0xc9a58a,0x7b98a5,0x96948b,0x768c91,0xb36d56,0x727990][j]
    b.box(color,0,h/2,0,w,h,d)
    b.box(ink,0,h,0,w+.5,.47,d+.55)
    b.box(tile,2,h+.57,0,3.5,1.12,3.2)
    for(let face of [-1,1]){
      b.box(ink,0,1.86,face*4.55,w-.46,3.76,.2)
      for(let q=-2;q<=2;q++) b.lit(q===0?blue:pearl,q*2,1.74,face*4.67,1.85,2.95,.1)
      b.box(j%2?red:tile,0,3.48,face*5.17,w,.24,1.74,face*.22)
      for(let y=6.29;y<h;y+=4){
        b.box(black,0,y-.26,face*4.52,w-.5,2.11,.1)
        for(let a=-3;a<=3;a++) b.lit(random()<.33?0x365378:random()<.5?0xffbd71:0xbde6fa,a*1.48,y-.25,face*4.61,1.32,1.74,.1)
        b.box(stone,0,y-1.44,face*4.88,w,.23,1)
        b.box(ink,0,y-.49,face*5.3,w,.09,.1)
        for(let a=-5;a<=5;a++) b.box(ink,a,y-.96,face*5.3,.05,.93,.05)
      }
      for(let q of [-1,1]){
        b.add(curl,0xff4318,4.7*q,2.83,5.66*face,.34,.48,.34,0,0,0,'glow')
        b.lit(light,4.7*q,2.35,5.66*face,.14,.34,.14)
      }
    }
    const [cn,en]=shops[side===1?5-j:j]
    sign(house,cn,en,0,4.47,-side*5.4,7.5,1.92,side===1?PI:0,j%2?'#842427':'#05585d')
    b.finish()
    const far=new T.Group(),proxy=batch(far),lod=new T.LOD()
    proxy.box(color,0,h/2,0,w,h,d)
    proxy.box(ink,0,h,0,w+.5,.47,d+.55)
    proxy.box(brass,0,3,0,w*.9,3,d+.1)
    proxy.finish()
    lod.addLevel(house,0)
    lod.addLevel(far,330,.08)
    group.add(lod)
    buildings.push({x,z,w,d,h,group})
    scene.add(group)
  }
}

function pier(parent,b,random){
  b.box(stone,60,-.07,0,31,.24,10)
  b.box(ink,103.75,-.28,0,56.5,.69,10)
  b.box(ink,139,-.28,0,14,.69,44)
  for(let j=0;j<27;j++){
    b.box(stone,76+j*2.05,.069,0,.08,.025,10)
  }
  for(let s of [-1,1]){
    b.box(red,46,3.25,s*8,.7,6.5,.7)
    b.lit(light,46,5.92,s*8,.82,.35,.82)
    b.lit(light,61,.076,s*4.7,31,.08,.14)
    b.lit(0x4bbfff,103.6,.099,s*4.7,56,.07,.12)
  }
  b.box(ink,46,6.96,0,1,2.68,18)
  b.box(red,46,8.38,0,2.2,.48,19)
  for(let s of [-1,1])sign(parent,'長洲大街','CHEUNG CHAU',46+s*.54,6.96,0,11,2.61,s*PI/2)
  for(let side of [-1,1]){
    for(let j=0;j<7;j++){
      const x=82+j*8,z=side*4.6
      b.box(ink,x,-.1,z,.52,3.74,.52)
      b.lit(0x94eaff,x,1.91,z,.59,.45,.59)
      b.box(stone,x-4,.93,z,8,.13,.16)
      b.box(stone,x-4,.51,z,8,.09,.12)
    }
    for(let j=0;j<6;j++){
      const z=(j-2.5)*6
      b.box(ivory,139+side*5.2,2.65,z,.43,5.3,.43)
      b.lit(light,139+side*5.2,5,z,1.4,.22,1.4)
    }
  }
  b.box(tile,139,5.54,0,13,.82,35)
  b.box(blue,139,6.31,0,8,.84,34)
  for(let s of [-1,1])sign(parent,'長洲碼頭','CHEUNG CHAU PIER',139+s*6.57,5.61,0,14,3,s*PI/2)
  for(let j=0;j<11;j++){
    const z=(j%2?1:-1)*(35+j*6)
    const x=max(96,Math.sqrt(128**2-z*z))+random()*37
    const color=[blue,red,ivory,tile][j%4],s=.71+random()*.6
    b.add(hull,color,x,-.29,z,4.64*s,2.16*s,12.73*s)
    b.add(hull,ivory,x,.72*s,z,4.69*s,.29,12.8*s)
    b.box(black,x,.92*s,z,3.85*s,.27,10*s)
    b.box(ivory,x,1.94*s,z-1.5*s,3.6*s,2.5*s,4*s)
    b.lit(light,x,2.56*s,z-1.5*s,3.69*s,.73*s,4.1*s)
    b.box(color,x,3.38*s,z-1.5*s,4.31*s,.4*s,5.1*s)
    b.box(ink,x,5*s,z+1.85*s,.17,9.48*s,.17)
    b.lit(0xff4431,x,9.72*s,z+1.85*s,.25,.29,.25)
    b.box(red,x+.82,8.94*s,z+1.85*s,1.65,.85,.1)
  }
}

function shrine(parent,b,side){
  const z=52*side,x=0
  b.box(stone,x,.24,z,25,.54,13)
  for(let j=0;j<5;j++){
    const y=j*4.91+.59,w=19-j*2.4
    b.box(red,x,y+1.7,z,w*.7,3.4,w*.58)
    for(let s of [-1,1]){
      b.box(black,x,y+1.66,z+w*.296*s,w*.67,2.32,.35)
      for(let i=-3;i<=3;i++){
        const dx=i*w*.092
        b.lit(i%2?light:pearl,x+dx,y+1.62,z+w*.316*s,w*.078,2.11,.18)
        b.box(ink,x+dx,y+1.95,z+w*.321*s,w*.09,.078,.2)
      }
      for(let t of [-1,1]){
        const px=x+w*.375*t,pz=z+w*.315*s
        b.add(trunk,red,px,y+1.65,pz,.4,3.74,.4)
        b.box(brass,px,y+3.21,pz,.96,.46,.96)
        b.add(curl,0xff4d17,x+w*.448*t,y+3.14,z+w*.39*s,.43,.63,.43,0,0,0,'glow')
        b.lit(light,x+w*.448*t,y+2.43,z+w*.39*s,.16,.45,.16)
        b.box(tile,x+w*.457*t,y+4.01,z+w*.412*s,w*.198,.45,w*.189,0,0,t*.34)
      }
      b.lit(light,x,y+3.64,z+w*.452*s,w,.1,.18)
      b.lit(light,x+w*.504*s,y+3.64,z,.18,.1,w*.9)
    }
    b.box(ink,x,y+3.85,z,w,.42,w*.9)
    b.add(roof,tile,x,y+5.04,z,w,2.23,w*.91)
  }
  b.add(column,brass,x,27.91,z,.177,4.34,.177)
  for(let n=0;n<5;n++) b.add(disk,brass,x,26+n*.7,z,1.6-n*.28,.55,1.6-n*.28)
  b.add(curl,light,x,30,z,.36,.54,.36,0,0,0,'glow')
  sign(parent,side===1?'寶蓮禪寺':'大嶼山',side===1?'PO LIN MONASTERY':'LANTAU ISLAND',0,4.41,z-side*8.9,8.5,2.43,side===1?PI:0,'#251d2a')
}

function statue(parent){
  const group=new T.Group()
  group.position.set(-74,12,0)
  group.rotation.y=PI/2
  parent.add(group)
  const {box,lit,add,finish}=batch(group)
  const bronze=0xd8832e, gold=0xffbf54, dark=0xa05923, edge=0xffda79, hair=0x2d2940
  const sculpt=(shape,c,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>add(shape,c,x,y,z,w,h,d,rx,ry,rz,'bronze')
  const oval=(c,...a)=>sculpt(orb,c,...a)
  for(let j=0;j<3;j++){
    const r=15.8-1.31*j
    add(column,j===2?ivory:stone,0,.52+j*1.22,0,r,1.22,r)
    sculpt(column,brass,0,1.16+j*1.22,0,r+.03,.16,r+.03)
    for(let n=0;n<36;n++){
      const a=n*tau/36
      add(curl,light,r*cos(a),.76+j*1.22,r*sin(a),.19,.19,.19,0,0,0,'glow')
    }
  }
  // The lotus pedestal and folds of the seated figure.
  sculpt(column,dark,0,4.6,0,10.78,2.1,10.78)
  sculpt(column,gold,0,5.82,0,10.93,.51,10.93)
  for(let j=0;j<28;j++){
    const a=tau*j/28
    oval(j%2?gold:bronze,10.49*sin(a),5.41,10.49*cos(a),1.18,1.53,1.14,0,a)
    oval(edge,11.15*sin(a),5.72,11.15*cos(a),.38,1.02,.42,0,a)
  }
  oval(bronze,0,8.52,-.61,9.64,3.42,7.61)
  for(let s of [-1,1]){
    oval(gold,5.22*s,8.38,2.66,5.46,2.43,4.51,0,s*-.45)
    oval(bronze,2.24*s,8.53,5.19,6.18,2.01,2.47,0,s*.18,s*.1)
    for(let j=0;j<4;j++){
      oval(j===0?gold:bronze,(3.7+j*.77)*s,8.26,5.26-j*.18,.44,1.83,2.24,0,.2*s,-.28*s)
    }
  }
  oval(gold,2.53,10,6.02,3.82,1.28,1.79,0,.21,.053)
  oval(gold,-1.7,9.78,6.47,2.42,1.1,1.41)
  for(let j=0;j<5;j++)oval(gold,-3.82+j*.16,9.45+j*.24,6.24+.45*sin(j*.56),.72,.246,.37)
  oval(bronze,0,15.19,-.71,6.54,8.29,4.83)
  oval(gold,0,17.8,.48,5.16,4.58,3.57)
  oval(gold,0,22,-.45,2.71,2.54,2.39)
  for(let j=0;j<3;j++) oval(bronze,0,21.53+j*.45,-.06,2.73,.32,2.29)
  // Robe bands curve from the left shoulder across the chest.
  oval(bronze,4.19,18.42,-.19,3.81,3.63,4.52,0,0,.13)
  for(let j=0;j<6;j++){
    const y=13.23+j*.66
    oval(j%2?bronze:gold,1.43+j*.34,y,3.11,5.89-j*.31,.69,1.49,0,0,.69)
  }
  oval(bronze,-5.24,17.49,-.39,2.55,3.93,3.62,0,0,-.44)
  // Upturned right hand and left palm in the lap.
  oval(bronze,-7.24,14.13,.95,2.35,4.16,2.81,.15,0,-.34)
  oval(gold,-8.12,16.04,3.43,1.58,3.83,1.84,.57,0,-.01)
  oval(gold,-8.17,19.24,5.18,1.79,2.31,1.04,.02,0,-.1)
  for(let n=0;n<4;n++){
    const len=[1.14,1.54,1.75,1.51][n]
    oval(gold,-9.31+n*.754,20.54+len,5.26,.406,len+.37,.507,-.056,0,.073-n*.048)
  }
  oval(gold,-6.63,19.66,5.83,.61,1.53,.64,0,0,-.51)
  oval(bronze,6.23,14.63,.97,2.73,5.33,3.7,.41)
  oval(bronze,5.34,12.86,4.1,3.28,2.19,2.3,0,.34)
  oval(gold,2.52,12.29,5.62,3.46,1.02,1.43,0,.17)
  for(let j=0;j<4;j++) oval(gold,-.59,12.38,5.01+j*.54,1.59,.39,.31,0,.052,-.1)
  oval(gold,1.12,13.02,5.2,1.9,.41,.49,0,-.1,-.23)

  // Rounded face, lowered eyelids, long earlobes and the curled topknot.
  oval(gold,0,26.64,-.31,3.54,4.47,3.53)
  oval(gold,0,24.34,.73,2.49,2.03,2.53)
  oval(gold,0,26.38,3.16,.48,1.25,.63,.156)
  oval(gold,0,25.73,3.49,.64,.5,.65)
  oval(dark,0,24.61,3.22,1.08,.12,.24)
  oval(bronze,0,24.34,3.18,.79,.19,.22)
  for(let s of [-1,1]){
    oval(gold,s*3.38,25.8,-.16,.66,1.72,.82,.16,0,.1*s)
    oval(gold,s*3.29,24.68,.24,.51,1.39,.59)
    oval(dark,s*3.58,26.03,.32,.18,1.02,.35)
    oval(gold,s*1.62,25.44,2.18,1.15,1.23,.81)
    oval(gold,s*1.31,26.65,2.88,1.06,.44,.43,0,.38*s,.1*s)
    oval(dark,s*1.31,26.53,3.15,.91,.079,.164,0,.38*s,.068*s)
    oval(hair,s*1.34,27.42,2.89,1.16,.114,.27,0,.39*s,.19*s)
  }
  oval(edge,0,27.93,3.16,.22,.22,.18)
  oval(hair,0,29,-.89,3.86,3.7,3.86)
  oval(hair,0,32.18,-1.08,1.89,1.64,1.89)
  for(let j=0;j<7;j++){
    const r=3.71*cos(j*.23)
    const count=Math.ceil(r*6.7)
    for(let n=0;n<count;n++){
      const a=(n+.5*j)*tau/count
      sculpt(curl,j%2?0x36354b:hair,r*cos(a),28.91+3.79*sin(j*.23),r*sin(a)-.86,.525,.51,.529)
    }
  }
  finish()
}

function sanctuary(parent,b){
  shrine(parent,b,-1)
  shrine(parent,b,1)
  statue(parent)
  const n=40
  for(let j=0;j<n;j++){
    const x=-40-(j+.5)*19/n,h=(j+1)*12/n
    b.box(stone,x,h-.148,0,19/n+.012,.48,11)
    b.lit(0xc98642,x+.24,h+.068,0,.06,.049,10.95)
    for(let s of [-1,1]){
      b.box(ivory,x,h+.38,5.94*s,.5,.96,.91)
      if(j%5!==0) continue
      b.box(ivory,x,h+1.12,5.94*s,.64,1.29,.7)
      b.lit(light,x,h+1.98,5.94*s,.54,.54,.54)
      b.add(roof,tile,x,h+2.41,5.94*s,1.16,.45,1.16)
    }
  }
  // Ceremonial gate facing the harbour.
  for(let s of [-1,1]){
    b.box(stone,40,.72,9*s,2.2,1.46,2.2)
    b.add(column,red,40,6,9*s,.73,10,.73)
    b.add(column,brass,40,1.8,9*s,.83,.24,.83)
    b.add(column,brass,40,9.9,9*s,.85,.25,.85)
    b.add(curl,0xff3721,40,9,11*s,.77,1,.77,0,0,0,'glow')
  }
  b.box(red,40,10.86,0,2.54,1.58,27)
  b.box(brass,40,11.77,0,4.2,.28,28)
  b.add(roof,tile,40,12.68,0,5,2.16,30)
  for(let s of [-1,1]) sign(parent,'大嶼山','LANTAU ISLAND',40+s*1.39,10.57,0,9,2.62,s*PI/2,'#252031')
}

// Keep the island silhouettes visible from the city without submitting
// every tree, lantern and roof detail when they occupy just a few pixels.
function horizon(i,random){
  const obj=new T.Group(),b=batch(obj)
  obj.add(terrainMesh(i,38,random))
  for(let j=0;j<98;j++){
    const a=tau*j/98,r=66+random()*25
    const x=cos(a)*r,z=sin(a)*r
    if(x>0&&abs(z)<14||i===1&&abs(z)<21)continue
    b.add(pebble,j%2?0x1b5048:0x234551,x,height(i,x,z)+2.8,z,5,5,6)
  }
  if(i===1){
    b.add(column,stone,-74,14,0,15,4,15)
    b.add(curl,brass,-74,20,0,8,4.8,11)
    b.add(curl,0xe2a742,-74,28,0,6,8,7)
    b.add(curl,0xffca70,-74,38,0,3.6,4.9,3.6)
    b.add(curl,black,-74,42,0,3.7,3.6,3.7)
    b.add(curl,brass,-70,30,8,2,6,2)
    b.box(stone,-49.5,6,0,22,.4,11,0,0,-.57)
    for(let s of [-1,1])for(let j=0;j<5;j++){
      const w=19-2*j
      b.box(red,0,2.5+5*j,s*52,w*.8,5,w*.76)
      b.add(roof,tile,0,5+5*j,s*52,w,2,w)
    }
  }else{
    b.box(ink,110,0,0,66,.42,10)
    b.box(ink,139,0,0,14,.42,44)
    b.box(tile,139,5,0,13,1.1,35)
  }
  b.box(i?stone:0x5d4950,0,0,0,90,.68,90)
  b.finish()
  return obj
}

export function makeIslands(scene){
  const buildings=[]
  let seed=89234
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let i=0;i<2;i++){
    const [x,z]=locations[i]
    const island=new T.Group(),lod=new T.LOD()
    lod.position.set(x,0,z)
    scene.add(lod)
    const b=batch(island)
    landscape(island,i,b,random)
    if(i===0){
      village(scene,buildings,random)
      pier(island,b,random)
    } else sanctuary(island,b)
    b.finish()
    lod.addLevel(island,0)
    lod.addLevel(horizon(i,random),375,.06)
  }
  return {buildings,ground}
}
