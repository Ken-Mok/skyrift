import * as T from 'three'
import {mobileGPU} from './device'

const {sin,cos,PI,pow,abs}=Math
const tau=PI*2, pale=0xffedcc, gold=0xffbd5e, ice=0xbefbff, steel=0x71839b
const solid=[982,982,8,8], curtain=[0,0,512,384], stone=[512,0,256,384]
const brick=[768,0,256,384], dial=[0,384,256,256], hkcec=[0,644,1024,86], cultural=[0,734,1024,86]

function randomStream(){
  let n=3081
  return ()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296)
}

function atlas(){
  const random=randomStream()
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=1024
  const c=canvas.getContext('2d')
  function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
  function disc(x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill()}
  rect(0,0,1024,1024,'white')
  function haze(x,y,w,h,col){
    c.save()
    c.translate(x,y)
    c.scale(w,h)
    const g=c.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,col)
    g.addColorStop(1,col.slice(0,7)+'00')
    rect(-1,-1,2,2,g)
    c.restore()
  }
  function fade(x,y,w,h,...colors){
    const g=c.createLinearGradient(0,y,0,y+h)
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
    rect(x,y,w,h,g)
  }
  // Azure glazing. The irregular office silhouettes break up reflections
  // when the same texture is wrapped along the exhibition hall's curve.
  fade(0,0,512,384,'#0f263e','#4384a9','#b1deeb','#2b5881','#282c43','#826a5a')
  for(let i=0;i<31;i++){
    const x=random()*495,y=105+random()*162,w=random()*28+11
    rect(x,y,w,384-y,'#04102762')
    for(let j=y+6;j<380;j+=7){
      if(random()<.4)rect(x+3,j,w*.55,2,'#ffba6861')
    }
  }
  for(let i=0;i<12;i++)for(let j=0;j<8;j++){
    const x=i*42.667,y=j*48
    rect(x,y,43,48,random()<.44?'#071a3444':'#319ad619')
    if(j>5 || random()>.72){
      const color=random()<.4?'#8cd8ff':'#ffb362'
      fade(x+2,y,40,44,color+'be',color+'53','#1417268f')
      rect(x+4,y+6,35,2,color)
      for(let k=0;k<4;k++){
        const h=random()*11+4
        rect(x+3+k*9,y+42-h,6,h,'#0a192998')
      }
    }
    rect(x,y,43,4,'#061428')
    rect(x,y,2.5,48,'#0d1d31')
    rect(x+2.5,y+4,1,44,'#86c1d9')
    rect(x+2,y+4,40,.65,'#ffffff87')
    rect(x,y+41,43,1.5,'#0e2037')
  }
  // Granite cladding and red masonry in running bond, with light grazing
  // the relief of individual blocks. Keep the joints in scale at eye level.
  for(let i=0;i<2;i++){
    const x=512+i*256,dy=i?6:16
    c.save();c.beginPath();c.rect(x,0,256,384);c.clip()
    rect(x,0,256,384,i?'#734c46':'#5f585e')
    for(let j=0;j<384/dy;j++)for(let k=-1;k<256/(2*dy);k++){
      const u=x+(2*k+(i?j%2:0))*dy,y=j*dy
      const f=random()*27
      rect(u,y,2*dy-.8,dy-.8,i?'rgb('+(116+f)+','+(49+f)+','+(34+f)+')':'rgb('+(149+f)+','+(130+f)+','+(117+f)+')')
      rect(u,y,2*dy-1,.8,'#ffe6bf45')
      rect(u,y+1,1,dy-1,'#2a112921')
      if(!i)rect(u,y+dy-1.7,2*dy-1,.7,'#160e343d')
    }
    fade(x,0,256,384,'#0b122a9e','#24304450','#13295345','#4e181556')
    if(i){
      for(const u of [22,234])haze(x+u,375,92,278,'#ffbb58c7')
      haze(x+128,16,170,184,'#bf46353c')
    } else {
      for(const u of [63,193])haze(x+u,384,69,363,'#ffbc68d2')
    }
    c.restore()
  }
  rect(0,384,256,256,'#6e3529')
  c.save()
  c.translate(128,512)
  for(const [r,col] of [[126,'#281820'],[121,'#b47d44'],[117,'#493530'],[112,'#f0b974'],[106,'#ffe6a1']])disc(0,0,r,col)
  haze(0,0,106,106,'#fffdf4ff')
  c.textAlign='center'
  c.font='bold 20px Georgia, serif'
  for(let i=0;i<60;i++){
    rect(-1.2,-102,2.4,i%5?5:10,'#281627')
    if(i%5===0){
      c.fillStyle='#2f1c12'
      c.fillText(['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'][i/5],0,-73)
    }
    c.rotate(tau/60)
  }
  c.rotate(-PI/3)
  for(const length of [64,90]){
    c.fillStyle='#211822'
    c.beginPath();c.moveTo(0,13)
    c.lineTo(-7.6,-length*.71);c.lineTo(0,-length);c.lineTo(7.6,-length*.71);c.fill()
    c.rotate(tau/3)
  }
  disc(0,0,9,'#201c1d')
  disc(0,0,4,'#bc844b')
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
  // Weathered blue slate, patinated standing-seam copper roofs, pool water.
  rect(0,820,1024,204,'#293952')
  rect(669,820,170,204,'#4d566b')
  rect(932,881,92,143,'white')
  for(let i=0;i<5;i++){
    const x=i*168,y=830
    c.save();c.beginPath();c.rect(x,y,160,160);c.clip()
    if(i===4){
      fade(x,y,160,160,'#455e71','#687d98','#94a6b4','#56708c','#455e71')
      for(let j=0;j<160;j+=5){
        rect(x+j,y,1,160,'#203044')
        rect(x+j+1,y,.9,160,'#daeefa86')
      }
      for(let j=0;j<5;j++)rect(x,y+32*j,160,1,'#283d57')
    }else if(i===3){
      rect(x,y,160,160,'#123755')
      haze(x+80,y+80,110,101,'#188eafb1')
      for(let j=1;j<10;j++){
        c.beginPath()
        c.ellipse(x+80,y+80,6*j,8.4*j,0,0,tau)
        c.strokeStyle='#59e6f65b';c.lineWidth=.56;c.stroke()
      }
      haze(x+80,y+80,32,54,'#a0ffffee')
      for(let j=0;j<800;j++)rect(x+random()*160,y+random()*160,5+random()*10,1,random()<.7?'#030c2142':'#4bf5ff66')
    }else{
      rect(x,y,160,160,'#16273a')
      for(let j=0;j<6;j++)for(let k=-1;k<3;k++){
        const u=x+(k+(j%2)*.5)*160/3,v=y+j*160/6
        rect(u,v,52.5,25.8,random()<.5?'#33465a':'#384d64')
        rect(u,v,52,.95,'#526680')
      }
      if(i)haze(x+80,y+80,70,82,i===1?'#ffab5093':'#39d4fff2')
      for(let j=0;j<740;j++)rect(x+random()*160,y+random()*160,3,1,random()<.5?'#0a102146':'#a3c8ff31')
    }
    c.restore()
  }
  // Opaque depth behind the bell and louvres in the clock tower's shafts.
  fade(852,833,72,154,'#160e1c','#966442','#492619','#211526')
  for(let i=0;i<16;i++){
    rect(852,833+i*9.6,72,5.5,'#100e19')
    rect(852,838.5+i*9.6,72,1,'#ffa053')
  }
  // Fine stone grain. White texture texels used by geometry stay neutral.
  const pixels=c.getImageData(0,0,1024,1024)
  for(let y=0;y<1024;y++)for(let x=0;x<1024;x++){
    if(x>932&&y>880)continue
    const j=(x+y*1024)*4
    const d=(random()-.5)*(y<384&&x>512?29:y>828?23:7)
    for(let k=j;k<j+3;k++)pixels.data[k]+=d
  }
  c.putImageData(pixels,0,0)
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
  function clockFace(p,exposure){
    const n=pos.length/3
    color.set(0xfff4da).multiplyScalar(exposure)
    function vertex(x,y){
      pos.push(...p(2.35*x,20.19+2.35*y,3.08))
      uv.push((dial[0]+128+x*120)/1024,1-(dial[1]+128-y*120)/1024)
      rgb.push(color.r,color.g,color.b)
    }
    vertex(0,0)
    for(let i=0;i<=40;i++){
      vertex(cos(i*tau/40),sin(i*tau/40))
      if(i>0)indices.push(n,n+i,n+i+1)
    }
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
  return {face,box,round,clockFace,finish}
}

