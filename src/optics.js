import * as T from 'three'
import {mobileGPU} from './device'

// The scene is drawn in linear RGB. Extract bright pixels before downsampling
// so small lamps and moving thrusters contribute to the lens glow.
const vertexShader=`
varying vec2 coords;
void main(){
  coords=uv;
  gl_Position=vec4(position.xy,0.,1.);
}`
const bright=`
uniform sampler2D source;
uniform vec2 pixel;
varying vec2 coords;
vec3 gate(vec2 p){
  vec3 c=min(texture2D(source,p).rgb,vec3(5.));
  float peak=max(c.r,max(c.b,c.g));
  return c*smoothstep(.33,1.22,peak);
}
void main(){
  vec2 h=pixel*.76;
  vec3 b=gate(coords-h)+gate(coords+h)+gate(coords+vec2(h.x,-h.y))+gate(coords+vec2(-h.x,h.y));
  gl_FragColor=vec4(.25*b,1.);
}`
const blur=`
uniform sampler2D source;
uniform vec2 pixel;
varying vec2 coords;
void main(){
  vec3 c=texture2D(source,coords).rgb*.227027;
  c+=(texture2D(source,coords+pixel*1.384615).rgb+texture2D(source,coords-pixel*1.384615).rgb)*.316216;
  c+=(texture2D(source,coords+pixel*3.230769).rgb+texture2D(source,coords-pixel*3.230769).rgb)*.070270;
  gl_FragColor=vec4(c,1.);
}`
const grade=`
uniform sampler2D frameTex,glow1,glow2,zBuffer,shadowZ;
uniform vec2 texel;
uniform vec2 range;
uniform mat4 toShadow;
uniform float zoom;
uniform bool high,msaa;
uniform bool shadow;
uniform float speed;
varying vec2 coords;
float viewDepth(vec2 t){
  float z=texture2D(zBuffer,t).x;
  return range.x*range.y/(range.y-z*(range.y-range.x));
}
// Ambient creases, evaluated in a world-scale radius around a pixel. Reject
// differences extending across the foreground silhouette or the sky.
float crease(vec2 offset,float here,float scale){
  float d=(here-viewDepth(coords+offset))*scale;
  return smoothstep(.015,.22,d)*(1.-smoothstep(.33,1.05,d));
}
float occlusion(float d){
  float radius=clamp(d*.032,.15,1.85);
  vec2 delta=zoom*texel*radius/d;
  float v=0.;
  vec2 p=vec2(.15,.09);
  for(int i=0;i<6;i++){
    vec2 o=p*delta;
    v+=crease(o,d,1./radius)+crease(-o,d,1./radius);
    p=mat2(.82,-1.09,1.09,.82)*p;
  }
  return min(.45,.062*v)*(1.-smoothstep(36.,110.,d));
}
float shadowTap(vec3 p,vec2 o){
  return step(texture2D(shadowZ,p.xy+o/1536.).r+.00038,p.z);
}
float shadowMask(float z){
  vec4 projection=toShadow*vec4(coords*2.-1.,z*2.-1.,1.);
  vec3 p=projection.xyz/projection.w*.5+.5;
  vec3 edge=abs(p-.5);
  float fade=1.-smoothstep(.38,.495,max(edge.z,max(edge.x,edge.y)));
  if(fade<.001)return 0.;
  float m=shadowTap(p,vec2(0.))*2.;
  m+=shadowTap(p,vec2(-.5,.9))+shadowTap(p,vec2(.9,.5));
  m+=shadowTap(p,vec2(.5,-.9))+shadowTap(p,vec2(-.9,-.5));
  return m*fade/6.;
}
float luma(vec3 c){return dot(c,vec3(.22,.67,.11));}
void main(){
  vec2 radial=coords-.5;
  float lens=dot(radial,radial);
  vec3 col=texture2D(frameTex,coords).rgb;
  float depth=viewDepth(coords);
  if(high&&depth<110.) col*=1.-occlusion(depth);
  if(shadow){
    float s=shadowMask(texture2D(zBuffer,coords).r);
    col*=mix(vec3(1.),vec3(.52,.64,.79),s*(1.-smoothstep(.16,.94,luma(col))));
  }
  // Only soften high-contrast diagonals, keeping texture detail intact.
  if(!msaa){
    vec3 a=texture2D(frameTex,coords+texel*vec2(.55,.55)).rgb;
    vec3 b=texture2D(frameTex,coords-texel*vec2(.55,.55)).rgb;
    vec3 c=texture2D(frameTex,coords+texel*vec2(-.55,.55)).rgb;
    vec3 d=texture2D(frameTex,coords-texel*vec2(-.55,.55)).rgb;
    float edge=max(abs(luma(a-b)),abs(luma(c-d)));
    col=mix(col,(a+b+c+d)*.25,smoothstep(.1,.44,edge)*.44);
  }
  if(speed>.03&&lens>.042){
    vec2 v=radial*lens*speed*.06;
    vec3 smear=texture2D(frameTex,coords-v).rgb+texture2D(frameTex,coords-2.*v).rgb+texture2D(frameTex,coords-3.*v).rgb;
    col=mix(col,smear/3.,smoothstep(.042,.43,lens)*speed*.54);
  }
  vec3 tight=texture2D(glow1,coords).rgb;
  vec3 wide=texture2D(glow2,coords).rgb;
  col+=tight*.30+wide*.34;
  col=max(col,vec3(0.));
  // Cool shadows, warm highlights and a soft shoulder above diffuse white.
  float value=luma(col);
  col=mix(vec3(value),col,1.105);
  col*=mix(vec3(.82,.997,1.09),vec3(1.08,1.005,.98),smoothstep(.03,.65,value));
  col=max(col,vec3(0.));
  col=col*(1.035+col*1.9)/(.99+col*.89+col*1.65);
  col*=1.-.67*lens;
  col+=vec3(.0009,.0015,.0027);
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
}`

