import * as T from 'three'

const {PI, sin, cos, exp} = Math
const palettes = [
  // Main plating, insets, polished edges, enamel, engine lights
  [0x475a71, 0x1c293a, 0xb6c6d2, 0xff5909, 0x02caff],
  [0xe2edff, 0x203991, 0x7892ff, 0x294aff, 0xac72ff],
  [0x505055, 0x252631, 0xad9986, 0xff7114, 0xff7706]
]

function joint(parent,x=0,y=0,z=0) {
  const part = new T.Group()
  parent.add(part)
  part.position.set(x,y,z)
  return part
}

// Build indexed-by-joint rigid plates. Each draw range ends with the
// breakaway panels, so losing the shell costs no additional draw calls.
function construct(parent, id, material) {
  const [main, inset, steel, paint, glow] = palettes[id]
  const swift = id===1, heavy = id===2, dark = 0x101622, rubber = 0x080e18
  const width = heavy?1.14:swift?.92:1
  const pelvis = joint(parent,0,1.12)
  const torso = joint(pelvis,0,.09)
  const head = joint(torso,0,.751,-.053)
  const limbs = []
  const batches = new Map()
  const jetNodes = []
  let detachable = false

  // Sections describe [height, width, depth, forward offset, lateral offset].
  function loft(node, color, x,y,z, sections, rotation=[], sides=0) {
    if (!batches.has(node)) batches.set(node,[[],[]])
    const output = batches.get(node)[+detachable]
    const matrix = new T.Matrix4().makeRotationFromEuler(new T.Euler(...rotation))
    matrix.setPosition(x,y,z)
    const rings = sections.map(([h,w,d,f=0,r=0])=>{
      const shape = sides? Array.from({length:sides},(_,i)=>[cos(i*2*PI/sides),sin(i*2*PI/sides)]):
        [[-.58,-1],[.58,-1],[1,-.54],[1,.54],[.58,1],[-.58,1],[-1,.54],[-1,-.54]]
      return shape.map(([a,b])=>new T.Vector3(r+a*w/2,h,f+b*d/2).applyMatrix4(matrix))
    })
    const rgb = new T.Color(color)
    const emissive = color===glow ? 1.8 : color===0xffffff ? 3.1 : 0
    function tri(a,b,c,shade) {
      for(const p of [a,b,c]) output.push(p.x,p.y,p.z,rgb.r*shade,rgb.g*shade,rgb.b*shade,emissive)
    }
    const n = rings[0].length
    for(let k=1;k<rings.length;k++) {
      const a=rings[k-1], b=rings[k]
      const bevel = sections[k][0]-sections[k-1][0] < .032 && !emissive
      for(let i=0;i<n;i++) {
        const j=(i+1)%n
        const tint = bevel ? (k===1?.62:1.46) : 1
        tri(a[i],b[i],b[j],tint)
        tri(a[i],b[j],a[j],tint)
      }
    }
    const a=rings[0], b=rings[rings.length-1]
    for(let i=1;i<n-1;i++) {
      tri(a[0],a[i],a[i+1],.65)
      tri(b[0],b[i+1],b[i],1)
    }
  }
  function panel(node,c,x,y,z,w,h,d,rx=0,ry=0,rz=0) {
    const b=Math.min(.024,w*.14,h*.22,d*.16)
    loft(node,c,x,y,z,[
      [-h/2,w-b,d-b],[-h/2+b,w,d],[h/2-b,w,d],[h/2,w-b,d-b]
    ],[rx,ry,rz])
  }
  function disk(node,c,x,y,z,w,h,rx=PI/2,rz=0) {
    loft(node,c,x,y,z,[[-h/2,w,w],[h/2,w,w]],[rx,0,rz],14)
  }

  panel(pelvis,inset,0,.01,0,.51,.21,.335)
  panel(pelvis,main,0,.094,0,.565,.12,.355)
  panel(pelvis,steel,0,.09,-.18,.175,.088,.06)
  panel(pelvis,paint,0,.087,.18,.25,.048,.024)
  loft(torso,dark,0,0,0,[[-.045,.37,.28],[.21,.46,.31],[.49,.68,.375],[.68,.56,.34],[.725,.31,.27]])
  for(let i=0;i<4;i++){
    panel(torso,i===3?main:inset,0,.074+i*.087,-.137,.32+i*.046,.117,.106,-.21)
    for(const s of [-1,1]) {
      panel(torso,i===2?main:inset,s*(.143+i*.023),.085+i*.085,-.144,.134,.054,.101,-.12,s*.31,s*.43)
      panel(torso,i===1?steel:inset,s*(.144+i*.023),.097+i*.082,.116,.128,.049,.069,.15,-s*.21,-s*.43)
    }
    panel(torso,main,0,.085+i*.079,.148,.16,.071,.079,.2)
    panel(torso,i===2?glow:steel,0,.094+i*.079,.191,.08,.022,.009)
  }
  disk(torso,rubber,0,.74,0,.25,.18,0)
  disk(torso,steel,0,.747,0,.285,.03,0)
  panel(torso,inset,0,.52,-.17,.38,.322,.14)
  panel(torso,main,0,.538,.182,.305,.298,.085)
  panel(torso,steel,0,.573,.227,.077,.197,.035)
  for(let i=0;i<4;i++) panel(torso,i===0?glow:dark,0,.642-i*.043,.248,.096,.021,.025)
  // Collar and sternum.
  for(const s of [-1,1]) {
    panel(torso,steel,s*.206,.68,-.13,.294,.073,.112,0,s*.27,-s*.24)
    panel(torso,main,s*.214,.517,-.165,.355,.248,.19,.15,s*.29,s*.21)
    panel(torso,dark,s*.236,.452,-.248,.221,.047,.043,0,s*.29,s*.24)
    panel(torso,glow,s*.245,.454,-.275,.154,.021,.021,0,s*.29,s*.24)
    panel(torso,steel,s*.102,.579,-.258,.25,.066,.067,.22,s*.18,s*.495)
    panel(torso,main,s*.134,.4,-.188,.259,.089,.097,.17,s*.369,s*.269)
    panel(torso,glow,s*.115,.334,-.202,.136,.021,.02,.17,s*.369,s*.269)
    for(let i=0;i<3;i++) panel(torso,dark,s*(.228+.014*i),.56+i*.024,-.249,.103,.014,.044,0,s*.3,s*.14)
    panel(pelvis,inset,s*.253,.04,.013,.079,.156,.197,0,0,-s*.12)
    panel(pelvis,steel,s*.202,.085,.144,.08,.094,.042,0,s*.54)
  }
  loft(torso,main,0,.507,-.265,[[-.083,.035,.056],[.008,.181,.096],[.047,.177,.087]])

  // Helmet with wraparound split lens, cheek guards and a swept crest.
  loft(head,inset,0,0,0,[[-.012,.193,.194,-.021],[.095,.308,.32],[.239,.304,.297],[.302,.232,.24]])
  loft(head,main,0,0,0,[[.174,.328,.363],[.243,.321,.355],[.291,.27,.295],[.323,.174,.231]])
  loft(head,main,0,0,0,[[-.002,.064,.094,-.115],[.035,.13,.148,-.111],[.117,.264,.159,-.104],[.164,.278,.118,-.112]])
  panel(head,rubber,0,.155,-.156,.269,.06,.078,.045)
  panel(head,steel,0,.013,-.165,.054,.03,.03,.23)
  for(const s of [-1,1]) {
    disk(head,rubber,.151*s,.136,.003,.15,.055,0,PI/2)
    disk(head,paint,.172*s,.136,.003,.105,.031,0,PI/2)
    disk(head,steel,.185*s,.136,.003,.06,.019,0,PI/2)
    panel(head,steel,s*.117,.079,-.092,.043,.167,.105,.44,0,-s*.371)
    panel(head,inset,s*.051,.067,-.175,.081,.076,.038,.42,s*.295,-s*.37)
    panel(head,dark,.066*s,.148,-.184,.168,.054,.046,0,s*.297,s*.405)
    panel(head,glow,.066*s,.149,-.207,.157,.019,.009,0,s*.297,s*.405)
    panel(head,heavy?paint:main,.066*s,.194,-.186,.151,.056,.054,0,s*.297,s*.405)
    panel(head,paint,.096*s,.269,.097,.038,.094,.071,.32,0,-s*.3)
    if(swift) panel(head,paint,.155*s,.212,.086,.036,.26,.072,.8,0,-s*.28)
  }
  for(const offset of [.012,.052]) {
    panel(head,paint,offset,.321,0,.026,.015,.231)
    panel(head,paint,offset,.299,-.127,.026,.014,.072,-.79)
    panel(head,paint,offset,.25,-.166,.026,.057,.016,.48)
  }
  panel(head,glow,0,.16,.159,.14,.014,.011)

  for(const s of [-1,1]) {
    const hip = joint(pelvis,s*.151,-.031,0)
    const knee = joint(hip,0,-.49)
    const foot = joint(knee,0,-.475)
    const arm = joint(torso,s*.438,.586)
    const elbow = joint(arm,0,-.369)
    const pack = joint(torso,s*.219,.425,.246)
    const nozzle = joint(pack,0,-.228,.024)
    const sole = joint(foot,0,-.104,.037)
    jetNodes.push([nozzle,1],[sole,.67])
    limbs.push({hip,knee,foot,arm,elbow,pack,s})

    panel(hip,rubber,0,-.235,0,.219,.495,.228)
    loft(hip,main,0,0,-.024,[[-.405,.166,.171,-.024],[-.353,.217,.257],[-.224,.277,.304],[-.119,.25,.262],[-.058,.23,.195]],[-.07])
    panel(hip,inset,s*.067,-.251,-.151,.069,.232,.04,-.081,-s*.47,-s*.256)
    panel(hip,steel,s*.081,-.212,-.165,.021,.187,.023,-.081,-s*.47,-s*.256)
    panel(hip,inset,0,-.202,.104,.19,.342,.073,-.08)
    for(let i=0;i<3;i++) panel(hip,i===1?steel:dark,0,-.281-i*.027,.151,.152,.017,.019)
    disk(knee,dark,0,0,0,.183,.25,0,PI/2)
    disk(knee,steel,s*.127,0,0,.113,.032,0,PI/2)
    panel(knee,rubber,0,-.236,0,.155,.411,.18)
    panel(knee,inset,0,-.202,.073,.214,.32,.158,.111)
    panel(knee,steel,s*.085,-.331,.032,.034,.228,.046,-.118)
    panel(knee,main,0,.01,-.112,.209,.196,.143,-.247)
    panel(knee,inset,0,.015,-.179,.138,.081,.035,-.247)
    panel(knee,glow,0,.03,-.198,.084,.017,.013,-.247)
    panel(foot,main,0,0,-.065,.219,.148,.36,.122)
    panel(foot,dark,0,-.075,-.063,.233,.074,.379)
    panel(foot,steel,0,-.023,-.193,.235,.072,.137)
    panel(foot,glow,0,-.043,.118,.132,.022,.012)

    disk(arm,inset,0,0,0,.237,.24,0,PI/2)
    panel(arm,dark,0,-.176,0,.165,.323,.175)
    panel(arm,main,0,-.206,.008,.202,.18,.212)
    panel(arm,steel,0,-.285,0,.195,.049,.207)
    disk(elbow,dark,0,0,0,.16,.19,0,PI/2)
    disk(elbow,steel,s*.087,0,0,.105,.037,0,PI/2)
    panel(elbow,inset,0,-.18,0,.162,.294,.17)
    panel(elbow,steel,0,-.316,0,.143,.044,.161)
    panel(elbow,dark,0,-.405,-.008,.136,.136,.172)
    for(let i=0;i<4;i++) panel(elbow,main,s*.033,-.439,-.07+.04*i,.109,.084,.035)
    panel(elbow,steel,-.056*s,-.391,-.073,.048,.089,.069)
    disk(elbow,glow,0,-.476,0,.102,.022,0)
    disk(elbow,0xffffff,0,-.488,0,.065,.01,0)

    // The center of each turbine is visible through concentric cowling.
    panel(pack,dark,0,.036,0,.185,.46,.185)
    disk(pack,inset,0,-.145,.024,.175,.208,0)
    disk(pack,glow,0,-.207,.024,.18,.023,0)
    disk(pack,steel,0,-.233,.024,.188,.034,0)
    disk(pack,glow,0,-.256,.024,.142,.019,0)
    for(const [diam,c,z] of [[.215,steel,.115],[.193,dark,.13],[.165,glow,.143],[.124,inset,.153],[.082,glow,.164],[.053,0xffffff,.17]]) disk(pack,c,0,.088,z,diam,.024)
    panel(pack,main,0,-.058,.122,.142,.099,.047)
    for(let i=0;i<3;i++) panel(pack,dark,0,-.033-i*.022,.151,.108,.012,.02)
    panel(pack,glow,0,-.06,.167,.021,.054,.013)

    detachable = true
    panel(pack,main,s*.083,.102,-.004,.124,.423,.169,.147,0,-s*.127)
    panel(pack,paint,s*.089,.236,.083,.081,.114,.056,.141,0,-s*.127)
    panel(hip,paint,s*.109,-.209,.012,.094,.27,.184,-.057,0,-s*.087)
    panel(hip,steel,s*.118,-.169,.084,.091,.062,.073,0,0,s*.294)
    loft(knee,main,0,0,0,[[-.426,.159,.199,-.029],[-.353,.18,.221,-.034],[-.124,.268,.269,-.059],[-.075,.209,.213,-.039]])
    panel(knee,inset,s*.034,-.237,-.157,.08,.212,.035,.25,-s*.13,-s*.12)
    panel(knee,steel,s*.063,-.235,-.17,.022,.189,.019,.266,-s*.13,-s*.12)
    panel(knee,paint,s*.014,-.166,-.189,.057,.075,.018,.289,-s*.13,-s*.12)
    panel(knee,paint,s*.079,-.188,.084,.103,.245,.15,.15,0,-s*.143)
    panel(knee,glow,0,-.147,.159,.039,.107,.016,.108)
    panel(knee,steel,0,-.39,0,.211,.071,.214)
    // Layered shoulder and forearm shells.
    const sw = heavy?.403:swift?.257:.312
    loft(arm,main,0,0,0,[[-.128,sw,.28,0,s*.038],[-.066,sw+.039,.355,0,s*.034],[.082,sw,.36,0,s*.015],[.14,sw-.076,.255,0,-s*.018],[.156,sw-.126,.224,0,-s*.023]])
    panel(arm,paint,s*.066,.027,0,sw*.63,.23,.372,0,0,s*.291)
    panel(arm,paint,s*.018,.084,0,sw*.83,.117,.365,0,0,s*.291)
    panel(arm,inset,s*.02,.078,-.182,sw*.465,.061,.037,0,0,s*.291)
    panel(arm,steel,s*.02,.078,-.2,sw*.245,.017,.021,0,0,s*.291)
    panel(arm,steel,s*.038,-.072,.151,sw*.76,.041,.052,0,0,s*.222)
    panel(arm,inset,s*.066,.045,.186,.127,.071,.019,0,0,s*.291)
    panel(arm,glow,s*.067,.045,.198,.083,.022,.009,0,0,s*.291)
    loft(elbow,main,0,0,0,[[-.295,.139,.173],[-.235,.192,.215,0,s*.016],[-.08,.226,.232,0,s*.024],[-.042,.179,.19,0,s*.018]])
    panel(elbow,paint,s*.076,-.161,.009,.147,.177,.228,0,0,-s*.139)
    for(let j=0;j<3;j++) panel(elbow,main,s*.084,-.132-j*.027,.121,.079,.012,.017,0,0,-s*.34)
    panel(elbow,steel,0,-.289,0,.185,.039,.204)
    panel(elbow,glow,s*.015,-.176,.117,.018,.142,.015)
    if (swift) {
      for(let i=0;i<2;i++) {
        const fin=joint(pack,s*.103,.117,.023+i*.057)
        fin.rotation.z=-s*(.79+i*.388)
        fin.rotation.x=.485
        const length=.822-i*.266
        loft(fin,main,0,0,0,[[0,.194,.099],[.23,.158,.097],[length,.009,.024,0,s*.073]])
        panel(fin,paint,s*.031,.282,.022,.055,.435,.063,0,0,-s*.071)
        panel(fin,glow,s*.061,.203,.059,.017,.24,.015,0,0,-s*.071)
      }
    } else if (heavy) {
      panel(arm,inset,s*.165,-.007,0,.124,.284,.406,0,0,s*.25)
      panel(arm,paint,s*.165,.022,.184,.11,.172,.056,0,0,s*.25)
      panel(pack,main,s*.123,.274,.057,.209,.247,.397,.223)
      panel(pack,dark,s*.123,.32,.239,.167,.166,.052,.223)
      for(let i=0;i<3;i++) panel(pack,glow,s*.123,.28+.04*i,.267,.108,.012,.019,.223)
      panel(elbow,inset,s*.12,-.17,0,.113,.275,.245)
      panel(knee,inset,s*.117,-.193,0,.086,.282,.247)
    } else {
      panel(pack,steel,s*.118,.116,.055,.043,.327,.072,.048,0,-s*.219)
    }
    detachable = false
  }
  const meshes = []
  for(const [part,[core,shell]] of batches) {
    const geometry = new T.BufferGeometry()
    const buffer = new T.InterleavedBuffer(new Float32Array(core.concat(shell)),7)
    geometry.setAttribute('position',new T.InterleavedBufferAttribute(buffer,3,0))
    geometry.setAttribute('color',new T.InterleavedBufferAttribute(buffer,3,3))
    geometry.setAttribute('lightLevel',new T.InterleavedBufferAttribute(buffer,1,6))
    geometry.computeVertexNormals()
    const mesh = new T.Mesh(geometry,material)
    mesh.castShadow = true
    part.add(mesh)
    meshes.push([geometry,core.length/7])
  }
  pelvis.scale.set(width,1,width)
  return {pelvis,torso,head,limbs,meshes,jetNodes,glow}
}