function clockTower({box,face,round,clockFace}){
  const sandstone=0xd5ac7d, warm=0xffcf93, bronze=0x523435, metal=0x274e57
  for(let j=0;j<4;j++)box(0,j*.228,0,7.75-j*.46,.232,7.75-j*.46,0x887263)
  // The granite string courses project beyond the red brick. A dark edge
  // below each cornice reads as an occlusion shadow even at low resolution.
  for(const [y,h] of [[.9,6.7],[7.6,8.7],[16.3,8.3]])box(0,y,0,6.03,h,6.03,0xffebe0,brick)
  for(const y of [1.34,7.48,16.28,24.45]){
    box(0,y-.18,0,6.11,.19,6.11,bronze)
    box(0,y,0,6.36,.21,6.36,sandstone)
    box(0,y+.21,0,6.48,.072,6.48,warm)
  }
  for(const s of [-1,1])for(const t of [-1,1]){
    const x=s*2.86,z=t*2.86
    box(x,.9,z,.53,23.69,.53,sandstone)
    for(const y of [1.04,7.29,15.97,23.48]){
      box(x,y,z,.68,.7,.68,0xcaa277)
      box(x,y+.7,z,.77,.103,.77,warm)
    }
  }
  box(0,24.73,0,6.16,.42,6.16,0x724333)
  box(0,25.15,0,6.69,.25,6.69,sandstone)
  box(0,25.4,0,6.44,.08,6.44,warm)
  // Recessed open-sided bell gallery with granite pilasters and a bronze bell.
  box(0,25.48,0,3.35,.15,3.35,0x351e20)
  round(0,26.21,0,.93,.49,1.65,0xb98142,16)
  round(0,26.16,0,1.08,.93,.21,0xffc071)
  round(0,27.86,0,.5,.1,.46,0xc7853f)
  round(0,28.32,0,.1,.1,1.58,bronze,6)
  for(const s of [-1,1])for(const t of [-1,1]){
    box(s*2.16,25.46,t*2.16,.82,4.31,.82,0xd7aa73)
    box(s*2.16,25.46,t*2.16,.97,.41,.97,warm)
    box(s*2.16,27.89,t*2.16,.95,.22,.95,warm)
  }
  for(let k=0;k<4;k++){
    const a=k*PI/2
    const p=(x,y,z)=>[x*cos(a)+z*sin(a),y,z*cos(a)-x*sin(a)]
    const exposure=[.75,.63,1.05,1.10][k]
    const rect=(x,y,z,w,h,color,tex=solid,bright=1)=>face(p(x-w/2,y,z),p(x+w/2,y,z),p(x+w/2,y+h,z),p(x-w/2,y+h,z),color,tex,exposure*bright)
    // Carved voussoirs and deep window reveals around each opening.
    function arch(y,z,w,h,bell=false){
      const r=w*.5,base=y+h,wall=.19
      if(!bell){
        rect(0,y,z,w,h,0x241625)
        rect(0,y+.14,z+.02,w-.37,h-.14,0xffffff,[852,833,72,154])
        rect(0,y,z+.17,w+.41,.21,warm)
      }
      for(const dir of [-1,1]){
        const x=(r-wall/2)*dir
        rect(x,y,z+.18,wall,h,sandstone)
        rect(x,base-.17,z+.22,wall+.26,.19,warm)
        face(p((r-wall)*dir,y,z),p((r-wall)*dir,y,z+.18),p((r-wall)*dir,base,z+.18),p((r-wall)*dir,base,z),bronze)
        face(p(r*dir,y,z),p(r*dir,y,z+.18),p(r*dir,base,z+.18),p(r*dir,base,z),sandstone)
        if(!bell)rect(dir*w*.15,y,z+.06,.086,h+r*.8,0xb89169)
      }
      for(let i=0;i<15;i++){
        const archPt=(j,R,depth)=>p(cos(j*PI/15)*R,base+sin(j*PI/15)*R,z+depth)
        const mid=i===7
        const outer=mid?r+.13:r
        const inner=r-wall
        face(archPt(i,outer,.18),archPt(i+1,outer,.18),archPt(i+1,inner,.18),archPt(i,inner,.18),mid?warm:sandstone,solid,exposure*(.82+.14*(i%2)))
        face(archPt(i,inner,.18),archPt(i+1,inner,.18),archPt(i+1,inner,0),archPt(i,inner,0),bronze)
        if(!bell)face(archPt(i,r,0),archPt(i+1,r,0),p(0,base,z),p(0,base,z),0x281528)
        else face(archPt(i,r,0),archPt(i+1,r,0),p(cos((i+1)*PI/15)*r,29.83,z),p(cos(i*PI/15)*r,29.83,z),sandstone)
      }
    }
    arch(1.09,3.05,3.13,4.08)
    arch(8.51,3.05,2.42,5.38)
    arch(25.57,2.59,3.56,2.56,true)
    for(const y of [3.16,5.16,10.28,12.06,13.85])rect(0,y,3.133,y<6?2.82:2.08,.105,0x996239)
    clockFace(p,exposure*.79)
    // Cast brass clock case.
    for(let j=0;j<40;j++){
      const rp=(i,r,z)=>p(r*cos(tau*i/40),20.19+r*sin(tau*i/40),z)
      face(rp(j,2.48,3.17),rp(j+1,2.48,3.17),rp(j+1,2.28,3.17),rp(j,2.28,3.17),sandstone,solid,.78+.39*cos(j*.16))
      face(rp(j,2.49,3.018),rp(j+1,2.49,3.018),rp(j+1,2.48,3.17),rp(j,2.48,3.17),bronze)
      face(rp(j,2.28,3.08),rp(j+1,2.28,3.08),rp(j+1,2.28,3.17),rp(j,2.28,3.17),bronze)
    }
    for(let j=0;j<9;j++)rect((j-4)*.62,24.76,3.098,.42,.35,0xc39771)
    for(const dir of [-1,1]){
      rect(1.89*dir,25.92,2.59,.105,1.81,0xffc677,solid,1.7)
      rect(2.43*dir,1.03,3.11,.26,.14,0xffbf76,solid,1.8)
    }
  }
  box(0,29.77,0,5.32,.17,5.32,bronze)
  box(0,29.94,0,5.66,.33,5.66,warm)
  box(0,30.27,0,5.7,.13,5.7,metal)
  let last=3.3
  for(let j=1;j<=6;j++){
    const r=3.3*Math.sqrt(1-(j/6)**2)*.82+.41
    round(0,30.4+.404*(j-1),0,last,r,.41,0x335661,12)
    last=r
  }
  round(0,32.83,0,.54,.42,.39,0xa97645,8)
  round(0,33.22,0,.24,.055,1.98,gold,8)
  round(0,35.2,0,.12,.055,.2,0xffce88,8)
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
      face(back(u,3.98),back(v,3.98),C,D,0xd7d1d1,[512+(i%8)*32,0,32,384])
      face(A,B,C,D,0xffffff,[672+(i%8)*20,830,20,160],.6+.5*u+.31*cos(u*9))
      if(!(i%3))face(A,front(u+.003,h(u)+.058),[a+.07,h(u)+.058,-11.77],D,0xabc1cd)
      if(i%8===3 || i%8===4) {
        box((a+b)/2,3.74,-11.9,b-a,.23,.42,0x212331)
        box((a+b)/2,3.97,-11.9,b-a,.055,.35,0xffc268)
      }
      face(front(u,h(u)-.15,.045),front(v,h(v)-.15,.045),front(v,h(v),.045),front(u,h(u),.045),pale)
      face([a,h(u)-.15,-11.82],[b,h(v)-.15,-11.82],[b,h(v),-11.82],[a,h(u),-11.82],pale)
    }
    // Illuminated shop-front bays on the Nathan Road side.
    for(let j=0;j<9;j++){
      const a=x(j/9),b=x((j+1)/9)
      face([a,.69,-11.79],[b,.69,-11.79],[b,3.94,-11.79],[a,3.94,-11.79],0xffffff,[(j%3)*160,194,160,189],.92)
      box(a,.69,-11.94,.145,3.34,.29,0x3f485e)
      box((a+b)/2,3.87,-12.01,b-a,.056,.1,0xffdb95)
    }
    box(x(.5),3.63,-12.18,wingWidth,.23,1.05,0x32425a)
    box(x(.5),3.79,-12.64,wingWidth,.105,.14,0xffda9a)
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
  box(0,2.97,-12.4,11,.36,2.29,0x353951)
  box(0,3.25,-13.54,11,.09,.09,0xffd078)
  for(const sign of [-1,1])box(sign*5.1,.42,-13.13,.18,2.58,.18,0x757d81)
  face([6,4.6,-11.91],[-6,4.6,-11.91],[-6,5.64,-11.91],[6,5.64,-11.91],0xffffff,cultural,1.33)
  face([-10,4.08,11.95],[10,4.08,11.95],[10,5.76,11.95],[-10,5.76,11.95],0xffffff,cultural)
}

