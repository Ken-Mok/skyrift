import * as T from 'three'

const random = Math.random
const rand = (a,b) => a+(b-a)*random()
const tau = Math.PI*2
const V = T.Vector3
const Y = new V(0,1,0)
const fire = [0xff4515,0xff8219,0xffd969]
const stone = [0x847873,0x313947,0x617387,0x32303c,0x60606a]
const steel = [0x394557,0x8292a8,0x182234,0xb4bac4]
const pick = list => list[Math.floor(random()*list.length)]
const sat = n => Math.min(1,Math.max(0,n))

function fragmentGeometry(){
  const geo=new T.BoxGeometry()
  const positions=geo.attributes.position
  for(let i=0;i<positions.count;i++){
    const v=new V().fromBufferAttribute(positions,i)
    const edge=v.z>0 && v.y<0
    if(v.x<0) v.y*=.66
    if(edge) v.z-=.29
    if(v.y>0) v.x+=.14
    positions.setXYZ(i,v.x,v.y,v.z)
  }
  geo.computeVertexNormals()
  return geo
}

// A tile of turbulent smoke with an irregular feathered edge. Calculate it
// once so billboards in a collapse cost a single texture sample per fragment.
function ashTexture(){
  const size=128, data=new Uint8Array(size*size*4)
  const table=Float32Array.from({length:256*256},random)
  const lerp=T.MathUtils.lerp
  const ease=n=>n*n*(3-2*n)
  function noise(x,y){
    const i=Math.floor(x),j=Math.floor(y)
    const u=ease(x-i),v=ease(y-j), k=i+j*256
    return lerp(lerp(table[k],table[k+1],u),lerp(table[k+256],table[k+257],u),v)
  }
  for(let j=0;j<size;j++) for(let i=0;i<size;i++){
    const x=i/size,y=j/size,d=Math.hypot(x-.5,y-.5)*2,k=(i+j*size)*4
    let n=0
    for(let f=5,a=.55;f<180;f*=2,a*=.52) n+=noise(x*f,y*f)*a
    const p=sat((1-d)*(n*1.9+.2)-.09)
    data[k]=data[k+1]=data[k+2]=Math.floor(sat(n*.99+.13)*255)
    data[k+3]=Math.floor(p*255)
  }
  const tex=new T.DataTexture(data,size,size)
  tex.magFilter=T.LinearFilter
  tex.minFilter=T.LinearMipmapLinearFilter
  tex.generateMipmaps=true
  tex.needsUpdate=true
  return tex
}

function billboard(texture,smoke){
  return new T.ShaderMaterial({
    uniforms:{ash:{value:texture}}, transparent:true, depthWrite:false,
    blending:smoke?T.NormalBlending:T.AdditiveBlending,
    vertexShader:`
      varying vec2 tex;
      varying vec4 tint;
      attribute float fade;
      void main(){
        tex=uv;
        vec4 p=modelViewMatrix*instanceMatrix[3];
        p.xy+=mat2(instanceMatrix)*position.xy;
        tint=vec4(instanceColor,abs(fade)*smoothstep(0.2,2.1,-p.z));
        if(fade<0.) tint.a=-tint.a;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 tex;
      varying vec4 tint;
      uniform sampler2D ash;
      void main(){
        ${smoke ? 'gl_FragColor=texture2D(ash,tex)*tint;' : `
          vec2 c=tex*2.0-1.0;
          float r=dot(c,c);
          float a=pow(max(0.,1.-r),3.)/(1.+8.*r);
          if(tint.a<0.){
            vec4 soot=texture2D(ash,tex);
            float density=smoothstep(.04,.81,soot.a*soot.r);
            vec3 flameColor=tint.rgb*(.38+density*.91);
            gl_FragColor=vec4(flameColor,-tint.a*(.76*density+.4*a));
          } else gl_FragColor=vec4(tint.rgb,tint.a*a);
        `}
        #include <colorspace_fragment>
      }`
  })
}

