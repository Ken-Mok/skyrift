import * as T from 'three'
import {mobileGPU} from './device'

// Reuse a single hand-painted atlas on all architectural surfaces. Every
// destructible tower, including its signs and rooftop kit, is one draw.
const lights = ['#42efff', '#ffac55', '#8992ff', '#ff5178', '#68ffcd']
const ads = ['星港', '電光', '九龍', '夜航', '天空', '極速', '南星', '明日', '幻影', '銀河', '霓虹', '新都', '北辰', '軌道', '海岸']
const white = [1922, 1540, 120, 122]
const roofTiles = [1922, 1680, 124, 124]
// Mobile packs the full-resolution 128 × 512 signs into two rows below
// half-size windows. The last slot contains the roof and plain white tiles.
const atlasWidth=mobileGPU?1024:2048
const atlasHeight=mobileGPU?1792:2048
const glassScale=atlasWidth/2048
const signRow=x=>1536*glassScale+Math.floor(x/atlasWidth)*512
const randFn = () => {
  let seed = 1827351973
  return () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296)
}

function paint(width,height=width) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const c = canvas.getContext('2d')
  function rect(col,x,y,w,h) {
    c.fillStyle = col
    c.fillRect(x,y,w,h)
  }
  function texture() {
    const tex = new T.CanvasTexture(canvas)
    tex.colorSpace = T.SRGBColorSpace
    tex.anisotropy = 4
    return tex
  }
  return {c,rect,texture}
}

function cityAtlas(random) {
  const {c,rect,texture} = paint(atlasWidth,atlasHeight)
  c.save()
  c.scale(glassScale,glassScale)
  rect('#132133',0,0,2048,2048)
  const palette = [
    ['#355b83','#7bccef','#d9f9ff','#ffb572'],
    ['#395373','#ffc283','#ffedd5','#79b7da'],
    ['#334263','#899df3','#bbcbff','#eba5da'],
    ['#365879','#64a7ff','#cfeeff','#57ffff'],
    ['#426783','#adeaf7','#ddefff','#ff9673'],
    ['#27475e','#ffb26a','#ffd1a3','#ffe3c4'],
    ['#3a6783','#6de1ea','#d8ffff','#489ccc'],
    ['#284268','#749ac6','#ffeecc','#eeb890']
  ]
  for (let i=0;i<8;i++) {
    c.save()
    c.translate(i%4*512, Math.floor(i/4)*768)
    const colors = palette[i]
    const grad = c.createLinearGradient(0,0,490,120)
    grad.addColorStop(0,'#142336')
    grad.addColorStop(.47, colors[0])
    grad.addColorStop(.9,'#1a3047')
    rect(grad, 0,0,512,768)
    const n = [8,12,10,14,12,8,10,16][i], step = 512/n
    for (let k=0;k<12;k++) {
      const y = k*64
      const lit = random() > .7 ? .68 : .19
      rect('#0c192b',0,y,512,10)
      rect(colors[0],0,y+10,512,2)
      rect('#102239',0,y+54,512,10)
      for (let j=0;j<n;j++) {
        let x=j*step
        const w = step - (i%3 === 0 ? 5 : 12)
        rect('#0c1929',x,y,step-w,64)
        rect(colors[0],x,y,2,64)
        x += step-w
        if (random()<lit) {
          const col = random()<.15 ? colors[3] : random()<.2 ? colors[2] : colors[1]
          c.shadowBlur = 13*glassScale
          c.shadowColor = col
          c.globalAlpha = .4 + random()*.56
          rect(col,x,y+15,w,36)
          c.shadowBlur = 0
          c.globalAlpha = 1
          rect(col,x,y+15,w,5)
          if (random()<.45) rect('#0c162966',x,y+20,w,15+random()*15)
          for (let h=0;h<4;h++) {
            const high = 4+random()*14
            rect('#0a173077',x+w*.22*h,y+51-high,w*.22,high)
          }
        } else rect('#030f1d55',x,y+14,w,37)
        if (i%2===0) rect('#102237aa',x+w*.5,y+15,2,36)
        if (i%3===2) rect('#112332aa',x,y+27,w,3)
      }
    }
    c.restore()
  }
  c.restore()
  for (let i=0;i<ads.length;i++) {
    c.save()
    c.translate(i*128%atlasWidth,signRow(i*128))
    const col=lights[i%5]
    rect('#071121',0,0,128,512)
    c.strokeStyle=c.fillStyle=c.shadowColor=col
    c.shadowBlur=10
    c.lineWidth=4
    c.strokeRect(8,8,112,496)
    c.textAlign='center'
    c.font='bold 94px "Noto Sans TC","Microsoft JhengHei",sans-serif'
    c.fillText(ads[i][0],64,219)
    c.fillText(ads[i][1],64,337)
    c.font='bold 20px sans-serif'
    c.fillText('HK / '+ String(i+1).padStart(2,'0'),64,470)
    for (let j=0;j<3;j++) {
      c.beginPath()
      c.moveTo(35,77+j*14)
      c.lineTo(64,47+j*14)
      c.lineTo(93,77+j*14)
      c.stroke()
    }
    rect(col,30,393,68,5)
    c.restore()
  }
  c.save()
  c.translate(1920%atlasWidth,signRow(1920))
  rect('#ffffff',0,0,128,128)
  c.translate(2,144)
  const weather = randFn()
  rect('#293b52',0,0,124,124)
  for(let i=0;i<12;i++) for(let j=0;j<12;j++) {
    const col=weather()>.55?'#3c526b':'#354e67'
    rect(col,i*10+2,j*10+2,9.6,9.6)
  }
  for (let j=0;j<4;j++) {
    rect('#5c758c',1,1,122,3)
    rect('#1a2d45',4,4,116,3)
    for(let u=0;u<11;u++) rect('#d5ad68',10+10*u,10,6,1)
    c.translate(124,0); c.rotate(Math.PI/2)
  }
  rect('#152439c9',24,31,79,62)
  rect('#11223885',21,28,85,68)
  c.restore()
  return texture()
}