// North edge faces the harbour. The roof is three swept metal shells,
// each with its own curved glazing, ribs and illuminated soffit.
function convention({box,face}){
  box(0,.02,0,96,1.39,60,0x405267)
  box(0,1.4,0,94.8,3.73,58.3,0x203148)
  box(0,5.13,0,96.6,.63,59.46,0x8998a5)
  box(0,5.68,0,96.85,.095,59.68,ice)
  box(0,5.775,0,96.55,.037,59.38,0x33485e)
  // The flat ledge below the sweeps is a run of slatted skylights. Tile
  // only the exposed edges, leaving the interior empty beneath the shells.
  for(const side of [-1,1]){
    for(let k=0;k<16;k++){
      const x=-48+k*6,z=side*29.8
      face([x,5.84,z],[x+6,5.84,z],[x+6,5.84,z-side*11],[x,5.84,z-side*11],0xa7bccc,[672,830,160,160],.76)
      box(x,5.84,z-side*5.5,.083,.09,11,0x567282)
    }
  }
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
    const m=mobileGPU?12:18
    for(let i=0;i<n;i++){
      const a=i/n,b=(i+1)/n
      for(let j=0;j<m;j++){
        const v=j/m,t=(j+1)/m
        const A=point(a,v),B=point(b,v),C=point(b,t),D=point(a,t)
        const dx=(B[1]-A[1])/abs(B[0]-A[0]),dz=(D[1]-A[1])/(D[2]-A[2])
        const light=.6+.5*(.3-dx)/(1+abs(dx))+.18*dz+.18*cos(a*17+t*2)
        face(A,B,C,D,0xf2fbff,[672+20*(i%8),830+160*(1-t),20,160/m],Math.max(.55,.85+light*1.31))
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
      face(edge(a,.945),edge(b,.945),edge(b,.96),edge(a,.96),pale,solid,1.36)
      face(edge(a,.33),edge(b,.33),edge(b,.34),edge(a,.34),0xffc47c)
      face(edge(a,.65),edge(b,.65),edge(b,.663),edge(a,.663),0x172839)
      if(i%4===1)face(edge(a,.015),edge(a+.08/n,.015),edge(a+.08/n,.93),edge(a,.93),0xb4ddfa,solid,1.39)
    }
  }
  shell(centre,mobileGPU?36:56)
  for(const s of [-1,1]){
    const side=wing(s)
    shell(side,mobileGPU?16:24)
    glassWall(a=>side(.089+.81*a,.072),14)
    glassWall(a=>side(.897,.072+a*.86),23)
    glassWall(a=>side(.089+.81*a,.934),14)
  }
  glassWall(a=>centre(.042+.916*a,.08),36)
  glassWall(a=>centre(.015+.97*a,.94),36)
  // The arrival canopy and the display above the northern concourse.
  box(0,7.14,-30.97,38,.48,3.44,0x61748a)
  box(0,7.62,-32.48,38,.14,.53,pale)
  for(let i=0;i<10;i++){
    const x=-15.3+i*3.4
    box(x,1.39,-29.93,.25,5.78,.24,0x7696ac)
    box(x,6.82,-31.04,.14,.32,3.04,0xc2d1db)
    box(x,6.8,-31.74,.14,.06,1.68,0xffd898)
  }
  box(0,7.75,-31.52,34.19,3.18,.42,0x131f2f)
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

function promenade(batch,wanChai,shadows){
  const {face,box,round}=batch
  if(wanChai)box(70,-3,326,140,2.91,84,0x2d4055)
  else box(-42,-.24,108,84,.128,48,0x29384b)
  // Warm grazing light under the practicals, icy reflections by the sea.
  const xmin=wanChai?0:-80,xmax=wanChai?140:0
  const zmin=wanChai?284:100,zmax=wanChai?368:132
  for(let x=wanChai?xmin:-84;x<xmax;x+=4)for(let z=wanChai?zmin:84;z<zmax;z+=4){
    if(x===-84 && z>=128)continue
    const end=x===-84&&z===124?126:z+4
    const edge=wanChai?z===284||x===0||x===136:z===128
    const entrance=wanChai?(z===296||z===360)&&x<105:(z===124&&x>=-80)||((x===-68||x===-60)&&z>=100&&z<=112)
    const tile=entrance?1:edge&&((x+z)%8===0)?2:0
    const bright=tile===0?.87+.16*sin(x*z):tile===1?.79:.75
    face([x,.014,z],[x+4,.014,z],[x+4,.014,end],[x,.014,end],0xffffff,[168*tile+3,833,154,154],bright)
    if(tile){
      const led=tile===2?0xbcffff:0xffc477
      box(x+2,.014,z+2,.83,.035,.16,0x263649)
      box(x+2,.049,z+2,.74,.016,.101,led)
    }
  }
  function rail(x,z,dx,dz,n){
    const w=abs(dx)*n,d=abs(dz)*n
    for(const [y,h,col] of [[0,.18,0x415262],[.18,.036,0x8d9bac],[.39,.028,steel],[.63,.028,steel],[.88,.074,steel],[.954,.043,0xffc174]]){
      box(x+dx*n/2,y,z+dz*n/2,w||.13,h,d||.13,col)
    }
    for(let i=0;i<=n;i++){
      const a=x+i*dx,b=z+i*dz
      box(a,.2,b,.14,.77,.14,0x85929d)
      if(i%4===0){
        box(a,.19,b,.41,.68,.41,0x25344c)
        box(a,.85,b,.49,.077,.49,0x6885ab)
        box(a,.927,b,.37,.39,.37,ice)
        box(a,1.31,b,.55,.08,.55,0x7188a1)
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
  const random=randomStream()
  function palm(x,z){
    shadows.blob(x,z,6.7,5.9)
    shadows.blob(x-.44,z+.62,4.38,3.45,2.51)
    // Low cast-stone planter with a narrow brass lip and underplanting.
    round(x,.018,z,1.24,1.29,.49,0x745c4e,12)
    round(x,.508,z,1.32,1.32,.08,0xc7985c,12)
    round(x,.588,z,1.29,1.15,.13,0x3f5340,12)
    for(let i=0;i<34;i++){
      const a=tau*(i+random())/34,r=.72+random()*.26
      const pt=(k,u,y)=>[x+cos(a)*k-u*sin(a),y,z+sin(a)*k+u*cos(a)]
      face(pt(r-.21,.17,.71),pt(r-.21,-.17,.71),pt(r+.17,-.17,1.01),pt(r+.31,.07,1+random()*.38),i%3?0x285f4a:0x34805c)
    }
    const stemX=.63*(random()-.5),stemZ=.49*(random()-.5)
    const h=5.1+random()*1.35
    const trunk=(i,t)=>{
      const k=.185-t*.098+.018*cos(t*6)
      return [x+stemX*t*t+k*cos(i*tau/7),.71+(h-.71)*t,z+stemZ*t*t+k*sin(i*tau/7)]
    }
    for(let i=0;i<7;i++){
      for(let j=0;j<4;j++){
        const u=j/4,v=(j+1)/4
        face(trunk(i,u),trunk(i+1,u),trunk(i+1,v),trunk(i,v),0xa9977d,[768,0,62,124],.62+.31*cos(i))
      }
    }
    const leaves=mobileGPU?11:15,segments=mobileGPU?4:7
    for(let i=0;i<leaves;i++){
      const a=i*2.399+x,l=1.5+random()*.85,tilt=.62-i*2/leaves
      const pt=(r,s)=>[x+stemX+cos(a)*l*r-sin(a)*s,h+.94*sin(r*3.3)+tilt*r-abs(s)*.72,z+stemZ+l*r*sin(a)+s*cos(a)]
      const tint=[0x2e875e,0x499757,0x2a7360,0x4ba76f][i%4]
      for(let j=0;j<segments;j++){
        const u=j/segments,v=u+1/segments
        const f=(.5+.25*tilt)*(.91+.54*sin(a))+.16
        const leaf=.315*sin((u+.048)*PI)**.66
        for(const sign of [1,-1]){
          face(pt(u,0),pt(v,0),pt(v+.063,leaf*.87*sign),pt(u+.12,leaf*sign),tint,solid,f*(sign===1?1:.6))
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
    box(-62,.018,107.6,5.84,.2,13.99,0x3b404f)
    box(-62,.218,107.6,5.74,.042,13.89,0xc8ac7d)
    for(const dir of [-1,1]){
      box(-62+dir*2.706,.26,107.6,.34,.188,13.87,0xd4b68c)
      box(-62+dir*2.54,.345,107.6,.08,.049,13.27,0xaeffff)
      box(-62,.26,107.6+dir*6.78,5.12,.188,.33,0xc49c7c)
    }
    for(let i=0;i<4;i++){
      const a=100.97+3.31*i,b=a+3.31,z=(a+b)*.5
      face([-64.55,.34,a],[-59.45,.34,a],[-59.45,.34,b],[-64.55,.34,b],0xffffff,[504,830,160,160])
      round(-62,.345,z,.34,.26,.17,0x3e869c,10)
      round(-62,.515,z,.26,.18,.045,0xbfffff,10)
      round(-62,.56,z,.071,.026,1.24,0xd0faff,6)
      for(let j=0;j<10;j++){
        const a=j*tau/10,spread=.59+random()*.31
        const arc=(t,w)=>[-62+spread*t*cos(a)-w*sin(a),.56+3.24*t*(1-t)-.21*t,z+spread*t*sin(a)+w*cos(a)]
        for(let k=0;k<7;k++){
          const t=k/7,u=(k+1)/7
          const w=.011+random()*.009
          face(arc(t,-w),arc(t,w),arc(u,w),arc(u,-w),ice,solid,.7+.84*random())
        }
        for(let n=0;n<4;n++){
          const t=random(),r=.011+random()*.017
          const [x,y,d]=arc(t,random()*.13-.07),b=y+.16*random()
          face([x-r,b,d],[x,b+r,d-r],[x+r,b,d],[x,b-r,d+r],ice)
        }
      }
    }
  }
}

// Faded contact shadow that disappears with its owner. Baked onto one
// shared map so it remains visible on mobile without realtime shadows.
function contactMaterial(){
  const size=128
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  const c=canvas.getContext('2d')
  const image=c.createImageData(size,size)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const a=Math.max(0,abs(x-64)-18),b=Math.max(0,abs(y-64)-18)
    const r=Math.max(0,1-Math.hypot(a,b)/45)
    image.data[(y*size+x)*4+3]=Math.round(165*r*r)
  }
  c.putImageData(image,0,0)
  return new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false,
    side:T.DoubleSide,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
}

function contacts(material){
  const pos=[],uv=[],indices=[]
  function blob(x,z,width,depth,shear=0){
    const n=pos.length/3,a=x-width*.5,b=x+width*.5
    pos.push(a,.023,z-depth*.5,b,.023,z-depth*.5,b+shear,.023,z+depth*.5,a+shear,.023,z+depth*.5)
    uv.push(0,0,1,0,1,1,0,1)
    indices.push(n,n+1,n+3,n+1,n+2,n+3)
  }
  function finish(){
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geometry.setIndex(indices)
    const mesh=new T.Mesh(geometry,material)
    mesh.renderOrder=-2
    return mesh
  }
  return {blob,finish}
}

export function makeLandmarks(scene){
  const material=atlas()
  const groundMaterial=material.clone(),contact=contactMaterial()
  const buildings=[]
  function place(x,z,w,d,h,draw){
    const geometry=batch(material)
    draw(geometry)
    const group=new T.Group()
    const shadows=contacts(contact)
    shadows.blob(0,0,w+13,d+10)
    if(w<10)shadows.blob(.4,.86,w+5,d+7,3.6)
    group.add(geometry.finish(),shadows.finish())
    group.position.set(x,0,z)
    scene.add(group)
    buildings.push({x,z,w,d,h,group})
  }
  place(58,329,96,60,29,convention)
  place(121,301,4,4,7,bauhinia)
  place(-62,120,6.4,6.4,35,clockTower)
  place(-27,114,47,24,16,arts)
  for(const shore of [true,false]){
    const geometry=batch(groundMaterial),shadows=contacts(contact)
    promenade(geometry,shore,shadows)
    if(!shore)shadows.blob(-62,107.6,9.1,20)
    const mesh=geometry.finish()
    mesh.userData.ground=true
    scene.add(mesh,shadows.finish())
  }
  return {buildings}
}
