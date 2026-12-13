import * as T from 'three'

const {PI, sin, cos, exp} = Math
const tau=2*PI
const palettes = [
  // Main plating, insets, polished edges, enamel, engine lights
  [0x425774, 0x1b2738, 0x9eabbc, 0xff5104, 0x02bfff],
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

  // Keep every rigid joint in a single geometry. Each plate gets rolled
  // highlights at the corners and its own alloy finish without extra draws.
  const vec=(x,y,z)=>new T.Vector3(x,y,z)
  const cross=(a,b,c)=>vec().subVectors(b,a).cross(vec().subVectors(c,a)).normalize()
  const faceNormal=vec(), tilted=vec()
  const faceted=[[-.58,-1],[.58,-1],[1,-.54],[1,.54],[.58,1],[-.58,1],[-1,.54],[-1,-.54]]
  const rounded=[[-.48,-1],[.48,-1],[.78,-.85],[1,-.44],[1,.44],[.78,.85],[.48,1],[-.48,1],[-.78,.85],[-1,.44],[-1,-.44],[-.78,-.85]]
  const paints=new Map()
  function coating(color) {
    if(!paints.has(color)){
      const rgb=new T.Color(color)
      const emissive=color===glow?2.8:color===0xffffff?4:0
      const finish=color===rubber?.08:color===dark?.3:color===paint||swift&&color===main?.39:color===steel?.92:.71
      paints.set(color,{...rgb,emissive,finish})
    }
    return paints.get(color)
  }
  function writer(node,color){
    if(!batches.has(node)) batches.set(node,[[],[]])
    const output=batches.get(node)[+detachable]
    const {r,g,b,emissive,finish}=coating(color)
    return (p,normal,shade,edge=0)=>{
      output.push(p.x,p.y,p.z,normal.x,normal.y,normal.z,r*shade,g*shade,b*shade,emissive,finish,edge)
    }
  }
  // [height, width, depth, forward offset, lateral offset] sections.
  // Blend the tangent normal with the facet normal at each corner. This
  // preserves machined creases while allowing narrow reflections to travel.
  function loft(node,color,x,y,z,sections,rotation=[],sides=0){
    const vertex=writer(node,color)
    const matrix=new T.Matrix4().makeRotationFromEuler(new T.Euler(...rotation))
    matrix.setPosition(x,y,z)
    const radius=sections[1][1]
    const shape=sides ? Array.from({length:sides},(_,i)=>[cos(i*2*PI/sides),sin(i*2*PI/sides)])
      : radius>.16&&sections[1][2]>.10 ? rounded : faceted
    const rings=sections.map(([h,w,d,f=0,r=0])=>shape.map(([a,b])=>
      vec(r+a*w/2,h,f+b*d/2).applyMatrix4(matrix)))
    const n=shape.length, end=rings.length-1
    const normals=rings.map((ring,k)=>ring.map((_,i)=>{
      const axis=vec().subVectors(rings[Math.min(end,k+1)][i],rings[Math.max(0,k-1)][i])
      const width=vec().subVectors(ring[(i+1)%n],ring[(i+n-1)%n])
      return axis.cross(width).normalize()
    }))
    const blend=sides?1:shape===rounded?.64:.31
    for(let k=1;k<=end;k++){
      const p=rings[k-1],q=rings[k]
      const bevel=!sides&&sections[k][0]-sections[k-1][0]<.031
      const shade=bevel?(k===1?.71:1.25):1
      for(let i=0;i<n;i++){
        const j=(i+1)%n
        faceNormal.copy(cross(p[i],q[i],p[j]))
        function corner(z,t) {
          tilted.copy(faceNormal).lerp(normals[z][t],bevel?.23:blend).normalize()
          vertex(rings[z][t],tilted,shade,bevel?1:0)
        }
        corner(k-1,i);corner(k,i);corner(k,j)
        corner(k-1,i);corner(k,j);corner(k-1,j)
      }
    }
    const a=rings[0],b=rings[end]
    const down=vec(0,-1,0).transformDirection(matrix),up=down.clone().negate()
    for(let i=1;i<n-1;i++){
      vertex(a[0],down,.6);vertex(a[i],down,.6);vertex(a[i+1],down,.6)
      vertex(b[0],up,1);vertex(b[i+1],up,1);vertex(b[i],up,1)
    }
  }

  // Use thin, single-sided triangles for printed strips, fasteners and
  // vents. They are merged into the surrounding plate's geometry.
  function decal(node,color,x,y,z,w,h,angle=0,slope=0,side=1){
    const vertex=writer(node,color)
    const normal=vec(sin(slope),0,cos(slope)).multiplyScalar(side)
    function p(u,v){
      const dx=u*w*cos(angle)-v*h*sin(angle)
      return vec(x+dx*cos(slope),y+u*w*sin(angle)+v*h*cos(angle),z-dx*sin(slope))
    }
    const a=p(-.5,-.5),b=p(.5,-.5),c=p(.5,.5),d=p(-.5,.5)
    for(const v of side>0?[a,b,c,a,c,d]:[a,d,c,a,c,b])vertex(v,normal,1)
  }
  function ring(node,c,x,y,z,r1,r2,start=0,length=PI*2,depth=.003){
    const vertex=writer(node,c)
    const count=Math.max(2,Math.ceil(28*length/(2*PI)))
    function p(i,r,d){const a=start+length*i/count;return vec(x+r*cos(a),y+r*sin(a),z+d)}
    for(let i=0;i<count;i++){
      const a=p(i,r1,depth),b=p(i,r2,0),c=p(i+1,r2,0),d=p(i+1,r1,depth),normal=cross(a,b,c)
      for(const v of [a,b,c,a,c,d])vertex(v,normal,1,.3)
    }
  }
  function hose(node,color,path,radius){
    const vertex=writer(node,color)
    const tube=new T.TubeGeometry(new T.CatmullRomCurve3(path.map(p=>vec(...p))),9,radius,6)
    const a=tube.attributes
    for(const i of tube.index.array){
      vertex(vec().fromBufferAttribute(a.position,i),vec().fromBufferAttribute(a.normal,i),1)
    }
    tube.dispose()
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
  function bolt(node,x,y,z,size=.02,side=1){
    const v=writer(node,steel),black=writer(node,rubber),normal=vec(0,0,side)
    const p=(i,r,h)=>vec(x+cos(i*PI/3)*r,y+side*sin(i*PI/3)*r,z+side*h)
    for(let i=0;i<6;i++){
      const a=p(i,size/2,0),b=p(i+1,size/2,0),c=p(i+1,size*.28,.003),d=p(i,size*.28,.003)
      for(const point of [a,b,c,a,c,d])v(point,normal,.75)
      for(const point of [d,c,vec(x,y,z+side*.003)])black(point,normal,1)
    }
  }
  function serial(node,x,y,z,side){
    for(let j=0;j<12;j++){
      const dx=j*.0047
      decal(node,steel,x+dx,y,z,j%3?.002:.004,.018,0,0,side)
    }
    decal(node,steel,x+.015,y-.016,z,.034,.005,0,0,side)
    decal(node,paint,x+.044,y-.016,z,.013,.005,0,0,side)
  }

  loft(pelvis,inset,0,0,0,[[-.112,.19,.211,0],[-.031,.454,.313],[.094,.523,.368]])
  loft(pelvis,main,0,.022,-.113,[[-.149,.075,.117],[-.094,.15,.16],[.063,.231,.187]])
  panel(pelvis,dark,0,.094,0,.551,.119,.35)
  panel(pelvis,main,0,.095,-.176,.161,.106,.079)
  panel(pelvis,paint,0,.092,-.216,.08,.037,.008)
  for(const s of [-1,1]){
    panel(pelvis,main,s*.114,.012,.115,.235,.212,.124,-.052,0,s*.186)
    panel(pelvis,steel,s*.117,.092,.172,.227,.057,.055,0,0,s*.23)
    panel(pelvis,paint,s*.138,.098,.203,.109,.025,.013,0,0,s*.23)
    panel(pelvis,inset,s*.134,-.008,.177,.118,.069,.038,0,0,s*.25)
    panel(pelvis,main,s*.138,.094,-.146,.141,.093,.106,0,s*.29,s*.196)
    for(let i=0;i<3;i++)decal(pelvis,steel,s*(.102+.016*i),.093,-.21,.008,.045,-s*.4,s*.27,-1)
    bolt(pelvis,s*.052,.094,-.218,.021,-1)
    hose(torso,steel,[[s*.177,.03,.12],[s*.148,.17,.128],[s*.225,.334,.093]],.024)
    hose(torso,dark,[[s*.216,.02,-.04],[s*.19,.184,-.019],[s*.271,.324,-.045],[s*.28,.51,-.046]],.041)
  }
  panel(pelvis,inset,0,.081,.183,.145,.125,.079)
  panel(pelvis,steel,0,.089,.223,.08,.051,.014)
  decal(pelvis,dark,0,.089,.232,.054,.023)
  loft(torso,dark,0,0,0,[[-.045,.37,.28],[.21,.46,.31],[.49,.68,.375],[.68,.56,.34],[.725,.31,.27]])
  for(let i=0;i<4;i++){
    loft(torso,i===3?main:inset,0,.077+i*.087,-.127,
      [[-.056,.152,.119],[-.031,.242+.036*i,.167],[.044,.327+.031*i,.13],[.053,.288+.037*i,.088]],[-.21])
    for(let j=0;j<2;j++)decal(torso,i===1?paint:steel,0,.053+i*.087+j*.012,-.216,.074,.004,0,0,-1)
    for(const s of [-1,1]) {
      panel(torso,i===2?main:inset,s*(.143+i*.023),.085+i*.085,-.144,.134,.054,.101,-.12,s*.31,s*.43)
      panel(torso,i===1?steel:inset,s*(.144+i*.023),.097+i*.082,.116,.128,.049,.069,.15,-s*.21,-s*.43)
    }
    panel(torso,main,0,.085+i*.079,.148,.16,.071,.079,.2)
    panel(torso,i===2?glow:steel,0,.094+i*.079,.191,.08,.022,.009)
    for(const s of [-1,1]){
      bolt(torso,s*.054,.091+i*.079,.189,.012)
      decal(torso,dark,.019*s,.092+i*.079,.197,.006,.026)
    }
  }
  disk(torso,rubber,0,.74,0,.25,.18,0)
  disk(torso,steel,0,.747,0,.285,.03,0)
  panel(torso,inset,0,.52,-.17,.38,.322,.14)
  loft(torso,main,0,.519,.18,[[-.18,.15,.16],[-.079,.322,.175],[.147,.297,.176],[.199,.16,.091]])
  panel(torso,inset,0,.523,.269,.144,.281,.033)
  for(let i=0;i<7;i++) {
    const y=.646-i*.039
    panel(torso,i===0?glow:steel,0,y,.292,.101-.003*i,.017,.026,.56)
    if(i!==0)decal(torso,glow,0,y-.012,.3,.036,.005)
  }
  for(const s of [-1,1])hose(torso,dark,[[.087*s,.63,.256],[.123*s,.49,.236],[.063*s,.232,.139],[.14*s,.092,.134]],.022)
  // Collar and sternum.
  for(const s of [-1,1]) {
    panel(torso,steel,s*.206,.68,-.13,.294,.073,.112,0,s*.27,-s*.24)
    panel(torso,main,s*.214,.517,-.165,.355,.248,.19,.15,s*.29,s*.21)
    panel(torso,inset,s*.249,.549,-.243,.182,.131,.064,.076,s*.321,s*.227)
    panel(torso,main,s*.241,.552,-.265,.17,.112,.057,.096,s*.321,s*.227)
    panel(torso,dark,s*.236,.452,-.248,.221,.047,.043,0,s*.29,s*.24)
    panel(torso,glow,s*.245,.454,-.275,.154,.021,.021,0,s*.29,s*.24)
    panel(torso,steel,s*.102,.579,-.258,.25,.066,.067,.22,s*.18,s*.495)
    panel(torso,main,s*.134,.4,-.188,.259,.089,.097,.17,s*.369,s*.269)
    panel(torso,glow,s*.115,.334,-.202,.136,.021,.02,.17,s*.369,s*.269)
    for(let i=0;i<3;i++) panel(torso,dark,s*(.246+.004*i),.551+i*.022,-.297,.075,.013,.009,0,s*.3,s*.21)
    panel(torso,inset,s*.155,.664,-.199,.291,.084,.149,.119,s*.315,s*.28)
    panel(torso,main,s*.102,.622,-.248,.251,.065,.09,.22,s*.18,s*.525)
    panel(torso,paint,s*.272,.648,-.194,.034,.066,.135,.16,s*.27,s*.27)
    hose(torso,dark,[[s*.155,.713,-.096],[s*.242,.677,-.163],[s*.336,.614,-.134],[s*.371,.482,-.074]],.024)
    bolt(torso,s*.114,.587,-.296,.021,-1)
    bolt(torso,s*.179,.539,-.314,.012,-1)
    panel(pelvis,inset,s*.253,.04,.013,.079,.156,.197,0,0,-s*.12)
    panel(pelvis,steel,s*.202,.085,.144,.08,.094,.042,0,s*.54)
  }
  loft(torso,steel,0,.507,-.265,[[-.083,.035,.056],[.008,.181,.096],[.047,.177,.087]])
  loft(torso,inset,0,.507,-.282,[[-.069,.022,.063],[.027,.157,.081],[.046,.155,.072]])
  for(const s of [-1,1]){
    decal(torso,steel,.023*s,.511,-.327,.053,.018,s*.575,0,-1)
    decal(torso,glow,.015*s,.483,-.325,.037,.012,s*.742,0,-1)
  }

  // Helmet with wraparound split lens, cheek guards and a swept crest.
  loft(head,inset,0,0,0,[[-.012,.193,.194,-.021],[.095,.308,.32],[.239,.304,.297],[.302,.232,.24]])
  loft(head,main,0,0,0,[[.174,.328,.363],[.238,.321,.355],[.291,.27,.295],[.323,.174,.231],[.331,.103,.176]])
  loft(head,main,0,0,0,[[-.002,.064,.094,-.115],[.035,.13,.148,-.111],[.117,.264,.159,-.104],[.164,.278,.118,-.112]])
  panel(head,rubber,0,.155,-.156,.269,.06,.078,.045)
  panel(head,steel,0,.013,-.165,.054,.03,.03,.23)
  for(const s of [-1,1]) {
    disk(head,rubber,.151*s,.136,.003,.15,.055,0,PI/2)
    disk(head,steel,.172*s,.136,.003,.115,.031,0,PI/2)
    disk(head,dark,.185*s,.136,.003,.095,.019,0,PI/2)
    disk(head,paint,.196*s,.136,.003,.055,.011,0,PI/2)
    disk(head,inset,.20*s,.136,.003,.034,.014,0,PI/2)
    panel(head,steel,s*.117,.079,-.092,.043,.167,.105,.44,0,-s*.371)
    panel(head,inset,s*.051,.067,-.175,.081,.076,.038,.42,s*.295,-s*.37)
    panel(head,dark,.066*s,.148,-.184,.168,.054,.046,0,s*.297,s*.405)
    panel(head,glow,.066*s,.149,-.207,.157,.019,.009,0,s*.297,s*.405)
    panel(head,heavy?paint:main,.066*s,.194,-.186,.151,.056,.054,0,s*.297,s*.405)
    panel(head,inset,.063*s,.232,-.167,.137,.011,.036,-.11,s*.297,s*.298)
    panel(head,main,.067*s,.245,-.169,.134,.026,.037,-.11,s*.297,s*.298)
    panel(head,paint,.116*s,.232,.082,.032,.113,.07,.32,0,-s*.3)
    panel(head,steel,.103*s,.136,.117,.107,.039,.055,.18,s*.55,-s*.27)
    panel(head,main,.117*s,.097,.096,.078,.039,.053,.18,s*.55,-s*.27)
    panel(head,inset,.059*s,.181,.169,.124,.103,.036,.12,s*.279,-s*.217)
    panel(head,glow,.072*s,.168,.185,.093,.008,.013,.12,s*.279,-s*.217)
    bolt(head,.081*s,.195,.194,.016)
    for(let j=0;j<3;j++)decal(head,dark,s*.066,.081+j*.012,-.201,.044,.005,-s*.44,s*.3,-1)
    if(swift) panel(head,paint,.155*s,.212,.086,.036,.26,.072,.8,0,-s*.28)
  }
  loft(head,main,0,.066,-.188,[[-.071,.024,.044],[-.039,.06,.058],[.043,.088,.054],[.052,.072,.047]])
  for(const offset of [.012,.052]) {
    const stripe=writer(head,paint)
    const ridge=[[.028,.335],[-.088,.335],[-.116,.327],[-.151,.295],[-.184,.24]]
    for(let i=1;i<ridge.length;i++){
      const [z,y]=ridge[i-1],[nz,ny]=ridge[i]
      const a=vec(offset-.012,y,z),b=vec(offset+.012,y,z)
      const c=vec(offset+.012,ny,nz),d=vec(offset-.012,ny,nz)
      const normal=cross(a,b,c)
      for(const p of [a,b,c,a,c,d])stripe(p,normal,1)
    }
  }
  panel(head,main,0,.214,.165,.063,.115,.045,-.3)
  for(let i=0;i<4;i++)decal(head,dark,0,.195+i*.014,.193,.042,.008)
  panel(head,glow,0,.153,.192,.031,.01,.015)

  for(const s of [-1,1]) {
    const hip = joint(pelvis,s*.151,-.031,0)
    const knee = joint(hip,0,-.49)
    const foot = joint(knee,0,-.475)
    const arm = joint(torso,s*.438,.586)
    const elbow = joint(arm,0,-.369)
    const pack = joint(torso,s*.222,.438,.257)
    const nozzle = joint(pack,0,-.27,.024)
    const rotor = joint(pack,0,.083,.17)
    const sole = joint(foot,0,-.104,.037)
    jetNodes.push([nozzle,1],[sole,.67])
    limbs.push({hip,knee,foot,arm,elbow,pack,rotor,s})

    panel(hip,rubber,0,-.235,0,.219,.495,.228)
    disk(hip,inset,0,-.046,0,.234,.148,0)
    loft(hip,main,0,0,-.024,[[-.405,.166,.171,-.024],[-.353,.217,.257],[-.224,.277,.304],[-.119,.25,.262],[-.058,.23,.195]],[-.07])
    panel(hip,inset,s*.067,-.251,-.151,.069,.232,.04,-.081,-s*.47,-s*.256)
    panel(hip,steel,s*.081,-.212,-.165,.021,.187,.023,-.081,-s*.47,-s*.256)
    panel(hip,inset,0,-.202,.104,.19,.342,.073,-.08)
    loft(hip,main,0,-.191,.107,[[-.091,.058,.107],[-.066,.107,.138],[.055,.185,.124],[.107,.17,.059]])
    panel(hip,dark,-s*.047,-.177,.171,.036,.102,.021,-.13,0,s*.11)
    for(let i=0;i<4;i++)decal(hip,steel,-s*.047,-.211+.022*i,.182,.024,.006,s*.23)
    panel(hip,steel,0,-.328,-.11,.209,.061,.049,-.04)
    panel(hip,dark,0,-.321,-.14,.158,.022,.015)
    panel(hip,paint,s*.092,-.143,-.126,.028,.107,.025,-.123,s*.38,-s*.227)
    loft(hip,main,-.018*s,-.188,-.147,[[-.108,.065,.033],[-.076,.106,.056],[.064,.141,.089],[.124,.11,.037]],[-.07,0,-s*.14])
    serial(hip,-s*.019-.029,-.193,-.194,-1)
    for(let i=0;i<3;i++) panel(hip,i===1?steel:dark,0,-.281-i*.027,.151,.152,.017,.019)
    disk(knee,dark,0,0,0,.183,.25,0,PI/2)
    disk(knee,steel,s*.127,0,0,.113,.032,0,PI/2)
    disk(knee,inset,s*.14,0,0,.085,.029,0,PI/2)
    disk(knee,paint,s*.155,0,0,.041,.013,0,PI/2)
    panel(knee,rubber,0,-.236,0,.155,.411,.18)
    panel(knee,inset,0,-.202,.073,.214,.32,.158,.111)
    panel(knee,steel,s*.085,-.331,.032,.034,.228,.046,-.118)
    panel(knee,main,0,.01,-.112,.209,.196,.143,-.247)
    panel(knee,inset,0,.015,-.179,.138,.081,.035,-.247)
    panel(knee,glow,0,.03,-.198,.084,.017,.013,-.247)
    loft(knee,main,0,-.031,-.159,[[-.102,.082,.041],[-.047,.138,.085],[.028,.173,.076]],[.22])
    for(const q of [-1,1])bolt(knee,.061*q,.049,-.203,.014,-1)
    panel(foot,main,0,0,-.065,.219,.148,.36,.122)
    panel(foot,dark,0,-.075,-.063,.233,.074,.379)
    panel(foot,steel,0,-.023,-.193,.235,.072,.137)
    panel(foot,glow,0,-.043,.118,.132,.022,.012)
    panel(foot,inset,0,.047,-.103,.182,.108,.159,.436)
    for(let i=0;i<3;i++){
      panel(foot,i===2?paint:steel,0,.013+i*.028,-.189+i*.021,.165,.016,.035,.428)
      panel(foot,inset,0,-.105,-.132-i*.052,.177,.022,.024)
    }
    disk(foot,dark,0,-.11,.035,.168,.022,0)
    disk(foot,steel,0,-.117,.035,.137,.012,0)
    disk(foot,glow,0,-.124,.035,.101,.011,0)
    disk(foot,0xffffff,0,-.13,.035,.057,.011,0)

    disk(arm,inset,0,0,0,.237,.24,0,PI/2)
    panel(arm,dark,0,-.176,0,.179,.393,.19)
    panel(arm,main,0,-.206,.008,.202,.18,.212)
    panel(arm,steel,0,-.285,0,.195,.039,.207)
    panel(arm,inset,s*.057,-.208,.067,.11,.131,.12,.08,-s*.19,-s*.31)
    for(let i=0;i<3;i++)decal(arm,i===0?paint:steel,s*.05,-.242+i*.026,.13,.063,.01,-s*.12,-s*.19)
    panel(arm,main,s*.047,-.214,-.063,.151,.135,.128,.112,s*.18,s*.143)
    hose(arm,dark,[[s*.065,-.033,-.072],[s*.12,-.135,-.072],[s*.119,-.229,-.037],[s*.082,-.34,-.034]],.021)
    disk(elbow,dark,0,0,0,.16,.19,0,PI/2)
    disk(elbow,steel,s*.087,0,0,.105,.037,0,PI/2)
    disk(elbow,inset,s*.108,0,0,.078,.013,0,PI/2)
    disk(elbow,paint,s*.117,0,0,.033,.011,0,PI/2)
    panel(elbow,inset,0,-.18,0,.162,.294,.17)
    panel(elbow,steel,0,-.316,0,.143,.044,.161)
    panel(elbow,dark,0,-.405,-.008,.136,.136,.172)
    for(let i=0;i<4;i++){
      panel(elbow,main,s*.033,-.439,-.064+.044*i,.109,.084,.041)
      panel(elbow,steel,s*.07,-.411,-.063+.044*i,.047,.038,.034,0,0,-s*.22)
    }
    panel(elbow,inset,s*.064,-.369,-.006,.045,.069,.144)
    panel(elbow,steel,-.056*s,-.391,-.073,.048,.089,.069)
    disk(elbow,glow,0,-.476,0,.102,.022,0)
    disk(elbow,0xffffff,0,-.488,0,.065,.01,0)

    // Gimballed nozzle, ceramic heat shield and motorised iris.
    loft(pack,dark,0,0,0,[[-.18,.146,.157],[-.084,.254,.264],[.135,.269,.242],[.246,.19,.205],[.272,.154,.17]])
    disk(pack,inset,0,-.145,.024,.194,.191,0)
    for(let i=0;i<4;i++)disk(pack,i===3?glow:steel,0,-.139-.024*i,.024,.211,.014,0)
    loft(pack,steel,0,-.239,.024,[[-.034,.228,.228],[.017,.178,.178],[.028,.197,.197]],[],18)
    disk(pack,dark,0,-.26,.024,.224,.016,0)
    disk(pack,glow,0,-.275,.024,.169,.019,0)
    disk(pack,0xffffff,0,-.286,.024,.113,.008,0)
    disk(pack,dark,0,.083,.109,.277,.06)
    ring(pack,steel,0,.083,.147,.108,.14,0,tau,.022)
    ring(pack,dark,0,.083,.158,.092,.114,0,tau,.011)
    ring(pack,glow,0,.083,.16,.072,.096,0,tau,.004)
    for(let i=0;i<14;i++){
      const a=i*tau/14
      ring(rotor,inset,0,0,0,.046,.084,a,.24,.013)
      ring(rotor,steel,0,0,.002,.074,.084,a,.165)
    }
    disk(pack,inset,0,.083,.186,.115,.016)
    ring(pack,steel,0,.083,.194,.036,.055,0,tau,.009)
    disk(pack,glow,0,.083,.198,.074,.022)
    disk(pack,0xffffff,0,.083,.21,.039,.012)
    for(let i=0;i<4;i++){
      const a=i*PI/2
      ring(pack,main,0,.083,.159,.116,.144,a+.15,1.26,.018)
      ring(pack,glow,0,.083,.173,.111,.118,a+.27,1.022,.002)
      bolt(pack,.128*cos(a),.083+.128*sin(a),.163,.016)
    }
    panel(pack,main,0,-.097,.131,.165,.132,.051)
    for(let i=0;i<4;i++){
      panel(pack,dark,0,-.076-i*.021,.151,.119,.013,.031,-.42)
      decal(pack,i===3?glow:steel,0,-.072-i*.021,.167,.066,.004)
    }
    // Protected feeds and a segmented exhaust shroud.
    for(const q of [-1,1]){
      hose(pack,q===s?main:steel,[[q*.072,.176,.04],[q*.141,.033,.048],[q*.12,-.108,.035],[q*.072,-.185,.052]],.022)
      panel(pack,main,q*.079,-.093,.102,.05,.137,.089,-.21,q*.28,-q*.167)
    }
    detachable=true
    loft(pack,main,0,.23,0,[[-.052,.286,.239],[.035,.25,.218],[.094,.176,.156],[.108,.128,.127]],[.226])
    panel(pack,paint,0,.252,.094,.181,.081,.068,.18)
    for(let i=0;i<3;i++)decal(pack,dark,-.023+i*.03,.251,.137,.016,.06,-.44)
    panel(pack,inset,s*.133,.087,-.024,.074,.293,.126,.144,0,-s*.084)
    for(let i=0;i<3;i++)decal(pack,steel,s*.141,.106+i*.036,.047,.033,.013,s*.35)
    panel(pack,steel,s*.138,.155,.049,.033,.186,.061,.141,0,-s*.217)
    for(let i=0;i<8;i++){
      const a=i*PI/4
      panel(pack,i===2?paint:main,.108*sin(a),-.22,.024+.108*cos(a),.044,.088,.032,-.116,a)
    }
    loft(hip,inset,s*.109,-.209,.012,[[-.149,.076,.118],[-.091,.139,.197],[.086,.157,.209],[.152,.121,.139]],[-.057,0,-s*.087])
    panel(hip,paint,s*.121,-.178,.061,.101,.193,.128,-.057,0,-s*.087)
    for(let i=0;i<3;i++)decal(hip,dark,s*.123,-.246+.019*i,.128,.059,.011,-s*.26)
    panel(hip,steel,-s*.077,-.198,.112,.031,.19,.048,.073,-s*.252,-s*.12)
    panel(hip,dark,0,-.314,.144,.124,.049,.017)
    decal(hip,glow,0,-.315,.155,.072,.008)
    bolt(hip,s*.036,-.193,.18,.014)
    panel(hip,steel,s*.118,-.169,.084,.091,.062,.073,0,0,s*.294)
    panel(hip,main,s*.089,-.068,-.007,.114,.101,.233,0,0,-s*.138)
    loft(knee,main,0,0,0,[[-.426,.159,.199,-.029],[-.353,.18,.221,-.034],[-.124,.268,.269,-.059],[-.075,.209,.213,-.039]])
    panel(knee,inset,s*.034,-.237,-.157,.08,.212,.035,.25,-s*.13,-s*.12)
    panel(knee,steel,s*.063,-.235,-.17,.022,.189,.019,.266,-s*.13,-s*.12)
    panel(knee,paint,s*.014,-.166,-.189,.057,.075,.018,.289,-s*.13,-s*.12)
    panel(knee,paint,s*.079,-.188,.084,.103,.245,.15,.15,0,-s*.143)
    panel(knee,main,s*.091,-.193,.126,.102,.138,.072,.15,0,-s*.143)
    panel(knee,paint,s*.096,-.137,.145,.094,.054,.053,.15,0,-s*.143)
    for(let i=0;i<3;i++)decal(knee,dark,s*.083,-.227+i*.018,.169,.063,.01,-s*.186)
    loft(knee,inset,-s*.031,-.202,.119,[[-.12,.06,.065],[-.03,.125,.126],[.076,.115,.137],[.122,.082,.069]],[-.045])
    panel(knee,steel,-s*.032,-.16,.187,.068,.137,.022,.063)
    panel(knee,dark,-s*.032,-.16,.197,.051,.133,.013,.063)
    panel(knee,glow,-s*.032,-.16,.206,.019,.094,.009,.063)
    bolt(knee,-s*.033,-.252,.186,.018)
    panel(knee,steel,0,-.333,.106,.156,.054,.039,.097)
    decal(knee,dark,0,-.331,.129,.094,.02)
    panel(knee,main,0,-.275,-.151,.081,.129,.047,.312)
    for(let i=0;i<3;i++)decal(knee,steel,0,-.268+i*.016,-.184,.041,.005,0,0,-1)
    panel(knee,steel,0,-.39,0,.211,.071,.214)
    // Layered shoulder and forearm shells.
    const sw = heavy?.403:swift?.257:.312
    loft(arm,main,0,0,0,[[-.128,sw,.28,0,s*.038],[-.066,sw+.039,.355,0,s*.034],[.082,sw,.36,0,s*.015],[.14,sw-.076,.255,0,-s*.018],[.156,sw-.126,.224,0,-s*.023]])
    loft(arm,paint,s*.066,.027,0,[[-.109,sw*.51,.283,0,s*.057],[-.023,sw*.654,.383,0,s*.027],[.078,sw*.704,.382],[.139,sw*.64,.274,0,-s*.063],[.145,sw*.54,.241,0,-s*.074]])
    panel(arm,paint,-s*.009,.103,0,sw*.53,.117,.353,0,0,s*.21)
    panel(arm,inset,s*.014,.077,-.183,sw*.503,.088,.044,0,0,s*.221)
    panel(arm,main,s*.014,.071,-.208,sw*.451,.054,.025,0,0,s*.221)
    for(let i=0;i<4;i++)decal(arm,dark,s*(-.013+i*.021),.073,-.224,.011,.041,-s*.27,0,-1)
    panel(arm,steel,s*.035,-.072,.15,sw*.78,.045,.064,0,0,-s*.24)
    panel(arm,inset,s*.069,-.021,.149,sw*.66,.052,.073,0,0,-s*.24)
    panel(arm,inset,s*.069,-.021,-.149,sw*.66,.052,.073,0,0,-s*.24)
    panel(arm,steel,s*.035,-.071,-.15,sw*.77,.043,.061,0,0,-s*.24)
    panel(arm,inset,s*.066,.045,.186,.127,.071,.019,0,0,s*.291)
    panel(arm,glow,s*.067,.045,.198,.083,.022,.009,0,0,s*.291)
    bolt(arm,s*.061,-.03,.187,.023)
    bolt(arm,s*.061,-.03,-.187,.023,-1)
    bolt(arm,s*.132,.011,.188,.02)
    bolt(arm,s*.132,.011,-.188,.02,-1)
    for(let j=0;j<2;j++){
      panel(arm,inset,s*(.028+.03*j),.167,.001,.018,.027,.156,0,0,-s*.31)
    }
    // Layered cuff and a shield over the exposed elbow joint.
    panel(elbow,main,0,.002,.083,.151,.136,.07,.08)
    panel(elbow,inset,0,.012,.119,.061,.065,.032,.08)
    bolt(elbow,0,.012,.137,.032)
    loft(elbow,main,0,0,0,[[-.295,.139,.173],[-.235,.192,.215,0,s*.016],[-.08,.226,.232,0,s*.024],[-.042,.179,.19,0,s*.018]])
    loft(elbow,paint,s*.061,-.161,.009,[[-.103,.116,.186],[-.067,.162,.239],[.049,.186,.251],[.101,.152,.206]],[-.05,0,-s*.139])
    for(let j=0;j<3;j++){
      decal(elbow,inset,s*.072,-.132-j*.022,.14,.08,.012,-s*.234)
      decal(elbow,dark,s*.072,-.132-j*.022,-.123,.08,.012,-s*.234,0,-1)
    }
    panel(elbow,main,s*.041,-.24,.076,.168,.042,.092,0,0,s*.19)
    panel(elbow,main,s*.041,-.24,-.076,.168,.042,.092,0,0,s*.19)
    panel(elbow,dark,s*.006,-.191,.112,.049,.136,.052)
    panel(elbow,glow,s*.006,-.186,.139,.015,.078,.008)
    panel(elbow,dark,s*.018,-.2,-.114,.052,.115,.043)
    panel(elbow,glow,s*.018,-.205,-.138,.016,.061,.008)
    panel(elbow,steel,0,-.289,0,.185,.039,.204)
    bolt(elbow,s*.075,-.24,.126,.022)
    bolt(elbow,s*.075,-.24,-.126,.022,-1)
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
    const buffer = new T.InterleavedBuffer(new Float32Array(core.length+shell.length),12)
    buffer.array.set(core)
    buffer.array.set(shell,core.length)
    geometry.setAttribute('position',new T.InterleavedBufferAttribute(buffer,3,0))
    geometry.setAttribute('normal',new T.InterleavedBufferAttribute(buffer,3,3))
    geometry.setAttribute('color',new T.InterleavedBufferAttribute(buffer,3,6))
    geometry.setAttribute('coating',new T.InterleavedBufferAttribute(buffer,3,9))
    const mesh = new T.Mesh(geometry,material)
    mesh.castShadow = true
    part.add(mesh)
    meshes.push([geometry,core.length/12])
  }
  pelvis.scale.set(width,1,width)
  return {pelvis,torso,head,limbs,meshes,jetNodes,glow}
}

// Deterministic, tileable brushed-metal detail. RG hold microscopic normal
// perturbations, B controls variation in reflectivity, A marks worn ridges.
function machineMarks(){
  const n=256,data=new Uint8Array(n*n*4)
  let seed=417
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let i=0;i<n*n;i++){
    data[i*4]=random()*255
    data[i*4+1]=random()*255
    data[i*4+2]=random()*255
  }
  for(let i=0;i<290;i++){
    const x=random()*n,y=random()*n,a=i%4?random()*.12:random()*PI
    const l=4+random()**3*51
    for(let j=0;j<l;j++){
      const p=((Math.floor(y+j*sin(a))%n)*n+(Math.floor(x+j*cos(a))%n+n)%n)*4
      data[p+3]=(random()*.54+.46)*254*sin(j*PI/l)
    }
  }
  const map=new T.DataTexture(data,n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}
const brushed=machineMarks()
function makeAlloy(){
  const material=new T.MeshStandardMaterial({vertexColors:true})
  material.onBeforeCompile=program=>{
    program.uniforms.machining={value:brushed}
    const shared='varying vec3 finishData; varying vec3 alloyPosition;\n'
    program.vertexShader='attribute vec3 coating;\n'+shared+
      program.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfinishData=coating; alloyPosition=position;')
    program.fragmentShader='uniform sampler2D machining;\n'+shared+
      program.fragmentShader.replace('#include <emissivemap_fragment>', `
        float illumination=finishData.x;
        float alloy=finishData.y;
        float edge=finishData.z;
        vec2 st=alloyPosition.xy+vec2(.84,.48)*alloyPosition.z;
        vec4 grain=texture2D(machining,st*2.63);
        vec4 patina=texture2D(machining,st*.83);
        float wear=(grain.w+.57*patina.w)*(.21+.68*edge);
        float polished=clamp(alloy+.29*edge+wear,0.,1.);
        roughnessFactor=clamp(.66-.46*polished+.18*(grain.b-.5)+.15*(patina.b-.5),.18,.78);
        metalnessFactor=polished;
        vec3 scuff=vec3(grain.xy-.5,patina.g-.5);
        normal=normalize(normal+scuff*(.048+.12*wear));
        vec3 viewDir=normalize(vViewPosition);
        float rim=pow(1.-clamp(dot(viewDir,normal),0.,1.),3.);
        float band=abs(reflect(-viewDir,normal).y-.26);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.48,.56),min(.46,wear));
        diffuseColor.rgb*=.91+.12*grain.b+.09*patina.r;
        totalEmissiveRadiance+=diffuseColor.rgb*(illumination+.065)
          +vec3(.097,.166,.248)*(rim+.15*(1.-smoothstep(0.,.39,band)))
          +polished*vec3(.15,.23,.34)*(1.-smoothstep(.0,.053,band));
      `)
  }
  return material
}

function makeThrusters() {
  // A fluted hot core, a turbulent outer sheath and drifting embers
  // share one batch per thruster. All coordinates are local to the nozzle.
  const points=[],params=[],indices=[]
  const segments=18,rows=22
  for(const shell of [0,1]){
    const base=points.length/3
    for(let j=0;j<=rows;j++)for(let i=0;i<segments;i++){
      const a=i*tau/segments,t=j/rows
      points.push(cos(a),-t,sin(a))
      params.push(shell,a)
      if(j===rows)continue
      const a0=base+i+j*segments,b0=base+(i+1)%segments+j*segments
      indices.push(a0,b0,b0+segments,a0,b0+segments,a0+segments)
    }
  }
  for(let i=0;i<20;i++){
    const base=points.length/3
    const a=i*2.4
    for(const sign of [-1,1,0]){
      points.push(cos(a),sign,sin(a))
      params.push(2,(i*.61803)%1)
    }
    indices.push(base,base+1,base+2)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(params,2))
  geometry.setIndex(indices)
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{energy:{value:new T.Color()},clock:{value:0}},
    vertexShader:`
      uniform float clock;
      varying vec3 plume;
      void main(){
        float t=-position.y;
        vec3 origin=modelMatrix[3].xyz;
        float phase=clock*9.0+dot(origin,vec3(.23,.34,.26));
        vec4 eye;
        if(uv.x>1.5){
          t=fract(clock*(1.7+uv.y)+uv.y*7.8+phase*.03);
          float spread=.055+(.086+.2*uv.y)*t;
          vec3 p=vec3(position.x*spread,-t-(position.y==0.?.066:0.),position.z*spread);
          eye=modelViewMatrix*vec4(p,1.);
          eye.x+=position.y*.0043;
          eye.y+=position.y*.0021;
          plume=vec3(2.,t,1.);
        }else{
          vec3 p=position;
          float eddy=sin(60.*t-phase*6.+sin(uv.y*5.));
          float turbulence=sin(uv.y*7.+t*9.-phase*3.1);
          float width=(.062+.06*uv.x)*(1.-.57*t+.09*sin(t*32.-phase));
          p.xz*=width*(1.+t*(.11*eddy+.36*turbulence));
          p.y*=.83+uv.x*.36;
          eye=modelViewMatrix*vec4(p,1.);
          vec3 radial=normalize(mat3(modelViewMatrix)*vec3(position.x,0.,position.z));
          plume=vec3(uv.x,t,abs(dot(normalize(eye.xyz),radial)));
        }
        gl_Position=projectionMatrix*eye;
      }
    `,
    fragmentShader:`
      varying vec3 plume;
      uniform vec3 energy;
      void main(){
        float t=plume.y;
        float heat=1.-smoothstep(.0,.94,t);
        float density=.19+.81*plume.z;
        float core=1.-step(.5,plume.x);
        vec3 hue=mix(energy,vec3(1.),heat*heat*core);
        float alpha=mix(.18,.74,core)*density*heat;
        if(plume.x>1.5)alpha=heat*.9;
        gl_FragColor=vec4(hue*(1.32+heat),alpha);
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
    cone.frustumCulled=false
    const bloom = new T.Sprite(halo)
    bloom.scale.setScalar(.74)
    bloom.position.y=-.11
    jet.add(cone,bloom)
    return jet
  })
  return {material,halo,exhausts}
}

// Hangar and combat rigs share the immutable interleaved buffers, including
// the GPU upload. Joint transforms and breakaway draw ranges stay independent.
const alloy=makeAlloy(), templates=[]
function instantiate(root,index){
  const template=templates[index]??=construct(new T.Group(),index,alloy)
  const copy=new Map()
  function duplicate(source){
    const target=source.clone(false)
    copy.set(source,target)
    if(source.isMesh){
      const geo=new T.BufferGeometry()
      for(const [name,data] of Object.entries(source.geometry.attributes))geo.setAttribute(name,data)
      target.geometry=geo
      copy.set(source.geometry,geo)
    }
    for(const child of source.children)target.add(duplicate(child))
    return target
  }
  const pelvis=duplicate(template.pelvis)
  root.add(pelvis)
  return {
    pelvis,torso:copy.get(template.torso),head:copy.get(template.head),glow:template.glow,
    meshes:template.meshes.map(([geo,n])=>[copy.get(geo),n]),
    jetNodes:template.jetNodes.map(([node,s])=>[copy.get(node),s]),
    limbs:template.limbs.map(limb=>Object.fromEntries(Object.entries(limb).map(([name,value])=>
      [name,name==='s'?value:copy.get(value)])))
  }
}

export function makeArmor() {
  const root = new T.Group()
  const muzzle = new T.Object3D()
  const {material:flame,halo,exhausts} = makeThrusters()
  const suits = []
  let rig, removed, phase=0, lean=0, aim=0, stride=0, air=0, turbine=0
  function setSuit(index) {
    if (rig) rig.pelvis.visible=false
    rig = suits[index] ??= instantiate(root,index)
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
    flame.uniforms.clock.value=time
    turbine+=dt*(flight?(boost?13:6):.48)
    air+=((flight?1:0)-air)*alpha
    aim += (shot-aim)*(shot>aim?1:alpha)
    stride += (flight? -stride:move-stride)*alpha
    phase += dt*(boost?15:10)*(.38+move*.62)
    const targetLean=flight?(boost?.926:.114+move*.449):.079+stride*(boost?.365:.197)
    lean += (targetLean*(1-aim*.52)-lean)*alpha
    const breathing=sin(time*2.78)
    const idle=(1-stride)*(1-air)*(1-aim)
    const turn=.123*idle+.022*idle*sin(time*1.7)
    const swing = sin(phase)*stride
    const jab = punch>0?Math.pow(Math.max(0,sin(PI*punch)),2):0
    const windup = punch>0?sin(PI*2*punch):0
    pelvis.position.x=idle*(.024+.012*sin(time*1.66))+.043*swing
    pelvis.position.y=1.102+.041*air*breathing+.003*breathing-stride*(.028+.046*cos(phase)**2)-.079*jab
    pelvis.rotation.set(-lean,.088*swing-turn,-bank*(flight?.389:.101)-idle*.029)
    torso.rotation.set(.024*breathing-.211*jab,-.222*swing+.593*jab-.27*windup+turn*1.58,.063*swing+.046*idle-.06*air*breathing)
    head.rotation.set(.78*lean+.56*pitch+.019*breathing-.09*idle,-.52*torso.rotation.y+.126*sin(.97*time)*idle,-.51*pelvis.rotation.z-.024*idle)
    for(const {hip,knee,foot,arm,elbow,pack,rotor,s} of limbs) {
      const step=s*swing
      const recovery=s*cos(phase)*stride
      const flex=T.MathUtils.lerp(.22+.343*stride+1.02*Math.max(0,recovery)+.38*Math.max(0,-step),
        boost?.248+s*.083:(s>0?.832:.384)+.075*breathing,air)
      const runAngle=lean+.103+.167*stride+.658*step+.166*recovery+.219*jab+s*.123*idle
      hip.rotation.set(T.MathUtils.lerp(runAngle,boost?.099+s*.13:s>0?.695:.129,air),s*-.142,s*(.152+.043*idle-.047*stride))
      knee.rotation.x=-flex-.357*jab
      foot.rotation.x=T.MathUtils.lerp(lean-hip.rotation.x-knee.rotation.x-.568*Math.max(0,-step)-.433*Math.max(0,recovery),-.274,air)
      foot.rotation.z=-s*.172*idle
      pack.rotation.x=.046*(1-air)-.39*lean*air
      pack.rotation.z=s*(.083+.042*air+bank*.078)
      rotor.rotation.z=s*turbine
      const right=s===1
      const extend=right ? Math.max(aim,jab) : 0
      const armSwing=T.MathUtils.lerp(-.341-.242*stride-.834*step+.106*s*idle,-.389-lean*.24+s*.086,air)+breathing*.021
      const shoulderAngle=PI/2+pitch+lean-torso.rotation.x
      arm.rotation.x=T.MathUtils.lerp(armSwing,shoulderAngle-.093,extend)
      arm.rotation.z=s*T.MathUtils.lerp(.229+.155*air+.027*breathing,.041,extend)
      arm.rotation.y=-torso.rotation.y*extend+.109*s-.14*idle
      elbow.rotation.x=T.MathUtils.lerp(T.MathUtils.lerp(.671+stride*.456-.357*step,.237,air)+(!right?.91*jab:0),.092,extend)
    }
    exhausts.forEach((group,i)=>{
      group.visible=flight
      if(!flight) return
      const pulse=1+sin(time*47+i)*.087+sin(time*81+i*3)*.093
      group.children[0].scale.y=(boost?1.77:.83)*pulse
      group.children[1].scale.setScalar((boost?1.08:.786)*pulse)
    })
  }
  setSuit(0)
  pose()
  return {root,setSuit,pose,muzzle}
}
