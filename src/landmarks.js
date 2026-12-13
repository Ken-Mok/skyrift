import * as T from 'three'

const {sin,cos,PI,pow,abs,sqrt}=Math
const tau=PI*2, pale=0xffedcc, gold=0xffbd5e, ice=0xbefbff, steel=0x71839b, shade=0x212934
const solid=[982,982,8,8], curtain=[0,0,512,384], stone=[512,0,256,384]
const brick=[768,0,256,384], dial=[0,384,256,256], hkcec=[0,644,1024,86], cultural=[0,734,1024,86]

function atlas(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=1024
  const c=canvas.getContext('2d')
  function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
  function disc(x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill()}
  rect(0,0,1024,1024,'white')
  const glass=c.createLinearGradient(0,0,0,384)
  ;['#70cada','#366284','#173c55','#33516a','#ffbd71'].forEach((v,i)=>glass.addColorStop(i/4,v))
  rect(0,0,512,384,glass)
  for(let i=0;i<8;i++){
    for(let j=0;j<12;j++){
      const x=i*64,y=j*32
      const lit = sin(i*142+j*43)>0
      rect(x,y,64,31,lit?'#1d32523d':'#1419386b')
      if(j>8||lit&&j%3===0){
        rect(x,y,64,25,lit?'#ffac596f':'#fafff1af')
        rect(x,y,64,5,lit?'#fff4ba':'#affbff')
      }
      rect(x,y,64,3,'#13243f')
      rect(x,y,3,32,'#17243b')
      rect(x+3,y,2,32,'#7db5d3')
    }
  }
  for(let i=0;i<2;i++){
    const x=512+i*256, dy=i?9:22
    rect(x,0,256,384,i?'#713f37':'#966958')
    for(let y=0;y<384;y+=dy) for(let k=0;k<256;k+=dy*2){
      const length=Math.min(256-k,dy*2-1)
      rect(x+k,y,length,dy-1,i?'#b95f45':'#dbb99d')
      rect(x+k,y,length,dy-1,'rgba(255,218,169,'+(.25+.15*sin(y*k))+')')
    }
    const light=c.createLinearGradient(0,0,0,384)
    light.addColorStop(0,'#2018388f')
    light.addColorStop(.4,'#39234977')
    light.addColorStop(1,'#ffaf4609')
    rect(x,0,256,384,light)
  }
  rect(0,384,256,256,'#734536')
  c.save()
  c.translate(128,512)
  disc(0,0,126,'#362a2b')
  disc(0,0,119,'#ca9a59')
  disc(0,0,114,'#fff2cc')
  for(let i=0;i<60;i++){
    rect(i%5?-1:-3,-110,i%5?2:6,i%5?5:20,'#251f29')
    c.rotate(tau/60)
  }
  c.rotate(-PI/3)
  rect(-5,-67,10,75,'#231e29')
  c.rotate(tau/3)
  rect(-4,-92,8,104,'#231e29')
  disc(0,0,8,'#231e29')
  c.restore()
  for(let i=0;i<2;i++){
    const x=260+i*380
    rect(x,386,374,250,'#e91024')
    c.save()
    if(i===0){
      for(let j=0;j<5;j++){
        const a=(j-2.5)*.61
        c.save()
        c.translate(x+(j?65+cos(a)*81:65),450+(j?sin(a)*69:0))
        c.rotate(j?a:0)
        c.fillStyle='#ffdf55';c.beginPath()
        for(let k=0;k<10;k++){
          const r=(j?13:37)*(k%2?.4:1)
          c.lineTo(r*sin(k*PI/5),-r*cos(k*PI/5))
        }
        c.fill();c.restore()
      }
    } else {
      c.translate(x+187,511)
      for(let j=0;j<5;j++){
        c.fillStyle='white'
        c.beginPath();c.moveTo(0,0)
        c.bezierCurveTo(-33,-22,-19,-75,25,-81)
        c.bezierCurveTo(7,-63,39,-32,0,0)
        c.fill();disc(5,-48,5,'#e91024');c.rotate(tau/5)
      }
    }
    c.restore()
    const y=(i?cultural:hkcec)[1]
    rect(0,y,1024,86,'#1e2e46')
    c.font='bold 52px sans-serif'
    c.textAlign='center'
    c.fillStyle=i?'#ffdc98':'#b3ffff'
    c.fillText(i?'香港文化中心   HK CULTURAL CENTRE':'香港會議展覽中心   HKCEC',512,y+61,980)
  }
  // Paving tiles, pool ripples, warm pools of light and metal roof seams.
  rect(0,820,1024,204,'#2c4159')
  rect(662,820,180,204,'#ae8f92')
  rect(860,830,164,194,'white')
  for(let i=0;i<5;i++){
    const x=i*168,y=830
    const water=i===3, roof=i===4
    rect(x,y,160,160,roof?'#ae8f92':water?'#175787':'#2c4159')
    for(let j=0;j<160;j+=roof?5:40){
      if(!water)rect(x+j,y,1,160,roof?'#9f8387':'#203146')
      if(i<3)rect(x,y+j,160,1,'#203146')
    }
    if(i===1||i===2||water){
      const light=c.createRadialGradient(x+80,y+80,0,x+80,y+80,80)
      light.addColorStop(0,i===1?'#ffc572a0':'#7aefffa3')
      light.addColorStop(1,i===1?'#ffc57200':'#7aefff00')
      rect(x,y,160,160,light)
    }
    for(let j=0;j<700;j++){
      const dx=(.5+.48*sin(j*7))*149,dy=(.5+.49*sin(j*144))*160
      rect(x+dx,y+dy,water?11:3,1,water?'#b8fff72f':'#a0bff311')
    }
  }
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return new T.MeshBasicMaterial({map:tex,vertexColors:true,side:T.DoubleSide,toneMapped:false})
}

