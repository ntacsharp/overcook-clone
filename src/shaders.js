/* Midnight Snack Club - GLSL for the 3D renderer. */
(function (root) {
  'use strict';
  const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DArray;precision highp sampler2DShadow;\n';
  const QUAD = HEAD + 'out vec2 uv;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);uv=p*.5+.5;gl_Position=vec4(p,1.,1.);}';

  const COMMON = `
const float PI=3.14159265;
vec2 skyUV(vec3 d){return vec2(atan(d.z,d.x)/6.2831853+.5,acos(clamp(d.y,-1.,1.))/PI);}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec2 vogel(int i,int n,float phi){float r=sqrt((float(i)+.5)/float(n)),a=float(i)*2.39996323+phi;return r*vec2(cos(a),sin(a));}`;

  /* from light to screen colours: exposure, saturation, ACES, gamma, darker corners, a hint of dither against bands */
  const GRADE = `uniform vec4 uGrade;
vec3 aces(vec3 c){c=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*c;vec3 a=c*(c+.0245786)-.000090537,b=c*(.983729*c+.4329510)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
vec3 film(vec3 c){c*=uGrade.x;float l=dot(c,vec3(.2126,.7152,.0722));return pow(aces(max(vec3(0),mix(vec3(l),c,uGrade.z))),vec3(1./2.2));}
vec3 grade(vec3 c,vec2 u){vec2 q=u-.5;return film(c)*(1.-uGrade.w*smoothstep(.25,.95,dot(q,q)*2.))+(ign(gl_FragCoord.xy)-.5)/255.;}
`;
  /* ---------- PBR textures, one array layer per material, all tileable ---------- */
  const TEXTURES = layer => HEAD + `const int layer=${layer};
in vec2 uv;layout(location=0) out vec4 A;layout(location=1) out vec4 B;
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p,vec2 per){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 float a=h1(mod(i,per)),b=h1(mod(i+vec2(1,0),per)),c=h1(mod(i+vec2(0,1),per)),d=h1(mod(i+vec2(1,1),per));return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
float fbm(vec2 u,vec2 per){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(u*per,per);per*=2.;a*=.5;}return s;}
vec3 worley(vec2 u,float per){vec2 p=u*per,i=floor(p),f=fract(p);float a=9.,b=9.,id=0.;
 for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),c=mod(i+g,per);vec2 o=vec2(h1(c+3.7),h1(c+17.1));float d=length(g+o-f);if(d<a){b=a;a=d;id=h1(c+9.);}else if(d<b)b=d;}return vec3(a,b,id);}
/* returns height; tint, roughness factor and strength of the bumps come out too */
float surf(vec2 u,out vec3 tint,out float rough,out float bump){
 tint=vec3(1);rough=1.;bump=1.;
 if(layer==1){float n=4.,v=u.y*n,id=floor(v),f=fract(v),x=u.x+h1(vec2(id,2.));float e=smoothstep(0.,.045,f)*smoothstep(1.,.955,f),j=fract(x+.31*id);e*=smoothstep(0.,.012,j)*smoothstep(1.,.988,j);
  float g=fbm(vec2(u.x,u.y+id*.13),vec2(3.,40.));float k=smoothstep(.35,.7,fbm(vec2(u.x,u.y),vec2(2.,14.)));tint=vec3(mix(.8,1.12,g))*mix(.86,1.1,h1(vec2(id,7.)))*mix(.42,1.,e)*mix(1.,.9,k);rough=mix(1.25,.9,e)*mix(.9,1.15,g);bump=5.;return e*.7+g*.22;}
 if(layer==2){float w=fbm(u,vec2(3.)),g=fbm(vec2(u.x+w*.06,u.y),vec2(2.,46.)),r=.5+.5*sin((u.y+w*.16)*6.2831853*9.);tint=vec3(mix(.82,1.1,g*.6+r*.4));tint*=mix(vec3(1.02,.97,.9),vec3(1),g);rough=mix(.9,1.2,g);bump=2.6;return g*.35+r*.08;}
 if(layer==3){vec2 q=fract(u*2.),c=abs(q-.5)*2.;float e=1.-smoothstep(.93,.985,max(c.x,c.y));float id=h1(floor(u*2.)+4.);float d=fbm(u,vec2(6.));tint=vec3(mix(.55,1.,e))*mix(1.,mix(.95,1.03,id),e)*mix(.97,1.02,d);rough=mix(2.,.85+.2*d,e);bump=4.;return e*(.55-.1*pow(max(c.x,c.y),4.))+d*.02;}
 if(layer==4){float g=vn(vec2(u.x*3.,u.y*220.),vec2(3.,220.))*.6+vn(vec2(u.x*5.,u.y*90.),vec2(5.,90.))*.4,d=fbm(u,vec2(5.));tint=vec3(mix(.88,1.05,g));rough=mix(.75,1.3,d)*mix(.9,1.12,g);bump=1.4;return g*.12;}
 if(layer==5){vec2 p=u*vec2(18.,22.);p.y+=abs(fract(p.x)-.5)*1.;vec2 f=fract(p)-.5;float s=1.-smoothstep(.1,.62,length(f*vec2(1.1,.9))),z=fbm(u,vec2(40.));tint=vec3(mix(.62,1.1,s))*mix(.92,1.06,z);rough=1.05;bump=6.;return s*.55+z*.12;}
 if(layer==6){vec3 w=worley(u,5.);float e=smoothstep(.02,.14,w.y-w.x),d=fbm(u,vec2(9.));tint=vec3(mix(.74,1.,e))*mix(.94,1.05,d)*mix(.95,1.04,w.z);rough=mix(1.1,.92,d);bump=2.6;return e*.45+d*.3;}
 if(layer==7){float d=fbm(u,vec2(4.)),l=vn(u*vec2(11.),vec2(11.));tint=mix(vec3(.9,.95,.88),vec3(1.09,1.06,.96),smoothstep(.3,.7,d))*mix(.965,1.035,l);rough=1.;bump=1.2;return d*.7-.17+l*.03;}
 if(layer==8){vec3 w=worley(u,3.);float d=fbm(u,vec2(5.)),c=1.-smoothstep(0.,.035,w.y-w.x);float s=1.-smoothstep(.0,.02,abs(vn(u*vec2(7.),vec2(7.))-.5));tint=mix(vec3(.86,.94,1.),vec3(1.04),d)+c*.16+s*.05;rough=mix(.7,1.7,smoothstep(.4,.75,d))+c*1.5;bump=1.4;return -c*.18+d*.1;}
 if(layer==9){float d=fbm(u,vec2(7.)),p=1.-smoothstep(.12,.3,worley(u,15.).x);tint=vec3(mix(.94,1.05,d))*mix(1.,.95,p);rough=mix(.85,1.2,d);bump=1.5;return d*.2-p*.09;}
 if(layer==10){float w=fbm(u,vec2(4.,2.)),r=abs(sin((u.x+w*.16)*3.14159265*9.)),k=vn(vec2(u.x*16.,u.y*5.),vec2(16.,5.)),f=fbm(u,vec2(24.,6.));float e=smoothstep(.0,.55,r)*mix(.6,1.,smoothstep(.2,.45,k));tint=vec3(mix(.66,1.08,e))*mix(.92,1.06,f);rough=1.05;bump=3.6;return e*.6+f*.22;}
 if(layer==11){vec3 w=worley(u,13.),w2=worley(u+.31,29.);float d=fbm(u,vec2(4.)),s=smoothstep(.34,.18,w.x)*step(.72,w.z);tint=mix(vec3(mix(.9,1.08,smoothstep(.3,.7,d))),vec3(1.06,1.04,1.02),s*.6)*mix(.97,1.02,w2.x);rough=mix(1.1,.9,s);bump=1.8;return d*.35+s*.16;}
 if(layer==12){float v=u.y*6.,row=floor(v),f=fract(v),x=u.x*6.+.5*mod(row,2.),i=floor(x),q=fract(x)-.5;float edge=.16+.5*q*q*1.6,on=smoothstep(edge-.03,edge+.03,f),gap=smoothstep(.5,.45,abs(q)),id=h1(vec2(mod(i,6.),row));float n=fbm(u,vec2(20.));tint=vec3(mix(.45,1.,on*gap))*mix(.8,1.14,id)*mix(.88,1.08,n);rough=mix(.9,1.1,n);bump=6.;return on*gap*(.75-.45*f)+n*.08;}
 if(layer==13){float v=u.y*10.,row=floor(v),f=fract(v),x=u.x*5.+.5*mod(row,2.),i=floor(x),q=fract(x);float e=smoothstep(.0,.09,f)*smoothstep(1.,.91,f)*smoothstep(.0,.045,q)*smoothstep(1.,.955,q),id=h1(vec2(mod(i,5.),row)),n=fbm(u,vec2(22.));tint=mix(vec3(1.2,1.16,1.1)*.72,vec3(mix(.74,1.14,id)),e)*mix(.86,1.1,n);rough=1.05;bump=6.;return e*(.5+id*.12)+n*.16;}
 if(layer==14){float d=fbm(u,vec2(3.)),n=vn(u*vec2(12.),vec2(12.));tint=mix(vec3(.92,.955,1.),vec3(1.04),smoothstep(.3,.7,d));rough=mix(.8,1.05,n);bump=1.5;return d*.7+n*.02;}
 if(layer==15){float d=vn(u*vec2(5.),vec2(5.)),l=vn(u*vec2(12.)+3.,vec2(12.)),t=smoothstep(.15,.85,d*.7+l*.3);tint=mix(vec3(.9,.95,.9),vec3(1.07,1.05,.96),t);rough=1.;bump=1.6;return t*.4+.2;}
 if(layer==16){float a=fbm(u,vec2(5.)),b=fbm(u+.27,vec2(9.));float k=1.-abs(a*2.-1.);tint=vec3(mix(.86,1.1,k));bump=5.;return k*.6+b*.35;}
 float d=fbm(u,vec2(9.));rough=mix(.94,1.06,d);bump=.35;return d*.12;}
void main(){vec3 t;float r,b,h=surf(uv,t,r,b);A=vec4(t,h);B=vec4(r,b,0,1);}`;

  /* second step: turn heights into normals and pack everything into 8 bits */
  const TEXPACK = HEAD + `in vec2 uv;uniform sampler2D uT,uB;layout(location=0) out vec4 A;layout(location=1) out vec4 B;
void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec4 t=texelFetch(uT,p,0);vec2 q=texelFetch(uB,p,0).xy;float h=t.a,hx=texelFetch(uT,ivec2((p.x+1)&511,p.y),0).a,hy=texelFetch(uT,ivec2(p.x,(p.y+1)&511),0).a;
 vec3 n=normalize(vec3((h-hx)*q.y,(h-hy)*q.y,18./512.));A=vec4(clamp(t.rgb*.5,0.,1.),h*.5+.5);B=vec4(n.xy*.5+.5,clamp(q.x*.5,0.,1.),clamp(.55+h*.75,0.,1.));}`;

  /* ---------- sky: single scattering, Rayleigh and Mie, marched once into a table ---------- */
  const SKY = HEAD + COMMON + `
in vec2 uv;out vec4 o;uniform vec3 uSun,uSunTint,uZenith,uHorizon,uGround;uniform vec2 uAir;
const float RE=6360e3,RA=6420e3,HR=8000.,HM=1300.;const vec3 BR=vec3(5.8e-6,13.5e-6,33.1e-6);const float BM=21e-6;
vec2 hit(vec3 p,vec3 d,float r){float b=dot(p,d),c=dot(p,p)-r*r,q=b*b-c;if(q<0.)return vec2(1e9,-1e9);q=sqrt(q);return vec2(-b-q,-b+q);}
vec3 scatter(vec3 d){vec3 p=vec3(0,RE+400.,0);float far=hit(p,d,RA).y;vec2 g=hit(p,d,RE);if(g.x>0.)far=min(far,g.x);
 float ds=far/20.,mu=dot(d,uSun),pr=.0596831*(1.+mu*mu),gg=.76*.76,pm=.1193662*((1.-gg)*(1.+mu*mu))/((2.+gg)*pow(1.+gg-1.52*mu,1.5));
 vec3 sr=vec3(0),sm=vec3(0);float or=0.,om=0.;
 for(int i=0;i<20;i++){vec3 q=p+d*ds*(float(i)+.5);float h=length(q)-RE,hr=exp(-h/HR)*ds,hm=exp(-h/HM)*ds;or+=hr;om+=hm;
  float ls=hit(q,uSun,RA).y/8.,lr=0.,lm=0.;bool dark=false;for(int j=0;j<8;j++){float lh=length(q+uSun*ls*(float(j)+.5))-RE;if(lh<0.){dark=true;break;}lr+=exp(-lh/HR)*ls;lm+=exp(-lh/HM)*ls;}
  if(!dark){vec3 a=exp(-(BR*uAir.x*(or+lr)+BM*uAir.y*1.1*(om+lm)));sr+=a*hr;sm+=a*hm;}}
 return sr*BR*uAir.x*pr+sm*BM*uAir.y*pm;}
void main(){float a=(uv.x-.5)*6.2831853,b=uv.y*PI;vec3 d=vec3(cos(a)*sin(b),cos(b),sin(a)*sin(b));
 vec3 up=normalize(vec3(d.x,max(d.y,.012),d.z));vec3 c=scatter(up)*uSunTint;
 c+=mix(uHorizon,uZenith,pow(clamp(up.y,0.,1.),.45));c=mix(c,uGround+c*.25,smoothstep(.02,-.35,d.y));o=vec4(min(c,vec3(12.)),1);}`;

  /* ---------- geometry ---------- */
  const INSTANCE = `layout(location=0) in vec3 aPos;layout(location=1) in vec3 aNor;layout(location=2) in vec4 iA;layout(location=3) in vec4 iB;layout(location=4) in vec4 iC;`;
  /* wind and weather. Kind 6 is grass: tips lean with gusts that roll across the land. Kind 7 is
     weather: each piece falls through a box, wraps round, and shrinks where it would cover the kitchen */
  const MOVE = `layout(location=10) in vec4 iQ;uniform vec4 uWind,uBox,uRect;uniform vec3 uSpan,uEye;uniform float uTime;
vec3 turn(vec3 l,float t){float a=iQ.w*6.2831853+t*uSpan.z*(.5+fract(iQ.w*7.3)),c=cos(a),s=sin(a);l.xz=mat2(c,s,-s,c)*l.xz;l.yz=mat2(c,-s,s,c)*l.yz;return l;}
vec3 place(float t){vec4 p=vec4(aPos,1);vec3 w=vec3(dot(iA,p),dot(iB,p),dot(iC,p));if(iQ.z<5.5)return w;vec3 o=vec3(iA.w,iB.w,iC.w);
 if(iQ.z<6.5){float g=sin(o.x*.42+o.z*.25-t*1.5)*.5+.5,k=aPos.y*aPos.y*iB.y;vec2 s=normalize(uWind.xz+vec2(.001,0))*(.1+g*.42*uBox.w)+vec2(sin(t*4.3+o.x*3.+o.z*2.),cos(t*3.7+o.z*3.))*.07;w.xz+=s*k;w.y-=dot(s,s)*k*.5;return w;}
 vec3 z=vec3(uSpan.x,uBox.y,uSpan.y),v=uWind.xyz*(.75+.5*fract(iQ.w*3.7)),b=o+v*uTime,c=floor(b/z)*z;vec3 q=o+v*t-c-z*.5+vec3(uBox.x,uBox.z,uRect.y*.5+uRect.w*.5);
 q.xz+=vec2(sin(t*1.3+iQ.w*40.),cos(t*1.1+iQ.w*60.))*.35*step(.01,uSpan.z);
 vec3 e=uEye+(q-uEye)*((uEye.y-.3)/max(.5,uEye.y-q.y));vec2 m=min(e.xz-uRect.xy,uRect.zw-e.xz);float in_=smoothstep(-.6,.4,min(m.x,m.y))*step(.2,q.y);
 vec3 l=w-o;if(uSpan.z>0.)l=turn(l,t);return q+l*mix(1.,uWind.w,in_);}
`;
  const SHADOW_V = HEAD + INSTANCE + 'uniform mat4 uVP;void main(){vec4 p=vec4(aPos,1);gl_Position=uVP*vec4(dot(iA,p),dot(iB,p),dot(iC,p),1);}';
  const SHADOW_F = HEAD + 'void main(){}';
  const NORMALW = 'vec3 c0=vec3(iA.x,iB.x,iC.x),c1=vec3(iA.y,iB.y,iC.y),c2=vec3(iA.z,iB.z,iC.z);vec3 wn=normalize(cross(c1,c2)*aNor.x+cross(c2,c0)*aNor.y+cross(c0,c1)*aNor.z);';
  const PRE_V = HEAD + INSTANCE + MOVE + `layout(location=5) in vec4 jA;layout(location=6) in vec4 jB;layout(location=7) in vec4 jC;uniform float uPrevT;uniform mat4 uVP,uPrevVP,uView;invariant gl_Position;out vec4 vC,vP;out vec3 vN;
void main(){vec4 p=vec4(aPos,1);vec3 w=place(uTime);vC=uVP*vec4(w,1);vP=uPrevVP*(iQ.z>5.5?vec4(place(uPrevT),1):vec4(dot(jA,p),dot(jB,p),dot(jC,p),1));${NORMALW}vN=mat3(uView)*wn;gl_Position=vC;}`;
  const PRE_F = HEAD + `in vec4 vC,vP;in vec3 vN;out vec4 o;void main(){vec3 n=normalize(vN);n/=abs(n.x)+abs(n.y)+abs(n.z);vec2 e=n.z>=0.?n.xy:(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);o=vec4((vC.xy/vC.w-vP.xy/vP.w)*.5,e);}`;
  const MAIN_V = HEAD + INSTANCE + MOVE + `layout(location=8) in vec4 iCol;layout(location=9) in vec4 iP;uniform mat4 uVP;
invariant gl_Position;out vec3 vW,vN,vO,vM;flat out vec4 vCol,vMat,vEx;flat out mat3 vR;
void main(){vW=place(uTime);${NORMALW}vN=wn;vec3 s=vec3(length(c0),length(c1),length(c2));
 vO=aPos*s*iQ.x*.8+fract(iQ.w*vec3(.317,.731,.173)+.11);vM=iQ.z>5.5?vec3(aPos.y):aNor/s;vR=mat3(c0/s.x,c1/s.y,c2/s.z);vCol=iCol;vMat=iP;vEx=iQ;gl_Position=uVP*vec4(vW,1);}`;
  /* how all water moves: a slow swell under two layers of small waves */
  const WAVES = `vec2 roll(vec2 p,vec2 d,float w,float t){return d*cos(dot(p,d)*w+t);}
vec2 swell(vec2 p,float t){return roll(p,vec2(.8,.6),1.3,t*1.1)+roll(p,vec2(-.45,.89),2.1,t*1.5)+roll(p,vec2(.98,-.2),3.1,t*1.9);}
/* where to look in the mirror: bent by the big, smooth waves alone, as small ones would tear the picture to bits */
vec2 slide(sampler2DArray T,vec2 p,float t,vec2 s){return ((textureLod(T,vec3(p*.13+vec2(t*.03,-t*.022),16.),3.5).xy*2.-1.)*.55+s)*vec2(.03,.05);}`;
  /* Light that goes in on the sunny side and comes out here. thin: how little lies in its way, asked of the shadow map
     a little and a lot nearer to the sun. Leaves let the most through and turn it yellow; skin and petals turn it warm */
  const GLOW = `vec3 inner(vec3 alb,float soft,float leaf,float thin,float raw,float sh,vec3 n,vec3 v,vec3 L){
 float back=.55+.45*pow(clamp(dot(v,-normalize(L+n*.45))*.5+.5,0.,1.),2.),edge=mix(smoothstep(-.95,.25,raw),1.,leaf),rim=pow(1.-clamp(dot(n,v),0.,1.),2.);
 vec3 hue=alb/max(max(alb.r,max(alb.g,alb.b)),.01),col=mix(pow(max(alb,vec3(.004)),vec3(.62))*vec3(1.2,.84,.74),hue*vec3(1.25,1.,.55)*sqrt(max(alb.r,max(alb.g,alb.b))),leaf);
 return col*(soft*thin*thin*edge*back*(1.-smoothstep(-.1,.75,raw)*sh)*(1.+rim)*mix(.24,.85,leaf));}`;
  /* materials of the kind `toasted`: baked darker in front */
  const TOAST = 'if(fract(vEx.z)>.1)alb*=mix(vec3(1),vec3(.86,.43,1.3),smoothstep(.35,1.,vM.z/length(vM)));';
  /* lava seen from above: slow bright currents between darker, cooler islands. p: where, t: seconds */
  const LAVA = `float lh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ln(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(lh(i),lh(i+vec2(1,0)),f.x),mix(lh(i+vec2(0,1)),lh(i+vec2(1,1)),f.x),f.y);}
vec3 lava(vec3 w,float t){vec2 p=w.xz+vec2(0,w.y*1.3);p+=vec2(sin(p.y*.8+t*.35),cos(p.x*.7-t*.3))*.45;float a=ln(p*.55+vec2(t*.07,t*.05)),b=ln(p*1.5+vec2(-t*.13,t*.1)),k=a*.65+b*.35,v=1.-abs(k*2.-1.);v=smoothstep(.72,1.,v);
 vec3 c=mix(vec3(.62,.045,.012),vec3(1.25,.27,.03),smoothstep(.25,.62,k));c=mix(c,vec3(1.9,.95,.2),v*.85);return c*(1.+.12*sin(t*1.3+p.x));}`;
  const RINGS = `vec2 rings(vec2 p,float t){vec2 o=vec2(0);for(int k=0;k<2;k++){vec2 q=p*(1.2+float(k)*.7)+float(k)*7.3,i=floor(q),f=fract(q)-.5;float h=fract(sin(dot(i,vec2(127.1,311.7)))*43758.5),u=fract(t*.8+h);vec2 d=f-(vec2(h,fract(h*57.))-.5)*.4;float r=length(d),e=r-u*.34;o+=d/(r+.01)*sin(e*46.)*smoothstep(.09,0.,abs(e))*(1.-u);}return o;}`;
  const MAIN_F = q => HEAD + `#define TRI ${q.tri}\n#define BLOCK ${q.block}\n#define PCF ${q.pcf}\n` + COMMON + GRADE + `
in vec3 vW,vN,vO,vM;flat in vec4 vCol,vMat,vEx;flat in mat3 vR;out vec4 o;
uniform sampler2DArray uTexA,uTexB;uniform sampler2D uSky,uAO,uDepthL,uMirror;uniform float uFlat;uniform sampler2DShadow uShadow,uShadowF,uLive;uniform float uTwo;uniform mat4 uLightF;uniform vec4 uCap,uCliff;uniform vec3 uSecond;uniform float uRain;uniform int uFar;
uniform mat4 uLight;uniform vec3 uEye,uL,uSunC,uAmb;uniform vec4 uFog,uPL[8],uPC[8];uniform vec3 uShadowK;uniform vec2 uRes;uniform float uTime,uPlate,uTone;uniform int uN; /* uTone: write finished screen colours, for frames that skip the later steps */
float D(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(d*d);}
float V(float nv,float nl,float a){float k=a*.5+.03;return .25/((nv*(1.-k)+k)*(nl*(1.-k)+k));}
float shadow(vec3 n,float nl){vec4 s=uLight*vec4(vW+n*uShadowK.z*(1.6-nl),1);vec3 c=s.xyz*.5+.5;if(any(greaterThan(abs(c-.5),vec3(.495))))return 1.;
 float phi=ign(gl_FragCoord.xy)*6.2831853,zr=c.z-.0012,sum=0.,cnt=0.;
 int look=uPlate>.5?32:BLOCK,many=uPlate>.5?48:PCF; /* the still picture is drawn once, so it gets shadows without grain */
 for(int i=0;i<look;i++){float d=textureLod(uDepthL,c.xy+vogel(i,look,phi)*uShadowK.x,0.).r;if(d<zr){sum+=d;cnt++;}}
 if(cnt<.5)return 1.;
#if !TRI
 if(cnt>float(look)-.5&&(zr-sum/cnt)*uShadowK.y<uShadowK.x*.45)return 0.;
#endif
 float r=clamp((zr-sum/cnt)*uShadowK.y,.0009,uShadowK.x),v=0.;
 for(int i=0;i<many;i++)v+=textureLod(uShadow,vec3(c.xy+vogel(i,many,phi)*r,zr),0.);return v/float(many);}
/* scenery has its own still shadow map covering the whole landscape */
float shadowF(vec3 n){vec4 s=uLightF*vec4(vW+n*.07,1);vec3 c=s.xyz*.5+.5;if(any(greaterThan(abs(c-.5),vec3(.495))))return 1.;float phi=ign(gl_FragCoord.xy)*6.2831853,v=0.;int N=uPlate>.5?24:TRI==1?6:4;for(int i=0;i<N;i++)v+=textureLod(uShadowF,vec3(c.xy+vogel(i,N,phi)*.0028,c.z-.0008),0.);return v/float(N);}
/* PBR textures, projected along the part's own axes */
void tex(vec3 P,vec3 an,vec3 X,vec3 Y,float L,out vec3 tint,out vec3 off,out vec2 m){
#if TRI
 vec3 w=pow(an/max(an.x,max(an.y,an.z)),vec3(6.));w/=w.x+w.y+w.z;
 vec4 bx=textureGrad(uTexB,vec3(P.zy,L),X.zy,Y.zy),by=textureGrad(uTexB,vec3(P.xz,L),X.xz,Y.xz),bz=textureGrad(uTexB,vec3(P.xy,L),X.xy,Y.xy);
 tint=(textureGrad(uTexA,vec3(P.zy,L),X.zy,Y.zy).rgb*w.x+textureGrad(uTexA,vec3(P.xz,L),X.xz,Y.xz).rgb*w.y+textureGrad(uTexA,vec3(P.xy,L),X.xy,Y.xy).rgb*w.z)*2.;
 vec2 tx=bx.xy*2.-1.,ty=by.xy*2.-1.,tz=bz.xy*2.-1.;off=vec3(0,tx.y,tx.x)*w.x+vec3(ty.x,0,ty.y)*w.y+vec3(tz.x,tz.y,0)*w.z;m=bx.zw*w.x+by.zw*w.y+bz.zw*w.z;
#else
 vec2 dx,dy,q;int ax=an.y>=max(an.x,an.z)?1:an.x>an.z?0:2;
 if(ax==1){q=P.xz;dx=X.xz;dy=Y.xz;}else if(ax==0){q=P.zy;dx=X.zy;dy=Y.zy;}else{q=P.xy;dx=X.xy;dy=Y.xy;}
 vec4 b=textureGrad(uTexB,vec3(q,L),dx,dy);tint=textureGrad(uTexA,vec3(q,L),dx,dy).rgb*2.;vec2 t2=b.xy*2.-1.;off=ax==1?vec3(t2.x,0,t2.y):ax==0?vec3(0,t2.y,t2.x):vec3(t2,0);m=b.zw;
#endif
}
/* a second, finer normal map on top, so scenery keeps its grain up close */
vec3 fine(vec3 P,vec3 an,vec3 X,vec3 Y,float L){int ax=an.y>=max(an.x,an.z)?1:an.x>an.z?0:2;vec2 t;
 if(ax==1){t=textureGrad(uTexB,vec3(P.xz,L),X.xz,Y.xz).xy*2.-1.;return vec3(t.x,0,t.y);}if(ax==0){t=textureGrad(uTexB,vec3(P.zy,L),X.zy,Y.zy).xy*2.-1.;return vec3(0,t.y,t.x);}t=textureGrad(uTexB,vec3(P.xy,L),X.xy,Y.xy).xy*2.-1.;return vec3(t,0);}
/* rings where rain lands on water */
${RINGS}
${WAVES}
${GLOW}
${LAVA}
void main(){
 vec3 g=normalize(vN),v=normalize(uEye-vW),n=g,alb=vCol.rgb;float glow=vCol.a,rough=vMat.x,metal=vMat.y,coat=vMat.z,soft=vEx.y,tao=1.;int kind=int(vEx.z+.5);
 ${TOAST}
 if(kind==2){vec3 e=alb*glow;float f=1.-exp(-uFog.x*max(0.,length(uEye-vW)-uFog.y));o=vec4(min(mix(e,textureLod(uSky,skyUV(-v),3.).rgb,f*.5),vec3(20.)),1.-uPlate);if(uTone>.5)o.rgb=grade(o.rgb,gl_FragCoord.xy/uRes);return;}
 if(kind==4){float f=1.-exp(-uFog.x*max(0.,length(uEye-vW)-uFog.y));o=vec4(mix(lava(vW,uTime),textureLod(uSky,skyUV(-v),3.).rgb,min(f,.9)),1.-uPlate);if(uTone>.5)o.rgb=grade(o.rgb,gl_FragCoord.xy/uRes);return;}
 vec3 X=dFdx(vO),Y=dFdy(vO);
 if(kind>=6){ /* grass and weather: thin, lit from both sides, darker at the root */
  if(kind==6)alb*=mix(.3,1.3,vM.x)*mix(.8,1.2,fract(vEx.w*5.7));else if(dot(g,v)<0.)g=-g;n=g;
 }else if(kind!=1){
  vec3 an=abs(vM),tint,off;vec2 m;tex(vO,an,X,Y,vMat.w,tint,off,m);
  if(kind==5){ /* land: patches of a second colour, bare rock where it is steep */
   float big=textureLod(uTexA,vec3(vW.xz*.045,7.),1.).a,st=smoothstep(.84,.66,g.y+(m.y-.7)*.25);alb=mix(alb,uSecond,smoothstep(.5,.62,big+(m.y-.75)*.3));
   if(st>.01){vec3 t2,o2;vec2 m2;tex(vO*.8,an,X*.8,Y*.8,6.,t2,o2,m2);tint=mix(tint,t2,st);off=mix(off,o2,st);m=mix(m,m2,st);alb=mix(alb,uCliff.rgb,st);}
  }
  if(uFar==1&&kind!=3&&!(vMat.w>6.5&&vMat.w<7.5||vMat.w>10.5&&vMat.w<11.5||vMat.w>13.5))off=off+fine(vO*4.1,an,X*4.1,Y*4.1,vMat.w)*.35;
  alb*=tint;rough=clamp(rough*m.x*2.,.05,1.);n=normalize(g+vR*off*.9);tao=mix(1.,m.y,.6);
  if(uFar==1&&kind==0&&uCap.a>0.&&vMat.z<.95){float k=smoothstep(.45,.75,n.y+(m.y-.75)*.5)*uCap.a;alb=mix(alb,uCap.rgb*mix(.85,1.1,m.y),k);rough=mix(rough,.9,k);} /* snow or moss settles on top */
 }
 if(kind==1&&uPlate>.5){rough=.07;alb*=mix(.7,1.25,textureLod(uTexA,vec3(vW.xz*.06,7.),1.).a);}
 else if(kind==1){vec2 p=vW.xz;float t=uTime;vec2 a1=texture(uTexB,vec3(p*.13+vec2(t*.026,t*.016),16.)).xy*2.-1.,a2=texture(uTexB,vec3(p*.31-vec2(t*.032,-t*.038),16.)).xy*2.-1.,big=swell(p,t)*.03;a1=(a1+a2)*.34+big;n=normalize(g+vec3(a1.x,0,a1.y));if(uRain>0.){vec2 q=rings(p,t)*uRain;n=normalize(n+vec3(q.x,0,q.y)*.55);}rough=.07;alb*=mix(.7,1.25,textureLod(uTexA,vec3(p*.06,7.),1.).a);}
 /* where the surface bends inside one pixel, widen the highlight so it does not sparkle */
 vec3 gx=dFdx(g),gy=dFdy(g);float bend=min(.25*(dot(gx,gx)+dot(gy,gy)),.2),ac=sqrt(.00022+bend);rough=min(1.,sqrt(sqrt(rough*rough*rough*rough+bend)));
 float nv=clamp(dot(n,v),.02,1.),gv=clamp(dot(g,v),.02,1.),a=rough*rough;
 float ao=textureLod(uAO,gl_FragCoord.xy/uRes,0.).r;vec3 dif=alb*(1.-metal),f0=mix(vec3(.04),alb,metal),aoc=mix(vec3(ao),vec3(1),(1.-ao)*dif*.55);
 /* moon or sun, with soft shadows */
 float raw=dot(n,uL),gnl=dot(g,uL),sh=gnl>-soft?(uFar>0?shadowF(g):shadow(g,max(gnl,0.))):0.;
 if(uTwo>.5&&uFar==0&&sh>0.){vec3 s=(uLight*vec4(vW+g*.03,1)).xyz*.5+.5;float q=0.;if(any(greaterThan(abs(s-.5),vec3(.495))))q=4.;else for(int i=0;i<4;i++)q+=textureLod(uLive,vec3(s.xy+(vec2(i&1,i>>1)-.5)*.0022,s.z-.0014),0.);sh*=q*.25;} /* moving things keep their own shadow map */
float wrap=clamp((raw+soft*.6)/(1.+soft*.6),0.,1.),nl=clamp(raw,0.,1.);
 vec3 h=normalize(v+uL);float nh=clamp(dot(n,h),0.,1.),vh=clamp(dot(v,h),0.,1.);vec3 F=f0+(1.-f0)*pow(1.-vh,5.);
 float gh=clamp(dot(g,h),0.,1.),fc=(.04+.96*pow(1.-vh,5.))*coat,cn=clamp(gnl,0.,1.);
 vec3 bleed=mix(vec3(1),pow(max(dif,vec3(.02)),vec3(.35)),soft*(1.-nl));
 vec3 lit=dif*wrap*bleed;if(kind<6)lit+=F*D(nh,a)*V(nv,nl,a)*nl;if(coat>0.)lit=lit*(1.-fc)+fc*D(gh,ac)*V(gv,cn,ac)*cn;
 vec3 c=lit*uSunC*sh*mix(1.,ao,.35);
 if(soft>.25&&kind!=1&&kind!=5&&kind<6){float leaf=step(abs(vMat.w-15.),.5),thin=1.;if(uFar>0){thin=0.;for(int i=0;i<2;i++){vec3 q=(uLightF*vec4(vW-g*.08+uL*(i==0?.3:.95),1)).xyz*.5+.5;thin+=textureLod(uShadowF,vec3(q.xy,q.z-.0009),0.)*.5;}}c+=inner(alb,soft,leaf,thin,raw,sh,n,v,uL)*uSunC*mix(1.,ao,.5);}float sunny=dot(c,vec3(.3,.6,.1));
 /* lanterns, stoves, fires */
 for(int i=0;i<uN;i++){vec3 q=uPL[i].xyz-vW;float d2=dot(q,q),r=uPL[i].w;if(d2>r*r)continue;vec3 l=q/sqrt(d2);float at=1.-d2/(r*r);at*=at/(d2*.8+.35);float k=dot(n,l),kw=clamp((k+soft*.6)/(1.+soft*.6),0.,1.);if(uFar==1&&coat<=0.){c+=uPC[i].rgb*at*dif*kw*ao;continue;}vec3 hh=normalize(v+l);float kk=clamp(k,0.,1.);
  c+=uPC[i].rgb*at*(dif*kw+(f0*D(clamp(dot(n,hh),0.,1.),max(a,.03))*V(nv,kk,a)+coat*.05*D(clamp(dot(g,hh),0.,1.),.02)*V(gv,kk,.02))*kk)*ao;}
 /* light from the whole sky */
 vec3 irr=textureLod(uSky,skyUV(n),5.5).rgb*.75+uAmb*(.72+.28*n.y);
 if(kind==3)irr*=1.25;
 vec3 r=reflect(-v,n),rg=reflect(-v,g);float so=clamp(ao*ao+nv*.25,0.,1.)*mix(.55,1.,clamp(r.y*2.+.6,0.,1.));
 vec3 Fa=f0+(max(vec3(1.-rough),f0)-f0)*pow(1.-nv,5.);float ca=(.04+.96*pow(1.-gv,5.))*coat;
 if(kind>=6)c+=dif*irr*aoc;
 else{
  vec3 env=textureLod(uSky,skyUV(r),rough*6.5).rgb+uAmb*.35;vec3 e=dif*irr*aoc*tao+env*Fa*so*(1.-rough*.45);
  if(coat>0.&&kind!=1)e=e*(1.-ca)+(textureLod(uSky,skyUV(rg),1.2).rgb+uAmb*.3)*ca*clamp(ao+.15,0.,1.)*mix(.35,1.,clamp(rg.y*3.+.5,0.,1.));
  c+=e;
 }
 if(kind==1&&uPlate<.5&&abs(vW.y-uFlat)<.12){vec4 m=textureLod(uMirror,gl_FragCoord.xy/uRes+slide(uTexB,vW.xz,uTime,swell(vW.xz,uTime)*.03),0.);c=mix(c,m.rgb*m.rgb*4./max(m.a*m.a,.05),m.a*(.45+.5*Fa.x));}
 c+=vCol.rgb*glow;
 /* aerial haze: thicker low down, tinted by the sky in that direction */
 float dist=length(uEye-vW),low=clamp((-vW.y-.35)*uFog.z,0.,1.),fog=1.-exp(-uFog.x*max(0.,dist-uFog.y)-low*low*1.6);
 vec3 hz=textureLod(uSky,skyUV(normalize(vec3(-v.x,abs(v.y)*.12+.02,-v.z))),3.5).rgb;hz+=uSunC*uFog.w*pow(clamp(dot(-v,uL)*.5+.5,0.,1.),6.);
 fog=clamp(fog,0.,.96);c=mix(c,hz,fog);o=vec4(min(c,vec3(20.)),1);if(uTone>.5)o.rgb=grade(o.rgb,gl_FragCoord.xy/uRes);
 /* the still picture remembers how much of its light is sun, so moving things can shade it later */
 if(uPlate>.5)o.a=clamp(sunny*(1.-fog)/max(dot(c,vec3(.3,.6,.1)),1e-4),0.,1.);}`;

  /* The landscape seen from a travelling camera: every pixel is drawn anew each frame, so this one is short. Sky light
     and haze are worked out at the corners of each shape; each pixel gets one texture lookup, one soft shadow, diffuse
     lamps, and reflections only where it is glazed or wet. What each piece of ground looks like comes from one painted picture */
  const ROAM_V = MAIN_V.replace('vW=place(uTime);', 'vW=place(uTime);vA=mix(1.,jA.x,uGhost);if(iQ.z>5.5&&iQ.z<6.5){vec2 d=vW.xz-uBus.xz;float k=exp(-dot(d,d)*.8)*aPos.y;vW.xz+=normalize(d+.001)*k*.28;vW.y=mix(vW.y,iB.w,k*.85);}') /* grass lies down under the bus */.replace('mix(1.,uWind.w,in_)', '(1.-smoothstep(.72,1.,length((q.xz-uGate.xy)/uGate.zw)))') /* weather keeps to its own land */.replace(HEAD, () => HEAD + COMMON + 'layout(location=5) in vec4 jA;uniform float uGhost;flat out float vA;uniform vec3 uBus;uniform sampler2D uSky;uniform vec4 uGate;uniform vec3 uAmb;uniform vec4 uFog;out vec3 vI;out vec4 vH;').replace(/\}\s*$/, () => `
 vI=textureLod(uSky,skyUV(wn),5.5).rgb*.75+uAmb*(.72+.28*wn.y);vec3 e=vW-uEye;float d=length(e);e/=d;vH=vec4(textureLod(uSky,skyUV(normalize(vec3(e.x,abs(e.y)*.12+.02,e.z))),3.5).rgb,min(1.-exp(-uFog.x*max(0.,d-uFog.y)),.96));}`);
  const ROAM = HEAD + COMMON + GRADE + `in vec3 vW,vN,vO,vM,vI;in vec4 vH;flat in vec4 vCol,vMat,vEx;flat in mat3 vR;flat in float vA;out vec4 o;
uniform sampler2DArray uTexA,uTexB;uniform sampler2D uSky;uniform sampler2DShadow uShadowF,uLive;uniform mat4 uLight,uLightF;uniform vec3 uEye,uL,uSunC,uAmb;uniform sampler2D uGround;uniform vec4 uGroundAt,uPL[8],uPC[8];uniform vec2 uRes;uniform float uTime;uniform int uN;
${GLOW}
${LAVA}
void main(){vec3 g=normalize(vN),alb=vCol.rgb,n=g,c;float soft=vEx.y,lay=vMat.w;int kind=int(vEx.z+.5);${TOAST}
 if(kind==2)c=alb*vCol.a;
 else if(kind==4)c=lava(vW,uTime);
 else{vec3 X=dFdx(vO),Y=dFdy(vO);
  if(kind==6)alb*=mix(.3,1.3,vM.x)*mix(.8,1.2,fract(vEx.w*5.7));
  else if(vMat.w>.5){vec3 an=abs(vM);int ax=an.y>=max(an.x,an.z)?1:an.x>an.z?0:2;vec2 q=ax==1?vO.xz:ax==0?vO.zy:vO.xy,dx=ax==1?X.xz:ax==0?X.zy:X.xy,dy=ax==1?Y.xz:ax==0?Y.zy:Y.xy;
   if(kind==5){vec2 m=(vW.xz-uGroundAt.xy)*uGroundAt.zw;alb=textureLod(uGround,m,0.).rgb;alb*=alb;lay=floor(texelFetch(uGround,ivec2(m*vec2(textureSize(uGround,0))),0).a*255./8.+.5);} /* the board's painted ground: colour, and which texture */
   float lod=.5*log2(max(max(dot(dx,dx),dot(dy,dy)),1e-12))+log2(float(textureSize(uTexB,0).x))-.35; /* seen from above, one level fits both ways: quicker, and just as sharp */
   vec4 b=textureLod(uTexB,vec3(q,lay),lod);vec2 t=(b.xy*2.-1.)*(kind==5?.3:.7);
   alb*=textureLod(uTexA,vec3(q,lay),lod).rgb*2.*mix(1.,b.w,.6);n=normalize(g+vR*(ax==1?vec3(t.x,0,t.y):ax==0?vec3(0,t.y,t.x):vec3(t,0)));}
  float raw=dot(n,uL),sh=1.;
  if(dot(g,uL)>-soft){vec3 s=(uLightF*vec4(vW+g*.09,1)).xyz*.5+.5;if(all(lessThan(abs(s-.5),vec3(.495)))){sh=0.;for(int i=0;i<4;i++)sh+=textureLod(uShadowF,vec3(s.xy+(vec2(i&1,i>>1)-.5)*.0011,s.z-.0009),0.);sh*=.25;}
   s=(uLight*vec4(vW+g*.03,1)).xyz*.5+.5;if(sh>0.&&all(lessThan(abs(s-.5),vec3(.495)))){float q=0.;for(int i=0;i<4;i++)q+=textureLod(uLive,vec3(s.xy+(vec2(i&1,i>>1)-.5)*.004,s.z-.0014),0.);sh*=q*.25;}}
  else sh=0.;
  c=uSunC*sh*clamp((raw+soft*.6)/(1.+soft*.6),0.,1.)+vI;
  for(int i=0;i<uN;i++){vec3 q=uPL[i].xyz-vW;float d2=dot(q,q),r2=uPL[i].w*uPL[i].w;if(d2>r2)continue;float at=1.-d2/r2;c+=uPC[i].rgb*at*at/(d2*.8+.35)*clamp((dot(n,q)/sqrt(d2)+soft*.6)/(1.+soft*.6),0.,1.);}
  c=c*alb+alb*vCol.a;
  if(soft>.25&&kind<5){float leaf=step(abs(vMat.w-15.),.5),thin=1.;if(leaf>.5){vec3 q=(uLightF*vec4(vW-g*.08+uL*.6,1)).xyz*.5+.5;thin=textureLod(uShadowF,vec3(q.xy,q.z-.0009),0.)*.85;}c+=inner(alb,soft,leaf,thin,raw,sh,n,normalize(uEye-vW),uL)*uSunC;}
  if(vMat.z>0.){vec3 v=normalize(uEye-vW),h=normalize(v+uL);float f=(.04+.96*pow(1.-clamp(dot(n,v),0.,1.),5.))*vMat.z;c=mix(c,textureLod(uSky,skyUV(reflect(-v,n)),1.5).rgb+uAmb*.3,f)+uSunC*sh*pow(clamp(dot(n,h),0.,1.),220.)*1.2*vMat.z;}
 }
 c=mix(c,vH.rgb,vH.a);o=vec4(grade(min(c,vec3(20.)),gl_FragCoord.xy/uRes),vA);}`;

  /* What stands by the water, upside down below it: lit at its corners only, because the waves blur it anyway.
     Colours are kept as the square root of a quarter, so bright lamps still fit. Alpha: is there anything */
  const MIRROR_V = HEAD + COMMON + INSTANCE + `layout(location=8) in vec4 iCol;layout(location=9) in vec4 iP;layout(location=10) in vec4 iQ;uniform mat4 uVP,uLightF;uniform sampler2D uSky;uniform vec3 uL,uSunC,uAmb;out vec3 vC,vS,vL;out float vY;
void main(){vec4 p=vec4(aPos,1);vec3 w=vec3(dot(iA,p),dot(iB,p),dot(iC,p));vY=iQ.z>5.5?-99.:w.y;${NORMALW}vL=(uLightF*vec4(w+wn*.12,1)).xyz*.5+.5;
 vS=iCol.rgb*uSunC*clamp((dot(wn,uL)+iQ.y*.6)/(1.+iQ.y*.6),0.,1.);vC=iCol.rgb*(textureLod(uSky,skyUV(wn),5.5).rgb*.75+uAmb*(.72+.28*wn.y)+iCol.a);gl_Position=uVP*vec4(w,1);}`;
  const MIRROR = HEAD + 'in vec3 vC,vS,vL;in float vY;out vec4 o;uniform float uFlat;uniform sampler2DShadow uShadowF;void main(){if(vY<uFlat)discard;float sh=all(lessThan(abs(vL-.5),vec3(.495)))?textureLod(uShadowF,vec3(vL.xy,vL.z-.0012),0.):1.;o=vec4(sqrt(min((vC+vS*sh)*.25,vec3(1))),1);} /* the shadow map is read here and not at the corners: some drivers crash on that */';
  /* Water on the map. Two layers of waves and a slow swell move over it and bend what it mirrors. Out at sea (metal 1)
     it knows how far the shore is: clear and shallow there, with lines of foam that roll in and wash up the beach */
  const WATER = HEAD + COMMON + GRADE + `in vec3 vW,vI;in vec4 vH;flat in vec4 vCol,vMat,vEx;out vec4 o;
uniform sampler2DArray uTexB;uniform sampler2D uSky,uMirror,uShore;uniform sampler2DShadow uShadowF,uLive;uniform mat4 uLight,uLightF;uniform vec3 uEye,uL,uSunC,uAmb;uniform vec4 uGroundAt,uWake;uniform vec2 uRes;uniform float uTime;
${WAVES}
void main(){vec2 p=vW.xz;float t=uTime,c=-3.,sh=1.,foam=0.,clear=1.;bool sea=vMat.y>.5;
 vec2 a=texture(uTexB,vec3(p*.17+vec2(t*.021,t*.013),16.)).xy*2.-1.,b=texture(uTexB,vec3(p*.41+vec2(-t*.034,t*.027),16.)).xy*2.-1.;
 vec2 big=swell(p,t)*(sea?.045:.022),w=a*.3+b*.26+big;vec3 n=normalize(vec3(w.x,1,w.y));
 vec3 s=(uLightF*vec4(vW,1)).xyz*.5+.5;if(all(lessThan(abs(s-.5),vec3(.495))))sh=textureLod(uShadowF,vec3(s.xy+w*.004,s.z-.0009),0.);
 s=(uLight*vec4(vW,1)).xyz*.5+.5;if(all(lessThan(abs(s-.5),vec3(.495))))sh*=textureLod(uLive,vec3(s.xy+w*.01,s.z-.0014),0.);
 vec3 alb=vCol.rgb;
 if(sea){c=textureLod(uShore,(p-uGroundAt.xy)*uGroundAt.zw,0.).r*8.-6.;float r=a.x+b.y; /* r: breaks the lines up */
  alb=mix(vec3(.62,.56,.36),mix(vec3(.1,.58,.62),alb,smoothstep(-.2,-3.,c)),smoothstep(.5,-.75,c))*mix(1.,.6,smoothstep(-2.,-5.8,c));
  float reach=.3+.13*sin(t*.9+p.x*.35+p.y*.22)+r*.1;foam=smoothstep(reach-.34,reach,c); /* the edge of the water, washing up and down */
  float u=fract(c*.42-t*.11+r*.1+.12*sin(p.x*.5-p.y*.4)),line=smoothstep(0.,.05,u)*smoothstep(.2,.05,u)*smoothstep(-3.6,-1.,c)*smoothstep(.45,.0,c);foam=max(foam*.95,line*smoothstep(-.35,.5,r+b.x*.6)*.85);
  clear=max(smoothstep(.62,.2,c),foam);}
 /* foam round the floating bus, and the wake it draws. uWake: where it is, which way it looks, 0 to 1 as it floats and up to 2 at speed */
 vec2 d=p-uWake.xy;if(uWake.w>.01&&dot(d,d)<49.){vec2 h=vec2(sin(uWake.z),cos(uWake.z));float f=dot(d,h),s=abs(dot(d,vec2(h.y,-h.x))),fast=max(0.,uWake.w-1.),r=a.x*.5+b.y*.5,back=-f-.6;
  float ring=smoothstep(.3,.0,abs(length(vec2(s/1.3,f/1.7))-1.02-.05*sin(t*2.6)+r*.16)),arm=smoothstep(.16+back*.05,0.,abs(s-.75-back*.4+r*.25))*smoothstep(-.4,.5,back)*smoothstep(6.,.8,back),churn=smoothstep(.75,.1,s+r*.5)*smoothstep(-.1,.7,back)*smoothstep(3.4,.4,back);
  float w=max(ring*min(1.,uWake.w)*(sea?.7:.45),fast*max(arm,churn*.7)*(.7+r));foam=max(foam,clamp(w,0.,1.));clear=max(clear,foam);}
 float net=1.-abs(a.x+b.x)-abs(a.y-b.y);alb*=1.+smoothstep(.35,.95,net)*(sea?.45*smoothstep(-5.,-.5,c)+.12:.3); /* light dancing on the bottom */
 vec3 v=normalize(uEye-vW),r=reflect(-v,n),light=uSunC*sh*clamp(dot(n,uL)*.8+.2,0.,1.)+vI;float nv=clamp(dot(n,v),0.,1.);
 vec3 col=alb*light+alb*vCol.a,sky=textureLod(uSky,skyUV(r),1.).rgb+uAmb*.3;vec4 m=textureLod(uMirror,gl_FragCoord.xy/uRes+slide(uTexB,p,t,big),0.);
 /* from this high up real water mirrors little; it is helped along, more so what stands by it */
 col=mix(col,sky,.1+.8*pow(1.-nv,3.));col=mix(col,m.rgb*m.rgb*4./max(m.a*m.a,.05),m.a*.62);
 col=mix(col,vec3(.95,.98,1.)*light,foam);col+=uSunC*sh*pow(clamp(dot(n,normalize(v+uL)),0.,1.),260.)*2.2*(1.-foam);
 col=mix(col,vH.rgb,vH.a);o=vec4(grade(min(col,vec3(20.)),gl_FragCoord.xy/uRes),clear);}`;

  /* Ripples laid over the finished still picture of flat water. Alpha scales what is there, colour is added to it,
     so shadows already laid over the water stay */
  const RIPPLE = HEAD + COMMON + `in vec3 vW,vN,vO,vM;flat in vec4 vCol,vMat,vEx;flat in mat3 vR;out vec4 o;uniform sampler2DArray uTexB;uniform sampler2D uSky,uT,uMirror,uMirrorL;uniform vec2 uRes;uniform float uFlat;uniform vec3 uEye,uL,uSunC;uniform vec4 uFog;uniform float uTime,uRain;
${WAVES}
${RINGS}
void main(){vec2 p=vW.xz;float t=uTime;vec2 big=swell(p,t)*.03,a=(texture(uTexB,vec3(p*.13+vec2(t*.026,t*.016),16.)).xy+texture(uTexB,vec3(p*.31-vec2(t*.032,-t*.038),16.)).xy)*.68-.68+big;vec3 n=normalize(vec3(a.x,1,a.y));if(uRain>0.){vec2 q=rings(p,t)*uRain;n=normalize(n+vec3(q.x,0,q.y)*.55);}
 vec3 e=uEye-vW,v=normalize(e),r=reflect(-v,n),r0=vec3(-v.x,v.y,-v.z);float k=exp(-uFog.x*max(0.,length(e)-uFog.y)),f=.04+.96*pow(1.-clamp(dot(n,v),0.,1.),5.),sun;vec4 was=texelFetch(uT,ivec2(gl_FragCoord.xy),0);sun=smoothstep(0.,.2,was.a);
 vec3 c=(textureLod(uSky,skyUV(r),.5).rgb-textureLod(uSky,skyUV(r0),.5).rgb)*(f+.05)+uSunC*pow(clamp(dot(n,normalize(v+uL)),0.,1.),220.)*1.4*sun;
 float dim=1.;if(abs(vW.y-uFlat)<.12){vec2 u=gl_FragCoord.xy/uRes+slide(uTexB,p,t,big);vec4 m=textureLod(uMirror,u,0.),l=textureLod(uMirrorL,u,0.);m=mix(m,l,l.a);c+=(m.rgb*m.rgb*4.-textureLod(uSky,skyUV(r0),1.).rgb*.6*m.a)*(.5+.5*f)*mix(.7,1.,sun);dim=1.-m.a*.4;} /* what stands by the water */
 vec3 b=max(was.rgb,vec3(.004)),q=pow(max(pow(b,vec3(2.2))*dim*mix(1.,clamp(dot(n,uL)/max(uL.y,.1),.55,1.6),k)+c*k,vec3(0)),vec3(1./2.2)),s=q/b;float m=min(1.,min(s.x,min(s.y,s.z)));o=vec4(min(q,vec3(1))-b*m,m);}`;

  const BACK_F = HEAD + COMMON + GRADE + `
in vec2 uv;out vec4 o;uniform float uTone;uniform mat4 uInv;uniform sampler2D uSky;uniform vec3 uEye,uDisc;uniform vec4 uMoon;uniform float uTime;
float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
void main(){vec4 p=uInv*vec4(uv*2.-1.,1,1);vec3 d=normalize(p.xyz/p.w-uEye);vec3 c=textureLod(uSky,skyUV(d),0.).rgb;
 vec3 g=floor(d*150.);float s=h(g);vec3 q=fract(d*150.)-.5;c+=vec3(1.,.93,.8)*step(.9965,s)*smoothstep(.35,.0,length(q))*2.2*uMoon.w*smoothstep(-.02,.3,d.y)*(.7+.3*sin(uTime*2.+s*900.));
 float m=dot(d,uDisc);if(uMoon.w>0.){float e=acos(clamp(m,-1.,1.))/.058;vec3 t=normalize(cross(uDisc,vec3(0,1,0))),b=cross(t,uDisc);vec2 k=vec2(dot(d,t),dot(d,b))/.058;float cr=smoothstep(.2,.14,length(k-vec2(.3,.25)))+smoothstep(.26,.2,length(k+vec2(.32,.1)))+smoothstep(.15,.1,length(k-vec2(-.1,.55)));c=mix(c,uMoon.rgb*(1.-.22*cr)*mix(.75,1.,sqrt(max(0.,1.-e*e))),smoothstep(1.02,.97,e));}
 else c+=uMoon.rgb*(smoothstep(.9985,.9992,m)*3.);c=min(c,vec3(20.));o=vec4(uTone>.5?grade(c,uv):c,0);}`;

  /* ---------- ambient occlusion ---------- */
  const VIEWPOS = `uniform sampler2D uDepth;uniform vec4 uProj;uniform vec2 uZ;
float vz(float d){return -uZ.y/(d*2.-1.+uZ.x);}vec3 vpos(vec2 u,float d){float z=vz(d);vec2 n=u*2.-1.;return vec3(-z*(n+uProj.zw)/uProj.xy,z);}`;
  const AO = q => HEAD + `#define NS ${q.ao}\n` + COMMON + VIEWPOS + `
in vec2 uv;out vec4 o;uniform sampler2D uGeo;uniform float uRad;
void main(){float d=textureLod(uDepth,uv,0.).r;if(d>=1.){o=vec4(1,-200.,0,1);return;}vec3 p=vpos(uv,d);vec2 e=textureLod(uGeo,uv,0.).zw;vec3 n=vec3(e,1.-abs(e.x)-abs(e.y));if(n.z<0.)n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);n=normalize(n);
 float phi=ign(gl_FragCoord.xy)*6.2831853,s=0.;vec2 k=uRad*uProj.xy*.5/-p.z;
 for(int i=0;i<NS;i++){float r=(float(i)+.5)/float(NS),a=float(i)*2.39996323+phi;vec2 u=uv+vec2(cos(a),sin(a))*r*k;vec3 q=vpos(u,textureLod(uDepth,u,0.).r)-p;float dd=dot(q,q),f=max(0.,1.-dd/(uRad*uRad));s+=f*f*max(0.,(dot(q,n)-.012)/(sqrt(dd)+.02));}
 o=vec4(pow(clamp(1.-s*2.3/float(NS),0.,1.),1.35),p.z,0,1);}`;
  const AO_BLUR = HEAD + `in vec2 uv;out vec4 o;uniform sampler2D uT;uniform vec2 uDir;void main(){vec2 c=textureLod(uT,uv,0.).rg;float s=c.r*.22,w=.22;for(int i=1;i<4;i++)for(int k=-1;k<2;k+=2){vec2 t=textureLod(uT,uv+uDir*float(i*k),0.).rg;float q=(.24-.05*float(i))*max(0.,1.-abs(t.g-c.g)*5.);s+=t.r*q;w+=q;}o=vec4(s/w,c.g,0,1);}`;

  /* ---------- motion blur: per object, from the velocity picture ---------- */
  const TILE = HEAD + `in vec2 uv;out vec4 o;uniform sampler2D uT;uniform vec2 uScale;uniform float uMax;void main(){ivec2 b=ivec2(gl_FragCoord.xy)*16,z=textureSize(uT,0)-1;vec2 m=vec2(0);float l=0.;for(int y=0;y<16;y+=2)for(int x=0;x<16;x+=2){vec2 v=texelFetch(uT,min(b+ivec2(x,y),z),0).xy*uScale;float d=dot(v,v);if(d>l){l=d;m=v;}}l=sqrt(l);o=vec4(l>uMax?m*uMax/l:m,0,1);}`;
  const NEIGH = HEAD + `in vec2 uv;out vec4 o;uniform sampler2D uT;void main(){ivec2 p=ivec2(gl_FragCoord.xy),z=textureSize(uT,0)-1;vec2 m=vec2(0);float l=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 v=texelFetch(uT,clamp(p+ivec2(x,y),ivec2(0),z),0).xy;float d=dot(v,v);if(d>l){l=d;m=v;}}o=vec4(m,0,1);}`;
  const MOTION = q => HEAD + `#define NS ${q.mb}\n` + COMMON + VIEWPOS + `in vec2 uv;out vec4 o;uniform sampler2D uT,uGeo,uTile;uniform vec2 uScale,uRes;uniform float uMax;
vec2 vel(vec2 u){vec2 v=textureLod(uGeo,u,0.).xy*uScale;float l=length(v);return l>uMax?v*uMax/l:v;}
void main(){vec4 c=textureLod(uT,uv,0.);vec2 m=textureLod(uTile,uv,0.).xy;float lm=length(m);if(lm<.7){o=c;return;}
 float z0=vz(textureLod(uDepth,uv,0.).r),l0=max(.5,length(vel(uv))),w=1.5/l0,j=ign(gl_FragCoord.xy)-.5;vec4 s=c*w;
 for(int i=0;i<NS;i++){float t=mix(-1.,1.,(float(i)+j+1.)/(float(NS)+1.));vec2 u=uv+m*t/uRes;float d=abs(t)*lm,z=vz(textureLod(uDepth,u,0.).r),l=max(.5,length(vel(u)));
  float f=clamp(1.+(z-z0)*4.,0.,1.),b=clamp(1.-(z-z0)*4.,0.,1.);float a=f*clamp(1.-d/l,0.,1.)+b*clamp(1.-d/l0,0.,1.)+2.*(1.-smoothstep(.95*l,1.05*l,d))*(1.-smoothstep(.95*l0,1.05*l0,d));s+=textureLod(uT,u,0.)*a;w+=a;}
 o=s/w;}`;
  const DOF = HEAD + COMMON + VIEWPOS + `in vec2 uv;out vec4 o;uniform sampler2D uT;uniform vec3 uFocus;uniform vec2 uRes;
float coc(vec2 u){float z=-vz(textureLod(uDepth,u,0.).r);return clamp((abs(z-uFocus.x)-uFocus.y)/z*uFocus.z,0.,1.)*uRes.y*.011;}
void main(){float c=coc(uv),phi=ign(gl_FragCoord.xy)*6.2831853;vec4 s=textureLod(uT,uv,0.);float w=1.,R=uRes.y*.011;for(int i=0;i<22;i++){vec2 k=vogel(i,22,phi)*R;vec2 u=uv+k/uRes;float q=coc(u),a=smoothstep(length(k)-1.,length(k)+1.,max(min(q,c*2.),c*.999));s+=min(textureLod(uT,u,0.),vec4(8.))*a;w+=a;}o=s/w;}`;

  /* ---------- bloom, then ACES ---------- */
  const DOWN = HEAD + `in vec2 uv;out vec4 o;uniform sampler2D uT;uniform vec2 uPx;uniform float uFirst;
vec3 s(vec2 d){vec3 c=textureLod(uT,uv+d*uPx,0.).rgb;if(uFirst>0.){float b=max(c.r,max(c.g,c.b)),k=clamp(b-.75,0.,.9);k=k*k/1.8;c*=max(k,b-1.2)/max(b,1e-4);c/=1.+max(c.r,max(c.g,c.b))*.35;}return c;}
void main(){vec3 c=s(vec2(0))*.125+(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125+(s(vec2(-2,-2))+s(vec2(2,-2))+s(vec2(-2,2))+s(vec2(2,2)))*.03125+(s(vec2(0,-2))+s(vec2(0,2))+s(vec2(-2,0))+s(vec2(2,0)))*.0625;o=vec4(c,1);}`;
  const UP = HEAD + `in vec2 uv;out vec4 o;uniform sampler2D uT;uniform vec2 uPx;void main(){vec3 c=vec3(0);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++)c+=textureLod(uT,uv+vec2(x,y)*uPx,0.).rgb*float((2-abs(x))*(2-abs(y)));o=vec4(c/16.,1);}`;
  /* the still picture, with the shadows and glow of moving things laid over it */
  const JOIN = HEAD + `in vec2 uv;out vec4 o;uniform sampler2D uT,uDepth;uniform sampler2DShadow uLive;uniform mat4 uInv,uLight;uniform vec4 uPL[8],uPC[8];uniform int uN;uniform float uSoft;
const vec2 K[8]=vec2[8](vec2(-.33,.12),vec2(.36,-.16),vec2(.1,.42),vec2(-.12,-.45),vec2(-.82,.44),vec2(.78,.5),vec2(.7,-.68),vec2(-.72,-.62));
void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec4 c=texelFetch(uT,p,0);vec3 add=vec3(1);float d=texelFetch(uDepth,p,0).r;gl_FragDepth=d;o=vec4(c.rgb,0);if(d>=1.)return;
 vec4 w=uInv*vec4(uv*2.-1.,d*2.-1.,1);vec3 P=w.xyz/w.w,s=(uLight*vec4(P,1)).xyz*.5+.5;
 if(c.a>.02&&all(lessThan(abs(s-.5),vec3(.495)))){float v=0.;for(int i=4;i<8;i++)v+=textureLod(uLive,vec3(s.xy+K[i]*uSoft,s.z-.0016),0.);if(v>3.99||v<.01)v*=2.;else for(int i=0;i<4;i++)v+=textureLod(uLive,vec3(s.xy+K[i]*uSoft,s.z-.0016),0.);o.rgb*=sqrt(1.-c.a*(1.-v/8.));}
 for(int i=0;i<uN;i++){vec3 q=uPL[i].xyz-P;float d2=dot(q,q),r=uPL[i].w;if(d2>r*r)continue;float at=1.-d2/(r*r);add+=uPC[i].rgb*at*at/(d2*.8+.35)*.7;}if(uN>0)o.rgb=min(o.rgb*sqrt(add),vec3(1));}`;
  const FINAL = HEAD + COMMON + GRADE + `in vec2 uv;out vec4 o;uniform sampler2D uT,uBloom;uniform float uIcon,uMask;
void main(){vec4 t=textureLod(uT,uv,0.);if(uIcon>.5){o=vec4(film(t.rgb/max(t.a,.004))*t.a,t.a);return;}
 o=vec4(grade(t.rgb+textureLod(uBloom,uv,0.).rgb*uGrade.y,uv),uMask>.5?t.a:1.);}`;
  const EDGE = HEAD + `in vec2 uv;out vec4 o;uniform sampler2D uT;uniform vec2 uPx;uniform float uIcon;float any1=0.;float l(vec2 d){vec4 t=textureLod(uT,uv+d*uPx,0.);any1=max(any1,t.a);return dot(t.rgb,vec3(.3,.59,.11));}
void main(){vec4 c=textureLod(uT,uv,0.);any1=max(c.a,uIcon);if(uIcon<.5)c.a=1.;float m=dot(c.rgb,vec3(.3,.59,.11)),a=l(vec2(-1,-1)),b=l(vec2(1,-1)),d=l(vec2(-1,1)),e=l(vec2(1,1)),lo=min(m,min(min(a,b),min(d,e))),hi=max(m,max(max(a,b),max(d,e)));if(any1<.5||hi-lo<max(.03,hi*.1)){o=c;return;} /* the still picture is smooth already */
 vec2 g=vec2((d+e)-(a+b),(a+d)-(b+e));float r=max((a+b+d+e)*.03,.008);g=clamp(g/(min(abs(g.x),abs(g.y))+r),-7.,7.)*uPx;vec4 p=.5*(textureLod(uT,uv+g*-.1667,0.)+textureLod(uT,uv+g*.1667,0.)),q=p*.5+.25*(textureLod(uT,uv+g*-.5,0.)+textureLod(uT,uv+g*.5,0.));float k=dot(q.rgb,vec3(.3,.59,.11));o=k<lo||k>hi?p:q;if(uIcon<.5)o.a=1.;}`;

  root.MSC.Shaders = { MIRROR_V, MIRROR, WATER, QUAD, TEXTURES, TEXPACK, SKY, SHADOW_V, SHADOW_F, PRE_V, PRE_F, MAIN_V, MAIN_F, ROAM_V, ROAM, RIPPLE, BACK_F, AO, AO_BLUR, TILE, NEIGH, MOTION, DOF, DOWN, UP, JOIN, FINAL, EDGE };
})(window);