// A single shared material keeps seams self-lit even when the character
// rotates away from the key light.
function makeAlloy() {
  const material = new T.MeshStandardMaterial({
    vertexColors:true, roughness:.39, metalness:.38
  })
  material.onBeforeCompile = program => {
    const shared = 'varying float illumination; varying vec3 alloyPosition;\n'
    program.vertexShader = 'attribute float lightLevel;\n' + shared +
      program.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nillumination=lightLevel; alloyPosition=position;')
    program.fragmentShader = shared +
      program.fragmentShader.replace('#include <emissivemap_fragment>', `
        vec3 viewDir = normalize(vViewPosition);
        float rim = pow(1.0-clamp(dot(viewDir, normal),0.0,1.0), 3.0);
        // A soft reflection band and subtle machining texture on the plates.
        float horizon = 1.0-smoothstep(0.0,.39,abs(reflect(-viewDir,normal).y-.25));
        vec3 grain = fract(floor(alloyPosition*157.0)*vec3(.1331,.1216,.193));
        float brushed = fract(dot(grain,grain.yzx+31.2));
        diffuseColor.rgb *= .94+.12*brushed;
        totalEmissiveRadiance += diffuseColor.rgb*(illumination+0.045)
          + vec3(0.075,0.14,0.21)*(rim + horizon*.174);
      `)
  }
  return material
}

