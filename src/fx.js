import * as T from 'three'
import {mobileGPU} from './device.js'

const random = Math.random
const rand = (a,b) => a+(b-a)*random()
const tau = Math.PI*2
const V = T.Vector3
const Y = new V(0,1,0)
const fire = [0xff4515,0xff8219,0xffd969]
const stone = [0x847873,0x313947,0x617387,0x32303c,0x60606a]
const steel = [0x394557,0x8292a8,0x182234,0xb4bac4]
const glass = [0x89bdd4,0xd1eefa,0x64a3c8,0x8093b4]
const soot = [0x605f68,0x867c7d,0x505169,0x404050]
const cement = [0xa89a91,0x9b9392,0xb7ada2,0x837977]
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
    // Red carries diffuse light, green the hot folds, alpha the cloud density.
    const p=sat((1-d)*1.25+(n-.56)*1.5-.23)*sat((1-d)*5)
    data[k]=Math.floor(sat(n*.88+.32+(.5-y)*.56)*255)
    data[k+1]=Math.floor(sat(1-Math.abs(.55-n)*3.8)*255)
    data[k+3]=Math.floor(p*p*(3-2*p)*255)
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
        float radius=length(instanceMatrix[0].xy);
        tint=vec4(instanceColor,abs(fade)*smoothstep(.18,1.7+radius*.43,-p.z));
        if(fade<0.) tint.a=-tint.a;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 tex;
      varying vec4 tint;
      uniform sampler2D ash;
      void main(){
        ${smoke ? `
          vec4 cloud=texture2D(ash,tex);
          gl_FragColor=vec4(tint.rgb*cloud.r,cloud.a*tint.a);
        ` : `
          vec2 c=tex*2.0-1.0;
          float r=dot(c,c);
          float a=pow(max(0.,1.-r),3.)/(1.+8.*r);
          if(tint.a<0.){
            vec4 soot=texture2D(ash,tex);
            float heat=soot.g*soot.a;
            vec3 flameColor=tint.rgb*vec3(1.,.56,.34)*(1.+heat);
            flameColor+=vec3(.93,.45,.13)*heat*heat;
            gl_FragColor=vec4(flameColor,-tint.a*(.76*soot.a+.38*a));
          } else gl_FragColor=vec4(tint.rgb,tint.a*a);
        `}
        #include <colorspace_fragment>
      }`
  })
}

// The sky reflection sweeps across each tumbling pane. Do this at the
// vertices so the whole spray costs one opaque draw and needs no env map.
function shardMaterial(){
  return new T.ShaderMaterial({
    side:T.DoubleSide,
    vertexShader:`
      varying vec3 tint;
      void main(){
        mat4 m=modelViewMatrix*instanceMatrix;
        vec3 n=normalize(m[2].xyz);
        vec3 v=normalize(m[3].xyz);
        vec3 r=reflect(v,n)*mat3(viewMatrix);
        float sun=pow(max(dot(r,normalize(vec3(-.55,.4,.53))),0.),24.);
        float rim=pow(1.-abs(dot(n,v)),3.);
        tint=instanceColor*(.14+.76*smoothstep(-.3,.6,r.y))+vec3(sun*4.+rim*.9);
        gl_Position=projectionMatrix*m*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 tint;
      void main(){
        gl_FragColor=vec4(tint,1.);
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
  // Independent limits keep inputs responsive when several towers fall at
  // once. Projectile beams and combat feedback always have their own space.
  const limits={
    chunk:mobileGPU?180:420, glass:mobileGPU?190:460,
    smoke:mobileGPU?60:160, ground:mobileGPU?28:60, spark:mobileGPU?380:960,
    ember:mobileGPU?96:220, flame:mobileGPU?64:168,
    comet:mobileGPU?14:36, flash:64, wave:32, laser:60
  }
  const live=Object.fromEntries(Object.keys(limits).map(k=>[k,0]))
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
  const debris=batch(fragmentGeometry(),new T.MeshStandardMaterial({roughness:.52,metalness:.39}),limits.chunk)
  const pane=new T.BufferGeometry()
  pane.setAttribute('position',new T.Float32BufferAttribute([-.5,-.4,0,.49,-.2,0,.16,.61,0],3))
  const shard=batch(pane,shardMaterial(),limits.glass)
  const smoke=batch(new T.PlaneGeometry(),billboard(ash,true),limits.smoke+limits.ground,1)
  const halo=batch(new T.PlaneGeometry(),billboard(ash,false),limits.flash*2+limits.flame+limits.comet,2)
  const wave=batch(new T.RingGeometry(.63,1,80),waveMaterial(),limits.wave,3)
  const streak=batch(new T.CylinderGeometry(1,.14,1,4,1,false),new T.MeshBasicMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false
  }),limits.spark+limits.ember+limits.comet,4)
  const laser=batch(new T.CylinderGeometry(1,1,1,12,1,false),laserMaterial(),limits.laser,5)

  const active=[], pool=[], collapses=[]
  const origin=new V(),dir=new V(),outward=new V()
  const particle=()=>({pos:new V(),vel:new V(),col:new T.Color(),axis:new V()})
  const discarded=particle()
  const flash=(size,color,opacity)=>{
    transform.scale.set(size,size,1)
    halo(color,opacity)
  }
  function emit(kind,pos,color,size,life){
    if(live[kind]>=limits[kind]) return discarded
    live[kind]++
    const p=pool.pop()||particle()
    p.pos.copy(pos)
    p.vel.set(0,0,0)
    p.col.set(color)
    p.size=size
    p.life=life
    p.age=0
    p.kind=kind
    p.angle=random()*tau
    p.spin=rand(-1,1)
    p.next=0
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
    return p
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
  function dust(pos,size,ground=false){
    const p=emit(ground?'ground':'smoke',pos,pick(ground?cement:soot),size,ground?rand(3.7,5.5):rand(1.8,3.8))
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

  // Keep the cone outside the facade even for oblique and roof hits.
  function launch(p,normal,speed,spread,lift){
    p.vel.randomDirection().multiplyScalar(spread)
    p.vel.addScaledVector(normal,1+Math.max(0,-p.vel.dot(normal)))
    p.vel.multiplyScalar(speed)
    p.vel.y+=lift
    return p
  }
  function spray(pos,normal,strength){
    const count=Math.ceil(strength*(mobileGPU?8:17))
    for(let i=0;i<count;i++){
      const p=emit('glass',pos,pick(glass),rand(.09,.47)*strength,rand(1.18,2.42))
      p.spin=rand(7,18)*(i%2?1:-1)
      p.axis.set(rand(.22,.83),rand(.65,1.46),1)
      launch(p,normal,rand(4,16),1.23,rand(1,6))
    }
    for(let i=0;i<count*1.35;i++){
      const p=emit('spark',pos,pick(fire),rand(.013,.042),rand(.19,.64))
      launch(p,normal,rand(12,33),.88,rand(0,6))
    }
    for(let i=0;i<count*.39;i++){
      const p=chunk(pos,stone,rand(.09,.43)*strength,1)
      launch(p,normal,rand(4,11),.78,rand(1,6))
    }
  }
  function chip(point,normal,power=.6){
    const strength=.35+.78*sat(power)
    origin.copy(point).addScaledVector(normal,.12)
    emit('flash',origin,0xffb665,4.6*strength,.145)
    spray(origin,normal,strength)
    for(let i=0;i<(mobileGPU?1:2);i++){
      const p=launch(dust(origin,rand(2.5,4.4)*strength),normal,rand(2,5),.7,.5)
      p.life=rand(.7,1.28)
    }
  }

  function rupture(pos,normal,size){
    emit('flash',pos,0xff9d46,size*2.7,.36)
    spray(pos,normal,Math.min(1.5,size*.2))
    const n=mobileGPU?3:5
    for(let i=0;i<n;i++){
      const flame=fireball(pos,size*rand(.64,1.23),pick(fire))
      launch(flame,normal,rand(.5,1.3)*size,.78,2)
      if(i%2===0){
        const cloud=dust(pos,size*rand(1.4,2.1))
        launch(cloud,normal,rand(4,10),.65,rand(2,6))
      }
    }
    const comet=emit('comet',pos,0xff7020,rand(.08,.17),rand(.8,1.48))
    launch(comet,normal,rand(9,18),.8,rand(6,14))
  }

  function collapse(pos,w,d,h,point,normal){
    const size=T.MathUtils.clamp(Math.sqrt(w*d)*.32,3.6,10)
    origin.set(0,h*.48,d*.5).add(pos)
    if(point) origin.copy(point)
    outward.set(0,0,1)
    if(normal && normal.lengthSq()>.01) outward.copy(normal).normalize()
    origin.addScaledVector(outward,.25)
    rupture(origin,outward,size*1.35)
    const angle=Math.atan2(outward.z,outward.x)
    collapses.push({base:pos.clone(),w,d,h,size,angle,t:0,next:.09,landed:false})
  }

  // Project a radial sweep onto a rectangular footprint so blasts stay on
  // the perimeter of the tower as it sinks. No particle starts in the core.
  function wall(c,a,y){
    const x=Math.cos(a),z=Math.sin(a),r=.5/Math.max(Math.abs(x),Math.abs(z))
    outward.set(x,0,z)
    origin.set(c.w*x*r,y,c.d*z*r).add(c.base).addScaledVector(outward,.32)
  }
  function impact(c){
    c.landed=true
    ring(c.base,0xffab65,Math.max(c.w,c.d)*1.38+8)
    const n=mobileGPU?13:26
    for(let i=0;i<n;i++){
      wall(c,c.angle+tau*(i+random()*.5)/n,.6)
      const cloud=dust(origin,c.size*rand(1.7,2.8),true)
      cloud.vel.copy(outward).multiplyScalar(rand(15,29))
      cloud.vel.y=rand(.7,2.8)
      if(i%3===0){
        emit('flash',origin,0xff8f32,c.size*2,.37)
        scatter(origin,12,2,0xff9938,5)
        const jet=fireball(origin,c.size,pick(fire))
        launch(jet,outward,rand(7,13),.44,3)
      }
      for(let j=0;j<3;j++){
        const p=chunk(origin,stone,rand(.16,.74),1)
        launch(p,outward,rand(6,18),.7,rand(2,7))
      }
    }
  }
  function advanceCollapse(c,dt){
    c.t+=dt
    if(!c.landed && c.t>=1.45) impact(c)
    while(c.next<c.t && c.next<2.3){
      const u=c.next/1.45
      const level=u<1 ? (.15+random()*.69)*(1-u*u)*c.h : random()*1.8
      c.angle+=rand(1.6,2.5)
      wall(c,c.angle,.7+level)
      const strength=u<1?rand(.74,1.17):rand(.35,.74)
      rupture(origin,outward,c.size*strength)
      c.next+=(u<1?.102:.186)*(mobileGPU?1.32:1)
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
      case 'comet':{
        vel.y-=25*dt
        pos.addScaledVector(vel,dt)
        if(pos.y<.1){
          pos.y=.1
          scatter(pos,6,.6,color,2.3)
          p.age=p.life
          break
        }
        if(p.age>=p.next){
          p.next+=mobileGPU?.16:.09
          const trail=emit('ember',pos,color,.023,.56)
          trail.vel.copy(vel).multiplyScalar(.12)
          if(!mobileGPU || t<.4){
            const puff=dust(pos,rand(1.3,2.6))
            puff.life=.68
          }
        }
        transform.position.copy(pos)
        flash(size*17,color,f)
        transform.quaternion.setFromUnitVectors(Y,dir.copy(vel).normalize())
        transform.scale.set(size*f,vel.length()*.075,size*f)
        streak(tint.copy(color).lerp(tintWhite,.43).multiplyScalar(f*2))
        break
      }
      case 'glass':
      case 'chunk':{
        const isGlass=p.kind==='glass'
        if(isGlass) vel.multiplyScalar(1/(1+dt*.81))
        vel.y-=(isGlass?17:24)*dt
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
        if(isGlass) shard(color)
        else debris(color)
        break
      }
      case 'flame':{
        vel.multiplyScalar(1/(1+dt*2.15))
        vel.y+=dt*5
        pos.addScaledVector(vel,dt)
        transform.position.copy(pos)
        transform.rotation.z=p.angle+t*p.spin
        const scale=size*(.49+1.17*sat(t*4.6)-.66*t)
        transform.scale.set(scale,scale*(1+t*.36),1)
        halo(tint.copy(color).lerp(tintWhite,.32*f*f),-sat(f*1.45)*.81)
        break
      }
      case 'ground':
      case 'smoke':{
        // Radial dust slows sharply at the curb, rolls upward, then drifts.
        const ground=p.kind==='ground'
        const spin=p.angle+p.spin*p.age*1.9
        const drag=1/(1+dt*(ground?1.48:.95))
        vel.x=vel.x*drag+dt*(1.1+Math.sin(spin)*1.52)
        vel.z=vel.z*drag+dt*Math.cos(spin)*1.52
        vel.y+=(ground?1.14-vel.y:2.87-vel.y)*dt
        pos.addScaledVector(vel,dt)
        pos.y=Math.max(pos.y,.25)
        transform.position.copy(pos)
        transform.rotation.z=p.angle+t*p.spin*1.65
        transform.scale.setScalar(size*(.32+Math.sqrt(t)))
        const heat=(ground?.19:.58)*sat(1-p.age*1.65)
        smoke(tint.copy(color).lerp(tintAmber,heat),sat(p.age*6+.08)*f*.89)
        break
      }
    }
  }
  const tintWhite=new T.Color(0xffffff),tintAmber=new T.Color(0xff8634)
  function update(dt){
    for(let i=collapses.length-1;i>=0;i--){
      const c=collapses[i]
      advanceCollapse(c,dt)
      if(c.t>=2.3) collapses.splice(i,1)
    }
    for(const b of batches) b.mesh.count=0
    for(let i=active.length-1;i>=0;i--){
      const p=active[i]
      if(p.age>=p.life){
        live[p.kind]--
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
        for(const attr of [mesh.instanceMatrix,mesh.instanceColor,fade]){
          attr.clearUpdateRanges()
          attr.addUpdateRange(0,mesh.count*attr.itemSize)
          attr.needsUpdate=true
        }
      }
    }
  }
  function clear(){
    for(const p of active) pool.push(p)
    for(const kind in live) live[kind]=0
    active.length=collapses.length=0
    for(const {mesh} of batches) mesh.count=0
  }
  return {burst,beam,ring,shed,chip,collapse,update,clear}
}