// Project a radial falloff across the cylinder in view space. The narrow
// white core and the halo share geometry, including for steep downward shots.
function laserMaterial(){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      varying vec3 eye, axis, radial, tint;
      void main(){
        mat4 m=modelViewMatrix*instanceMatrix;
        vec4 p=m*vec4(position,1.);
        eye=p.xyz;
        axis=normalize(m[1].xyz);
        radial=mat3(m)*vec3(position.x,0.,position.z)/max(length(m[0].xyz),.00001);
        tint=instanceColor;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 eye, axis, radial, tint;
      void main(){
        vec3 side=cross(eye,axis);
        float x=abs(dot(radial,side))/max(length(side),.00001);
        float alpha=(1.-smoothstep(.07,.35,x))+.52*pow(max(0.,1.-x),3.);
        gl_FragColor=vec4(mix(tint,vec3(1.),1.-smoothstep(.052,.133,x)),alpha);
        #include <colorspace_fragment>
      }`
  })
}

function waveMaterial(){
  return new T.ShaderMaterial({
    side:T.DoubleSide,forceSinglePass:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      varying vec3 tint;
      varying vec2 xy;
      attribute float fade;
      varying float alpha;
      void main(){
        tint=instanceColor;
        alpha=fade;
        xy=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 tint;
      varying vec2 xy;
      varying float alpha;
      void main(){
        float r=length(xy);
        float rim=smoothstep(.924,.975,r);
        float a=(.35*smoothstep(.64,.96,r)+.84*rim)*(1.-smoothstep(.978,.998,r));
        gl_FragColor=vec4(tint+.3*rim,alpha*a);
        #include <colorspace_fragment>
      }`
  })
}

