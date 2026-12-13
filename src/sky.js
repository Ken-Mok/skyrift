import * as T from 'three'
import {mobileGPU} from './device'

// The whole upper hemisphere is drawn once into a panoramic texture.
// The ember layer is the only moving part of the sky.
const width=4096, height=1024, horizon=0x405477
const skyScale=mobileGPU?.5:1
const moonX=2842,moonY=553,tearX=2048,tearY=783
const clamp=v=>Math.min(1,Math.max(0,v))

function glow(c,x,y,rx,ry,color) {
  c.save()
  c.translate(x,y)
  c.scale(rx,ry)
  const g=c.createRadialGradient(0,0,0,0,0,1)
  g.addColorStop(0,color)
  g.addColorStop(1,color.slice(0,7)+'00')
  c.fillStyle=g
  c.fillRect(-1,-1,2,2)
  c.restore()
}

// An equirectangular sky baked on startup. The high, wispy deck is drawn
// over a bank of cumulus lit from underneath by the city and the setting sun.
function clouds(ctx,random) {
  const layer=document.createElement('canvas')
  const w=layer.width=2048*skyScale,h=layer.height=512*skyScale
  const c=layer.getContext('2d')
  const image=c.createImageData(w,h), rgba=image.data
  const noise=new Float32Array(w*h)
  const ease=x=>x*x*(3-2*x)
  const warp=new Float32Array(w*h)
  for(let octave=0;octave<(mobileGPU?7:8);octave++) {
    const nx=9<<octave,ny=5<<octave
    const grid=Float32Array.from({length:nx*(ny+1)},()=>random()-.5)
    const amp=.58**octave,dx=new Uint16Array(w),weight=new Float32Array(w)
    for(let x=0;x<w;x++) {
      const t=x*nx/w
      dx[x]=Math.floor(t)
      weight[x]=ease(t-dx[x])
    }
    for(let y=0;y<h;y++) {
      // Compress distant clouds and keep the panorama seamless in azimuth.
      const v=y/h,sy=(.59*v+.41*v**5)*ny,b=Math.floor(sy),ty=ease(sy-b)
      for(let x=0;x<w;x++) {
        const m=y*w+x, tx=weight[x]
        const i=b*nx+dx[x],j=b*nx+((dx[x]+1)%nx)
        const n0=grid[i]+(grid[j]-grid[i])*tx
        const n1=grid[i+nx]+(grid[j+nx]-grid[i+nx])*tx
        const d=amp*(n0+(n1-n0)*ty)
        noise[m]+=d
        if(octave<4)warp[m]+=d*(octave%2?1:-1)
      }
    }
  }

  const stride=Math.round(4*skyScale)*w,scale=width/w
  for(let y=0;y<h;y++) {
    const py=y*scale,alt=1-y/h
    const fade=clamp((1-alt)*2.5)*clamp(alt*14)
    const bank=clamp((.51-alt)*3.6)
    const depth=clamp((.24-alt)*5)
    for(let x=0;x<w;x++) {
      const px=x*scale,i=y*w+x
      const dy=Math.round(14*skyScale*warp[i])
      const j=Math.max(0,Math.min(h-1,y+dy))*w+((x+Math.round(2*dy)+w)&(w-1))
      const n=noise[j]
      const density=n+.016+.086*bank
      if(density<-.13) continue
      // A short, soft directional derivative accents backlit silver linings.
      const shadow=(noise[j+w]||0)*.48+(noise[j+stride]||0)*.32+(noise[j+stride*3]||0)*.20
      const rim=clamp(.63-3.9*density+4.2*(n-shadow))
      const scatter=clamp(.32-.49*density+1.75*(n-shadow)+.42*rim)
      const edge=clamp(.65-3.2*density)*clamp(.77+9*(n-shadow))
      const fire=clamp(1-((px-tearX)/610)**2-((py-tearY)/360)**2)
      const moon=clamp(1-((px-moonX)/675)**2-((py-moonY)/420)**2)
      const sx=Math.min(Math.abs(px-420),width-Math.abs(px-420))
      const sunset=clamp(1-(sx/1100)**2-((py-990)/355)**2)
      const warm=sunset*sunset*(.45+edge+depth*.7)+fire*fire*(.18+rim*.55)
      const haze=.15*depth+.09*bank
      rgba[4*i]=7+scatter*29+haze*83+warm*107+moon*moon*scatter*59
      rgba[4*i+1]=15+scatter*43+haze*103+warm*49+moon*moon*scatter*109
      rgba[4*i+2]=35+scatter*62+haze*132+warm*15+moon*moon*scatter*151
      rgba[4*i+3]=242*fade*ease(clamp((density+.12)*3.8))
    }
  }
  c.putImageData(image,0,0)
  ctx.drawImage(layer,0,0,width,height)
  layer.width=layer.height=0
}

