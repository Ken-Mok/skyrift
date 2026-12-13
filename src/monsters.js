import * as T from 'three'

// Each bone carries one faceted mesh. The heat attribute makes molten seams
// luminous independently of the stone's response to the city lights.
const bas = 0x171420, hide = 0x322636, shell = 0x3c4057, rim = 0x6d6476, bone = 0xb89781
const lava = -1, flame = -2, sun = -3
const hot = [[0,0,0],[1.8,.018,.003],[4,.32,.013],[6,2.5,.28]]
const materials = Array.from({length:9},(_,i) => {
  const mat = new T.MeshPhongMaterial({vertexColors:true,specular:0x5d5260,shininess:32})
  mat.emissive.setRGB(i*.24,i*.078,i*.041)
  mat.onBeforeCompile = sh => {
    sh.vertexShader = 'attribute vec3 heat; varying vec3 vHeat;\n' + sh.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHeat = heat;')
    sh.fragmentShader = 'varying vec3 vHeat;\n' + sh.fragmentShader
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vHeat;')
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
    p.loft(bas,8,[0,.78,.41,.37],[0,.78,.73,.276,.276,0x995035],[0,.78,.68,.229,.229,flame])
    p.loft(flame,6,[0,.78,.69,.22],[0,.78,.8,.172],[0,.78,.848,.076,.076,sun])
    p.spike(sun,[0,.78,.831],[0,.78,.866],.106)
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
    arm.finish()
    const leg=part(hip,'thigh'+s,[s*.346,0,0])
    leg.loft(hide,7,[0,.04,0,.19],[s*.105,-.21,.165,.331],[s*.215,-.603,.332,.217])
    leg.loft(shell,6,[s*.1,-.049,.031,.213],[s*.236,-.189,.162,.29],[s*.323,-.569,.359,.091])
    leg.seam(lava,[s*.072,-.21,.425],[s*.259,-.443,.516],.037)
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
      wing.finish()
      const fan=part(wing.obj,'fan'+s,tip)
      fan.spike(rim,[0,0,0],[s*.35,.59,.12],.123)
      let old=[s*.82,-1.39,-.29]
      for(let i=0;i<4;i++){
        const next=[s*(1.34+i*.34),-1.48+i*.48,-.65]
        fan.sheet(i%2?0x7c1821:0xb12b1f,[0,0,0],old,next)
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
    if(o.isMesh) meshes.push(o)
  })
  const air=type===1, king=type===2, seed=Math.random()*6.28
  let step=seed, flash=0
  function pose({time=0,dt=0,move=0,attack=0,hit=0}={}){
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
