import * as T from 'three'

// Each bone carries one faceted mesh. The heat attribute makes molten seams
// luminous independently of the stone's response to the city lights.
const bas = 0x100d19, hide = 0x241725, shell = 0x333349, rim = 0x756f84, bone = 0xcbb299
const lava = -1, flame = -2, sun = -3
const hot = [[0,0,0],[1.95,.018,.003],[4,.28,.013],[7,2.75,.4]]

// Tileable fault lines. Bake distance to the nearest Voronoi boundary and
// local facets once so the fragment shader only has to sample two scales.
function obsidian(){
  const size=128,n=8,bytes=new Uint8Array(size*size*4)
  let seed=52251
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const rock=Array.from({length:n*n},()=>[random(),random(),random()])
  const twopi=Math.PI*2/size
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const px=x*n/size+.063*Math.sin(y*twopi*4)+.016*Math.sin((x+y)*twopi*18)
    const py=y*n/size+.067*Math.cos(x*twopi*3)+.021*Math.sin((x-y)*twopi*11)
    const bx=Math.floor(px),by=Math.floor(py)
    let nearest=20,next=20,facet=0
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
      const u=bx+dx,v=by+dy
      const [a,b,f]=rock[(u+n)%n+n*((v+n)%n)]
      const d=(u+a-px)**2+(v+b-py)**2
      if(d<nearest){next=nearest;nearest=d;facet=f}
      else if(d<next)next=d
    }
    const id=4*(y*size+x)
    bytes[id]=255*facet
    bytes[id+1]=255*random()
    bytes[id+2]=255*Math.max(0,1-4.5*(Math.sqrt(next)-Math.sqrt(nearest)))**2
    bytes[id+3]=255*Math.min(1,Math.sqrt(nearest))
  }
  const tex=new T.DataTexture(bytes,size,size)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.magFilter=T.LinearFilter
  tex.minFilter=T.LinearMipmapLinearFilter
  tex.generateMipmaps=true
  tex.needsUpdate=true
  return tex
}
const faults=obsidian(),clock={value:0}
const materials = Array.from({length:9},(_,i) => {
  const mat = new T.MeshPhongMaterial({vertexColors:true,specular:0x7e7282,shininess:46})
  mat.emissive.setRGB(i*.24,i*.078,i*.041)
  mat.onBeforeCompile = sh => {
    sh.uniforms.geology={value:faults}
    sh.uniforms.heartbeat=clock
    const shared='varying vec3 vHeat; varying vec3 crust;\n'
    sh.vertexShader = 'attribute vec3 heat;\n' + shared + sh.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHeat=heat;crust=position;')
    sh.fragmentShader = 'uniform float heartbeat; uniform sampler2D geology;\n'+shared+sh.fragmentShader
      .replace('#include <emissivemap_fragment>', `
        vec2 coord=crust.xy+crust.z*vec2(.48,.67);
        vec4 rock=texture2D(geology,coord*.71);
        vec4 grain=texture2D(geology,coord.yx*2.87);
        float web=step(.052,diffuseColor.r)*step(diffuseColor.g*3.6,diffuseColor.r);
        float scar=smoothstep(.15,.86,rock.b)*smoothstep(.16,.8,grain.r);
        float pulse=.86+.14*sin(heartbeat*4.1-crust.y*5.3);
        float micro=grain.b*.4+rock.b;
        normal=normalize(normal+vec3(grain.r-.5,grain.g-.5,rock.r-.5)*(.13+.19*micro));
        specularStrength*=.25+.73*rock.r+.54*micro;
        float fresnel=1.-clamp(dot(normal,normalize(vViewPosition)),.0,1.);
        diffuseColor.rgb*=.54+.58*rock.r+.28*grain.g-.18*rock.a;
        totalEmissiveRadiance+=vHeat*pulse
          +vec3(.055,.12,.22)*fresnel*fresnel
          +vec3(.14,.19,.26)*micro*grain.r*.24
          +vec3(.83,.035,.004)*pulse*(scar*.65+web*(.115+.54*micro));
      `)
  }
  return mat
})
const V = a => new T.Vector3(...a)
const cache = new Map()
function part(parent,name,origin=[0,0,0]){
  const positions=[], colors=[], heat=[]
  const geo=new T.BufferGeometry()
  const obj=new T.Mesh(geo,materials[0])
  obj.position.copy(V(origin))
  obj.name=name
  obj.castShadow=true
  parent.add(obj)
  const color=new T.Color()
  function tri(c,a,b,d){
    color.setHex(c<0 ? 0x480800 : c)
    for(const p of [a,b,d]){
      positions.push(p.x,p.y,p.z)
      colors.push(color.r,color.g,color.b)
      heat.push(...hot[c<0?-c:0])
    }
  }
  function sheet(c,a,b,d){
    const pts=[a,b,d].map(V)
    tri(c,...pts)
    tri(c,...pts.reverse())
  }
  // Profile points are [x,y,z,radius,optional depth radius,optional band colour].
  function loft(c,n,...points){
    let prev
    const dir=V(points.at(-1)).sub(V(points[0])).normalize()
    const u=V(Math.abs(dir.z)>.96?[0,1,0]:[0,0,1]).cross(dir).normalize()
    const v=dir.clone().cross(u)
    for(let j=0;j<points.length;j++){
      const p=points[j], center=V(p),ring=[]
      for(let i=0;i<n;i++){
        const a=(i+.5)*Math.PI*2/n
        ring.push(center.clone().addScaledVector(u,p[3]*Math.cos(a)).addScaledVector(v,(p[4]??p[3])*Math.sin(a)))
      }
      const paint=p[5]??c
      for(let i=0;i<n;i++){
        const k=(i+1)%n
        if(!prev) tri(c,center,ring[k],ring[i])
        else {
          if(points[j-1][3]) tri(paint,prev[i],prev[k],ring[i])
          if(p[3]) tri(paint,ring[i],prev[k],ring[k])
          if(j===points.length-1&&p[3]) tri(paint,center,ring[i],ring[k])
        }
      }
      prev=ring
    }
  }
  function spike(c,a,b,r){
    loft(c,5,[...a,r],[...b,0])
  }
  function seam(c,a,b,r){
    loft(c,4,[...a,r],[...b,r*.85])
  }
  function finish(){
    for(const [n,data] of [['position',positions],['color',colors],['heat',heat]]){
      geo.setAttribute(n,new T.Float32BufferAttribute(data,3))
    }
    geo.computeVertexNormals()
    return obj
  }
  return {obj,loft,spike,seam,sheet,finish}
}