function drawMoon(c,random) {
  c.save()
  c.translate(moonX,moonY)
  c.scale(1.32,1)
  glow(c,0,0,485,485,'#399df776')
  glow(c,0,0,245,245,'#42afff56')
  glow(c,0,0,356,9,'#aee7ff21')
  glow(c,0,0,128,128,'#9beaffbd')
  c.beginPath()
  c.arc(0,0,46,0,2*Math.PI)
  c.clip()
  const g=c.createLinearGradient(0,-46,0,46)
  g.addColorStop(0,'#faffff')
  g.addColorStop(1,'#9ad6fc')
  c.fillStyle=g
  c.fillRect(-46,-46,92,92)
  for(let i=0;i<410;i++) {
    const d=random()**3*7+.5
    glow(c,random()*92-46,random()*92-46,d,d,random()<.65?'#235eba3d':'#ffffff94')
  }
  glow(c,-21,-20,72,72,'#ffffffd6')
  c.restore()
}

function rift(c,random) {
  c.save()
  c.translate(tearX,tearY)
  c.rotate(.27)
  glow(c,0,0,255,303,'#ff4925af')
  glow(c,0,0,136,220,'#ff963fca')

  // Torn irregular edge, surrounded by foil-thin parallel arcs
  const edge=new Path2D()
  edge.moveTo(0,-162)
  const points=[]
  for(const side of [1,-1]) {
    for(let j=0;j<120;j++) {
      const t=j/120
      const y=side*(t-.5)*324
      const x=side*Math.sin(t*Math.PI)**1.22*(21+8*Math.sin(12*t+side)+6*random())
      points.push([x,y,side])
      edge.lineTo(x,y)
    }
  }
  edge.closePath()
  for (let j=0;j<104;j++) {
    const [x,y,side]=points[Math.floor(random()*points.length)]
    c.beginPath()
    c.moveTo(x,y)
    const d=random()**3*108+5
    for(let k=1;k<=13;k++) {
      c.lineTo(x+side*d*(k/13+random()*.11),y+(k/13)*d*Math.sin(j)+random()*7)
    }
    c.strokeStyle=j%5===0?'#ffe598b8':'#ff6e257e'
    c.lineWidth=.45+random()*1.2
    c.stroke()
  }
  c.save()
  c.shadowColor='#ff530c'
  for(const [w,col] of [[16,'#ff4318'],[8,'#ff971b'],[3,'#fffecf']]) {
    c.shadowBlur=2*w*skyScale
    c.strokeStyle=col
    c.lineWidth=w
    c.stroke(edge)
  }
  c.restore()
  const g=c.createLinearGradient(-26,0,27,0)
  g.addColorStop(0,'#bc2410')
  g.addColorStop(.5,'#11061b')
  g.addColorStop(1,'#af1520')
  c.fillStyle=g
  c.fill(edge)
  for(let i=0;i<27;i++) {
    c.beginPath()
    const d=(random()>.5?1:-1)*(32+random()*35)
    c.moveTo(0,-170-random()*35)
    c.bezierCurveTo(d,-35+random()*69,d,random()*142,0,148+random()*55)
    c.strokeStyle=i%3===0?'#ffc356d0':'#ff784f87'
    c.lineWidth=.5+random()*.8
    c.stroke()
  }
  for (let i=0;i<1500;i++) {
    const x=(random()-.5)*random()*420,y=(random()-.5)*397
    const size=random()**3*2+.3
    c.fillStyle=random()<.27 ? '#ffe5a7' : '#ff651c99'
    c.fillRect(x,y,size,size)
  }
  c.restore()
}