// One baked mesh per destructible structure. UV origin is atlas top-left.
function batch(material){
  const pos=[],rgb=[],uv=[],indices=[]
  const color=new T.Color()
  function face(a,b,c,d,tint,tex=solid,fac=1){
    const n=pos.length/3
    pos.push(...a,...b,...c,...d)
    color.set(tint).multiplyScalar(fac)
    for(let i=0;i<4;i++)rgb.push(color.r,color.g,color.b)
    indices.push(n,n+1,n+2,n,n+2,n+3)
    const [u,v,w,h]=tex
    const l=(u+1)/1024,r=(u+w-1)/1024,t=1-(v+1)/1024,f=1-(v+h-1)/1024
    uv.push(l,f,r,f,r,t,l,t)
  }
  function box(x,y,z,w,h,d,tint,tex=solid){
    const a=x-w/2,b=x+w/2,c=z-d/2,e=z+d/2,k=y+h
    face([a,y,e],[b,y,e],[b,k,e],[a,k,e],tint,tex)
    face([b,y,c],[a,y,c],[a,k,c],[b,k,c],tint,tex,.92)
    face([a,y,c],[a,y,e],[a,k,e],[a,k,c],tint,tex,.69)
    face([b,y,e],[b,y,c],[b,k,c],[b,k,e],tint,tex,.8)
    face([a,k,c],[b,k,c],[b,k,e],[a,k,e],tex===solid?tint:steel,solid,1.16)
    if(y>.12)face([a,y,e],[b,y,e],[b,y,c],[a,y,c],tint,solid,.36)
  }
  function round(x,y,z,base,top,h,tint,n=16){
    const pt=(i,r,v)=>[x+r*cos(i*tau/n),v,z+r*sin(i*tau/n)]
    for(let i=0;i<n;i++){
      const a=pt(i,top,y+h),b=pt(i+1,top,y+h)
      face(pt(i,base,y),pt(i+1,base,y),b,a,tint,solid,.75+.33*cos((i+.5)*tau/n))
      face(a,b,[x,y+h,z],[x,y+h,z],tint,solid,1.2)
    }
  }
  function finish(){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setIndex(indices)
    return new T.Mesh(geo,material)
  }
  return {face,box,round,finish}
}