// One seamless, 42m street tile. A strip of reflected light is split
// into ripples and highlights to suggest rain on dark asphalt.
function pavement(random) {
  const size=mobileGPU?512:1024
  const {c,rect,texture} = paint(size)
  c.scale(size/1024,size/1024)
  rect('#1b2a3e',0,0,1024,1024)
  for (let i=0;i<3200;i++) {
    const x=random()*1024, y=random()*1024
    rect(random()>.5?'#39516a16':'#060e1b1d',x,y,random()*92,random()*14)
  }
  for (let i=0;i<4;i++) {
    c.translate(1024,0); c.rotate(Math.PI/2)
    rect('#9fb9c2',0,246,3,532)
    for (let x=0;x<195;x+=17) {
      rect('#aabdc2',x,207,9,28)
      rect('#aabdc2',x,789,9,28)
    }
    for (let y=290;y<760;y+=142) rect('#a4bac8',99,y,3,61)
    for (let x=177;x<191;x+=8) rect('#c38943',x,212,3,600)
    for (let y=278;y<795;y+=246) {
      rect('#162431',158,y,16,25)
      for (let j=0;j<6;j++) rect('#394856',159,y+j*4,14,2)
    }
    for (let j=0;j<2;j++){
      c.save()
      c.translate(j*97+51,714)
      c.rotate(Math.PI)
      rect('#9bb4c1',-2,14,4,42)
      c.fillStyle='#9bb4c1'
      c.beginPath(); c.moveTo(0,0); c.lineTo(10,23); c.lineTo(-10,23); c.fill()
      c.restore()
    }
    rect('#0e192565',190,205,50,614)
    rect('#51647a',201,206,5,612)
    rect('#293954',206,206,615,45)
    for (let y=210;y<820;y+=35) rect('#162334aa',206,y,42,1)
    c.globalCompositeOperation='lighter'
    for (let j=0;j<4;j++) {
      const y=[267,416,571,757][j]
      const col=['#6ee6ff','#ff993a','#4abfff','#68e8ff'][j]
      const g=c.createRadialGradient(178,y,0,178,y,182)
      g.addColorStop(0,col+'45');g.addColorStop(1,col+'00')
      rect(g,0,y-180,385,360)
      for (let k=0;k<960;k++) {
        const x=random()*182
        const spread=(random()+random()-1)*(x*.31+32)
        c.globalAlpha=(1-x/182)*random()*.18
        rect(col,188-x,y+spread,random()*7,random()*14)
      }
      c.globalAlpha=1
    }
    c.globalCompositeOperation='source-over'
  }
  const data = c.getImageData(0,0,size,size)
  for (let i=0;i<data.data.length;i+=4) {
    const noise=(random()+random()-1)*19
    for (let j=i;j<i+3;j++) data.data[j]+=noise
  }
  c.putImageData(data,0,0)
  // Keep the subsequent seeded building layout identical on both devices.
  for(let i=size*size;i<1024*1024;i++){random();random()}
  const tex = texture()
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.repeat.set(10,6)
  return tex
}

