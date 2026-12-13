import * as T from 'three'

// Layer two scales of a tileable slope field. Filtering the slopes instead
// of recomputing them per fragment keeps the distant surface calm in flight.
function waves(random) {
  const n = 256, data = new Uint8Array(n*n*4)
  const height = new Float32Array(n*n)
  for (let step=32; step>=2; step/=2) {
    const seeds = Float32Array.from({length:n*n}, random)
    const ease = t=>t*t*(3-2*t)
    for (let y=0;y<n;y++) for (let x=0;x<n;x++) {
      const a=x-x%step, b=(a+step)%n, c=y-y%step, d=(c+step)%n
      const u=ease(x%step/step),v=ease(y%step/step)
      height[x+y*n] += step**.82 * (
        (seeds[a+c*n]*(1-u)+seeds[b+c*n]*u)*(1-v) +
        (seeds[a+d*n]*(1-u)+seeds[b+d*n]*u)*v)
    }
  }
  for (let y=0;y<n;y++) for (let x=0;x<n;x++) {
    const i=x+y*n
    const dx=height[(x+1)%n+y*n]-height[(x+n-1)%n+y*n]
    const dy=height[x+((y+1)%n)*n]-height[x+((y+n-1)%n)*n]
    data[i*4]=T.MathUtils.clamp(128+dx*56,0,255)
    data[i*4+1]=T.MathUtils.clamp(128+dy*56,0,255)
    data[i*4+2]=T.MathUtils.clamp(height[i]*8,0,255)
    data[i*4+3]=255
  }
  const tex=new T.DataTexture(data,n,n)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.magFilter=T.LinearFilter
  tex.minFilter=T.LinearMipmapLinearFilter
  tex.generateMipmaps=true
  tex.needsUpdate=true
  return tex
}

// A low-cost proxy for the quayside lights, sampled along the reflection
// ray. The city does not need a second full scene pass for the water.
function skyline(random) {
  const canvas=document.createElement('canvas')
  canvas.width=2048
  canvas.height=256
  const c=canvas.getContext('2d')
  const lights=['#37ebff','#ff6145','#ffd584','#70a5ff','#42dbff','#ffbf52','#ec89ff']
  for(let x=0;x<2048;) {
    const h=16+random()**1.8*231, w=12+random()*44
    const color=lights[Math.floor(random()*lights.length)]
    c.fillStyle=color
    c.globalAlpha=.08
    c.fillRect(x,256-h,w,h)
    c.globalAlpha=1
    c.fillRect(x,256-h,4,h)
    c.fillRect(x,256-h,w,3)
    for(let y=249;y>256-h;y-=7) for(let i=x+6;i<x+w-3;i+=7) {
      c.globalAlpha=random()**2
      c.fillRect(i,y,5,4)
    }
    c.globalAlpha=1
    c.shadowColor=color
    c.shadowBlur=9
    c.fillRect(x,248,w*.52,6)
    c.shadowBlur=0
    x+=w+random()*26
  }
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  return tex
}

