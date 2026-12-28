'use strict';
/* Vòng ảnh tốt nghiệp (three.js). Danh sách ảnh nằm trong JSON #gallery.
   Mỗi STEP giây vòng xoay sang ảnh kế tiếp, trong đó MOVE giây là chuyển động. */
window.createPhotoRing=function(host){
 const STEP=1.5,MOVE=.78;
 const RADIUS=1.12,DEPTH=2.4,CAMERA=3.2,VIEW_H=2;
 const items=JSON.parse(document.getElementById('gallery').textContent),count=items.length;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const smooth=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
 const ease=x=>x*x*x*(x*(x*6-15)+10);
 let visible=true,inView=true,playing=true,time=0,last=0,frame=0,shown=0;
 // Báo cho giao diện biết ảnh nào đang ở giữa (chấm vị trí, xem ảnh gốc).
 const announce=i=>{if(i!==shown){shown=i;host.dispatchEvent(new CustomEvent('ringchange',{detail:i}))}};

 const canvas=document.createElement('canvas');
 canvas.className='photo-ring';canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Vòng ảnh tốt nghiệp');
 let renderer;
 try{renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,premultipliedAlpha:true,preserveDrawingBuffer:true})}
 catch{return fallback()}
 host.appendChild(canvas);renderer.setClearColor(0x000000,0);

 const scene=new THREE.Scene(),camera=new THREE.Camera();
 camera.position.set(0,0,CAMERA);
 const plane=new THREE.PlaneGeometry(1,1);plane.translate(0,.5,0);
 const meshes=items.map(item=>{
  const material=new THREE.ShaderMaterial({
   uniforms:{map:{value:null},opacity:{value:0},mist:{value:0},tint:{value:new THREE.Color().setRGB(.86,.92,.97)}},
   vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'uniform sampler2D map;uniform float opacity,mist;uniform vec3 tint;varying vec2 vUv;void main(){vec4 c=texture2D(map,vUv);c.rgb=mix(c.rgb,tint*c.a,mist);gl_FragColor=c*opacity;}',
   transparent:true,depthTest:false,depthWrite:false,side:THREE.DoubleSide,
   blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor
  });
  const mesh=new THREE.Mesh(plane,material);mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh);
  mesh.scale.set(item.height*item.ratio,item.height,1);
  return mesh;
 });
 function resize(){
  const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));renderer.setSize(w,h,false);
  const near=1,k=near/CAMERA,halfW=VIEW_H*w/h/2;
  // Đường chân trời đặt ở đáy khung để chân ảnh luôn nằm sát dải sóng.
  camera.projectionMatrix.makePerspective(-halfW*k,halfW*k,VIEW_H*k,0,near,20);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  draw();
 }
 function draw(){
  const index=Math.floor(time/STEP),part=time-index*STEP;
  const position=index+(reduced.matches?0:ease(Math.min(1,Math.max(0,(part-(STEP-MOVE))/MOVE))));
  meshes.forEach((mesh,i)=>{
   let offset=((i-position)%count+count)%count;if(offset>count/2)offset-=count;
   const distance=Math.abs(offset),angle=offset/count*Math.PI*2,item=items[i];
   const near=1-smooth(0,1,distance);
   mesh.visible=!!mesh.material.uniforms.map.value&&distance<2.3;
   mesh.position.set(Math.sin(angle)*RADIUS+item.x*near,item.y,(Math.cos(angle)-1)*DEPTH);
   mesh.rotation.y=angle*.8;mesh.renderOrder=100-distance*10;
   mesh.material.uniforms.opacity.value=1-smooth(.75,2.2,distance);
   mesh.material.uniforms.mist.value=.6*smooth(.1,1.1,distance);
  });
  canvas.dataset.index=((Math.round(position)%count)+count)%count;announce(+canvas.dataset.index);
  renderer.render(scene,camera);
 }
 function tick(now){
  time+=Math.min(.25,(now-last)/1000);last=now;draw();frame=requestAnimationFrame(tick);
 }
 function update(){
  const run=visible&&inView&&ready&&playing;
  if(run&&!frame){last=performance.now();frame=requestAnimationFrame(tick)}
  if(!run&&frame){cancelAnimationFrame(frame);frame=0}
 }
 let ready=false;
 const loading=items.map((item,i)=>{
  const image=new Image();image.src=item.src;
  return image.decode().then(()=>{
   const texture=new THREE.Texture(image);texture.premultiplyAlpha=true;texture.generateMipmaps=true;
   texture.minFilter=THREE.LinearMipmapLinearFilter;texture.magFilter=THREE.LinearFilter;
   texture.anisotropy=renderer.capabilities.getMaxAnisotropy();texture.needsUpdate=true;
   renderer.initTexture(texture);meshes[i].material.uniforms.map.value=texture;
  });
 });
 Promise.allSettled(loading).then(()=>{ready=true;resize();update()});
 new ResizeObserver(resize).observe(host);
 new IntersectionObserver(entries=>{inView=entries[entries.length-1].isIntersecting;update()}).observe(host);
 return {show(value){visible=value;canvas.hidden=!value;update()},seek(seconds){time=seconds;draw()},
  play(value){playing=value;update()},goTo(i){time=i*STEP;draw()}};

 // Trình duyệt không có WebGL: vẫn đổi ảnh mỗi STEP giây, chỉ không có hiệu ứng 3D.
 function fallback(){
  const image=new Image();image.className='photo-ring-flat';image.alt='Ảnh tốt nghiệp';host.appendChild(image);
  let i=0;const go=n=>{i=n%count;image.src=items[i].src;announce(i)};go(0);setInterval(()=>{if(visible&&playing)go(i+1)},STEP*1000);
  return {show(value){visible=value;image.hidden=!value},play(value){playing=value},goTo:go};
 }
};