const sides = [[1,0],[0,-1],[-1,0],[0,1]]
const shade = [1,.64,.79,.91]
const whiteTint = '#ffffff'

function batch(material) {
  let points=[], uv=[], colors=[], indices=[]
  const tint = new T.Color()
  function face(a,b,c,d,col,tex=white,light=1,ambient=1) {
    const n = points.length/3
    points.push(...a,...b,...c,...d)
    indices.push(n,n+1,n+2,n,n+2,n+3)
    const [tx,ty,w,h]=tex
    const scale=ty<1536?glassScale:1
    const x=tx*scale%atlasWidth,y=ty<1536?ty*scale:signRow(tx)+ty-1536
    const u0=(x+2*scale)/atlasWidth,u1=(x+(w-2)*scale)/atlasWidth
    const v0=1-(y+(h-2)*scale)/atlasHeight,v1=1-(y+2*scale)/atlasHeight
    uv.push(u0,v0,u1,v0,u1,v1,u0,v1)
    tint.set(col).multiplyScalar(light)
    const {r,g,b:blue}=tint
    colors.push(r*ambient,g*ambient,blue*ambient, r*ambient,g*ambient,blue*ambient, r,g,blue,r,g,blue)
  }
  function quad(x,y,z, ux,uz,vy,vz, col, tex, light, ambient=1) {
    face([x,y,z],[x+ux,y,z+uz],[x+ux,y+vy,z+uz+vz],[x,y+vy,z+vz],col,tex,light,ambient)
  }
  function panel(side,x,y,z,w,h,col,tex=white,light=1,ambient=1) {
    const [a,b]=sides[side]
    quad(x-a*w/2,y,z-b*w/2,w*a,w*b,h,0,col,tex,light,ambient)
  }
  function box(x,y,z,w,h,d,col,tex=white,ambient=.8,light=1,roof='#405975') {
    for (let i=0;i<4;i++) {
      const [a,b]=sides[i]
      panel(i,x-b*w/2,y,z+a*d/2,i%2?d:w,h,col,tex,shade[i]*light,ambient)
    }
    const tile=roof===roofTiles
    quad(x-w/2,y+h,z+d/2,w,0,0,-d,tile ? whiteTint : roof===true ? col : roof,tile?roofTiles:white,light)
  }
  function mesh() {
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(points,3))
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(indices)
    g.computeBoundingSphere()
    return new T.Mesh(g,material)
  }
  return {box,panel,face,mesh}
}

