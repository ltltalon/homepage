// Both characters share one print sheet. Coordinates follow each skinned vertex in its rest pose.
// Load before placing the 10-unit character in the scene. Positive gaze x points to screen right.
import * as T from 'three'
import url from './decals.webp?url'
import { insist, keeper } from '../../lib/keep.js'
const keep = keeper()
function loadSheet() {
  return keep('sheet', () => insist(() => new T.TextureLoader().loadAsync(url)).then(map => {
    map.colorSpace = T.SRGBColorSpace
    map.flipY = false
    map.anisotropy = 4
    return map
  }))
}

const channels = ['blinkL', 'blinkR', 'browL', 'browR', 'smile', 'laugh']

export async function makeFace(model, id) {
  const mesh = model.getObjectByName('Shell')
  const material = mesh.material
  const map = await loadSheet()
  model.updateMatrixWorld(true)
  const rest = mesh.geometry.getAttribute('position')
  const uvw = new Float32Array(rest.count * 3), v = new T.Vector3()
  // The meshopt quantizer folds its common decode matrix into the inverse binds.
  const bind = mesh.isSkinnedMesh
    ? mesh.skeleton.bones[0].matrixWorld.clone().multiply(mesh.skeleton.boneInverses[0])
    : mesh.matrixWorld
  for (let i = 0; i < rest.count; i++) v.fromBufferAttribute(rest, i).applyMatrix4(bind).toArray(uvw, i * 3)
  mesh.geometry.setAttribute('stampPosition', new T.BufferAttribute(uvw, 3))
  const bounce = { value: 0 }, paint = { value: map }
  const lids = { value: new T.Vector4() }, moods = { value: new T.Vector2() }
  // Eye offset, eye level, mouth level and relative scale in the unposed geometry.
  const layout = { value: id === 5 ? new T.Vector4(.584, 7.46, 6.802, 1) : new T.Vector4(.624, 7.279, 6.571, 1.044) }
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { paint, lids, moods, bounce, layoutFace: layout })
    shader.vertexShader = 'attribute vec3 stampPosition; varying vec3 vStamp;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvStamp=stampPosition;')
    shader.fragmentShader = `
      uniform sampler2D paint;
      uniform float bounce;
      uniform vec4 lids,layoutFace;
      uniform vec2 moods;
      varying vec3 vStamp;
      vec3 printAt(vec2 p) {
        return texture2D(paint,p/vec2(776.,914.)).rgb;
      }
      float soft(float x,float a,float b) {return 1.-smoothstep(a,b,abs(x));}
      float relax=0., wool=0.;
      vec3 applyPrint(vec3 original){
        float scaleFace=layoutFace.w;
        float x=vStamp.x, y=vStamp.y, z=vStamp.z;
        float side=x>0.?1.:-1.;
        float s=layoutFace.x;
        float faceHeight=y-layoutFace.y;
        float u=(abs(x)-s)/scaleFace;
        float t=faceHeight/scaleFace;
        float blink=side>0.?lids.x:lids.y;
        float smile=moods.x;
        float laugh=moods.y;
        vec3 color=original;
        float depth=z/scaleFace;
        // Retain the baked strand detail, lifting only the dark albedo of the hair.
        float density=1.-smoothstep(.031,.161,original.r);
        // The lecturer's charcoal flannel keeps the baked folds and pressed
        // crease. Leave the leather shoes, belt and silk tie alone.
        if(scaleFace>1.02 && y<3.92){
          wool=density*smoothstep(.662,.764,y)*soft(y,3.68,3.88);
          color=mix(color,vec3(.059,.059,.065)+original*1.06,wool);
        }
        if(y>layoutFace.y-.73) {
          float facePlane=depth+.44*pow(abs(x)/scaleFace,2.);
          float fringe=smoothstep(1.34,1.43,facePlane);
          float scalp=max(smoothstep(.56,.94,t),max(fringe,1.-smoothstep(.45,.87,depth)));
          color+=density*scalp*vec3(.020,.016,.015);
          float r=abs(x)/scaleFace-.676;
          float arch=(scaleFace>1.02?.615:.62)-.82*r*r;
          float d=t-arch;
          float cut=scaleFace>1.02?1.439:1.365;
          float brow=soft(d,.136,.205)*soft(u,.427,.457)*(1.-smoothstep(cut,cut+.045,facePlane))*smoothstep(.77,.80,depth);
          float limit=scaleFace>1.02?1.001:.994;
          limit-=.10*smoothstep(.55,.74,t);
          brow*=1.-smoothstep(limit,limit+.012,abs(x)/scaleFace);
          if(brow>0.){
            float end=smoothstep(.23,.39,u);
            float coverage=(1.-smoothstep(.077,.31,original.r))*soft(d+.018*end,.041-.013*end,.066-.016*end);
            coverage*=1.-smoothstep(.355,.388,u+.23*abs(d+.02));
            vec3 pigment=original*.38+vec3(.055,.028,.019);
            vec3 base=mix(original,vec3(.893,.578,.428)*(1.-.093*end),soft(d,.135,.215));
            color=mix(color,mix(base,pigment,coverage),brow);
            relax=brow;
          }
        }
        // Soften two very small scan marks inside the concha. Never touch the hairline.
        if(abs(x)>1.08 && abs(x)<1.63 && abs(t+.31)<.27 && z>.01 && z<.48){
          float spot=soft(abs(x)-(scaleFace>1.02?1.32:1.215),.074,.155)*soft(t+.312,.142,.236);
          color=mix(color,printAt(vec2(305.,162.)),spot*.85);
        }
        if(scaleFace<1.02 && abs(abs(x)-1.008)<.088 && abs(t+.35)<.092 && abs(z-.302)<.097){
          float spot=soft(abs(x)-1.008,.042,.084)*soft(t+.35,.023,.063)*soft(z-.302,.036,.083);
          color=mix(color,vec3(.848,.554,.407),spot);
          relax=spot*.9;
        }
        if(z>.72 && abs(u)<.49 && abs(t)<.365){
          float patchMask=soft(u,.358,.427)*soft(t,.247,.349)*smoothstep(.732,.903,z);
          // Do not project onto the fringe that drapes over the forehead.
          patchMask*=1.-smoothstep(1.335,1.39,depth+.407*pow(abs(x)/scaleFace,2.))*smoothstep(.074,.17,t);
          patchMask*=1.-smoothstep(.132,.235,t)*smoothstep(.07,.30,u)*(side<0.?density:0.);
          // The upper and lower lid follow the contours of the open study.
          // Both irises are read independently from its original painted iris.
          float pupilX=491.-u*361.;
          float openY=824.-t*mix(421.,474.,laugh);
          float pupilY=824.+(openY-824.)/max(.17,1.-blink*.9);
          float yy=clamp(pupilY,729.+smoothstep(499.,589.,pupilX)*23.,914.);
          vec3 iris=printAt(vec2(clamp(pupilX,355.,613.)-286.,yy-691.));
          float wingTop=735.+smoothstep(481.,576.,pupilX)*22.+(1.-smoothstep(385.,430.,pupilX))*42.;
          float keepInk=1.-smoothstep(2.,23.,max(0.,wingTop-pupilY));
          iris=mix(printAt(vec2(316.,149.)),iris,keepInk);
          float a=(pupilX-489.)/96.;
          float root=sqrt(max(0.,1.-a*a));
          float bottom=840.+54.*root+7.*a;
          float top=839.-78.*root+14.*a;
          float aperture=smoothstep(top-2.,top+1.,yy)*(1.-smoothstep(bottom-2.,bottom+1.,yy))*soft(a,.987,1.007);
          vec2 p=vec2(pupilX-(501.-side*lids.z*35.),openY-823.+lids.w*24.);
          float distanceIris=length(p*vec2(1.045,.826));
          vec3 white=mix(vec3(.734,.656,.642),vec3(.517,.395,.359),.52*pow(abs(a),2.)+.43*exp(-.055*abs(top-yy)));
          vec2 center=vec2(side>0.?559.:226.,135.);
          vec2 lookup=vec2(-side*p.x*.994,p.y*.877);
          lookup*=min(1.,62./max(.01,length(lookup)));
          vec3 brown=printAt(center+lookup);
          brown=mix(brown,vec3(.021,.012,.010),smoothstep(55.,64.,distanceIris));
          brown.r*=.82; brown.g*=.90;
          vec3 layer=mix(white,brown,soft(distanceIris,64.,66.));
          iris=mix(iris,layer,aperture);
          float fold=side>0.?587.:191.;
          vec3 closed=printAt(vec2(fold+side*clamp((u+.01)*418.,-131.,135.),clamp(388.-t*345.,294.,481.)));
          vec3 eyeInk=mix(iris,closed,smoothstep(.57,.82,blink));
          relax=patchMask; color=mix(color,eyeInk,patchMask);
        }
        float m=(y-layoutFace.z)/scaleFace;
        float q=x/scaleFace;
        float noseHeight=m-.304;
        if(z>1.20 && abs(q)<.328 && abs(noseHeight)<.259){
          float noseArea=soft(q,.143,.238)*soft(noseHeight,.094,.186)*smoothstep(1.241,1.4,z);
          vec2 noseUv=vec2(678.+q*344.,639.-noseHeight*319.);
          vec3 nose=printAt(clamp(noseUv,vec2(592.,571.),vec2(758.,674.)));
          color=mix(color,nose,noseArea*.81);
          relax=max(relax,noseArea*.9);
        }
        // Isolated paint pulled across the back-neck seam during generation.
        if(scaleFace<1.02 && z<-.17 && y>6.36 && y<6.79 && abs(x)<.83){
           color=mix(color,min(color,vec3(.017,.013,.012)),smoothstep(.2,.418,-z));
        }
        if(z>.85 && abs(m)<.373 && abs(q)<.87){
          float radial=length(vec2(q/.521,(m+.014)/.218));
          float edge=(1.-smoothstep(.765,1.15,radial))*smoothstep(.97,1.125,z);
          float corners=soft(abs(q)-.36,.083,.159)*soft(m+.021,.072,.143)*smoothstep(1.01,1.15,z);
          edge=max(edge,corners);
          float openMouth=smoothstep(.05,.3,laugh);
          vec2 st=vec2(207.+q*mix(411.,326.,max(smile,openMouth)),570.-m*366.);
          vec3 upturn=printAt(clamp(st,vec2(6.,505.),vec2(404.,669.)));
          color=mix(color,upturn,edge);
          float broad=(1.-smoothstep(.68,1.099,length(vec2(q/.738,(m+.056)/.285))))*smoothstep(.914,1.117,z);
          float reach=mix(465.,524.,step(1.02,scaleFace));
          vec2 uv=vec2(284.+q*mix(345.,407.,step(1.02,scaleFace)),753.-m*reach/mix(.092,1.,laugh));
          vec3 grin=printAt(clamp(uv,vec2(8.,685.),vec2(558.,897.)));
          float border=soft(uv.x-284.,151.,212.)*smoothstep(684.,709.,uv.y)*(1.-smoothstep(889.,903.,uv.y));
          vec3 lower=printAt(vec2(195.+q*78.,648.));
          grin=mix(lower,grin,border);
          if(scaleFace>1.02 && uv.y>780.)grin+=smoothstep(780.,827.,uv.y)*vec3(.057,.022,.017)*border;
          relax=max(relax,max(broad*openMouth,edge)); color=mix(color,grin,broad*openMouth*max(border,soft(m,.136,.194)));
        }
        return color;
      }
    ` + shader.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        diffuseColor.rgb=applyPrint(diffuseColor.rgb);
        totalEmissiveRadiance+=bounce * vec3(.029,.024,.039) * diffuseColor.rgb;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal=normalize(mix(normal,nonPerturbedNormal,relax));`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,.67,relax);
        roughnessFactor=mix(roughnessFactor,.96,wool);
        roughnessFactor=mix(roughnessFactor,max(.724,roughnessFactor),smoothstep(7.73,8.39,vStamp.y));`)
  }

  mesh.morphTargetDictionary = Object.fromEntries(channels.map((k, i) => [k, i]))
  material.customProgramCacheKey = () => 'portraitTransfer3'
  material.needsUpdate = true
  function update({
    blinkL = 0, blinkR = 0, browL = 0, browR = 0, lookL = 0, lookR = 0, lookUp = 0, lookDown = 0,
    smile = 0, laugh = 0,
  } = {}) {
    lids.value.set(blinkL, blinkR, lookR - lookL, lookUp - lookDown)
    moods.value.set(smile, laugh)
    const weights = mesh.morphTargetInfluences
    weights[0] = blinkL; weights[1] = blinkR
    weights[2] = browL; weights[3] = browR
    weights[4] = smile; weights[5] = laugh
  }
  // Weak bounce from the wall behind the camera in the lamplit room.
  update.dusk = strength => { bounce.value = strength }
  return update
}