// One additive pass for both eyes, with flares occluded by the brow.
const eyeMaterial=new T.ShaderMaterial({
  transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  uniforms:{heartbeat:clock},
  vertexShader:`
    varying vec2 q;
    void main(){
      q=uv*2.-1.;
      vec4 p=modelViewMatrix*vec4(position,1.);
      p.xy+=q*vec2(.35,.16)*length(modelMatrix[0].xyz);
      gl_Position=projectionMatrix*p;
    }
  `,
  fragmentShader:`
    varying vec2 q;
    uniform float heartbeat;
    void main(){
      float core=max(0.,1.-length(q));
      float flare=max(0.,1.-abs(q.x))*max(0.,1.-abs(q.y)*23.);
      vec3 rgb=(.91+.09*sin(heartbeat*7.))*(
        vec3(.81,.025,.002)*core*core+vec3(.66,.25,.045)*flare);
      gl_FragColor=vec4(rgb,1.);
      #include <colorspace_fragment>
    }
  `
})
function eyes(head){
  const geo=new T.BufferGeometry(),p=[],uv=[]
  for(const s of [-1,1])for(const corner of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
    p.push(s*.20,.021,.642)
    uv.push(...corner)
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  const glow=new T.Mesh(geo,eyeMaterial)
  glow.name='eyes'
  glow.renderOrder=2
  head.add(glow)
}

// Sparks rise out of the boss's shoulder vents, following the torso as it
// winds up. The hot core shares this pass. Fragments never write depth.
function cinders(parent){
  const geom=new T.BufferGeometry(),positions=[],corners=[],seeds=[]
  for(let i=0;i<=52;i++){
    const s=i%2?1:-1
    const seed=(i*.618034)%1
    const base=i?[s*(.56+seed*.95),1.09+.1*Math.sin(i),.53*Math.cos(i)]:[0,.79,.89]
    for(const [x,y] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
      positions.push(...base)
      corners.push(x,y)
      seeds.push(seed)
    }
  }
  geom.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geom.setAttribute('uv',new T.Float32BufferAttribute(corners,2))
  geom.setAttribute('seed',new T.Float32BufferAttribute(seeds,1))
  const mat=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    uniforms:{heartbeat:clock},
    vertexShader:`
      attribute float seed;
      uniform float heartbeat;
      varying vec2 q;
      varying float power;
      void main(){
        q=uv*2.-1.;
        vec3 origin=position;
        vec2 size;
        if(seed==0.){
          power=.68+.19*sin(heartbeat*4.1);
          size=vec2(.53);
        }else{
          float progress=fract(heartbeat*(.57+.34*seed)+seed*37.);
          float drift=sin(seed*49.+progress*5.);
          origin.y+=progress*(.82+seed*1.37);
          origin.x+=progress*(.17*drift+sign(origin.x)*.22);
          origin.z+=.13*drift;
          power=1.2*sin(3.1415926*progress);
          size=vec2(.011,.032)*(.6+seed);
        }
        vec4 p=modelViewMatrix*vec4(origin,1.);
        p.xy+=q*size*length(modelMatrix[0].xyz);
        gl_Position=projectionMatrix*p;
      }
    `,
    fragmentShader:`
      varying vec2 q;
      varying float power;
      void main(){
        float d=max(0.,1.-length(q));
        gl_FragColor=vec4(vec3(1.,.17,.024)*d*d*power,1.);
        #include <colorspace_fragment>
      }
    `
  })
  const sparks=new T.Mesh(geom,mat)
  sparks.name='cinders'
  sparks.frustumCulled=false
  sparks.renderOrder=2
  parent.add(sparks)
}