function glass(type,height) {
  return [(type%4)*512, type>=4?768:0,512, 64*Math.min(12,Math.max(1,Math.round(height/3.15)))]
}
const dark='#172337', steel='#425974', slate='#2e455f'

function tower(material, w,h,d,type,sign,random) {
  const {box,panel,mesh}=batch(material)
  const accent=lights[sign%5], style=type%4
  const podium=4.7
  const setBack=(h>30 && type!==4) ? 1.65 : 0
  const shoulder=h>30 ? h-(style===1 ? 12 : 5.5) : h
  const glassColor=type===2 ? '#e0efff' : whiteTint
  const luminous = (x,y,z,width,height,depth,col=accent) =>
    box(x,y,z,width,height,depth,col,white,1,1.15,true)

  // Ground-floor shop windows behind a long canopy
  box(0,0,0,w-.7,podium,d-.7,whiteTint,glass(type,4),.32)
  box(0,.03,0,w+.75,.18,d+.75,steel)
  box(0,3.78,0,w+.78,.93,d+.78,dark)
  luminous(0,3.88,0,w+.8,.085,d+.8,accent)
  box(0,4.54,0,w+.86,.31,d+.86,slate)
  box(0,4.55,0,w+.88,.045,d+.88,steel)
  for (const sx of [-1,1]) for (const sz of [-1,1]) {
    box(sx*(w/2-.3),0,sz*(d/2-.3),.73,4,.73,dark)
    luminous(sx*(w/2-.3),.45,sz*(d/2-.3),.75,2.54,.75)
  }

  function segment(y,top,width,depth) {
    let rows=Math.ceil((top-y)/33)
    const span=(top-y)/rows
    for(let i=0;i<rows;i++) {
      const bottom=y+i*span
      box(0,bottom,0,width,span,depth,glassColor,glass(type,span),.65)
      if(i>0) {
        box(0,bottom,0,width+.28,.6,depth+.28,dark)
        luminous(0,bottom+.44,0,width+.3,.11,depth+.3)
      }
    }
    for (const sx of [-1,1]) for (const sz of [-1,1]) {
      const widthRib=style===3 ? .97 : .59
      const x=sx*(width/2-widthRib*.46), z=sz*(depth/2-widthRib*.46)
      box(x,y,z,widthRib,top-y,widthRib,style===3 ? steel : slate)
      if (style===0 || style===1) luminous(x+sx*widthRib*.5, y+.3,z+sz*widthRib*.5, .12,top-y-.52,.12)
    }
    if (style===3 || style===1) for (const sx of [-1,1]) {
      for(let j=-2;j<=2;j++) {
        box(sx*width/2,y,j*depth/6,.39,top-y,.2,steel)
        box(j*width/6,y,sx*depth/2,.2,top-y,.39,steel)
      }
    }
    if(style===2) for(let j=y+3;j<top-.6;j+=3.3) {
      box(0,j,0,width+.36,.31,depth+.36,slate)
    }
    box(0,top-.79,0,width+.28,.92,depth+.28,dark,white,.8,1,roofTiles)
    luminous(0,top-.46,0,width+.33,.17,depth+.33)
  }
  segment(podium,shoulder,w,d)
  const tw=w-2*setBack,td=d-2*setBack
  if (h>shoulder) segment(shoulder,h,tw,td)

  // Hanging neon shop blades, projected out from the facade so they can
  // be read along the boulevard, plus recessed entries at street level.
  for (let s=0;s<4;s++) {
    const [a,b]=sides[s], width=s%2?d:w, depth=s%2?w:d
    const local=(u,y,v,W,H,D,col,tex=white,roof=true) =>
      box(a*u-b*v,y,a*v+b*u,s%2?D:W,H,s%2?W:D,col,tex,.8,1,roof)
    local(0,0,depth/2-.08,3.55,3.67,.7,slate)
    local(0,.25,depth/2+.3,3,3.15,.1,'#122538')
    local(0,3.22,depth/2+.44,3.24,.1,.33,'#affaff')
    for (const k of [-1,1]) local(k*1.48,.27,depth/2+.4,.085,3,.12,'#81c6e0')
    if (random()>.82) continue
    const id=(sign+Math.floor(s/2)*5)%ads.length
    const signH=Math.min(shoulder-6,8+random()*5),signW=signH*.25
    const edge=width*.34*(s%2 ? 1 : -1)
    const v=depth/2+signW/2+.37
    const py=4.6+random()*Math.min(6,Math.max(0,shoulder-signH-5))
    local(edge,py,v,.41,signH,signW,'#090f1a')
    local(edge,py+signH-.07,v,.45,.09,signW,lights[id%5])
    for (const k of [-1,1]) panel((s+(k===1?1:3))%4,
      a*(edge+k*.214)-b*v,py, a*v+b*(edge+k*.214),
      signW,signH,whiteTint,[128*id,1536,128,512],1.45)
  }

  // Roof plant, relay masts and red obstruction lights
  box(0,h,0,tw*.55,1.9,td*.42,slate)
  for (let i=-1;i<=1;i++) {
    box(tw*.18*i,h+1.9,0,tw*.165,.17,td*.39,dark,white,1,1,true)
    for(let j=0;j<6;j++) box(tw*.18*i,h+2.07,(j-2.5)*.82,tw*.14,.14,.33,'#536883',white,1,1,true)
  }
  if (h>25) {
    const x=.35*tw
    box(x,h,0,1.2,3,1.2,slate)
    box(x,h+3,0,.25,5.8,.25,steel)
    luminous(x,h+8.8,0,.31,.49,.31,'#ff4a40')
    for (const sx of [-1,1]) for(const sz of [-1,1]) luminous(sx*(tw/2-.3),h+.1,sz*(td/2-.3),.33,.22,.33,'#ff5b44')
  }
  const building=mesh()
  building.userData.mastX=.35*tw
  return building
}