function panorama(random) {
  const canvas=document.createElement('canvas')
  canvas.width=width*skyScale
  canvas.height=height*skyScale
  const c=canvas.getContext('2d')
  c.scale(skyScale,skyScale)
  const g=c.createLinearGradient(0,0,0,height)
  g.addColorStop(0,'#030716')
  g.addColorStop(.4,'#07152f')
  g.addColorStop(.68,'#153b68')
  g.addColorStop(.84,'#345e91')
  g.addColorStop(.93,'#6b7da1')
  g.addColorStop(1,'#405477')
  c.fillStyle=g
  c.fillRect(0,0,width,height)
  c.globalCompositeOperation='lighter'
  for(const x of [420,420+width]) {
    glow(c,x,1010,1380,372,'#b246345f')
    glow(c,x,1005,734,205,'#ff7121a1')
    glow(c,x,963,390,104,'#ffba6a94')
    glow(c,x,954,225,24,'#ffca9977')
  }
  glow(c,2060,919,707,230,'#f24b1248')
  glow(c,3100,972,854,185,'#0851a786')
  for(let i=0;i<7800;i++) {
    const x=random()*width,y=Math.sqrt(random())*928
    const s=.36+random()**8*1.63
    c.globalAlpha=(random()*.74+.24)*clamp((920-y)/240)
    c.fillStyle=random()<.2?'#ffcea4':'#c1eaff'
    c.fillRect(x,y,s,s)
    if(s>1.66){
      glow(c,x+1,y+1,6,6,'#69c6ff7c')
      if(random()<.16){
        glow(c,x+1,y+1,18,1.1,'#bce4ffb8')
        glow(c,x+1,y+1,1.1,8,'#9bd5ff98')
      }
    }
  }
  c.globalAlpha=1
  c.globalCompositeOperation='source-over'
  drawMoon(c,random)
  clouds(c,random)
  // Twilight scatter along the lower edge of the cloud shelf.
  c.globalCompositeOperation='lighter'
  for(const x of [420,420+width]) glow(c,x,975,894,145,'#ff863972')
  c.globalCompositeOperation='source-over'
  rift(c,random)
  const map=new T.CanvasTexture(canvas)
  if(mobileGPU){
    map.generateMipmaps=false
    map.minFilter=T.LinearFilter
  }
  map.colorSpace=T.SRGBColorSpace
  map.repeat.x=-1
  map.offset.x=1
  map.wrapS=T.RepeatWrapping
  return map
}

export function makeSky(scene) {
  let seed=451
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  scene.background=new T.Color(horizon)
  scene.fog=new T.FogExp2(horizon,.00153)
  const dome=new T.Mesh(
    new T.SphereGeometry(1,72,24,Math.PI/2,2*Math.PI,0,Math.PI/2),
    new T.MeshBasicMaterial({map:panorama(random),side:T.BackSide,depthWrite:false,toneMapped:false,fog:false})
  )
  dome.renderOrder=-10
  scene.add(dome)
  const sparks=new T.BufferGeometry()
  const pos=new T.BufferAttribute(new Float32Array(384*3),3)
  sparks.setAttribute('position',pos)
  const dust=new T.Points(sparks,new T.PointsMaterial({
    size:1.85,color:0xffad41,opacity:.84,transparent:true,blending:T.AdditiveBlending,
    depthWrite:false,toneMapped:false,sizeAttenuation:false,fog:false,
  }))
  dust.frustumCulled=false
  dome.add(dust)
  function update(camera,time=0) {
    dome.position.copy(camera.position)
    dome.scale.setScalar(camera.far*.95)
    for (let i=0;i<pos.count;i++) {
      const t=(time*(.09+(i%17)*.006)+i*.618034)%1
      const az=(t-.5)*.132+Math.sin(i*9.4+t)*(.04+.12*t)
      const alt=.112+.44*t+.02*Math.cos(i*6.23+t)
      pos.setXYZ(i,Math.sin(az)*Math.cos(alt),Math.sin(alt),-Math.cos(az)*Math.cos(alt))
    }
    pos.needsUpdate=true
  }
  return {update}
}