function clockTower({box,face,round}){
  for(let j=0;j<3;j++)box(0,j*.31,0,7.4-j*.47,.32,7.4-j*.47,0xb8a289)
  box(0,.93,0,6.03,23.72,6.03,0xfff2ed,brick)
  for(const s of [-1,1])for(const t of [-1,1]){
    box(s*2.83,.91,t*2.83,.57,24,.57,0xe6ab76)
    box(s*2.86,23.42,t*2.86,.68,1.44,.68,pale)
  }
  for(const y of [2.3,7.6,16.3,24.4,25.11])box(0,y,0,6.35,.26,6.35,0xe5bc86)
  box(0,24.64,0,6.12,.62,6.12,0x835649)
  box(0,25.37,0,4.86,4.55,4.86,0xffe2a0)
  for(let k=0;k<4;k++){
    const a=k*PI/2
    const p=(x,y,z)=>[x*cos(a)+z*sin(a),y,z*cos(a)-x*sin(a)]
    const rect=(x,y,z,w,h,color,tex)=>face(p(x-w/2,y,z),p(x+w/2,y,z),p(x+w/2,y+h,z),p(x-w/2,y+h,z),color,tex)
    function arch(y,z,w,h,trim,glass){
      rect(0,y,z,w,h,trim)
      rect(0,y,z+.02,w-.36,h,glass)
      for(let i=0;i<12;i++){
        const step=(j,r)=>p(cos(j*PI/12)*r,y+h+sin(j*PI/12)*r,z)
        face(step(i,w/2),step(i+1,w/2),step(i+1,w/2-.18),step(i,w/2-.18),trim)
        face(step(i,w/2-.18),step(i+1,w/2-.18),p(0,y+h,z),p(0,y+h,z),glass)
      }
      for(let j=-1;j<=1;j++)rect(j*w*.23,y,z+.035,.086,h+w*.23,trim)
    }
    arch(1,3.04,3.13,4.04,pale,0x54282a)
    arch(8.44,3.04,2.05,5.32,0xe7b681,0x553a36)
    arch(25.52,2.44,3.1,2.2,0xd39e70,0x463838)
    for(let j=0;j<4;j++)rect(0,9+j*1.14,3.09,2.18,.14,0xffc46b)
    rect(0,17.03,3.037,5.42,6.22,0xb97852)
    rect(0,17.32,3.058,5.02,5.61,0x734536)
    rect(0,17.69,3.08,4.81,4.81,0xffffff,dial)
    for(const s of [-1,1])rect(2.27*s,25.36,2.49,.46,4.43,pale)
  }
  box(0,29.8,0,5.34,.47,5.34,0xfcd792)
  round(0,30.27,0,3.32,1.22,2.28,0x466275,8)
  round(0,32.55,0,1.22,.23,.69,0xb07b50,8)
  round(0,33.24,0,.1,.04,2.3,gold,6)
}

function arts({box,face}){
  // The concert and theatre halls share a curved saddle roofline.
  box(0,.03,0,47,.66,24,0x997e71)
  for(const s of [-1,1]){
    const wingWidth=s<0?25:21, start=s<0?-23.4:2.4
    const x=t=>start+t*wingWidth, h=t=>9.5+pow(t*2-1,2)*(s<0?6.6:5.25)
    box(x(.5),.69,-.9,wingWidth-.06,7.98,21.66,0xffffff,curtain)
    for(let j=0;j<4;j++){
      const a=x(j/4),b=x((j+1)/4)
      face([a,.69,10],[b,.69,10],[b,7,10],[a,7,10],0xffffff,curtain)
    }
    for(let i=0;i<24;i++){
      const u=i/24,v=(i+1)/24,a=x(u),b=x(v)
      const front=(t,y,depth=0)=>[x(t),y,11.86-(h(t)-9.5)*.13+depth]
      const back=(t,y)=>[x(t),y,-11.77]
      const low=t=>4.19+abs(t-.5)*5.9
      const A=front(u,h(u)),B=front(v,h(v)),C=back(v,h(v)),D=back(u,h(u))
      face(front(u,low(u)),front(v,low(v)),B,A,0xffead1,[512+(i%8)*32,0,32,384])
      face(back(u,3),back(v,3),C,D,0xd6c9c5,[512+(i%8)*32,0,32,384])
      face(A,B,C,D,0xffffff,[672+(i%8)*20,830,20,160],.73+.42*u)
      face(front(u,h(u)-.15,.045),front(v,h(v)-.15,.045),front(v,h(v),.045),front(u,h(u),.045),pale)
      face([a,h(u)-.15,-11.82],[b,h(v)-.15,-11.82],[b,h(v),-11.82],[a,h(u),-11.82],pale)
    }
    for(const t of [0,1]){
      const a=x(t)
      face([a,.7,-11.77],[a,.7,11.04],[a,h(t),11.04],[a,h(t),-11.77],0xffffff,stone)
      box(a,.69,10.55,.54,h(t)-.62,1.11,0xffd292)
    }
    for(let i=0;i<6;i++){
      const t=i/6
      const a=x(t),b=x(t+1/6),m=(a+b)*.5
      face([m-.33,.69,11.88],[m+.33,.69,11.88],[b,6.88,11.88],[a,6.88,11.88],0xd09d81,stone)
    }
  }
  box(1,.71,0,3.02,10.1,22.8,0xffe3b6,stone)
  box(0,3.74,11.83,24,.33,.49,gold)
  face([-10,4.08,11.95],[10,4.08,11.95],[10,5.76,11.95],[-10,5.76,11.95],0xffffff,cultural)
}