function streetLights(material, lights, wanchai) {
  const {box,mesh}=batch(material)
  for (let x=-189;x<=189;x+=42) for(let z=-105;z<=105;z+=42) {
    if (!wanchai && z===105 && x<0 && x>-84) continue
    for (let i=0;i<4;i++) {
      const [a,b]=sides[i]
      for (let s of Math.abs(x)>126 ? [1] : [-1,1]) {
        const px=x+a*s*9.9-b*12.54, pz=z+b*s*9.9+a*12.54
        lights.push(px-b*1.43,5.30,pz+a*1.43)
        box(px,.02,pz,.33,.83,.33,slate)
        box(px,.8,pz,.145,4.68,.145,steel)
        box(px-b*.95,5.37,pz+a*.95,i%2?2.09:.24,.14,i%2?.24:2.09,dark)
        box(px-b*1.43,5.28,pz+a*1.43,i%2?1.22:.245,.115,i%2?.245:1.22,'#cbffff',white,1,1.5,true)
        box(px,1.35,pz,.186,.23,.186,'#ffc24b',white,1)
      }
    }
  }
  return mesh()
}

function bloom(positions, size, color) {
  const {c,rect,texture}=paint(64)
  const g=c.createRadialGradient(32,32,0,32,32,32)
  g.addColorStop(0, '#ffffffff')
  g.addColorStop(.07,'#ffffffb9')
  g.addColorStop(.2,'#ffffff42')
  g.addColorStop(.5,'#ffffff14')
  g.addColorStop(1,'#ffffff00')
  rect(g,0,0,64,64)
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  return new T.Points(geometry,new T.PointsMaterial({
    map:texture(),size,color,blending:T.AdditiveBlending,transparent:true,
    depthWrite:false,toneMapped:false,fog:false,
  }))
}