function pass(source,values){
 const uniforms={}
 for(const [key,value] of Object.entries(values))uniforms[key]={value}
 return new T.ShaderMaterial({vertexShader,fragmentShader:source,uniforms,depthTest:false,depthWrite:false})
}

export function makeOptics(renderer){
 const v2=()=>new T.Vector2()
 const hdr=renderer.extensions.has('EXT_color_buffer_float')&&!mobileGPU
 const type=hdr?T.HalfFloatType:T.UnsignedByteType
 // MAX_SAMPLES may exceed what the selected HDR color format supports.
 const gl=renderer.getContext()
 const counts=mobileGPU?[]:gl.getInternalformatParameter(gl.RENDERBUFFER,hdr?gl.RGBA16F:gl.SRGB8_ALPHA8,gl.SAMPLES)
 const msaa=counts.includes(4)?4:counts.includes(2)?2:0
 const base={type,colorSpace:hdr?T.LinearSRGBColorSpace:T.SRGBColorSpace}
 const frame=new T.WebGLRenderTarget(1,1,{...base,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)})
 const glow=Array.from({length:4},()=>new T.WebGLRenderTarget(1,1,{type,depthBuffer:false}))
 const shadowMap=new T.WebGLRenderTarget(1536,1536,{depthTexture:new T.DepthTexture(1536,1536,T.UnsignedIntType)})
 const lightCam=new T.OrthographicCamera(-51,51,51,-51,.5,310)
 const depthMat=new T.MeshDepthMaterial({side:T.BackSide,colorWrite:false})
 const key=new T.Vector3(-145,190,-80).normalize()
 const shadowTransform=new T.Matrix4()
 const screen=new T.Mesh(new T.PlaneGeometry(2,2))
 screen.frustumCulled=false
 const view=new T.Camera()
 const size=v2()
 const glare=pass(bright,{source:frame.texture,pixel:v2()})
 const scatter=pass(blur,{source:null,pixel:v2()})
 const final=pass(grade,{
  frameTex:frame.texture,glow1:glow[0].texture,glow2:glow[3].texture,zBuffer:frame.depthTexture,
  shadowZ:null,toShadow:shadowTransform,range:v2(),texel:v2(),zoom:1,high:false,msaa:false,shadow:false,speed:0
 })
 lightCam.layers.set(1)
 let quality,boost=0
 function fit(high){
  renderer.getDrawingBufferSize(size)
  const samples=high?msaa:0
  if(frame.samples!==samples){
   frame.dispose()
   frame.samples=samples
  }
  frame.setSize(size.x,size.y)
  for(let i=0;i<4;i++){
   const factor=i<2?(mobileGPU?4:3):10
   glow[i].setSize(Math.ceil(size.x/factor),Math.ceil(size.y/factor))
  }
  glare.uniforms.pixel.value.set(1/size.x,1/size.y)
  final.uniforms.texel.value.copy(glare.uniforms.pixel.value)
  final.uniforms.msaa.value=samples>0
  quality=high
 }
 function shadows(scene,camera,player){
  const center=lightCam.position.copy(player)
  center.y*=.55
  center.x=Math.round(center.x*16)/16
  center.z=Math.round(center.z*16)/16
  const aim=center.clone()
  lightCam.position.addScaledVector(key,175)
  lightCam.lookAt(aim)
  lightCam.updateMatrixWorld()
  const original=scene.overrideMaterial
  scene.overrideMaterial=depthMat
  renderer.setRenderTarget(shadowMap)
  renderer.render(scene,lightCam)
  scene.overrideMaterial=original
  shadowTransform.multiplyMatrices(lightCam.projectionMatrix,lightCam.matrixWorldInverse)
  shadowTransform.multiply(camera.matrixWorld).multiply(camera.projectionMatrixInverse)
 }
 function quad(target,mat){
  screen.material=mat
  renderer.setRenderTarget(target)
  renderer.render(screen,view)
 }
 function blurPass(from,to,x,y){
  scatter.uniforms.source.value=glow[from].texture
  scatter.uniforms.pixel.value.set(x/glow[to].width,y/glow[to].height)
  quad(glow[to],scatter)
 }
 function draw(scene,camera,high,player,speed,dt){
  renderer.getDrawingBufferSize(size)
  if(frame.width!==size.x||frame.height!==size.y||quality!==high)fit(high)
  const shaded=!!player&&high
  camera.updateMatrixWorld()
  if(shaded)shadows(scene,camera,player)
  renderer.setRenderTarget(frame)
  renderer.render(scene,camera)
  quad(glow[0],glare)
  blurPass(0,1,1.05,0)
  blurPass(1,0,0,1.05)
  blurPass(0,2,1.23,0)
  blurPass(2,3,0,1.23)
  const u=final.uniforms
  u.range.value.set(camera.near,camera.far)
  u.zoom.value=.5*size.y*camera.projectionMatrix.elements[5]
  u.high.value=high
  u.shadow.value=shaded
  u.shadowZ.value=shaded?shadowMap.depthTexture:null
  boost+=(speed-boost)*(1-Math.exp(-dt*6))
  u.speed.value=boost
  quad(null,final)
 }
 return {draw}
}