// North edge faces the harbour. The roof is three swept metal shells,
// each with its own curved glazing, ribs and illuminated soffit.
function convention({box,face}){
  box(0,.02,0,96,1.39,60,0x405267)
  box(0,1.4,0,94.8,3.73,58.3,0x203148)
  box(0,5.13,0,96.6,.69,59.46,0x8998a5)
  box(0,5.68,0,96.85,.095,59.68,ice)
  for(const s of [-1,1]){
    for(let i=0;i<10;i++){
      const a=i*9.5-47.5,b=a+9.5,z=s*29.3
      face([a,1.4,z],[b,1.4,z],[b,5.13,z],[a,5.13,z],0xffffff,[0,263,512,121])
    }
    for(let i=0;i<6;i++){
      const a=i*9.7667-29.3,b=a+9.7667,x=s*47.5
      face([x,1.4,a],[x,1.4,b],[x,5.13,b],[x,5.13,a],0xffffff,[0,263,512,121])
    }
    for(let j=0;j<20;j++){
      const x=j*4.85-46.08
      box(x,1.32,s*29.34,.45,3.84,.36,0x9aafbb)
    }
    for(let j=0;j<12;j++){
      const z=j*4.87-26.76
      box(s*47.52,1.38,z,.17,3.99,.52,0xe4bc91)
    }
  }

  function shell(point,n){
    const m=18
    for(let i=0;i<n;i++){
      const a=i/n,b=(i+1)/n
      for(let j=0;j<m;j++){
        const v=j/m,t=(j+1)/m
        const A=point(a,v),B=point(b,v),C=point(b,t),D=point(a,t)
        const dx=(B[1]-A[1])/abs(B[0]-A[0]),dz=(D[1]-A[1])/(D[2]-A[2])
        const light=.6+.5*(.3-dx)/(1+abs(dx))+.18*dz+.18*cos(a*17+t*2)
        face(A,B,C,D,0xb6cadc,solid,Math.max(.24,light))
        // Closely spaced silver standing seams break up the expanse of roof.
        if(!(i%2)){
          const edge=(u,v)=>point(u,v,.08)
          face(edge(a,v),edge(a+.0027,v),edge(a+.0027,t),edge(a,t),0x70869e)
        }
      }
    }
    function fascia(sample,n){
      for(let i=0;i<n;i++){
        const a=i/n,b=(i+1)/n
        for(const [lo,hi,col] of [[-.69,-.52,ice],[-.52,-.17,0x76919f],[-.17,0,0xf0f6fe]]){
          face(sample(a,lo),sample(b,lo),sample(b,hi),sample(a,hi),col)
        }
        for(let k=0;k<4;k++){
          const edge=(u,f)=>sample(u,-.69,.03*f)
          face(edge(a,k),edge(b,k),edge(b,k+1),edge(a,k+1),k===2?0x657992:0x3f5369)
        }
      }
    }
    for(const side of [0,1]){
      fascia((u,dy,k=0)=>point(u,side?1-k:k,dy),n)
      fascia((v,dy,k=0)=>point(side?1-k:k,v,dy),m)
    }
  }
  const centre=(a,v,dy=0)=>{
    const u=2*a-1
    const h=17.3+11.65*pow(1-u*u,2)*(1-.56*v)+3.4*pow(u,8)+2.94*sin(v*PI)-3.4*sin(v*tau)
    return [u*(33+v*3.7),h+dy,-36+12.7*u*u+v*(65-12.7*u*u)]
  }
  const wing=s=>(a,v,dy=0)=>{
    const h=14.8+5.1*a*a+.84*cos(a*PI)+4*sin(v*PI-.4)-2.4*sin(v*tau)
    return [s*(25+a*(26.4-2.3*v)),h+dy,-26.5+9.2*a*a+v*(55.6-9.2*a*a)]
  }
  // Window mullions follow the eaves and rake outward towards the top.
  function glassWall(point,n){
    for(let i=0;i<n;i++){
      const a=i/n,b=(i+1)/n
      const pos=(u,t,k=1)=>{
        const [x,y,z]=point(u)
        return [x*(.982+.018*t)*k,5.81+(y-6.32)*t,z*(.96+.04*t)*k]
      }
      face(pos(a,0),pos(b,0),pos(b,1),pos(a,1),0xffffff,[(i%4)*128,0,128,384])
      const edge=(u,t)=>pos(u,t,1.0039)
      face(edge(a,0),edge(a+.12/n,0),edge(a+.12/n,1),edge(a,1),i%3?0x638aa6:0xaaafb1)
      face(edge(a,.945),edge(b,.945),edge(b,.97),edge(a,.97),pale)
      face(edge(a,.33),edge(b,.33),edge(b,.35),edge(a,.35),0xffc47c)
    }
  }
  shell(centre,56)
  for(const s of [-1,1]){
    const side=wing(s)
    shell(side,24)
    glassWall(a=>side(.089+.81*a,.072),14)
    glassWall(a=>side(.897,.072+a*.86),23)
    glassWall(a=>side(.089+.81*a,.934),14)
  }
  glassWall(a=>centre(.042+.916*a,.08),36)
  glassWall(a=>centre(.015+.97*a,.94),36)
  // The arrival canopy and the display above the northern concourse.
  box(0,7.14,-30.97,38,.48,3.44,0x61748a)
  box(0,7.62,-32.48,38,.14,.53,pale)
  face([17,8,-31.8],[-17,8,-31.8],[-17,10.85,-31.8],[17,10.85,-31.8],0xffffff,hkcec)
  for(const s of [-1,1]){
    for(let i=0;i<4;i++){
      const x=s*(17+i*.31)
      box(x,.05,-31.38,.21,7.13,.32,i===0?gold:steel)
    }
    box(s*14,5.92,27.68,.65,13.56,1.6,steel)
  }
  for(let i=0;i<6;i++)box(0,.02+i*.225,-31.21+.29*i,33-i*.43,.222,3.42,0x77869d)
}