// The harbour faces -Z at Wan Chai. Both landmarks use real faceted
// geometry, including taper, stepped sections and bracing on the glass.
function ifc(material) {
  const {box,face,mesh}=batch(material)
  function corners(r,y) {
    const q=r*.53
    return [[-r,y,-q],[-r,y,q],[-q,y,r],[q,y,r],[r,y,q],[r,y,-q],[q,y,-r],[-q,y,-r]]
  }
  function story(y,top,r1,r2,lit=false) {
    const low=corners(r1,y), high=corners(r2,top)
    for(let i=0;i<8;i++) {
      const j=(i+1)%8
      face(low[i],low[j],high[j],high[i],lit?'#a3f6ff':'#cdedff',
        lit?white:glass(i%2?6:4,top-y), [1,.71,.79,1.2,.8,.57,1,1.13][i],.73)
      if(lit) continue
      const lerp=(a,b,t)=>a.map((v,k)=>v*(1-t)+b[k]*t)
      for(let k=0;k<5;k++) {
        const t=k/5
        const beam=(list,t)=>lerp(list[i],list[j],t).map((v,k)=>k===1?v:v*1.009)
        face(beam(low,t),beam(low,t+.035),beam(high,t+.035),beam(high,t),k===0?'#a4cad9':'#62819a')
      }
    }
  }
  box(0,0,0,23,4,23,slate)
  for(let i=0;i<5;i++) {
    const y=4+i*21
    story(y,y+20.58,11.5-i*.36,11.14-i*.36)
    story(y+20.58,y+21,11.14-i*.36,11.14-i*.36,true)
  }
  story(109,116,9.7,8.8)
  story(116,117,8.8,8.4,true)
  story(117,123,8.4,7.2)
  const rim=corners(7.2,123)
  for (let i=0;i<8;i++) face(rim[i],rim[(i+1)%8],[0,123,0],[0,123,0],steel)
  for (let i=0;i<36;i++) {
    const angle=Math.PI*2*i/36
    const x=Math.cos(angle)*6.76,z=Math.sin(angle)*6.76
    box(x,121,z,.48,4+Math.cos(4*angle),.48,'#b2faff',white,.45,1,true)
  }
  return mesh()
}

function bank(material) {
  const {box,face,mesh}=batch(material)
  const footprint=[[-11,-11],[-11,11],[11,11],[11,-11]]
  box(0,0,0,23,5,23,'#395369')
  function beam(a,b) {
    const center=new T.Vector3(...a),end=new T.Vector3(...b)
    const dir=end.clone().sub(center).normalize()
    const edge=new T.Vector3(0,1,0)
    if(Math.abs(dir.y)>.91) edge.set(1,0,0)
    const side=edge.cross(dir).normalize().multiplyScalar(.33)
    const top=side.clone().cross(dir)
    const corners = p=>[side,top,side.clone().negate(),top.clone().negate()].map(v=>p.clone().add(v).toArray())
    const low=corners(center),high=corners(end)
    for(let i=0;i<4;i++) {
      const j=(i+1)%4
      face(low[j],low[i],high[i],high[j],'#baffff')
    }
  }
  for (let i=0;i<4;i++) {
    const [x,z]=footprint[i],[xx,zz]=footprint[(i+1)%4]
    const high=[59,95,77,41][i]
    const a=y=>[x,y,z],b=y=>[xx,y,zz],center=y=>[0,y,0]
    for(let y=5;y<high;y+=18) {
      const top=y+18
      face(a(y),b(y),b(top),a(top),'#b3e5ff',glass(3,18),.7)
      face(b(y),center(y),center(top),b(top),'#bdd7ff',glass(7,18),.8)
      face(center(y),a(y),a(top),center(top),'#879dff',glass(3,18),.74)
      beam(a(y),b(top)); beam(b(y),a(top))
      if(y>=41) {
        beam(a(y),center(top)); beam(center(y),a(top))
        beam(b(y),center(top)); beam(center(y),b(top))
      }
    }
    face(a(high),b(high),center(high+8),center(high+8),'#577b9c')
    face(b(high),center(high),center(high+8),center(high+8),'#7b93b4')
    face(center(high),a(high),center(high+8),center(high+8),'#354a66')
    beam(a(5),a(high)); beam(b(5),b(high))
    beam(a(high),center(high+8));beam(b(high),center(high+8))
    beam(a(high),b(high))
  }
  for(const x of [-3,3]) {
    box(x,94,5,.33,15,.33,'#c4e8ff')
    box(x,108.7,5,.37,.32,.37,'#ff6653',white,1,1,true)
  }
  return mesh()
}