function sculpt(type){
  const air=type===1, king=type===2
  const root=new T.Group(), hip=new T.Group()
  root.add(hip)
  hip.name='hip'
  hip.position.y=1.38
  const p=part(hip,'torso')
  const w=air?.78:king?1.13:1
  p.loft(hide,9,[0,-.27,0,.32,.31],[0,.05,0,.49,.36],[0,.31,-.04,.4,.33],[0,.82,0,.85*w,.52],[0,1.12,0,.95*w,.5],[0,1.37,0,.4,.34])
  p.loft(shell,6,[0,-.29,.08,.1],[0,-.07,.1,.55,.37],[0,.12,.03,.51,.4])
  // Incandescent sternum within an open carapace
  p.loft(lava,7,[0,.08,.25,.08],[0,.79,.42,.46,.19],[0,1.13,.43,.38,.13],[0,1.2,.36,.1])
  p.loft(flame,5,[0,.46,.42,0],[0,.84,.57,.15],[0,1.16,.5,0])
  p.spike(sun,[0,.9,.69],[0,.58,.66],.062)
  if(king){
    cinders(p.obj)
    p.loft(bas,8,[0,.78,.41,.37],[0,.78,.73,.276,.276,0x995035],[0,.78,.68,.229,.229,flame])
    p.loft(flame,6,[0,.78,.69,.22],[0,.78,.8,.172],[0,.78,.848,.076,.076,sun])
    p.spike(sun,[0,.78,.831],[0,.78,.866],.106)
    for(let i=0;i<10;i++){
      const a=i*Math.PI*.2,c=Math.cos(a),d=Math.sin(a)
      const point=(r,z)=>[c*r,.78+d*r,z]
      p.loft(0x714644,5,[...point(.34,.60),.079],[...point(.27,.765),.061],[...point(.224,.80),.023,.023,flame])
    }
  }
  for(let s of [-1,1]){
    for(let j=0;j<4;j++){
      const h=.12+j*.19, a=.43+.094*j
      p.loft(shell,5,[a*w*s,h+.18,.035,.22],[(a-.08)*w*s,h+.15,.32,.18],[s*.066,h,.5+j*.04,.035])
      p.seam(lava,[s*.09,h+.065,.481+j*.04],[s*.41*w,h+.18,.395+j*.014],.023)
    }
    p.loft(shell,6,[s*.12,.8,.59,.03],[s*.52*w,1,.4,.32,.33],[s*.8*w,1.24,.14,.32,.29],[s*1.05*w,1.39,-.12,0])
    p.seam(flame,[s*.15,.93,.61],[s*.67*w,1.18,.54],.036)
    p.spike(bas,[s*.36,1,-.27],[s*.94,1.72,-.88],.3)
    if(king){
      for(let i=0;i<3;i++){
        const j=i*.158
        p.loft(0x87443a,5,[s*(.59+j),.89,.17,.274],[s*(.7+j),1.35,-.203,.189],[s*(.73+j),1.401,-.244,.164,.164,flame],[s*(.892+j*1.61),1.99-j*1.3,-.517,0])
      }
      p.loft(bas,5,[s*.12,.126,.364,.116],[s*.26,-.075,.414,.217],[s*.52,-.531,.5,0])
      p.seam(lava,[s*.24,.008,.63],[s*.387,-.234,.566],.038)
    }
    for(let i=0;i<3;i++){
      p.spike(shell,[s*.22,.4+i*.24,-.31],[s*.39,.62+i*.34,-.94],.19)
    }
  }
  // A serrated spine makes the rear silhouette readable in a fly-past.
  for(let i=0;i<5;i++){
    const y=.11+i*.247,z=-.26-i*.045
    p.loft(bas,5,[0,y,z,.145],[0,y+.165,z-.22,.124,.112,rim],
      [0,y+.21,z-.24,.102,.102,lava],[0,y+.34+i*.057,z-.43-i*.051,0])
  }
  p.finish()
  const head=part(p.obj,'head',[0,1.24,.44])
  head.loft(bas,8,[0,.05,-.33,.22],[0,.08,.14,.42,.39],[0,-.05,.43,.31,.24],[0,-.09,.62,.16,.12])
  head.loft(shell,5,[0,.25,-.19,.31],[0,.26,.21,.3],[0,.05,.53,.12],[0,-.13,.7,0])
  head.spike(flame,[0,.36,.39],[0,.033,.6],.049)
  if(air){
    head.loft(0x7e2635,5,[0,.07,.45,.15],[0,.33,.09,.206],[0,.88,-.82,0])
    head.seam(lava,[0,.22,.49],[0,.61,-.035],.05)
  }
  const jaw=part(head.obj,'jaw',[0,-.19,.22])
  jaw.loft(shell,6,[0,0,0,.24],[0,-.08,.25,.22,.11],[0,-.036,.45,.095])
  jaw.spike(lava,[0,.008,.29],[0,.045,.44],.085)
  for(let s of [-1,1]){
    head.loft(rim,5,[s*.08,.035,.56,.042],[s*.26,.158,.418,.129],[s*.54,.24,-.14,0])
    head.loft(flame,5,[s*.055,-.035,.62,0],[s*.21,.018,.545,.087],[s*.39,.148,.32,0])
    head.seam(sun,[s*.124,-.01,.598],[s*.29,.081,.481],.034)
    head.spike(shell,[s*.274,-.063,.328],[s*.558,-.15,-.14],.16)
    head.loft(bas,6,[s*.24,.21,.11,.18],[s*.43,.38,-.11,.124,.13,rim],[s*.46,.41,-.146,.124,.115,lava],[s*(king?.85:.62),king?.68:.6,-.46,0])
    if(king){
      head.loft(rim,6,[s*.33,-.08,.12,.13],[s*.64,.06,.16,.145],[s*.83,.37,.28,.099],[s*.76,.82,.55,0])
      head.seam(flame,[s*.58,.02,.285],[s*.81,.35,.35],.042)
    }
    for(let j=0;j<3;j++){
      const x=s*(.055+j*.094)
      head.spike(bone,[x,-.108,.625-j*.046],[x,-.212-j*.065,.636-j*.056],j===2?.065:.037)
      jaw.spike(rim,[x,-.048,.395-j*.054],[x,.04+j*.023,.43-j*.063],.041)
    }
  }
  for(const s of [-1,1]){
    // Inset, tapered orbitals, secondary eyes and serrated cheek blades.
    head.loft(lava,6,[s*.047,-.026,.63,.011],[s*.181,.023,.584,.062],[s*.352,.139,.437,0])
    head.loft(sun,5,[s*.091,-.013,.652,0],[s*.189,.023,.629,.044],[s*.282,.083,.543,0])
    head.spike(bas,[s*.196,.067,.662],[s*.199,-.021,.658],.016)
    head.seam(flame,[s*.29,.038,.484],[s*.391,.127,.325],.024)
    head.loft(shell,5,[s*.092,.074,.591,.027],[s*.246,.208,.462,.096],
      [s*.378,.298,.248,.088,.116,rim],[s*.58,.385,.01,0])
    head.loft(bas,5,[s*.31,-.074,.338,.11],[s*.39,-.163,.272,.106,.106,rim],
      [s*.423,-.194,.239,.082,.074,lava],[s*.505,-.408,.114,0])
    jaw.loft(0xc8aaa1,6,[s*.158,-.09,.263,.072],[s*.239,-.036,.34,.063],
      [s*.29,.082,.405,.039],[s*.315,.168,.393,0])
    if(king){
      head.loft(bas,6,[s*.117,.33,.024,.138],[s*.244,.599,-.14,.105,.105,rim],
        [s*.26,.636,-.139,.097,.092,flame],[s*.27,.73,-.133,.078],[s*.18,.98,.098,0])
    }
  }
  eyes(head.obj)
  head.finish()
  jaw.finish()
  for(const s of [-1,1]){
    const a=part(p.obj,'arm'+s,[s*.91*w,1,.02])
    if(air) a.obj.scale.set(.72,.88,.74)
    if(king) a.obj.scale.set(1.11,1.09,1.12)
    a.loft(hide,7,[0,.15,0,.23],[s*.1,-.26,0,.32],[s*.27,-.83,-.12,.23])
    a.loft(shell,7,[-s*.1,.01,.01,.35],[s*.13,.01,0,.49],[s*.42,.08,-.03,.43],[s*.61,-.12,-.09,.12])
    for(let i=0;i<3;i++){
      const d=i*.19
      a.loft(shell,5,[s*(.02+d),.22-d*.48,.075,.21],[s*(.18+d),.38-d*.51,.02,.135],[s*(.23+d),.423-d*.51,0,.12,.119,flame],[s*((king?.72:.45)+d*1.38),(king?.86:.68)-d,-.33+d,0])
      a.seam(lava,[s*(d-.12),.1-d*.6,.437],[s*(d+.056),.204-d*.43,.421],.033)
    }
    a.spike(shell,[s*.26,-.42,-.156],[s*.49,-.59,-.564],.196)
    for(let j=0;j<3;j++){
      const q=j*.134
      a.loft(bas,5,[s*.214,-q,.19,.203],[s*.46,-.084-q,.188,.163,.163,shell],
        [s*.601,-.162-q,.135,.045,.038,rim],[s*.673,-.235-q,.058,0])
      a.seam(j===1?flame:lava,[s*.316,-.12-q,.353],[s*.578,-.15-q,.189],.016)
    }
    a.finish()
    const arm=part(a.obj,'fore'+s,[s*.274,-.8,-.12])
    arm.loft(bas,7,[0,.068,-.12,.19],[s*.104,-.23,.21,.36],[s*.03,-.45,.47,.25],[0,-.6,.65,.247])
    arm.loft(shell,6,[s*.102,-.5,.54,.17],[s*.26,-.2,.19,.271],[s*(air?.85:.58),.28,-.5,0])
    arm.seam(flame,[s*.264,-.365,.536],[s*.474,-.064,.177],.035)
    if(king){
      for(let j=0;j<3;j++){
        const y=-.501+j*.138, z=.476-j*.144
        arm.loft(0x804437,6,[0,y,z,.314],[s*.375,y,z,.17],[s*.438,y+.026,z-.031,.163,.163,flame],[s*(.608+j*.184),y+.2,z-.301,0])
        arm.seam(lava,[s*.223,y+.041,z+.25],[s*.41,y+.058,z+.147],.037)
      }
    }
    for(let i=-1;i<=1;i++){
      const x=i*.152
      arm.loft(i?rim:bone,5,[x,-.57,.61,.113],[x*1.18,-.69,.834,.091],[x*1.33,-.852,.94,.055],[x*1.24,-1.03,.89,0])
    }
    arm.spike(rim,[-s*.153,-.53,.6],[-s*.378,-.839,.739],.127)
    for(let j=0;j<3;j++){
      const z=.21+j*.146, y=-.116-j*.123
      arm.loft(shell,5,[0,y,z,.23],[s*.117,y+.178,z+.134,.128,.181,rim],
        [s*.195,y+.22,z+.183,.112,.13,lava],[s*.32,y+.253,z+.245,0])
    }
    arm.finish()
    const leg=part(hip,'thigh'+s,[s*.346,0,0])
    leg.loft(hide,7,[0,.04,0,.19],[s*.105,-.21,.165,.331],[s*.215,-.603,.332,.217])
    leg.loft(shell,6,[s*.1,-.049,.031,.213],[s*.236,-.189,.162,.29],[s*.323,-.569,.359,.091])
    leg.seam(lava,[s*.072,-.21,.425],[s*.259,-.443,.516],.037)
    leg.loft(bas,5,[s*.28,-.132,.107,.208],[s*.41,-.296,.113,.136,.136,rim],
      [s*.448,-.346,.113,.105,.103,lava],[s*.514,-.559,.103,0])
    leg.finish()
    const shin=part(leg.obj,'shin'+s,[s*.215,-.603,.332])
    shin.loft(shell,6,[0,.092,.265,.09],[0,0,.085,.243],[s*.043,-.194,-.184,.24],[0,-.51,-.376,.139],[0,-.61,-.389,.158])
    shin.spike(rim,[s*.095,0,0],[s*.268,.203,.319],.165)
    shin.seam(flame,[0,.02,.272],[0,-.347,-.121],.034)
    shin.finish()
    const foot=part(shin.obj,'foot'+s,[0,-.61,-.389])
    foot.loft(bas,6,[0,0,-.156,.096],[0,-.011,.059,.218,.169],[0,-.06,.28,.253,.101])
    for(let i=-1;i<=1;i++) foot.spike(rim,[i*.136,-.056,.22],[i*.251,-.152,.57-.057*Math.abs(i)],.121)
    foot.finish()
    if(air){
      const wing=part(p.obj,'wing'+s,[s*.47,1,-.22])
      const tip=[s*1.24,.92,-.19]
      wing.seam(shell,[0,0,0],tip,.163)
      wing.seam(flame,[0,0,.14],[s*1.24,.92,-.09],.046)
      const web=[tip,[s*2.06,-.47,-.48],[s*.69,-.88,-.54],[0,-.7,-.17],[0,0,0]]
      for(let j=1;j<4;j++) wing.sheet(j%2?0x64202e:0x90251b,web[0],web[j],web[j+1])
      wing.spike(bas,tip,[s*.69,-.99,-.54],.074)
      wing.loft(shell,5,[s*.72,.52,-.13,.19],[s*1.18,.923,-.207,.147,.147,rim],
        [s*1.24,.968,-.211,.127,.127,flame],[s*1.62,1.35,-.48,0])
      for(let i=0;i<4;i++){
        const x=.35*i
        wing.spike(shell,tip,[s*(x+.36),-.87+.24*x,-.476],.056)
        wing.seam(lava,[s*1.24,.92,-.131],[s*(x+.36),-.828+.24*x,-.416],.019)
      }
      wing.finish()
      const fan=part(wing.obj,'fan'+s,tip)
      fan.spike(rim,[0,0,0],[s*.35,.59,.12],.123)
      let old=[s*.82,-1.39,-.29]
      for(let i=0;i<4;i++){
        const next=[s*(1.34+i*.34),-1.48+i*.48,-.65]
        // Segmented, scalloped membrane between rigid finger bones.
        const curve=(u,v)=>{
          const arch=4*u*(1-u)
          const r=v*(1-.17*arch)
          return [(old[0]*(1-u)+next[0]*u)*r,(old[1]*(1-u)+next[1]*u)*r,
            (old[2]*(1-u)+next[2]*u)*r-arch*v*(1-v)*.51]
        }
        for(let j=0;j<4;j++){
          const q=j*.25,b=q+.25
          for(let k=1;k<=3;k++){
            const y=k/3,h=(k-1)/3,c=k===3?0x55111d:j%2?0x951628:0x861922
            fan.sheet(c,curve(q,h),curve(q,y),curve(b,y))
            if(k>1) fan.sheet(c,curve(q,h),curve(b,y),curve(b,h))
          }
          if(j){
            const v=.29+j*.17,a=curve(0,.1+j*.115),m=curve(q,v),end=curve(q+.12,v+.153)
            fan.spike(lava,a,m,.022)
            fan.spike(lava,m,end,.012)
          }
        }
        fan.spike(shell,[0,0,0],[next[0]*1.132,next[1]*1.14,next[2]],.108)
        fan.spike(lava,[0,0,.055],[next[0]*.92,next[1]*.94,next[2]+.041],.045)
        old=next
      }
      fan.finish()
    }
  }
  root.scale.setScalar(air?.72:king?1.98:1)
  return root
}