function bauhinia({round,face}){
  round(0,.04,0,2.22,1.71,.53,0xb9a289)
  round(0,.57,0,1.71,1.6,.17,gold)
  round(0,.74,0,1.6,1.07,1.52,0x733f34)
  round(0,2.26,0,1.12,1.12,.11,0xfbd979)
  round(0,2.37,0,.85,.48,1.10,0xdd861e)
  round(0,3.47,0,.48,.99,.93,0xffba37)
  // Five curved, bell-shaped petals circling a tilted flower axis.
  for(let i=0;i<5;i++){
    const a=i*tau/5
    const p=(v,u)=>{
      const r=.23+v*2.45-.58*v*u*u
      const w=sin(v*PI*.77)*1.46*u
      const dx=sin(a)*r+cos(a)*w,dz=cos(a)*r-sin(a)*w
      const dy=.48*v+1.78*v*v+.34*u*u
      return [dx,4.01+.81*dy+.59*dz,.81*dz-.59*dy]
    }
    for(let j=0;j<8;j++)for(let k=-6;k<6;k++){
      const m=j/8,n=(j+1)/8,r=k/6,s=(k+1)/6
      face(p(m,r),p(n,r),p(n,s),p(m,s),j===7?0xffe19e:0xffb328,solid,.95+.4*sin(i+j*2+k*.94))
    }
  }
  round(0,4.08,-.23,.23,.057,1.96,0xffcf4d,8)
}