function makeThrusters() {
  const geometry = new T.CylinderGeometry(.077,.002,1,12,1,true).translate(0,-.5,0)
  const material = new T.ShaderMaterial({
    transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    uniforms:{energy:{value:new T.Color()}},
    vertexShader:`
      varying float heat;
      void main(){
        heat=uv.y;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      varying float heat;
      uniform vec3 energy;
      void main(){
        vec3 hue=mix(energy,vec3(1.),smoothstep(.58,1.,heat));
        gl_FragColor=vec4(hue,sqrt(heat));
        #include <colorspace_fragment>
      }
    `
  })
  const size=64
  const rgba=new Uint8Array(size*size*4)
  for(let i=0;i<size*size;i++) {
    const d=Math.hypot(i%size-31.5,(i>>6)-31.5)/32
    rgba.set([255,255,255,255*Math.pow(Math.max(0,1-d),3)],4*i)
  }
  const map=new T.DataTexture(rgba,size,size)
  map.magFilter=T.LinearFilter
  map.needsUpdate=true
  const halo=new T.SpriteMaterial({map,depthWrite:false,blending:T.AdditiveBlending,transparent:true})
  const exhausts=Array.from({length:4},()=>{
    const jet = new T.Group()
    const cone = new T.Mesh(geometry,material)
    const bloom = new T.Sprite(halo)
    bloom.scale.setScalar(.74)
    bloom.position.y=-.11
    jet.add(cone,bloom)
    return jet
  })
  return {material,halo,exhausts}
}