const smooth=(t,a,b)=>T.MathUtils.smoothstep(t,a,b)
const {sin,cos,acos,atan2,hypot}=Math
const upper=hypot(.603,.332),lower=hypot(.61,.389)

export function makeMonster(type=0){
  if(!cache.has(type)) cache.set(type,sculpt(type))
  const root=cache.get(type).clone()
  const joints={}, meshes=[]
  root.traverse(o=>{
    joints[o.name]=o
    if(o.isMesh&&o.material===materials[0]) meshes.push(o)
  })
  const air=type===1, king=type===2, seed=Math.random()*6.28
  let step=seed, flash=0
  function pose({time=0,dt=0,move=0,attack=0,hit=0}={}){
    clock.value=time
    const t=time+seed
    const wind=smooth(attack,0,.38)-smooth(attack,.38,.59)
    const swing=smooth(attack,.39,.6)-smooth(attack,.65,1)
    const beat=sin(t*6)
    const run=move*(1-wind-swing)
    step+=dt*run*(king?6.9:10.6)
    const breath=sin(t*3.2)*.034
    const bob=air?.071*beat:.049*run*cos(step*2)
    const {hip,torso,head,jaw}=joints
    hip.position.y=1.38+bob-swing*.175+wind*.081
    torso.rotation.x=breath+.117*run+hit*-.21-.33*wind+.453*swing
    torso.rotation.y=run*.145*sin(step)+.222*(wind-swing)
    head.rotation.x=.055*cos(2.44*t)-torso.rotation.x*.8+hit*-.14
    head.rotation.y=.081*sin(t*1.93)-torso.rotation.y*.53
    jaw.rotation.x=.123+breath+.44*wind+.32*swing+.17*hit
    for(const s of [-1,1]){
      const stride=sin(step)*s*run
      const arm=joints['arm'+s], fore=joints['fore'+s]
      arm.rotation.x=stride*.55+breath+hit*.26-wind*2.18-swing*1.84
      arm.rotation.z=s*(.063+breath+.6*wind-.192*swing+(air?.38:0))
      fore.rotation.x=-.05+breath-.21*run+.82*wind+.739*swing
      fore.rotation.y=s*(.15*stride-.1*swing)
      const thigh=joints['thigh'+s],shin=joints['shin'+s],foot=joints['foot'+s]
      if(air){
        thigh.rotation.x=.407+sin(t*3.5+s)*.135
        shin.rotation.x=.26+.169*beat
        foot.rotation.x=.234
        joints['wing'+s].rotation.z=s*(beat*.56-.18+.45*wind)
        joints['fan'+s].rotation.z=s*(sin(t*6-.85)*.33+.17*swing)
      }else{
        // Solve each leg to the floor through the squat and recovery.
        const y=hip.position.y-.167-Math.max(0,cos(step)*s)*.23*run
        const z=-.057+.518*stride
        const r=Math.min(upper+lower,hypot(y,z))
        const inward=acos((upper*upper+r*r-lower*lower)/(2*r*upper))
        const outward=acos((lower*lower+r*r-upper*upper)/(2*r*lower))
        thigh.rotation.x=atan2(.332,.603)-atan2(z,y)-inward
        shin.rotation.x=atan2(-.389,.61)-atan2(z,y)+outward-thigh.rotation.x
        foot.rotation.x=-(thigh.rotation.x+shin.rotation.x)
      }
    }
    const h=Math.min(8,Math.max(0,Math.round(hit*8)))
    if(h!==flash){
      for(const mesh of meshes) mesh.material=materials[h]
      flash=h
    }
  }
  pose()
  return {root,pose}
}