export function makeFX(scene){
  const ash=ashTexture(), batches=[]
  const transform=new T.Object3D(), tint=new T.Color()
  function batch(geo,mat,max,order=0){
    const mesh=new T.InstancedMesh(geo,mat,max)
    mesh.frustumCulled=false
    mesh.count=0
    mesh.renderOrder=order
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.setColorAt(0,tint)
    mesh.instanceColor.setUsage(T.DynamicDrawUsage)
    const fade=new T.InstancedBufferAttribute(new Float32Array(max),1).setUsage(T.DynamicDrawUsage)
    geo.setAttribute('fade',fade)
    scene.add(mesh)
    batches.push({mesh,fade})
    return (color,opacity=1)=>{
      if(mesh.count===max) return
      const i=mesh.count++
      transform.updateMatrix()
      mesh.setMatrixAt(i,transform.matrix)
      mesh.setColorAt(i,color)
      fade.setX(i,opacity)
    }
  }
  const debris=batch(fragmentGeometry(),new T.MeshStandardMaterial({roughness:.52,metalness:.39}),512)
  const smoke=batch(new T.PlaneGeometry(),billboard(ash,true),240,1)
  const halo=batch(new T.PlaneGeometry(),billboard(ash,false),480,2)
  const wave=batch(new T.RingGeometry(.63,1,80),waveMaterial(),32,3)
  const streak=batch(new T.CylinderGeometry(1,.14,1,4,1,false),new T.MeshBasicMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false
  }),1400,4)
  const laser=batch(new T.CylinderGeometry(1,1,1,12,1,false),laserMaterial(),60,5)

  const active=[], pool=[], collapses=[]
  const origin=new V(),dir=new V()
  const flash=(size,color,opacity)=>{
    transform.scale.set(size,size,1)
    halo(color,opacity)
  }
  function emit(kind,pos,color,size,life){
    const p=pool.pop()||{pos:new V(),vel:new V(),col:new T.Color(),axis:new V()}
    p.pos.copy(pos)
    p.vel.set(0,0,0)
    p.col.set(color)
    p.size=size
    p.life=life
    p.age=0
    p.kind=kind
    p.angle=random()*tau
    p.spin=rand(-1,1)
    active.push(p)
    return p
  }
  function scatter(pos,n,size,color,up=0){
    for(let i=0;i<n;i++){
      const spark=emit('spark',pos,random()<.68?color:0xffd779,rand(.015,.04)*Math.sqrt(size),rand(.18,.58))
      spark.vel.randomDirection().multiplyScalar(rand(6,20)*Math.sqrt(size))
      spark.vel.y+=up
    }
  }
  function chunk(pos,palette,size,speed,plates=false){
    const p=emit('chunk',pos,pick(palette),size,rand(1.2,2.15))
    p.vel.randomDirection().multiplyScalar(rand(.55,1)*speed)
    p.vel.y=Math.abs(p.vel.y)+speed*.22
    p.axis.set(plates?.18:rand(.33,1),rand(.6,1.3),rand(.5,.9))
    p.spin=rand(-11,11)
  }
  function fireball(pos,size,color){
    const p=emit('flame',pos,color,size,rand(.35,.82))
    p.vel.randomDirection().multiplyScalar(size*.63)
    p.vel.y+=rand(1,2.4)
    const ember=emit('ember',pos,pick(fire),rand(.011,.029),rand(1.25,2.33))
    ember.vel.randomDirection().multiplyScalar(rand(2,6))
    ember.vel.y=Math.abs(ember.vel.y)+2
    return p
  }
  function dust(pos,size){
    const p=emit('smoke',pos,pick([0x726e79,0x8e8383,0x54536a,0x464858]),size,rand(1.8,3.8))
    p.vel.set(rand(-.9,1.6),rand(1,3),rand(-1,1))
    return p
  }
  function burst(pos,color,size){
    emit('flash',pos,color,size*4.7,rand(.18,.28))
    scatter(pos,Math.floor(8+size*10),size,color,size)
    if(size<1) return
    for(let i=0;i<size*3;i++){
      origin.randomDirection().multiplyScalar(size*rand(.1,.52)).add(pos)
      fireball(origin,rand(.8,1.48)*size,i%2?color:pick(fire))
      chunk(origin,stone,rand(.032,.139)*size,rand(6,12))
      if(i%2===0) dust(origin,size*1.42)
    }
  }
  function beam(start,end,color,width){
    const p=emit('laser',start,color,width,.129)
    p.pos.lerp(end,.5)
    p.axis.subVectors(end,start)
    p.length=p.axis.length()
    p.axis.normalize()
    emit('flash',start,color,width*11,.107)
  }
  function ring(pos,color,radius){
    const p=emit('wave',pos,color,radius,.46)
    p.pos.y+=.135
  }
  function shed(pos,color){
    burst(pos,color,1.34)
    ring(pos,color,4)
    for(let i=0;i<20;i++){
      const a=tau*i/20
      origin.set(Math.sin(a)*.39,rand(-.73,.8),Math.cos(a)*.39).add(pos)
      chunk(origin,steel,rand(.21,.45),rand(4,10),true)
      scatter(origin,3,.46,color,3)
    }
  }

  // Follow the sinking tower's perimeter, moving the plumes toward street level.
  function collapse(pos,w,d,h){
    const c={base:pos.clone(),w,d,h,t:0,next:0}
    collapses.push(c)
    ring(pos,0xff873a,Math.max(w,d)*.98)
    for(let i=0;i<4;i++) blastWall(c,.08+random()*.65)
  }
  function blastWall(c,level){
    const side=random()<.5, sign=random()<.5?1:-1
    const dx=side?sign:rand(-1,1), dz=side?rand(-1,1):sign
    origin.set(dx*(c.w*.5+.45),level*c.h+.5,dz*(c.d*.5+.45)).add(c.base)
    const color=pick(fire)
    emit('flash',origin,color,9,.31)
    scatter(origin,13,2.1,color,4)
    for(let i=0;i<6;i++){
      chunk(origin,stone,rand(.17,.87),rand(6,15))
      const ember=fireball(origin,rand(2,5),pick(fire))
      ember.vel.x+=dx*3
      ember.vel.z+=dz*3
      if(i%2) continue
      const cloud=dust(origin,rand(6,12))
      cloud.vel.x+=dx*2
      cloud.vel.z+=dz*2
    }
  }

  function drawParticle(p,dt){
    const t=p.age/p.life, f=1-t, size=p.size, color=p.col
    const {pos,vel}=p
    transform.position.copy(pos)
    transform.quaternion.identity()
    switch(p.kind){
      case 'wave':
        transform.rotation.x=-Math.PI*.5
        transform.scale.setScalar(size*(1-.93*f*f))
        wave(color,f)
        break
      case 'laser':{
        transform.quaternion.setFromUnitVectors(Y,p.axis)
        const w=size*f*3.88
        transform.scale.set(w,p.length,w)
        laser(color)
        break
      }
      case 'flash':
        flash(size*(.77+.33*t),color,f*f)
        flash(size*.32,tint.set(0xfff5de),f)
        break
      case 'ember':
      case 'spark':{
        if(p.kind==='ember'){
          vel.x+=Math.sin(p.angle+p.age*8)*dt*3
          vel.multiplyScalar(1/(1+dt*1.1))
        } else {
          vel.y-=15*dt
          vel.multiplyScalar(1/(1+dt*3.5))
        }
        pos.addScaledVector(vel,dt)
        if(pos.y<0){pos.y=0; vel.y=Math.abs(vel.y)*.48}
        const w=size*(.32+.68*f)
        transform.position.copy(pos)
        transform.quaternion.setFromUnitVectors(Y,dir.copy(vel).normalize())
        transform.scale.set(w,Math.max(vel.length()*.047,w*3),w)
        streak(tint.copy(color).lerp(tintWhite,.14*f).multiplyScalar(f))
        break
      }
      case 'chunk':{
        vel.y-=24*dt
        pos.addScaledVector(vel,dt)
        if(pos.y<size*.3){
          pos.y=size*.3
          vel.y=Math.abs(vel.y)*.42
          vel.multiplyScalar(.74)
          p.spin*=.65
        }
        transform.position.copy(pos)
        p.angle+=dt*p.spin
        transform.rotation.set(p.angle,p.angle*1.5,p.angle*.66)
        transform.scale.copy(p.axis).multiplyScalar(size*sat(f*4))
        debris(color)
        break
      }
      case 'flame':
        pos.addScaledVector(vel,dt)
        transform.position.copy(pos)
        transform.rotation.z=p.angle+t*p.spin
        flash(size*(1.33-t*.83),color,-sat(f*1.58)*.78)
        break
      case 'smoke':
        pos.addScaledVector(vel,dt)
        transform.position.copy(pos)
        transform.rotation.z=p.angle+t*p.spin
        transform.scale.setScalar(size*(.29+Math.sqrt(t)))
        smoke(tint.copy(color).lerp(tintAmber,.62*sat(1-t*4)),sat(t*6)*f*.91)
        break
    }
  }
  const tintWhite=new T.Color(0xffffff),tintAmber=new T.Color(0xff8634)
  function update(dt){
    for(let i=collapses.length-1;i>=0;i--){
      const c=collapses[i]
      c.t+=dt
      while(c.next<c.t && c.next<1.8){
        blastWall(c,random()**2*(1-c.next/1.8))
        c.next+=.091
      }
      if(c.t>=1.8) collapses.splice(i,1)
    }
    for(const b of batches) b.mesh.count=0
    for(let i=active.length-1;i>=0;i--){
      const p=active[i]
      if(p.age>=p.life){
        active[i]=active.at(-1)
        active.pop()
        pool.push(p)
      }else{
        drawParticle(p,dt)
        p.age+=dt
      }
    }
    for(const {mesh,fade} of batches){
      mesh.visible=mesh.count>0
      if(mesh.visible){
        mesh.instanceMatrix.needsUpdate=true
        mesh.instanceColor.needsUpdate=true
        fade.needsUpdate=true
      }
    }
  }
  function clear(){
    for(const p of active) pool.push(p)
    active.length=collapses.length=0
    for(const {mesh} of batches) mesh.count=0
  }
  return {burst,beam,ring,shed,collapse,update,clear}
}
