import * as T from 'three'
import {mobileGPU} from './device'

const {PI,sin,cos,abs,hypot,min,max}=Math
const tau=2*PI
const smooth=T.MathUtils.smoothstep
const stone=0x626477, black=0x181b2c, ink=0x192638, blue=0x245775
const brass=0xc18239, ivory=0xc3bab3, red=0x922a28, tile=0x184953
const light=0xffad45, pearl=0xffdfa4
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
  // Break up the hill contours without changing the walkable plaza or stairs.
  if(y>0 && !(i===1 && x<-39&&abs(z)<20)){
    y*=1+.115*sin(.28*x+.16*z)*cos(.23*z)+.037*cos(.57*x-.4*z)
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
const orb=new T.SphereGeometry(1,mobileGPU?10:14,mobileGPU?8:10)
const trunk=new T.CylinderGeometry(.8,1,1,6)
const column=new T.CylinderGeometry(1,1,1,28)
const disk=new T.CylinderGeometry(.81,1,1,36)
const roof=new T.CylinderGeometry(.19,.72,1,4,1,false,PI/4)
const eaves=curvedRoof()
function curvedRoof(){
  const positions=[],indices=[]
  for(let side=0;side<4;side++){
    const a=side*PI/2
    for(let row=0;row<=3;row++)for(let col=0;col<=14;col++){
      const t=row/3,u=col/7-1
      const d=.526-.404*t
      const h=t*t*.8+.2*t+.57*u**4*(1-t)**2
      const j=positions.length/3
      positions.push(d*(u*cos(a)+sin(a)),h,d*(cos(a)-u*sin(a)))
      if(col<14&&row<3)indices.push(j,j+1,j+15,j+15,j+1,j+16)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}
const hull=new T.CylinderGeometry(.71,.48,1,6)
const torus=new T.TorusGeometry(1,.009,4,72)
const curl=new T.SphereGeometry(1,6,4)
const card=new T.PlaneGeometry()
const materials={
  matte:new T.MeshLambertMaterial({vertexColors:true}),
  glow:new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),
  bronze:new T.MeshStandardMaterial({vertexColors:true,metalness:.55,roughness:.34,emissive:0x271707})
}
// Soft gold kick from the lanterns and the cooler rim of the night sky.
materials.bronze.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 islandEye=normalize(vViewPosition);
    vec3 islandRefl=inverseTransformDirection(reflect(-islandEye,normal),viewMatrix);
    float rim=pow(1.-max(0.,dot(normal,islandEye)),3.);
    float lanterns=1.-smoothstep(.04,.58,abs(islandRefl.y+.2));
    outgoingLight*=.81;
    outgoingLight+=diffuseColor.rgb*(.22+.47*lanterns+.14*islandRefl.y);
    outgoingLight+=vec3(.2,.28,.43)*rim*(.47+.41*islandRefl.y);
    #include <opaque_fragment>
  `)
}
function batch(parent){
  const buffers={}
  const m=new T.Matrix4(), n=new T.Matrix3(), v=new T.Vector3(), c=new T.Color()
  const q=new T.Quaternion(), e=new T.Euler(), scale=new T.Vector3()
  function add(g,color,x,y,z,w,h,d,rx=0,ry=0,rz=0,finish='matte',region){
    const b=buffers[finish]??={positions:[],normals:[],indices:[],colors:[],uv:[]}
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
      const shade=finish==='matte'?(.81+.17*position.getY(i)+.06*v.y):
        finish==='bronze'?(.87+.13*v.y):1
      b.colors.push(c.r*shade,c.g*shade,c.b*shade)
      if(region){
        const u=g.attributes.uv.getX(i),v=g.attributes.uv.getY(i)
        b.uv.push((region[0]+u*region[2])/512,1-(region[1]+(1-v)*region[3])/512)
      }else if(finish==='glow') b.uv.push(.925,.073)
      else if(materials[finish].map)b.uv.push(g.attributes.uv.getX(i),g.attributes.uv.getY(i))
    }
    for(let i=0;i<(g.index?.count??position.count);i++) b.indices.push(start+(g.index?.getX(i)??i))
  }
  function box(...args){add(boxShape,...args)}
  function lit(color,x,y,z,w,h,d){add(boxShape,color,x,y,z,w,h,d,0,0,0,'glow')}
  function panel(region,color,x,y,z,w,h,yaw,rx=0){
    add(card,color,x,y,z,w,h,1,rx,yaw,0,'glow',region)
  }
  function finish(){
    for(const [key,b] of Object.entries(buffers)){
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(b.positions,3))
      g.setAttribute('normal',new T.Float32BufferAttribute(b.normals,3))
      g.setAttribute('color',new T.Float32BufferAttribute(b.colors,3))
      if(b.uv.length)g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2))
      g.setIndex(b.indices)
      const mesh=new T.Mesh(g,materials[key])
      mesh.castShadow=key==='matte'||key==='bronze'
      parent.add(mesh)
    }
  }
  return {add,box,lit,panel,finish}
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

// Build tileable bands of aggregate, crushed stone and lichen for all surfaces.
function detailMap(random){
  const size=256
  const tex=mapCanvas(size,size,c=>{
    for(let res=4;res<=size;res*=2){
      const grain=document.createElement('canvas')
      grain.width=grain.height=res
      const ctx=grain.getContext('2d')
      const image=ctx.createImageData(res,res)
      const data=image.data
      for(let k=0;k<data.length;k+=4){
        const v=random()*255
        data[k]=data[k+1]=data[k+2]=v
        data[k+3]=255
      }
      ctx.putImageData(image,0,0)
      c.globalAlpha=res===4?1:res===8?.43:.28
      c.drawImage(grain,0,0,size,size)
    }
  })
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.colorSpace=T.NoColorSpace
  return tex
}

function pool(c,x,z,w,h,color){
  c.save()
  c.translate(x,z)
  c.scale(w,h)
  const grad=c.createRadialGradient(0,0,0,0,0,1)
  grad.addColorStop(0,color)
  grad.addColorStop(1,'transparent')
  c.fillStyle=grad
  c.fillRect(-1,-1,2,2)
  c.restore()
}

function plaza(parent,i,random,detail){
  const size=mobileGPU?768:1024
  const map=mapCanvas(size,size,c=>{
    c.translate(size/2,size/2)
    c.scale(size/90,size/90)
    const ambient=c.createRadialGradient(0,0,4,0,0,53)
    ambient.addColorStop(0,i?'#4d647c':'#53677e')
    ambient.addColorStop(.6,i?'#384c65':'#435068')
    ambient.addColorStop(1,'#182638')
    c.fillStyle=ambient
    c.fillRect(-45,-45,90,90)
    for(let j=0;j<132;j++){
      pool(c,random()*90-45,random()*90-45,random()*17+2,random()*15+3,j%2?'#0c142d45':'#617f9127')
    }
    for(let j=0;j<4;j++){
      c.rotate(PI/2)
      c.fillStyle='#1b2a3d'
      c.fillRect(-36,33,72,3.1)
      c.fillStyle='#81785e'
      for(let k of [32.6,33,35.8,36.4])c.fillRect(-k,k,2*k,.12)
      for(let k=-33;k<33;k+=3){
        c.fillStyle='#48565e'
        c.fillRect(k,33.5,2.72,1.91)
        c.fillStyle='#273647'
        c.fillRect(k+.22,33.75,2.29,1.43)
        c.fillStyle='#be8d50'
        c.fillRect(k+.9,34.45,.9,.11)
      }
      for(const x of [-34,-17,17,34]){
        pool(c,x,39,8,9,'#ff7b3175')
        pool(c,x,40,3.6,4,'#ffbc7185')
        pool(c,x,40,1.46,1.46,'#060f1dda')
      }
      if(j%2===1)for(let k=-35;k<41;k+=13.5){
        pool(c,k,45,11,8,i?'#d8752e55':'#fe96338b')
      }
    }
    // Granite medallion and inlaid brass lotus.
    c.fillStyle='#203449'
    c.beginPath()
    c.arc(0,0,11.75,0,tau)
    c.fill()
    for(const r of [6.9,8.4,8.65,10.2,11.4,11.8]){
      c.lineWidth=r===11.4?.39:.12
      c.strokeStyle=r===11.4?'#5c6e77':'#cc9d59'
      c.beginPath()
      c.arc(0,0,r,0,tau)
      c.stroke()
    }
    for(let j=0;j<48;j++){
      c.rotate(tau/48)
      c.fillStyle='#ae8955'
      c.fillRect(-.05,10.34,.11,.74)
      if(j%4)continue
      c.beginPath()
      c.moveTo(0,1.22)
      c.quadraticCurveTo(2.41,5.07,0,8.03)
      c.quadraticCurveTo(-2.41,5.07,0,1.22)
      c.fillStyle='#34485a'
      c.fill()
      c.stroke()
      c.strokeRect(-.46,8.99,.92,.92)
    }
    for(let j=0;j<350;j++){
      const a=random()*tau,s=35+random()*10
      c.fillStyle=j%2?'#93653680':'#8a432993'
      c.beginPath()
      c.ellipse(Math.min(44,s)*cos(a),Math.min(44,s)*sin(a),.2,.08,5*random(),0,tau)
      c.fill()
    }
  })
  const material=new T.MeshBasicMaterial({map,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
  material.onBeforeCompile=shader=>{
    shader.uniforms.stoneGrain={value:detail}
    shader.vertexShader='varying vec3 plazaPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      plazaPoint=(modelMatrix*vec4(position,1.)).xyz;
    `)
    shader.fragmentShader='varying vec3 plazaPoint;uniform sampler2D stoneGrain;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 p=(vMapUv-.5)*90.;
      vec3 V=normalize(cameraPosition-plazaPoint);
      float gravel=texture2D(stoneGrain,p*.37).r;
      float dampness=texture2D(stoneGrain,p*.051).r;
      vec2 tile=p*vec2(.87,1.36);
      tile.x+=mod(floor(tile.y),2.)*.5;
      vec2 edge=abs(fract(tile)-.5);
      float edgeDist=max(edge.x,edge.y);
      float aa=smoothstep(.04,.23,fwidth(tile.y));
      float seam=mix(1.-smoothstep(.451,.497,edgeDist),.94,aa);
      float bevel=(1.-smoothstep(.005,.026,abs(edgeDist-.448)))*(1.-aa);
      float stone=texture2D(stoneGrain,floor(tile)*.053).r;
      float puddle=smoothstep(.433,.717,dampness+gravel*.17-.075);
      float angle=pow(max(0.,1.-abs(V.y)),3.);
      // Reflected sky, warm window streaks and broken highlights on wet stone.
      vec2 ray=p+vec2(-V.x,V.z)*(2.5/max(.06,V.y))*(1.+.43*(gravel-.5));
      vec2 src=abs(ray);
      float line=abs(min(abs(src.x-40.)+abs(mod(src.y+8.5,17.)-8.5)*1.6,
                         abs(src.y-40.)+abs(mod(src.x+8.5,17.)-8.5)*1.6));
      float reflected=1./(1.+.15*line*line);
      float shine=max(.0,gravel-.3)*puddle;
      vec3 cool=vec3(.12,.27,.5)*angle*(.17+shine*1.6);
      vec3 amber=vec3(1.,.32,.07)*reflected*(.29+angle)*(.15+shine*5.);
      diffuseColor.rgb*=max(.15,.84+(gravel-.5)*1.53+(stone-.5)*.83-.23*puddle);
      diffuseColor.rgb=(diffuseColor.rgb+cool+amber)*(.41+.59*seam)+bevel*vec3(.015,.027,.038);
    `)
  }
  const floor=new T.Mesh(new T.PlaneGeometry(90,90),material)
  floor.rotation.x=-PI/2
  floor.position.y=.009
  parent.add(floor)
}

function groveMaterial(random){
  // Layer crown silhouettes, shaded branches and individual leaf clusters into
  // one cutout. Crossing three of these retains volume from the air.
  const map=mapCanvas(256,256,c=>{
    const branch=(x,y,w,h,col)=>{
      c.fillStyle=col
      c.beginPath()
      c.ellipse(x,y,w,h,random()*PI,0,tau)
      c.fill()
    }
    const canopy=['#223029','#374c3d','#465c42','#596c45','#678254','#9da765','#c8c382']
    const clusters=[]
    for(let j=0;j<125;j++){
      const a=random()*tau,r=Math.sqrt(random())
      const x=128+r*cos(a)*(90+8*sin(7*a)),y=128+r*sin(a)*93
      const s=12+random()*13
      clusters.push({x,y,s})
      branch(x,y,s,s*.81,canopy[0])
    }
    for(const {x,y,s} of clusters.sort((a,b)=>b.y-a.y)){
      branch(x,y,s*.91,s*.71,canopy[1])
      for(let k=0;k<58;k++){
        const a=random()*tau,r=Math.sqrt(random())*s
        const v=r*sin(a),u=r*cos(a)
        const tone=1+Math.floor(1.2*(1-y/256)+random()*2.6-v/s*.96+.36)
        branch(x+u,y+v,2+random()*3.55,1+random()*2.37,canopy[max(0,min(6,tone))])
      }
      for(let n=0;n<12;n++){
        branch(x+(random()-.5)*(2.6*s),y-s*.86+random()*10,1.7,3.3,canopy[3+Math.floor(random()*4)])
      }
    }
  })
  return new T.MeshBasicMaterial({map,side:T.DoubleSide,vertexColors:true,alphaTest:.41})
}

function terrainMesh(i,segments,random){
  const terrain=new T.PlaneGeometry(248,248,segments,segments)
  terrain.rotateX(-PI/2)
  const p=terrain.attributes.position, colors=[], tint=new T.Color()
  for(let j=0;j<p.count;j++){
    const x=p.getX(j),z=p.getZ(j),y=height(i,x,z)
    const r=hypot(x,z),ds=coast(i,Math.atan2(z,x))-r
    const col=ds<1.9?0x5a544f:ds<8?0x897663:ds<12?0x625f51:y>13?0x3d4f47:y>1.5?0x304f3f:0x1c4134
    tint.setHex(col).multiplyScalar(.63+random()*.32+.12*sin(.63*x-.13*z))
    colors.push(tint.r,tint.g,tint.b)
    p.setY(j,ds<0?-1+.16*ds:y)
  }
  terrain.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  terrain.computeVertexNormals()
  return new T.Mesh(terrain,segments>50?materials.soil:materials.matte)
}

function shadeTree(geometry,x,z,radius){
  const {color,position}=geometry.attributes
  const half=geometry.parameters.width/2,cols=geometry.parameters.widthSegments+1
  const start=Math.floor((x+half-radius)/2),top=Math.floor((z+half-radius)/2)
  for(let zz=top;zz<=top+radius+1;zz++)for(let xx=start;xx<=start+radius+1;xx++){
    const id=zz*cols+xx
    const d=hypot(position.getX(id)-x,position.getZ(id)-z)
    if(d>radius)continue
    const f=.34+.66*smooth(d,0,radius)
    color.setXYZ(id,color.getX(id)*f,color.getY(id)*f,color.getZ(id)*f)
  }
}

function landscape(parent,i,b,random,detail){
  const terrain=terrainMesh(i,124,random)
  parent.add(terrain)
  plaza(parent,i,random,detail)
  for(let j=0;j<220;j++){
    const a=random()*tau,r=coast(i,a)+random()*8-5
    const x=cos(a)*r,z=sin(a)*r
    if(i===0&&x>60&&abs(z)<16) continue
    const size=.36+random()**2*3.25
    b.add(pebble,j%2?0x45495a:0x555664,x,-.82,z,size*1.32,size*.9,size*.94,random(),a)
    if(size>1.5)shadeTree(terrain.geometry,x,z,size*2.2)
  }
  const foliage=[0x8dcebe,0xbcecc4,0x8dc5be,0x81a9bd,0x9ab3cf,0xbeddaa]
  const count=mobileGPU?284:382
  for(let j=0;j<count;j++){
    const a=random()*tau,r=55+random()*41,x=r*cos(a),z=r*sin(a)
    if(i===0 && (abs(z)<12&&x>0 || (abs(x)<49&&abs(z)<62))) continue
    if(i===1 && ((x<0&&abs(z)<18)||abs(z)<11||(abs(x)<25&&abs(z)<60)))continue
    const y=height(i,x,z)
    if(y<-.01)continue
    const s=.48+random()**1.3*1.46
    shadeTree(terrain.geometry,x-.6,z-.7,s*5.1)
    b.add(trunk,0x2a1b1e,x,y+.9*s,z,.22*s,5.85*s,.24*s,0,0,.053)
    const col=foliage[Math.floor(random()*foliage.length)]
    for(let k=0;k<3;k++){
      const tilt=k===2?-1.28:-.08
      b.add(card,col,x,y+(k===2?5.2:4.9)*s,z,7*s,7.22*s,1,tilt,a+PI*.47*k,.25*random(),'leaves')
    }
    b.add(card,0x7fbb93,x+1.51*s,y+.63*s,z+.25,4.5*s,3.6*s,1,-.55,a+.57,.1,'leaves')
  }
  // Layer low shrubs and weathered stone planters along the plaza boundary.
  for(const side of [-1,1])for(let n of [-27,27]){
    for(let j=0;j<(i?2:1);j++){
      const x=j?n:43.25*side,z=j?43.25*side:n
      const angle=j?0:PI/2
      b.box(ink,x,.23,z,11.9,.48,1.99,0,angle)
      b.box(stone,x,.49,z,12.2,.17,2.18,0,angle)
      b.box(black,x,.6,z,11.87,.07,1.78,0,angle)
      for(let k=-4;k<=4;k++){
        const dx=j?k*1.22:0,dz=j?0:k*1.22
        const h=k===0?4.4:1.2+random()*.62
        if(!k)b.add(trunk,0x342225,x,1.97,z,.16,3.2,.16)
        for(let d=0;d<2;d++){
          b.add(card,!k?0xe4d187:0x9fb296,x+dx,k?h*.58+.35:3.96,z+dz,h*1.53,h,1,-.3,PI*.5*d+angle,.03,'leaves')
        }
      }
      b.lit(0xffa743,x,.27,z,j?11.7:2.01,.061,j?2.01:11.7)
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

const shopfront=[6,5,500,146], flatWindow=[12,177,115,160], grille=[143,171,119,162]
const blind=[274,172,126,157], valance=[10,365,372,71]
function windowAtlas(random){
  return mapCanvas(512,512,c=>{
    // Night shop interiors in the same batch as the emissive architectural trim.
    function rect(color,x,y,w,h){c.fillStyle=color;c.fillRect(x,y,w,h)}
    rect('#121828',0,0,512,512)
    const grad=c.createLinearGradient(0,0,0,144)
    grad.addColorStop(0,'#77574b')
    grad.addColorStop(.2,'#fff0be')
    grad.addColorStop(1,'#695156')
    rect(grad,5,5,502,142)
    for(let x=12;x<504;x+=31)rect('#6e504d',x,8,3,134)
    for(let j=1;j<=3;j++){
      for(let x=9;x<500;x+=7){
        const y=j*22+25,h=6+random()*10
        rect(['#aa5441','#564451','#8fa588','#f8d497'][Math.floor(random()*4)],x,y-h,5,h)
        rect('#ffe4bd',x,y-h,4,2)
      }
      rect('#3b3136',7,26+j*22,500,4)
    }
    for(let x=42;x<500;x+=87){
      rect('#29232d',x,5,3,24)
      rect('#52434c',x-10,24,23,6)
      pool(c,x,35,32,27,'#ffe8b4')
      rect('#fff4e1',x-9,30,20,4)
    }
    rect('#644237',12,97,494,41)
    for(let k=0;k<58;k++)rect(k%2?'#a26f4f':'#2c2327',11+k*8.5,101,3,36)
    rect('#ffcc88',6,95,499,4)
    for(let k=0;k<7;k++)rect('#1f2940',6+k*83,4,6,146)
    rect('#192132',6,42,499,3)
    rect('#1b2437',6,133,499,22)
    rect('#213145b2',214,50,85,101)
    rect('#141c25',252,49,5,101)
    rect('#fff2d6',242,79,4,21)
    rect('#fff2d6',261,79,4,21)
    // Apartments, latticework and canvas awnings.
    for(const region of [flatWindow,grille,blind]){
      const [x,y,w,h]=region
      rect('#756563',x,y,w,h)
      pool(c,x+w/2,y+45,120,110,'#fffce1')
      if(region===blind)for(let j=0;j<12;j++)rect('#25232c80',x,y+9+j*9,w,3)
      if(region===grille){
        for(let j=7;j<w;j+=17)rect('#422c26',x+j,y,3,h)
        for(let j=7;j<h;j+=17)rect('#422c26',x,y+j,w,3)
        rect('#733d29',x+4,y+h-45,w-8,45)
        rect('#bf7944',x+11,y+h-38,w-23,30)
      }else{
        rect('#322c39',x+w/2,y,4,h)
        rect('#322c39',x,y+32,w,3)
        for(let k=0;k<10;k++)rect('#35314466',x+(k%2?1:w-4)+(random()-.5)*21,y,5,h-10)
      }
    }
    for(let j=0;j<20;j++)rect(j%2?'#765450':'#ffebd0',j*20,360,20,84)
    rect('#ffffff',438,438,74,74)
  })
}

function lantern(b,x,y,z,s){
  b.add(curl,0xff3d12,x,y,z,.82*s,s,.82*s,0,0,0,'glow')
  for(let side of [-1,1]){
    b.add(trunk,brass,x,y+.94*s*side,z,.38*s,.19*s,.38*s)
    b.lit(0xffc444,x,y+.71*s*side,z,.8*s,.08*s,.8*s)
  }
  b.lit(0xff9020,x,y-1.41*s,z,.16*s,.79*s,.16*s)
}
function strings(b,side,i){
  const alongX=i===0,offset=i?37.8:38.45
  for(let n=-2;n<=2;n++){
    const u=n*17,x=alongX?u:side*offset,z=alongX?side*offset:u
    if(i&&n===0)continue
    b.box(ink,x,3.32,z,.17,6.65,.17)
    b.box(brass,x,6.66,z,.37,.15,.37)
    if(n===2||i&&n===-1)continue
    for(let j=0;j<9;j++){
      const t=(j+.5)/9,a=t*17
      const px=x+(alongX?a:0),pz=z+(alongX?0:a),y=6.41-4.75*t*(1-t)
      b.box(ink,px,y,pz,1.97,.041,.041,0,alongX?0:-PI/2,.279*(2*t-1))
      if(j%2===0)lantern(b,px,y-.45,pz,.43)
      else b.lit(0xffdda4,px,y-.13,pz,.15,.17,.15)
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
    const color=[0x6c5d59,0x4f6578,0x756950,0x3b6071,0x805046,0x4b4e67][j]
    b.box(color,0,h/2,0,w,h,d)
    b.box(ink,0,h,0,w+.5,.47,d+.55)
    b.box(0x465260,2,h+.57,0,3.5,1.12,3.2)
    b.add(trunk,0x525669,-1.12,h+1.18,1,1.09,2.2,1.09)
    b.add(trunk,black,-1.12,h+2.32,1,1.17,.17,1.17)
    b.box(black,-4,h+1.87,1,.06,3.63,.08)
    for(let n=0;n<4;n++)b.box(ink,-4,h+3.53-n*.26,1,1.2,.05,.05)
    for(let face of [-1,1]){
      const yaw=face===1?0:PI
      const neon=j%2?0xff6e41:0x63dbeb
      b.box(ink,0,1.84,face*4.55,w-.46,3.72,.2)
      b.panel(shopfront,j%3===1?0xb1eaff:0xfff3ce,0,1.64,face*4.67,10.3,3.18,yaw)
      b.box(j%2?red:tile,0,3.48,face*5.17,w,.24,1.74,face*.22)
      b.panel(valance,j%2?0xff724d:0x5acade,0,3.3,face*5.72,11.38,.74,yaw,-1.14*face)
      b.lit(neon,0,3.18,face*6.08,w,.073,.13)
      b.box(ink,0,3.03,face*6.08,w,.22,.14)
      for(let y=6.29;y<h;y+=4){
        b.box(black,0,y-.26,face*4.52,w-.5,2.11,.1)
        b.box(ink,0,y+.89,face*4.73,w-.14,.16,.64)
        for(let a=-3;a<=3;a++){
          const lightColor=random()<.44?0x395b84:random()<.58?0xffb971:0x95deff
          b.panel(random()<.5?flatWindow:blind,lightColor,a*1.48,y-.21,face*4.61,1.32,1.76,yaw)
        }
        b.box(stone,0,y-1.44,face*4.88,w,.23,1)
        b.box(ink,0,y-.49,face*5.3,w,.09,.1)
        for(let a=-5;a<=5;a++) b.box(ink,a,y-.96,face*5.3,.05,.93,.05)
        const ac=random()<.5?4.52:-4.52
        b.box(0x858990,ac,y-.81,face*4.96,1.22,.75,.63)
        b.box(ink,ac,y-.81,face*5.28,.9,.51,.05)
        b.box(0x4c5360,0,y+.11,face*4.56,10.8,.08,.16)
        b.box(ink,face*5.76,y-.25,0,.12,2.22,8.23)
        for(let a=-2;a<=2;a++){
          b.panel(a%2?flatWindow:blind,a%2?0x335078:0xc98a53,5.85*face,y-.26,a*1.55,1.37,1.86,face*PI/2)
        }
      }
      for(let q of [-1,1]){
        lantern(b,4.7*q,2.53,5.76*face,.43)
        b.box(ink,5.56*q,h*.5,4.62*face,.15,h,.2)
      }
    }
    b.box(ink,0,4.46,-side*5.1,7.84,2.17,.54)
    b.box(black,-4.86,7.13,-side*5.08,.88,4.72,1.13)
    for(let k=0;k<5;k++)b.lit(j%2?0xff7041:0x48ecec,-4.86,5.49+k*.81,-side*5.67,.47,.38,.09)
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
        b.panel(grille,i%2?0xffb262:0xffde83,x+dx,y+1.62,z+(w*.296+.192)*s,w*.079,2.1,s===1?0:PI)
        b.panel(grille,i%2?0xff9443:0xffc471,x+w*.352*s,y+1.62,z+dx*.83,w*.066,2.13,s*PI/2)
      }
      b.box(ink,x,y+3.04,z+w*.35*s,w*.89,.28,.67)
      b.box(brass,x,y+2.89,z+w*.35*s,w*.89,.083,.7)
      b.box(brass,x,y+1.1,z+w*.37*s,w*.83,.082,.09)
      for(let n=-4;n<=4;n++){
        b.box(red,x+n*w*.1,y+.56,z+w*.37*s,.13,1.17,.13)
        b.box(brass,x+n*w*.1,y+1.18,z+w*.37*s,.18,.19,.18)
      }
      for(let t of [-1,1]){
        const px=x+w*.375*t,pz=z+w*.315*s
        b.add(trunk,red,px,y+1.65,pz,.4,3.74,.4)
        b.box(brass,px,y+3.21,pz,.96,.46,.96)
        lantern(b,x+w*.444*t,y+3.21,z+w*.39*s,.58)
      }
      b.lit(light,x,y+3.48,z+w*.375*s,w*.86,.091,.17)
      b.lit(light,x+w*.43*s,y+3.48,z,.17,.091,w*.75)
    }
    b.box(ink,x,y+3.64,z,w*.86,.38,w*.76)
    b.add(eaves,tile,x,y+3.85,z,w,2.41,w*.91)
    b.add(eaves,0xa76932,x,y+3.72,z,w*1.006,2.41,w*.916)
    b.add(eaves,ink,x,y+3.59,z,w*1.002,2.41,w*.91)
  }
  b.add(column,brass,x,27.91,z,.177,4.34,.177)
  for(let n=0;n<5;n++) b.add(disk,brass,x,26+n*.7,z,1.6-n*.28,.55,1.6-n*.28)
  b.add(curl,light,x,30,z,.36,.54,.36,0,0,0,'glow')
  sign(parent,side===1?'寶蓮禪寺':'大嶼山',side===1?'PO LIN MONASTERY':'LANTAU ISLAND',0,4.41,z-side*8.9,8.5,2.43,side===1?PI:0,'#251d2a')
}

function robe(){
  // Elliptic cross sections with shallow diagonal folds. More samples along
  // the draped side soften the junction between the shoulder and the lap.
  const pos=[],ind=[]
  const profile=[
    [8,6.7,4.8],[11,6.4,4.8],[15,5.8,4.14],[18.5,6.74,4.04],
    [20.3,6.21,3.63],[21.25,4.3,2.86],[21.72,2.71,2.35],[22.14,2.32,2.03]
  ]
  const path=new T.CatmullRomCurve3(profile.map(p=>new T.Vector3(...p)))
  const N=56,M=68
  for(let i=0;i<=M;i++){
    const p=path.getPoint(i/M)
    for(let j=0;j<N;j++){
      const a=j/N*tau,x=p.y*sin(a)
      const fall=p.x-.52*x-.034*x*x
      const robe=1-smooth(fall,16.48,17.48)
      const fold=robe*(.38+.16*sin(3.64*fall)+.09*cos(5.18*fall))
      const k=pos.length/3
      pos.push(x+fold*sin(a),p.x,(p.z+fold)*cos(a)-.11)
      const next=i*N+(j+1)%N
      if(i<M)ind.push(k,next,k+N,k+N,next,next+N)
    }
  }
  const mesh=new T.BufferGeometry()
  mesh.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  mesh.setIndex(ind)
  mesh.computeVertexNormals()
  return mesh
}

function statue(parent){
  const group=new T.Group()
  group.position.set(-74,12,0)
  group.rotation.y=PI/2
  parent.add(group)
  const {box,lit,add,finish}=batch(group)
  const bronze=0xca7422, gold=0xecaa49, dark=0x7e4118, edge=0xffda79, hair=0x221f30
  const sculpt=(shape,c,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>add(shape,c,x,y,z,w,h,d,rx,ry,rz,'bronze')
  const oval=(c,...a)=>sculpt(orb,c,...a)
  // Filigree catches light against the night sky without a separate light pass.
  for(const radius of [6.05,6.28,7.52,7.95]){
    sculpt(torus,edge,0,26,-4.72,radius,radius,radius,0,0,0)
  }
  for(let n=0;n<48;n++){
    const a=n*tau/48
    sculpt(pebble,gold,6.91*sin(a),26+6.91*cos(a),-4.72,.22,.66,.12,0,0,-a)
    add(pebble,light,7.92*sin(a),26+7.92*cos(a),-4.72,.085,n%4===0?.52:.17,.09,0,0,-a,'glow')
  }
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
    sculpt(curl,j%2?gold:bronze,10.49*sin(a),5.41,10.49*cos(a),1.28,1.53,1.14,.41*cos(a),a)
    sculpt(curl,edge,11.48*sin(a),5.72,11.48*cos(a),.26,1.02,.19,0,a)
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
  sculpt(robe(),gold,0,0,0,1,1,1)
  oval(gold,0,22,-.45,2.71,2.54,2.39)
  for(let j=0;j<3;j++) oval(bronze,0,21.53+j*.45,-.06,2.73,.32,2.29)
  // Robe bands curve from the left shoulder across the chest.
  oval(bronze,4.91,18.08,-.41,2.83,3.36,3.53,0,0,.13)
  for(let j=0;j<6;j++){
    const y=13.23+j*.66
    oval(j%2?bronze:gold,2.13+j*.31,y,3.02,4.57-j*.29,.55,.91,0,.24,.69)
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
  oval(gold,0,24.77,.38,2.73,2.47,2.69)
  oval(gold,0,26.38,3.16,.48,1.25,.63,.156)
  oval(gold,0,25.73,3.49,.64,.5,.65)
  oval(dark,0,24.61,3.035,1.08,.077,.24)
  oval(bronze,0,24.42,3.063,.79,.156,.22)
  for(let s of [-1,1]){
    oval(gold,s*3.38,25.8,-.16,.66,1.72,.82,.16,0,.1*s)
    oval(gold,s*3.29,24.68,.24,.51,1.39,.59)
    oval(dark,s*3.58,26.03,.32,.18,1.02,.35)
    oval(gold,s*1.62,25.44,2.02,1.14,1.18,.82)
    oval(gold,s*1.31,26.65,2.86,1.06,.44,.407,0,.38*s,.057*s)
    oval(hair,s*1.31,26.53,3.128,.91,.076,.164,0,.38*s,.074*s)
    oval(hair,s*1.34,27.46,2.84,1.16,.089,.28,0,.39*s,-.08*s)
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
    b.add(card,0x95c7b4,x,height(i,x,z)+4.4,z,13.5,12.2,1,-.16,a,.1,'leaves')
  }
  if(i===1){
    b.add(column,stone,-74,14,0,15,4,15)
    b.add(curl,brass,-74,20,0,8,4.8,11)
    b.add(curl,0xe2a742,-74,28,0,6,8,7)
    b.add(curl,0xffca70,-74,38,0,3.6,4.9,3.6)
    b.add(curl,black,-74,42,0,3.7,3.6,3.7)
    b.add(curl,brass,-70,30,8,2,6,2)
    b.add(torus,light,-78,38,0,7.91,7.91,7.91,0,PI/2,0,'glow')
    b.add(curl,0xe3a148,-69,32,8,1.46,3.16,1.69)
    b.box(stone,-49.5,6,0,22,.4,11,0,0,-.57)
    for(let s of [-1,1])for(let j=0;j<5;j++){
      const w=19-2*j
      b.box(red,0,2.5+5*j,s*52,w*.71,5,w*.64)
      b.lit(0xe2934f,0,2.5+5*j,s*52,w*.73,1.39,w*.66)
      b.add(roof,tile,0,5+5*j,s*52,w*1.2,2,w*1.2)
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
  const detail=detailMap(random)
  materials.glow.map=windowAtlas(random)
  materials.leaves=groveMaterial(random)
  materials.soil=new T.MeshLambertMaterial({vertexColors:true,map:detail})
  materials.soil.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      float rock=texture2D(map, vMapUv*12.).r;
      float moss=texture2D(map, vMapUv*71.).r;
      diffuseColor.rgb*=max(.23,1.+1.3*(rock-.5)+1.55*(moss-.5));
    `)
  }
  for(let i=0;i<2;i++){
    const [x,z]=locations[i]
    const island=new T.Group(),lod=new T.LOD()
    lod.position.set(x,0,z)
    scene.add(lod)
    const b=batch(island)
    landscape(island,i,b,random,detail)
    strings(b,1,i)
    strings(b,-1,i)
    if(i===0){
      village(scene,buildings,random)
      pier(island,b,random)
    } else sanctuary(island,b)
    b.finish()
    lod.addLevel(island,0)
    lod.addLevel(horizon(i,random),mobileGPU?240:305,.07)
  }
  return {buildings,ground}
}