// A simpler silhouette for distant blocks and the low-rise side streets.
function block(material,w,h,d,type,sign,mastX) {
  const {box,mesh}=batch(material)
  const floors=Math.ceil(h/35)
  const step=h/floors
  for(let k=0;k<floors;k++) {
    box(0,k*step,0,w,step,d,whiteTint,glass(type,step),.64,1,roofTiles)
    box(0,(k+1)*step-.53,0,w+.2,.37,d+.2,lights[sign%5],white,1,1,true)
  }
  box(0,0,0,w+.2,3.34,d+.2,'#bbcce3',glass(1,4),.3)
  box(0,3.34,0,w+.35,.45,d+.35,dark)
  box(0,3.79,0,w+.37,.12,d+.37,lights[sign%5],white,1,1,true)
  box(0,h,0,w*.48,1.85,d*.4,slate)
  if(mastX!==undefined) {
    box(mastX,h,0,.37,9,.37,'#65809c')
    box(mastX,h+9,0,.49,.49,.49,'#ff6352',white,1,1,true)
  }
  return mesh()
}

function quay(material,wanchai) {
  const {box,mesh}=batch(material)
  // Solid foundations terminate under the road surface.
  box(0,-3,0,432,2.76,264,'#445975')
  for(let i=0;i<4;i++) {
    const [a,b]=sides[i]
    const length=i%2?264:432, depth=i%2?216:132
    const place=(u,v,y,w,d,h,color)=>box(a*u-b*v,y,a*v+b*u,i%2?d:w,h,i%2?w:d,color,white,.64,1,true)
    const promenade=!wanchai && i===0
    for(const [u,w] of promenade?[[-148,136],[108,216]]:[[0,length]]) {
      const width=w-(i%2?12:0)
      place(u,depth-3,-.38,width,6,.38,'#354964')
      place(u,depth-.4,-.43,width,.8,.45,'#6e849e')
      place(u,depth-5.86,.005,width,.16,.02,'#e8b34a')
    }
    for(let u=-length/2+3;u<length/2;u+=6) {
      if(wanchai && i===2 && -u>=0 && -u<140)continue
      if(promenade && u>-80 && u<0)continue
      place(u,depth-.85,0,.4,.4,.94,'#283e54')
      place(u,depth-.85,.94,.4,.4,.11,'#fff2a8')
      place(u,depth-.85,.67,5.92,.093,.12,'#7f9dbb')
      place(u,depth-.85,.39,5.92,.073,.07,'#6884a4')
      place(u,depth-5.12,.004,3.44,.16,.015,'#adbfd1')
      place(u,depth,-1.96,.68,.36,1.67,'#142436')
    }
  }
  if(!wanchai) {
    // Match the four-metre promenade tiles south of the plaza.
    box(-82,-.38,105,4,.38,42,'#47586b',white,1,1,true)
    box(-40,-.38,92,80,.38,16,'#47586b',white,1,1,true)
    for(let x=-80;x<=0;x+=4) {
      box(x,0,92,.06,.018,16,'#2c3d53',white,1,1,true)
      box(x,0,85,.83,.022,.12,'#a3f6ff',white,1,1,true)
    }
    for(let z=84;z<100;z+=4) box(-42,0,z,84,.015,.06,'#2c3d53',white,1,1,true)
  }
  return mesh()
}

