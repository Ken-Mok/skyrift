import * as T from 'three'
import {mobileGPU} from './device'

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
      boats:{value:boats}, mirror:{value:null}, hasMirror:{value:false},
      textureMatrix:{value:new T.Matrix4()},
    },
    vertexShader:`
      uniform mat4 textureMatrix;
      varying vec4 projected;
      varying vec3 world;
      void main() {
        world=(modelMatrix*vec4(position,1.)).xyz;
        projected=textureMatrix*vec4(world,1.);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }
    `,
    fragmentShader:`
      uniform sampler2D slopes, skyline, mirror;
      varying vec4 projected;
      uniform bool hasMirror;
      uniform vec4 boats[3];
      uniform float clock;
      varying vec3 world;
      void main() {
        vec2 p=world.xz;
        vec3 view=normalize(world-cameraPosition);
        float dist=distance(world,cameraPosition);
        // Long wind-driven swells, wind ripples and countercurrents.
        vec3 c=texture2D(slopes,p*vec2(.0047,.012)+clock*vec2(-.004,.009)).rgb-.5;
        vec3 a=texture2D(slopes,p*vec2(.024,.058)+clock*vec2(.016,.017)+.012*c.rg).rgb-.5;
        vec3 b=texture2D(slopes,p*vec2(.106,.211)-clock*vec2(.024,.047)+.012*a.rg).rgb-.5;
        float gradient=clamp(1.04+.9*c.b+.56*c.r,.48,1.52);
        vec2 slope=(c.rg*.47+(a.rg+.7*b.rg)*gradient)*vec2(.153,.238);
        vec3 ray=reflect(view,normalize(vec3(slope.x,1.,slope.y)));
        float fresnel=pow(1.-abs(view.y),4.);
        float crest=clamp(.31+1.2*(ray.y+view.y)+c.b,.0,1.);
        vec3 deep=vec3(.0009,.007,.018)+vec3(.002,.024,.045)*crest;
        vec3 atmosphere=mix(vec3(.008,.036,.087),vec3(.075,.13,.245),fresnel);
        float side=max(dot(ray.xz,vec2(-.61,.792)),.0);
        float haze=pow(side,6.);
        atmosphere+=vec3(.252,.069,.023)*haze;
        atmosphere+=vec3(.04,.032,.05)*max(.0,1.-abs(ray.y-.21)*5.);
        float ripples=clamp(.73+.31*(a.y+b.x)+.53*c.b+.35*c.r,.21,1.25);
        vec3 image=atmosphere*ripples;
        float reflected=0.;
        // The mirrored frame may only cover part of the sea. Fade to the
        // analytic sky at its edges so clipped pixels never form smears.
        if(hasMirror && projected.w>.001){
          vec2 uv=projected.xy/projected.w;
          vec2 warp=slope*vec2(.13,.45)*(.38+.62*fresnel);
          uv+=warp;
          vec2 border=min(uv,1.-uv);
          reflected=smoothstep(.0,.065,min(border.x,border.y));
          vec3 buildings=texture2D(mirror,uv).rgb;
          image=mix(image,buildings*(.79+crest*.27),reflected);
        }
        vec3 sea=deep+image*(.19+.63*fresnel);
        // Cool moon path with a narrow white core and rose twilight to the west.
        vec3 moon=normalize(vec3(.703,.661,-.259));
        float gloss=clamp(dot(ray,moon),.0,1.);
        float sun=clamp(dot(ray,normalize(vec3(-.61,.225,.792))),.0,1.);
        sea+=vec3(.53,.83,1.)*(pow(gloss,520.)*2.8+pow(gloss,34.)*.28);
        sea+=vec3(1.,.32,.11)*(pow(sun,360.)*.76+pow(sun,54.)*.20);
        sea+=vec3(1.,.17,.036)*.29*pow(max(0.,dot(ray,normalize(vec3(0.,.38,-1.)))),95.);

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
        // Lens halos stretched along the light path on choppy wave faces.
        float path=max(0.,1.-reach*.005);
        float sparkle=clamp(.58+1.15*a.y+.73*b.y+.35*c.b,.09,1.37);
        vec3 lights=neon*visible*(.19+.54*fresnel)*sparkle;
        sea+=lights*(1.-.61*reflected);
        sea+=neon*visible*path*path*(.12-.07*reflected);
        sea*=clamp(.82+.22*ripples+.19*c.y,.56,1.08);
        // A dark band touches the seawall. Glints of foam move with the
        // swell and break against the granite apron outside the convention centre.
        vec2 tst=max(abs(p)-vec2(216.,132.),0.);
        vec2 wan=max(abs(p-vec2(0.,500.))-vec2(216.,132.),0.);
        vec2 pier=max(abs(p-vec2(70.,326.))-vec2(70.,42.),0.);
        float quay=sqrt(min(min(dot(tst,tst),dot(wan,wan)),dot(pier,pier)));
        sea*=.37+.63*smoothstep(.1,3.7,quay);
        float spume=1.-smoothstep(.07,.97,quay+.56*c.r+.53*a.g);
        sea+=vec3(.26,.52,.67)*spume*max(0.,.25+a.r+.3*b.g);
        // Scattered points from the hillside roads and shoreline villages.
        float coast=clamp((abs(p.x)-205.)*.005,.0,1.);
        float edge=ray.x+ray.z*.42;
        float along=sin(edge*53.+.03*p.x);
        float rural=smoothstep(.71,1.,along)*smoothstep(.62,1.,cos(edge*97.+.39*a.x));
        sea+=vec3(1.,.52,.19)*rural*coast*max(.0,.12-abs(ray.y-.034))*sparkle;

        // Short broken wakes and hull shadows follow each vessel.
        for(int i=0;i<3;i++){
          vec2 delta=p-boats[i].xy;
          vec2 front=boats[i].zw;
          vec2 local=vec2(dot(delta,front),dot(delta,vec2(-front.y,front.x)));
          if(abs(local.y)>24. || local.x>15. || local.x< -69.)continue;
          float tail=clamp((-local.x+7.)/72.,0.,1.);
          float foam=clamp(.43+.72*a.x+.47*b.b+.36*b.r+c.y,.0,1.);
          float r=abs(local.y)-tail*19.-1.+1.55*b.y+1.13*a.y+.86*c.x;
          float bow=(1.-smoothstep(.1,2.4,abs(r)))*(1.-tail);
          float second=(1.-smoothstep(.1,1.5,abs(r+3.8)))*(1.-tail)*.49;
          float churn=(1.-smoothstep(.0,4.8,abs(local.y)+a.x))*smoothstep(7.,15.,-local.x)*(1.-tail);
          float wake=(bow+second+churn)*smoothstep(-11.,-4.,-local.x);
          float shadow=length(local*vec2(.083,.29));
          sea*=mix(.08,1.,smoothstep(.61,1.58,shadow));
          sea+=vec3(.46,.73,.88)*wake*foam*abs(front.x);
          sea+=vec3(1.,.42,.1)*max(0.,1.-shadow*.54)*max(.0,b.y);
          // Warm cabin lights reflected on nearby water.
          float range=dot(delta,view.xz);
          float beam=abs(dot(delta,vec2(view.z,-view.x))+.76*b.x);
          sea+=vec3(1.,.39,.074)*sparkle*max(0.,1.-abs(range+6.)*.075)*
            (1.-smoothstep(1.,5.,beam))*max(.0,a.y);
        }
        float fog=1.-exp(-dist*dist*.00153*.00153);
        gl_FragColor=vec4(mix(sea,vec3(.05127,.08866,.18447),fog),1.);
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

// Batch deck fittings, the hull and the rigging into one draw per moving vessel.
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

function hills(random,detail) {
  // Keep the playable shoreline open, with ridges tucked behind the city.
  const root=new T.Group()
  const terrain=new T.BufferGeometry()
  const positions=[],indices=[],tints=[],lamps=[],lampColors=[]
  const clamp=v=>Math.min(1,Math.max(0,v))
  const fade=x=>x*x*(3-2*x)
  const grid=Float32Array.from({length:256*256},()=>random()-.5)
  function noise(u,v) {
    const x=Math.floor(u),y=Math.floor(v),s=fade(u-x),t=fade(v-y)
    const x1=(x+1)&255,y1=((y+1)&255)*256,x0=x&255,y0=(y&255)*256
    const a=grid[x0+y0]*(1-s)+grid[x1+y0]*s
    const b=grid[x0+y1]*(1-s)+grid[x1+y1]*s
    return a*(1-t)+b*t
  }

  const extent=mobileGPU?83:123
  for(const [x,z,dx,dz] of [[-280,818,1,0],[-280,-318,-1,0],[485,240,0,-1],[-1115,320,0,1]]) {
    const phase=random()*38
    for(let layer=0;layer<2;layer++) {
      const rows=mobileGPU?8:11
      for(let i=0;i<=extent*2;i++) {
        const k=(i-extent)*1350/extent
        const coast=66+noise(k*.004,phase)*119+noise(k*.012,phase+2)*34
        const ridge=151+noise(k*.005,phase+layer)*95
        for(let j=0;j<=rows;j++) {
          const v=j/rows
          const offset=k+random()*7
          const dist=coast+layer*196+(ridge+119)*v+random()*9
          const u=offset+phase*103
          const warp=noise(u*.0048,dist*.006)*83
          const t=dist+warp
          const wide=noise((u+warp)*.0048,t*.0056)
          const cracks=1.-2.*Math.abs(noise(u*.014,t*.008))
          const crags=noise(u*.034,t*.026)*19+noise(u*.08,t*.064)*9
          const rel=clamp((dist-coast-layer*196)/ridge)
          const fall=1-fade(clamp((v-.64)*2.78))
          const h=91+layer*77+wide*126+(cracks-.67)*53+crags
          const peak=clamp(rel**.79)*fall
          const y=(h*peak-8)+(j>0?random()*4:0)
          const xx=x+dx*offset-dz*dist, zz=z+dz*offset+dx*dist
          const id=positions.length/3
          positions.push(xx,y,zz)
          const steep=clamp(.54+wide*.43+cracks*.15+crags*.026)
          tints.push(steep,layer,noise(u*.017,dist*.02))
          if(i>0&&j>0)indices.push(id-rows-2,id-1,id,id-rows-2,id,id-rows-1)
          // Group pin lights along winding hillside roads, with occasional
          // strings of apartment windows in the lower mountain villages.
          if(!layer && j>0 && j<rows*.55 && y>3 && y<75 && i>0) {
            const density=noise(u*.009,phase+3)
            const count=density>.15 ? 6 : density>-.11 ? 2 : 0
            const prev=3*(id-rows-1)
            for(let n=0;n<count;n++){
              const t=random(),cool=random()>.79
              const xx1=positions[prev]*(1-t)+xx*t
              const zz1=positions[prev+2]*(1-t)+zz*t
              const yy1=positions[prev+1]*(1-t)+y*t+1+random()*2
              const floors=count===6 && random()<.29 ? 2+Math.floor(random()*5) : 1
              const power=.09+.6*random()
              for(let f=0;f<floors;f++){
                lamps.push(xx1+dz*1.2,yy1+f*2.36,zz1-dx*1.2)
                lampColors.push(...(cool?[power*.33,power*.72,power]:[power,power*.38,power*.11]))
              }
            }
          }
        }
      }
    }
  }

  terrain.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  terrain.setAttribute('shade',new T.Float32BufferAttribute(tints,3))
  terrain.setIndex(indices)
  terrain.computeVertexNormals()
  const material=new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{detail:{value:detail}},
    vertexShader:`
      attribute vec3 shade;
      varying vec3 coords,slope,pigment;
      void main(){
        coords=position;
        slope=normal;
        pigment=shade;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      uniform sampler2D detail;
      varying vec3 coords,slope,pigment;
      void main(){
        vec3 n=normalize(slope);
        if(n.y<0.)n=-n;
        vec3 sight=coords-cameraPosition;
        float range=length(sight);
        float sunset=pow(max(0.,dot(normalize(sight),normalize(vec3(-.61,.16,.79)))),7.);
        vec2 st=coords.xz+coords.y*vec2(.213,-.315);
        vec3 rock=texture2D(detail,st*vec2(.009,.006)).rgb-.5;
        vec3 trees=texture2D(detail,st*.031).rgb-.5;
        float rough=rock.g*.32+trees.r*.27+rock.b*.49+trees.g*.11;
        float ridge=clamp(1.-n.y+rough*.37,.0,1.);
        float lit=clamp(dot(n,vec3(.71,.44,-.54))+.33*rough,.0,1.);
        vec3 tint=mix(vec3(.002,.008,.015),vec3(.015,.037,.072),pigment.r*lit);
        tint+=vec3(.037,.06,.098)*ridge*lit*(.82+rough);
        tint*=max(.3,.8+rough+.41*pigment.b);
        float haze=1.-exp(-range*range*.00000127);
        float base=exp(-max(.0,coords.y)*.028);
        float mist=.09*base+.05*pigment.g;
        vec3 horizon=vec3(.048,.084,.167)+vec3(.096,.03,.017)*sunset;
        vec3 col=mix(tint,horizon,min(.99,haze+mist));
        col+=vec3(.045,.023,.016)*sunset*base;
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  })
  const villages=new T.BufferGeometry()
  villages.setAttribute('position',new T.Float32BufferAttribute(lamps,3))
  villages.setAttribute('color',new T.Float32BufferAttribute(lampColors,3))
  // Fade distant lights independently. Additive sprites would otherwise
  // accumulate the colour of the fog over the mountain silhouettes.
  const lights=new T.ShaderMaterial({
    vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`
      varying vec4 light;
      void main(){
        vec4 pos=modelViewMatrix*vec4(position,1.);
        float fade=1.-smoothstep(220.,990.,-pos.z);
        light=vec4(color,.48*fade);
        gl_PointSize=clamp(495./max(1.,-pos.z),1.,2.8);
        gl_Position=projectionMatrix*pos;
      }
    `,
    fragmentShader:`
      varying vec4 light;
      void main(){
        gl_FragColor=light;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  })
  root.add(new T.Mesh(terrain,material),new T.Points(villages,lights))
  return root
}

function vessel(junk) {
  const {tri,box,quad,mesh}=model()
  const hull=junk?0x3a161c:0x0c473d
  const rail=junk?0xd59951:0xcde4dc
  const rim=junk?0x180f1a:0x10222a
  function cable(a,b,w=.045,col=rim) {
    const s=new T.Vector3(...a),t=new T.Vector3(...b)
    const d=t.clone().sub(s)
    const v=new T.Vector3(-d.y,d.x,0).normalize().multiplyScalar(w*.5)
    const u=d.clone().cross(v).normalize().multiplyScalar(w*.5)
    for(const offset of [v,u]) {
      quad(s.clone().sub(offset).toArray(),t.clone().sub(offset).toArray(),
        t.clone().add(offset).toArray(),s.clone().add(offset).toArray(),col)
    }
  }
  // Curved strakes narrow into the bow. Rub rails and brass trim run the
  // length of the hull and rise with the stern of the traditional junk.
  const hullPoint=(u,v,side)=>{
    const flare=Math.abs(u)**4
    const wide=(1-.97*flare)*2.33+.04
    const raise=flare*(junk?(u<0?1.36:.76):.38)
    return [u*(8.86+1.12*v),-.55+(2.15+raise)*v,side*wide*(.75+.25*v)]
  }
  for(const side of [-1,1]){
    for(let j=0;j<20;j++){
      const left=j*.1-1,right=left+.1
      const rows=[0,.24,.33,.6,.65,.87,.94,1]
      for(let r=0;r<rows.length-1;r++){
        const a=rows[r],b=rows[r+1]
        const color=[rim,0x822e21,hull,rim,hull,rim,rail][r]
        quad(hullPoint(left,a,side),hullPoint(right,a,side),hullPoint(right,b,side),
          hullPoint(left,b,side),color,.77+.22*left)
      }
      const a=hullPoint(left,1,side),b=hullPoint(right,1,side)
      quad(a,b,[b[0],b[1],0],[a[0],a[1],0],junk?0x71452e:0x314945)
      const post=p=>[p[0],p[1]+.54,p[2]]
      cable(a,post(a),.055,rail)
      cable(post(a),post(b),.064,junk?0xa85631:0xd4f0ff)
      if(j%2===0)box(...post(a),.13,.13,.13,0xffdf84)
      if(j>2&&j<18&&j%2===0) {
        const led=hullPoint(left,.75,side)
        box(led[0],led[1],led[2],.31,.15,.09,0xffac51)
      }
    }
  }
  if(!junk){
    for(let i=0;i<2;i++){
      const y=1.92+i*1.67
      box(0,y,0,13.7,.58,3.5,i?0xe1f1ea:hull)
      box(0,y+.73,0,12.8,.97,3.1,0xffbf6b)
      for(let j=-7;j<=7;j++) {
        box(j*.93,y+.72,0,.14,1.05,3.26,0x15483f)
        if((j+i)%3===0)box(j*.93+.32,y+.85,0,.53,.56,3.12,0x6d5a42)
      }
      box(0,y+1.31,0,14.7,.2,3.84,0xf0faff)
      box(0,y+1.13,0,14.26,.17,3.53,0x11534c)
      box(0,y+.72,0,13.65,.058,3.42,0x433730)
    }
    box(0,5.6,0,1.65,1.65,1.17,0x176449)
    box(0,6.39,0,1.8,.38,1.25,0x15202b)
    box(4.7,5.77,0,.11,2.2,.11,rail)
    box(4.7,6.91,0,.23,.23,.23,0xff694e)
    for(const s of [-1,1]) {
      box(s*5.4,5.26,0,2,.78,2.54,0xb7eaff)
      box(s*5.4,5.7,0,2.14,.12,2.63,rail)
      box(0,5.53,s*.61,.66,.54,.08,0xffeeee)
      for(let i=-2;i<=2;i++){
        box(i*2.62,1.8,s*2.24,.45,.77,.26,0x0c1521)
      }
    }
  } else {
    box(-2.6,2.2,0,6,1.14,3.19,0xffb041)
    for(let i=0;i<=12;i++)box(-5.6+i*.5,2.18,0,.086,1.29,3.28,0x461322)
    box(-2.6,2.42,0,6.1,.084,3.25,0x551c17)
    box(-2.6,2.78,0,6.9,.22,3.67,0x451e21)
    box(-2.6,2.89,0,6.55,.078,3.34,rail)
    for(let j=-1;j<=1;j+=2) {
      cable([-7,10,j*.1],[-9.15,2.63,j*.59])
      cable([5.14,11.1,j*.1],[9.28,2.35,j*.58])
      for(let i=0;i<4;i++) {
        box(-5.23+i*1.6,2.45,j*1.84,.21,.38,.22,0xff4a19)
        box(-5.23+i*1.6,2.43,j*1.84,.24,.14,.24,0xffbb51)
      }
    }
    for(const [x,h,w] of [[-5.94,8,4],[.3,13,6],[5.7,9,4.5]]) {
      box(x,1.6+h*.5,0,.15,h+1.46,.15,0x693b23)
      box(x,2.43+h,0,.22,.22,.22,0xffc675)
      const peak=[x,2.31+h,0]
      tri(peak,[x-.9,2.12+h,0],[x,1.91+h,0],0xf16227)
      for(const sign of [-1,1]){
        cable(peak,[x+sign*1.65,1.75,sign*1.85])
        cable(peak,[x+sign*1.28,1.75,-sign*1.86],.028)
      }
      // Each batten stretches a curved panel. Dark seams at the edges,
      // orange highlights where the cabin light reaches the lower canvas.
      const sail=(v,u)=>{
        const t=.76+.32*Math.sin(v*Math.PI)-v**5*.19
        return [x+u*t*w*.5-v*.98,3.18+(h-1.27)*v+u*(.4-.82*v),
          u*.75+(1-u*u)*(.94+.16*Math.sin(v*Math.PI))]
      }
      const columns=mobileGPU?5:11
      for(let i=0;i<8;i++){
        const v=i/8
        for(let j=0;j<columns;j++){
          const l=2*j/columns-1,r=2*(j+1)/columns-1
          const a=sail(v,l),b=sail(v,r),c=sail(v+.125,r),d=sail(v+.125,l)
          const light=.26+.66*(1-Math.abs(l+.14))+.14*Math.sin(l*8+i*.3)
          quad(a,b,c,d,i<2?0xff4517:0xfc1912,light*(1.01-.38*v))
          cable(a,b,.079,0x49101a)
          if(i===7)cable(c,d,.094,0x29121d)
          if(j===0)cable(a,d,.084,0x29121d)
          if(j===columns-1)cable(b,c,.084,0x29121d)
        }
      }
    }
    cable([-5.94,10.3,0],[.3,15.34,0])
    cable([.3,15.34,0],[5.7,11.3,0])
  }
  return mesh()
}

export function makeHarbour(scene) {
  let seed=1457153
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const traffic=[vessel(false),vessel(true),vessel(false)]
  const locations=traffic.map(()=>new T.Vector4())
  const sea=water(random,locations)
  scene.add(hills(random,sea.material.uniforms.slopes.value),sea,...traffic)
  function update(dt,time) {
    sea.material.uniforms.clock.value=time
    traffic.forEach((ship,i)=>{
      const phase=time*[.014,.008,.017][i]+[-.44,3.07,.59][i]
      const x=313*Math.sin(phase)
      const z=[166,207,254][i]+11*Math.cos(phase)
      const heading=Math.atan2(11*Math.sin(phase),313*Math.cos(phase))
      ship.rotation.set(.036*Math.cos(time*1.2+i),heading,.023*Math.sin(time+i),'YXZ')
      ship.position.set(x,-1+.11*Math.sin(time*1.34+i),z)
      locations[i].set(x,z,Math.cos(heading),-Math.sin(heading))
    })
  }
  update(0,0)
  function setReflection(texture,matrix) {
    const u=sea.material.uniforms
    u.hasMirror.value=Boolean(texture && matrix)
    u.mirror.value=texture || null
    if(matrix) u.textureMatrix.value.copy(matrix)
  }
  return {update,sea,setReflection}
}