export function makeArmor() {
  const root = new T.Group()
  const muzzle = new T.Object3D()
  const material = makeAlloy()
  const {material:flame,halo,exhausts} = makeThrusters()
  const suits = []
  let rig, removed, phase=0, lean=0, aim=0, stride=0
  function setSuit(index) {
    if (rig) rig.pelvis.visible=false
    rig = suits[index] ??= construct(root,index,material)
    rig.pelvis.visible=true
    removed=undefined
    rig.limbs[1].elbow.add(muzzle)
    muzzle.position.set(0,-.505,0)
    flame.uniforms.energy.value.set(rig.glow)
    halo.color.set(rig.glow)
    rig.jetNodes.forEach(([node,scale],i)=>{
      node.add(exhausts[i])
      exhausts[i].scale.setScalar(scale)
    })
  }

  function pose({time=0,dt=0,flight=false,move=0,boost=false,fire=0,punch=0,bank=0,pitch=0,broken=false}={}) {
    const {pelvis,torso,head,limbs,meshes} = rig
    if(removed!==broken) {
      removed=broken
      for(const [geometry,n] of meshes) geometry.setDrawRange(0,broken?n:Infinity)
    }
    const alpha=1-exp(-dt*14)
    const shot=Math.min(1,fire*3)
    aim += (shot-aim)*(shot>aim?1:alpha)
    stride += (flight? -stride:move-stride)*alpha
    phase += dt*(boost?15:10)*(.38+move*.62)
    const targetLean=flight?(boost?.993:.12+move*.406):.056+stride*(boost?.365:.197)
    lean += (targetLean*(1-aim*.52)-lean)*alpha
    const breathing=sin(time*3)
    const swing = sin(phase)*stride
    const jab = punch>0?Math.pow(Math.max(0,sin(PI*punch)),2):0
    const windup = punch>0?sin(PI*2*punch):0
    pelvis.position.y=1.12+(flight?.032*breathing:.003*breathing-stride*(.038+.047*cos(phase)**2))-.05*jab
    pelvis.rotation.set(-lean,.088*swing,-bank*(flight?.389:.101))
    torso.rotation.set(.021*breathing-.168*jab,-.222*swing+.569*jab-.217*windup+.077*(1-stride)*(1-aim),.041*swing)
    head.rotation.set(.75*lean+.56*pitch+.013*breathing,-.72*torso.rotation.y,-.51*pelvis.rotation.z)
    for(const {hip,knee,foot,arm,elbow,pack,s} of limbs) {
      const step=s*swing
      const recovery=s*cos(phase)*stride
      const flex=flight?(boost?.205:(s>0?.683:.369)+.065*breathing):
        .15+.392*stride+1.02*Math.max(0,recovery)+.38*Math.max(0,-step)
      const runAngle=lean+.075+.174*stride+.658*step+.166*recovery+.219*jab+s*.074*(1-stride)
      hip.rotation.set(flight?(boost?.056:s>0?.574:.149):runAngle,s*-.126,s*(flight?.139:.144-.033*stride))
      knee.rotation.x=-flex-.357*jab
      foot.rotation.x=flight?-.242:lean-hip.rotation.x-knee.rotation.x-.568*Math.max(0,-step)-.433*Math.max(0,recovery)
      pack.rotation.x=flight?-.32*lean:.046
      const right=s===1
      const extend=right ? Math.max(aim,jab) : 0
      const armSwing=(flight?-.395-lean*.323:-.303-.205*stride-.834*step)+breathing*.016
      const shoulderAngle=PI/2+pitch+lean-torso.rotation.x
      arm.rotation.x=T.MathUtils.lerp(armSwing,shoulderAngle-.093,extend)
      arm.rotation.z=s*T.MathUtils.lerp(.189+(flight?.193:.027*breathing),.041,extend)
      arm.rotation.y=-torso.rotation.y*extend+.082*s
      elbow.rotation.x=T.MathUtils.lerp((flight?.219:.589+stride*.532-.349*step)+(!right?.91*jab:0),.092,extend)
    }
    exhausts.forEach((group,i)=>{
      group.visible=flight
      if(!flight) return
      const pulse=1+sin(time*47+i)*.087+sin(time*81+i*3)*.093
      group.children[0].scale.y=(boost?1.49:.63)*pulse
      group.children[1].scale.setScalar((boost?1.08:.786)*pulse)
    })
  }
  setSuit(0)
  pose()
  return {root,setSuit,pose,muzzle}
}