function water(random,boats) {
  const material=new T.ShaderMaterial({
    uniforms:{
      clock:{value:0}, slopes:{value:waves(random)}, skyline:{value:skyline(random)},
      boats:{value:boats},
    },
    vertexShader:`
      varying vec3 world;
      void main() {
        world=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }
    `,
    fragmentShader:`
      uniform sampler2D slopes, skyline;
      uniform vec3 boats[3];
      uniform float clock;
      varying vec3 world;
      void main() {
        vec2 p=world.xz;
        vec3 view=normalize(world-cameraPosition);
        float dist=distance(world,cameraPosition);
        vec3 a=texture2D(slopes,p*vec2(.026,.061)+clock*vec2(.024,.019)).rgb-.5;
        vec3 b=texture2D(slopes,p*vec2(.115,.227)-clock*vec2(.048,.076)).rgb-.5;
        vec2 slope=(a.rg+.67*b.rg)*vec2(.20,.34);
        vec3 ray=reflect(view,normalize(vec3(slope.x,1.,slope.y)));
        float fresnel=pow(1.-abs(view.y),3.);
        vec3 sea=mix(vec3(.0018,.012,.027),vec3(.042,.094,.182),fresnel);
        sea+=vec3(.014,.075,.138)*max(.0,ray.y+view.y+.08);
        sea*=.91+.33*a.b+.24*b.b;

        // Distant sky and lunar reflections, with a narrow bright core.
        vec3 moon=normalize(vec3(.703,.661,-.259));
        float gloss=max(0.,dot(ray,moon));
        sea+=vec3(.53,.83,1.)*(pow(gloss,470.)*2.2+pow(gloss,32.)*.22);
        sea+=vec3(1.,.19,.036)*.17*pow(max(0.,dot(ray,normalize(vec3(0.,.38,-1.)))),90.);

        // North and south banks, including the convention centre peninsula.
        float bank=ray.z>0. ? 368.:132.;
        float dz=max(.04,abs(ray.z));
        float reach=(bank-p.y)*sign(ray.z)/dz;
        float xx=p.x+(reach-84./dz)*ray.x;
        if(ray.z>0. && xx>0. && xx<140. && p.y<284.) reach-=84./dz;
        float x=p.x+reach*ray.x;
        float y=reach*ray.y;
        float visible=step(0.,reach)*step(-1.,y)*(1.-smoothstep(70.,122.,y));
        visible*=1.-smoothstep(168.,219.,abs(x));
        visible*=.29+.71*smoothstep(-.8,.45,cos(x*.052)+.74*sin(x*.139));
        visible*=1.-smoothstep(126.,290.,reach);
        vec2 uv=vec2(x/500.+.5,max(y,0.)/124.);
        if(ray.z>0.) uv.x=1.-uv.x;
        vec3 neon=texture2D(skyline,uv,-1.5).rgb;
        sea+=neon*visible*(.155+.43*fresnel+.22*max(0.,a.y))*clamp(.72+a.y+.74*b.y,.19,1.23);

        // Short broken wakes and hull shadows follow each vessel.
        for(int i=0;i<3;i++){
          vec2 local=p-boats[i].xy;
          local.x*=boats[i].z;
          float tail=clamp((-local.x-4.)/36.,0.,1.);
          float halo=abs(abs(local.y)-tail*8.-1.45+1.2*b.y+.45*a.y);
          float wake=(1.-smoothstep(.02,1.7,halo))*(1.-tail)*smoothstep(-3.,5.,-local.x);
          float shadow=length(local*vec2(.083,.29));
          sea*=mix(.3,1.,smoothstep(.53,1.38,shadow));
          sea+=vec3(.43,.71,.83)*wake*max(.0,.37+a.x+.65*b.b);
          sea+=vec3(1.,.42,.1)*max(0.,1.-shadow*.55)*max(.0,b.y);
        }
        float fog=1.-exp(-dist*dist*.0017*.0017);
        gl_FragColor=vec4(mix(sea,vec3(.03689,.08866,.18782),fog),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  })
  const ocean=new T.Mesh(new T.PlaneGeometry(6500,6500),material)
  ocean.rotation.x=-Math.PI/2
  ocean.position.set(-350,-1,250)
  ocean.renderOrder=5
  return ocean
}

// Batch multi-coloured triangles for the hills and each moving boat.
function model() {
  const p=[],c=[]
  const tint=new T.Color()
  function tri(a,b,d,col,light=1){
    p.push(...a,...b,...d)
    tint.set(col).multiplyScalar(light)
    for(let i=0;i<3;i++) c.push(tint.r,tint.g,tint.b)
  }
  function quad(a,b,d,e,col,light=1){
    tri(a,b,d,col,light)
    tri(a,d,e,col,light)
  }
  function box(x,y,z,w,h,d,col){
    const a=x-w/2,b=x+w/2,l=y-h/2,u=y+h/2,f=z-d/2,t=z+d/2
    const bot=[[a,l,f],[b,l,f],[b,l,t],[a,l,t]]
    const top=[[a,u,f],[b,u,f],[b,u,t],[a,u,t]]
    for(let j=0;j<4;j++) quad(bot[j],bot[(j+1)%4],top[(j+1)%4],top[j],col,j%2?.78:1)
    quad(...top,col,1.28)
    quad(...bot,col,.6)
  }
  function mesh(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setAttribute('color',new T.Float32BufferAttribute(c,3))
    return new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
  }
  return {tri,quad,box,mesh}
}

function hills(random) {
  const {tri,mesh}=model()
  // Two overlapping ridgelines broken up into steep shaded slopes.
  for(const [x,z,dx,dz] of [[0,665,1,0],[0,-166,-1,0],[464,240,0,-1],[-1115,320,0,1]]) {
    for(let layer=0;layer<2;layer++) {
      const phase=random()*30
      let prev=null
      for(let i=-148;i<=148;i++) {
        const k=i*11
        const row=[]
        for(let j=0;j<8;j++) {
          const offset=k+random()*7
          const dist=layer*209+j*38+random()*28+21*Math.cos(.019*k+phase)+25
          const h=83+38*Math.sin(.011*k+phase+.42*j)+24*Math.cos(.021*k-phase-.61*j)+
            11*Math.sin(.037*k+phase+.84*j)+12*random()+layer*88
          const peak=[0,.25,.49,.75,.89,1,.62,0][j]
          const pos=[x+dx*offset-dz*dist,peak*h-9,z+dz*offset+dx*dist]
          row.push(pos)
          if(j>0 && prev) {
            const lit=T.MathUtils.clamp(1+(prev[j][1]-pos[1])*.024,.63,1.45)
            tri(prev[j-1],row[j-1],pos,0x10223a,lit)
            tri(prev[j-1],pos,prev[j],0x12263e,lit)
          }
        }
        prev=row
      }
    }
  }
  return mesh()
}

function vessel(junk) {
  const {box,quad,mesh}=model()
  const hull=junk?0x70221b:0x147153
  const rail=junk?0xd9a157:0xe5f8ff
  // Taper both ends of the hull, raising the stern of the traditional junk.
  for(const s of [-1,1]) {
    for(const sign of [-1,1]){
      const far=[sign*10, junk&&sign<0?2.85:1.56,0]
      quad([0,-.5,s*1.74],[sign*7,-.5,0],far,[0,1.5,s*2.42],hull,.77)
      quad([0,1.5,s*2.42],far,[0,1.5,0],[0,1.5,0],hull,1.4)
    }
  }
  box(0,1.37,0,14,.32,3.55,hull)
  box(0,1.6,0,14,.14,3.61,rail)
  if(!junk){
    for(let i=0;i<2;i++){
      const y=1.92+i*1.67
      box(0,y,0,13.7,.58,3.5,i?0xe1f1ea:hull)
      box(0,y+.73,0,12.8,.97,3.1,0xffbf6b)
      for(let j=-7;j<=7;j++) box(j*.93,y+.72,0,.14,1.05,3.26,0x15483f)
      box(0,y+1.31,0,14.7,.2,3.84,0xf0faff)
    }
    box(0,5.6,0,1.65,1.65,1.17,0x176449)
    box(0,6.39,0,1.8,.38,1.25,0x15202b)
    box(4.7,5.77,0,.11,2.2,.11,rail)
    box(4.7,6.91,0,.23,.23,.23,0xff694e)
    for(const s of [-1,1]) {
      box(s*5.4,5.26,0,2,.78,2.54,0xb7eaff)
      box(s*5.4,5.7,0,2.14,.12,2.63,rail)
    }
  } else {
    box(-2.6,2.1,0,6,1.2,3.39,0xffac3c)
    for(let i=0;i<=6;i++)box(-5.6+i,2.1,0,.13,1.29,3.47,0x461322)
    box(-2.6,2.78,0,6.9,.22,3.67,0x451e21)
    for(const [x,h,w] of [[-5.8,8,4],[.3,13,6],[5.7,9,4.5]]) {
      box(x,1.6+h*.5,0,.15,h+1.46,.15,0x693b23)
      box(x,2.43+h,0,.22,.22,.22,0xffc675)
      for(const sign of [-1,1]) {
        const top=[x,2.3+h,0]
        quad(top,[x+sign*2,1.66,sign*1.7],[x+sign*2+.055,1.66,sign*1.7],
          [x+.055,2.3+h,0],0x261211)
      }
      const edge=(i,side)=>{
        const v=i/7
        const t=.76+.32*Math.sin(v*Math.PI)-v**5*.19
        return [x+side*t*w*.5-v*.98,3.11+(h-1.27)*v+side*(.3-.6*v),side*.75]
      }
      for(let i=0;i<7;i++){
        const a=edge(i,-1), b=edge(i,1), c=edge(i+1,1), d=edge(i+1,-1)
        quad(a,b,c,d,0xf62820,.48+i*.095)
        for(const off of [-.09,.09]) {
          quad([a[0],a[1],a[2]+off],[b[0],b[1],b[2]+off],
            [b[0],b[1]+.08,b[2]+off],[a[0],a[1]+.08,a[2]+off],0x661317)
        }
      }
    }
  }
  return mesh()
}

export function makeHarbour(scene) {
  let seed=1457153
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const traffic=[vessel(false),vessel(true),vessel(false)]
  const locations=traffic.map(()=>new T.Vector3())
  const sea=water(random,locations)
  scene.add(hills(random),sea,...traffic)
  function update(dt,time) {
    sea.material.uniforms.clock.value=time
    traffic.forEach((ship,i)=>{
      const phase=time*[.014,.008,.017][i]+[-.44,3.07,.59][i]
      const x=313*Math.sin(phase)
      const z=[166,207,254][i]+11*Math.cos(phase)
      const heading=Math.atan2(11*Math.sin(phase),313*Math.cos(phase))
      ship.rotation.set(.036*Math.cos(time*1.2+i),heading,.023*Math.sin(time+i),'YXZ')
      ship.position.set(x,-1+.11*Math.sin(time*1.34+i),z)
      locations[i].set(x,z,Math.sign(Math.cos(phase)))
    })
  }
  update(0,0)
  return {update}
}