function promenade(batch,wanChai){
  const {face,box,round}=batch
  if(wanChai)box(70,-3,326,140,3,84,0x2d4055)
  else box(-40,-.035,116,80,.04,32,0x29384b)
  // Warm pools around the column bases, colder along the waterfront.
  const xmin=wanChai?0:-80,xmax=wanChai?140:0
  const zmin=wanChai?284:100,zmax=wanChai?368:132
  for(let x=xmin;x<xmax;x+=4)for(let z=zmin;z<zmax;z+=4){
    const edge=wanChai?z===284||x===0||x===136:z===128
    const entrance=wanChai?(z===296||z===360)&&x<105:z===124||x===-68||x===-60
    const tile=entrance?1:edge&&((x+z)%8===0)?2:0
    face([x,.014,z],[x+4,.014,z],[x+4,.014,z+4],[x,.014,z+4],0xffffff,[168*tile+5,835,150,150],.9+.1*sin(x*z))
  }
  function rail(x,z,dx,dz,n){
    const w=abs(dx)*n,d=abs(dz)*n
    for(const [y,h,col] of [[0,.22,0xb5ab9a],[.72,.046,steel],[.98,.075,0xffd78f]]){
      box(x+dx*n/2,y,z+dz*n/2,w||.13,h,d||.13,col)
    }
    for(let i=0;i<=n;i++){
      const a=x+i*dx,b=z+i*dz
      box(a,.2,b,.14,.77,.14,0x85929d)
      if(i%4===0){
        box(a,0,b,.48,.85,.48,0x283951)
        box(a,.8,b,.47,.41,.47,ice)
        box(a,1.22,b,.61,.08,.61,steel)
      }
    }
  }
  rail(xmin+.45,wanChai?284.45:131.18,(xmax-xmin-.9)/(wanChai?56:32),0,wanChai?56:32)
  if(wanChai){
    for(const x of [.45,139.55])rail(x,284.5,0,2.5,33)
    for(let j=0;j<5;j++)round(121,.023+j*.013,301,8.41-j*.48,8.41-j*.48,.012,j%2?gold:0x825953,48)
    for(let i=0;i<2;i++){
      const x=115+i*9,z=293.4,h=i?10:10.87
      round(x,0,z,.32,.29,.54,steel,8)
      round(x,.54,z,.09,.057,h,0xc9daf1,8)
      round(x,h+.54,z,.15,.01,.24,gold,8)
      const flag=(u,v)=>[x-u*4.16,h+.31-v*2.77-.19*u+.14*sin(u*tau),z-.22*sin(u*9+v*.6)-u*.8]
      for(let j=0;j<10;j++){
        const a=j/10,b=(j+1)/10
        face(flag(a,1),flag(b,1),flag(b,0),flag(a,0),0xffffff,[260+380*i+37.4*j,386,37.4,250],1+.29*sin(7*a))
      }
    }
  }
  function palm(x,z){
    round(x,.024,z,1.57,1.57,.004,0x182434,10)
    round(x,0,z,1.34,1.28,.54,0x988461,10)
    round(x,.54,z,1.28,1.28,.07,pale,10)
    round(x,.61,z,1.29,1.29,.29,0x174038,10)
    round(x,.9,z,.19,.106,4.81,0x866141,7)
    for(let i=0;i<11;i++){
      const a=i*tau/11+x, l=2.01+sin(i*43+x)*.42
      const pt=(r,s)=>[x+cos(a)*l*r-sin(a)*s,5.62+.87*sin(r*4)+r*sin(i*18)*.7-abs(s)*.92,z+l*r*sin(a)+s*cos(a)]
      for(const s of [-1,1]){
        for(let k=0;k<5;k++){
          const a=k/5,b=(k+1)/5
          face(pt(a,0),pt(b,0),pt(b+.023,s*.26*sin(b*PI)),pt(a+.133,s*.34*sin((a+.1)*PI)),s===1?0x125348:0x217267,solid,1.39-.71*a)
        }
      }
    }
  }
  if(wanChai){
    for(let i=0;i<6;i++)palm(6+i*17,289.4)
    for(let i=0;i<4;i++)palm(135,317+i*13.3)
  } else {
    for(let i=0;i<6;i++)palm(-48+i*8.6,129.3)
    for(const x of [-71,-53])for(const z of [104,111,118,125])palm(x,z)
    box(-62,.021,107.6,5.74,.28,13.89,0xb1a58d)
    for(let i=0;i<4;i++){
      const a=100.97+3.31*i,b=a+3.31,z=(a+b)*.5
      face([-64.55,.34,a],[-59.45,.34,a],[-59.45,.34,b],[-64.55,.34,b],0xffffff,[504,830,160,160])
      round(-62,.34,z,.39,.061,.25,0xa7e4ff,9)
      round(-62,.59,z,.061,.116,.67,0xe6f9ff,7)
      for(let j=0;j<8;j++){
        const a=j*PI/4
        const pt=(r,h)=>[-62+r*cos(a),h,z+r*sin(a)]
        face(pt(.12,1.23),pt(.31,1.17),pt(.66,.34),pt(.26,1.14),ice)
      }
    }
  }
}

export function makeLandmarks(scene){
  const material=atlas()
  const buildings=[]
  function place(x,z,w,d,h,draw){
    const geometry=batch(material)
    draw(geometry)
    const group=new T.Group()
    group.add(geometry.finish())
    group.position.set(x,0,z)
    scene.add(group)
    buildings.push({x,z,w,d,h,group})
  }
  place(58,329,96,60,29,convention)
  place(121,301,4,4,7,bauhinia)
  place(-62,120,6.4,6.4,35,clockTower)
  place(-27,114,47,24,16,arts)
  for(const shore of [true,false]){
    const geometry=batch(material)
    promenade(geometry,shore)
    scene.add(geometry.finish())
  }
  return {buildings}
}
