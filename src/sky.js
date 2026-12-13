import * as T from 'three'
import {mobileGPU} from './device'

// The whole upper hemisphere is drawn once into a panoramic texture.
// The ember layer is the only moving part of the sky.
const width=4096, height=1024, horizon=0x365478
const skyScale=mobileGPU?.5:1
const moonX=2842,moonY=553,tearX=2048,tearY=783
const clamp=v=>Math.min(1,Math.max(0,v))

function glow(c,x,y,rx,ry,color) {
  c.save()
  c.translate(x,y)
  c.scale(rx,ry)
  const g=c.createRadialGradient(0,0,0,0,0,1)
  g.addColorStop(0,color)
  g.addColorStop(1,'rgba(0,0,0,0)')
  c.fillStyle=g
  c.fillRect(-1,-1,2,2)
  c.restore()
}

// Interpolate a wraparound field so the cloud deck has no meridian seam.
function clouds(ctx,random) {
  const layer=document.createElement('canvas')
  const w=layer.width=1536*skyScale,h=layer.height=384*skyScale
  const c=layer.getContext('2d')
  const data=c.createImageData(w,h)
  const heights=new Float32Array(w*h)
  const ease=x=>x*x*(3-2*x)
  for(let octave=0;octave<(mobileGPU?6:7);octave++) {
    const nx=12<<octave,ny=6<<octave
    const values=new Float32Array(nx*(ny+1))
    for(let i=0;i<values.length;i++) values[i]=random()-.5
    const amp=.59**octave
    for(let y=0;y<h;y++) {
      const sy=y*ny/h,b=Math.floor(sy),ty=ease(sy-b)
      for(let x=0;x<w;x++) {
        const sx=x*nx/w,a=Math.floor(sx),tx=ease(sx-a)
        const i=b*nx+a,j=b*nx+((a+1)%nx)
        const v=values[i]*(1-tx)+values[j]*tx
        const u=values[i+nx]*(1-tx)+values[j+nx]*tx
        heights[y*w+x]+=amp*((1-ty)*v+ty*u)
      }
    }
  }
  for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
    const px=x*width/w,py=y*height/h
    const i=y*w+x
    const density=heights[i]+.075
    const fire=Math.max(0,1-Math.hypot((px-tearX)/610,(py-tearY)/370))**2
    const moon=Math.max(0,1-Math.hypot((px-moonX)/480,(py-moonY)/320))**2
    const rim=clamp((.44-density)*2.4+(heights[i+w]||0)-heights[i])
    const relief=(heights[i+2*w]||0)-heights[i]
    const scatter=clamp(.48*rim+.3+relief)
    data.data[4*i]=12+scatter*(18+fire*340+moon*88)
    data.data[4*i+1]=22+scatter*(45+fire*103+moon*157)
    data.data[4*i+2]=41+scatter*(72+fire*28+moon*184)
    data.data[4*i+3]=231*clamp(density*3.2)*clamp(y/h*2.4)*clamp((1-y/h)*8)
  }
  c.putImageData(data,0,0)
  ctx.drawImage(layer,0,0,width,height)
  // Drop the temporary cloud surface before the panorama is uploaded.
  if(mobileGPU)layer.width=layer.height=0
}

function drawMoon(c,random) {
  c.save()
  c.translate(moonX,moonY)
  c.scale(1.32,1)
  glow(c,0,0,365,365,'#5fbfff59')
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
    glow(c,random()*92-46,random()*92-46,d,d,random()<.65?'#235eba4a':'#ffffff9e')
  }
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
  g.addColorStop(0,'#040919')
  g.addColorStop(.44,'#0c1f3b')
  g.addColorStop(.78,'#20517a')
  g.addColorStop(1,'#365478')
  c.fillStyle=g
  c.fillRect(0,0,width,height)
  for(let i=0;i<4300;i++) {
    const x=random()*width,y=Math.sqrt(random())*916
    const s=random()**6*2+.55
    c.fillStyle=random()>.32?'#abcff877':'#d9f8ffdc'
    c.fillRect(x,y,s,s)
    if(s>2.23) glow(c,x+1,y+1,9,9,'#5ebdff74')
  }
  drawMoon(c,random)
  clouds(c,random)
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