function districtGround(scene,material,road,wanchai) {
  const geometry=new T.PlaneGeometry(420,252,10,6)
  // Leave the two tiles under the cultural centre and clock tower open.
  if(!wanchai) geometry.setIndex(Array.from(geometry.index.array).filter((_,i)=>i<53*6 || i>=55*6))
  const ground=new T.Mesh(geometry,road)
  ground.rotation.x=-Math.PI/2
  const lamps=[], group=new T.Group()
  const poles=new T.Group()
  poles.add(streetLights(material,lamps,wanchai),bloom(lamps,7,'#76d9ff'))
  const street=new T.LOD()
  street.addLevel(poles,0)
  street.addLevel(new T.Group(),310)
  group.add(ground,quay(material,wanchai),street)
  group.position.z=wanchai?500:0
  scene.add(group)
}

export function makeCity(scene) {
  const random=randFn()
  const material=new T.MeshBasicMaterial({map:cityAtlas(random),vertexColors:true,toneMapped:false})
  const road=new T.MeshBasicMaterial({map:pavement(random),toneMapped:false})
  const buildings=[]
  for (const wanchai of [false,true]) {
    districtGround(scene,material,road,wanchai)
    // Generate the core blocks first to preserve the starting boulevard.
    for (const i of [-3,-2,-1,0,1,2,-5,-4,3,4]) for(let j=-3;j<3;j++) {
      const x=i*42+21,localZ=j*42+21,z=localZ+(wanchai?500:0)
      const outer=Math.abs(x)>126
      let w=Math.round(17+random()*5),d=Math.round(17+random()*5)
      let h=Math.round(13+random()*54)
      if(!wanchai && i===-1 && j===0) h=35
      if(!wanchai && i===0 && j===0) h=25
      if(!wanchai && i===-1 && j===-1) h=24
      if(!wanchai && i===0 && j===-1) h=51
      const distance=132+(wanchai?localZ:-localZ)
      if(distance<84) h=Math.round(12+(h-12)*distance/84)
      if(outer) {
        w-=3;d-=3
        h=Math.round(10+(h-10)*.59)
      }
      const group=new T.Group()
      group.position.set(x,0,z)
      const type=Math.floor(random()*8),sign=Math.floor(random()*ads.length)
      if(wanchai && localZ===-63 && (x===-189 || x===-105)) {
        w=d=23
        h=x===-189?126:105
        group.add(x===-189 ? ifc(material) : bank(material))
      } else if(outer) group.add(block(material,w,h,d,type,sign))
      else {
        const model=tower(material,w,h,d,type,sign,random)
        if(!wanchai && localZ===105 && x<0 && x>-84) {
          model.geometry.dispose()
          continue
        }
        const lod=new T.LOD()
        lod.addLevel(model,0)
        lod.addLevel(block(material,w,h,d,type,sign,h>25?model.userData.mastX:undefined),125)
        group.add(lod)
        if(h>25) group.userData.mastX=model.userData.mastX
      }
      buildings.push({x,z,w,h,d,group})
      scene.add(group)
    }
  }
  const masts=buildings.filter(b=>b.group.userData.mastX!==undefined)
  const beacons=bloom(masts.flatMap(({x,z,h,group})=>[x+group.userData.mastX,h+9.4,z]),5,'#ff3f29')
  scene.add(beacons)
  function update(dt,time) {
    beacons.material.opacity=.2+.8*Math.pow(.5+.5*Math.sin(time*4),4)
    const pos=beacons.geometry.attributes.position
    let dirty=false
    for (let i=0;i<masts.length;i++) {
      const {group,h}=masts[i]
      const y=group.visible ? Math.fround(group.position.y+h+9.4) : -500
      if(pos.getY(i)!==y) {
        pos.setY(i,y)
        dirty=true
      }
    }
    if(dirty) pos.needsUpdate=true
  }
  return {buildings,update}
}
