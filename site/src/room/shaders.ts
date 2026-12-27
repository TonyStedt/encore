/** The GLSL programs of the 3D room. Colours are display colours; alpha carries glow until the last pass. */

const HEAD = `#version 300 es
precision highp float;
`;

/** A cabinet. `M` is its position and turn; `flip` is -1 for the mirror image in the floor. */
export const CABINET_VERT = HEAD + `layout(location=0) in vec3 p;
layout(location=1) in vec3 n;
layout(location=2) in vec3 t;
uniform mat4 VP;
uniform vec4 M;
uniform float flip;
out vec3 w, l, nn;
out vec2 uv;
flat out int m;
void main(){
  float c=cos(M.w), s=sin(M.w);
  l=p;
  w=vec3(c*p.x+s*p.z, p.y, -s*p.x+c*p.z)+M.xyz;
  nn=vec3(c*n.x+s*n.z, n.y, -s*n.x+c*n.z);
  uv=t.xy;
  m=int(t.z+.5);
  gl_Position=VP*vec4(w.x, w.y*flip, w.z, 1.);
}
`;

/** Lights a cabinet. `m` says which part of it this is (see Part in cabinet.ts); alpha is how much it glows. */
export const CABINET_FRAG = HEAD + `in vec3 w, l, nn;
in vec2 uv;
flat in int m;
out vec4 o;
uniform sampler2D A, P;
uniform vec3 eye, c1, c2, r1, r2, spot;
uniform vec4 frame;
uniform vec2 psize;
uniform float power, opened, lit, time, fog, flip;
vec3 scr(vec2 u, out float inside){
  vec2 q=(u-.5)*2.;
  q*=1.+.035*q.yx*q.yx;
  q*=vec2(.86,.66)*.5;
  float a=psize.x/psize.y;
  vec2 h=a>1.2?vec2(.405,.405/a):vec2(.31*a,.31);
  vec2 k=q/h;
  inside=step(abs(k.x),1.)*step(abs(k.y),max(opened,.004));
  k.y/=max(opened,.02);
  vec2 t=(k*vec2(.5,-.5)+.5)*psize;
  vec2 f=fwidth(t);
  vec2 i=floor(t)+.5;
  t=clamp(i+clamp((t-i)/max(f,vec2(1e-4)),-.5,.5)*step(f,vec2(1.)) + (t-i)*step(vec2(1.0001),f), vec2(.5), psize-.5);
  vec3 c=texture(P, frame.xy+t/psize*frame.zw).rgb;
  float line=.86+.14*sin(t.y*6.2832);
  c*=mix(1., line, smoothstep(1.,.35,f.y));
  c+=(1.-opened)*vec3(.8,.9,1.);
  return c*inside;
}
void main(){
  vec3 N=normalize(nn), E=normalize(eye-w);
  if(dot(N,E)<0.) N=-N;
  vec3 al=vec3(.055,.06,.085), em=vec3(0.);
  float gl=.35, sh=40., glow=0.;
  if(m==1){
    al=texture(A,uv).rgb;
    gl=.3;
  }
  else if(m==2){
    vec3 c=texture(A,uv).rgb;
    em=c*(.32+.85*power)*(.86+.2*cos((uv.y-.1)*14.));
    al=c*.3;
    glow=.62*power;
  }
  else if(m==3){
    float k;
    vec3 c=scr(uv,k);
    al=vec3(.012);
    em=c*mix(.42,1.12,power);
    gl=.7;
    sh=90.;
    glow=.34*power*k;
  }
  else if(m==4){
    al=c2;
    em=c2*(.1+.5*power);
    gl=.6;
    glow=.2*power;
  }
  else if(m==5){
    vec2 g=fract(uv*vec2(26.,9.))-.5;
    al=mix(vec3(.05,.055,.09), c1*.55, step(.44,abs(uv.x-.5)));
    al+=.02*step(length(g),.14);
    gl=.45;
  }
  else if(m==6){
    al=vec3(.86,.1,.07);
    gl=1.;
    sh=60.;
  }
  else if(m==7){
    al=mix(vec3(1.,.8,.15),c2,.35);
    em=al*.55*power;
    gl=.9;
    glow=.25*power;
  }
  else if(m==8){
    vec3 c=texture(A,uv).rgb;
    al=vec3(.02);
    em=c*(.45+.75*power);
    gl=.5;
    glow=.4*c.r*power;
  }
  else if(m==9){
    vec4 c=texture(A,uv);
    al=c.rgb*mix(.3,1.,c.a*2.-1.);
    em=c.rgb*(1.-c.a)*2.*(.10+.9*power*power);
    glow=.6*power*(1.-c.a);
    gl=.35;
  }
  else if(m==10){
    al=vec3(.5,.52,.6);
    gl=1.;
  }
  vec3 L=vec3(spot.x,5.6,spot.z+1.7)-w;
  float d=length(L);
  L/=d;
  vec3 ax=normalize(vec3(spot.x,1.,spot.z)-vec3(spot.x,5.6,spot.z+1.7));
  float cone=smoothstep(.945,.985,dot(-L,ax));
  vec3 H=normalize(L+E);
  float dif=max(dot(N,L),0.), spc=pow(max(dot(N,H),0.),sh)*gl;
  vec3 col=al*(vec3(.13,.14,.2)+.12*N.y);
  col+=(al*dif*1.25+spc*.8)*cone*lit*vec3(1.,.96,.9);
  vec3 K=normalize(vec3(-3.,3.6,5.)-w);
  col+=al*max(dot(N,K),0.)*.42*vec3(.75,.85,1.)+pow(max(dot(N,normalize(K+E)),0.),30.)*gl*.10;
  vec3 S1=vec3(-4.2,2.2,-1.6)-w, S2=vec3(4.2,2.2,-1.6)-w;
  float a1=1./(1.+.10*dot(S1,S1)), a2=1./(1.+.10*dot(S2,S2));
  S1=normalize(S1);
  S2=normalize(S2);
  col+=al*(max(dot(N,S1),0.)*a1*r1+max(dot(N,S2),0.)*a2*r2)*2.2;
  col+=(pow(max(dot(N,normalize(S1+E)),0.),24.)*a1*r1+pow(max(dot(N,normalize(S2+E)),0.),24.)*a2*r2)*gl*1.1;
  float rim=pow(1.-max(dot(N,E),0.),4.);
  col+=rim*.22*mix(r1,r2,step(0.,w.x));
  vec3 G=vec3(0.,1.36,.62)-l;
  float gd=dot(G,G);
  if(m!=3&&m!=1) col+=(al+.03)*mix(c1,vec3(.8,.9,1.),.5)*power*opened*.32/(.12+gd)*step(l.y,1.75);
  if(m==0||m==5) col+=(al+.02)*c1*power*.12/(.05+dot(vec3(0.,1.78,.5)-l,vec3(0.,1.78,.5)-l));
  col*=.35+.65*smoothstep(0.,.5,w.y+.12);
  col+=em;
  float fo=exp(-max(0.,-w.z-.6)*fog);
  col=mix(vec3(.012,.013,.03),col,fo);
  o=vec4(col, glow*fo);
}
`;

/** A flat rectangle: upright if size.z is negative, else lying on the floor. */
export const PLANE_VERT = HEAD + `layout(location=0) in vec3 p;
uniform mat4 VP;
uniform vec3 at, size;
uniform float flip;
out vec3 w;
out vec2 q;
void main(){
  q=p.xy;
  w=size.z<0.?at+vec3(p.x*size.x,p.y*size.y,0.):at+vec3(p.x*size.x,0.,-p.y*size.z);
  gl_Position=VP*vec4(w.x,w.y*flip,w.z,1.);
}
`;

/** The back wall and its neon arches. */
export const WALL_FRAG = HEAD + `in vec3 w;
in vec2 q;
out vec4 o;
uniform vec3 r1,r2;
uniform float time, k, lit, calm;
uniform vec2 arch;
float box(vec2 p, vec2 b, float r){
  vec2 d=abs(p)-b+r;
  return length(max(d,0.))+min(max(d.x,d.y),0.)-r;
}
void main(){
  vec2 p=vec2(w.x,w.y)/k;
  vec3 c=vec3(.016,.017,.042);
  vec2 g=abs(fract(p*vec2(1.6,1.6))-.5);
  c*=.75+.35*smoothstep(.0,.02,.5-max(g.x,g.y));
  float al=0.;
  for(int i=0;i<5;i++){
    float f=float(i);
    float d=abs(box(p-vec2(0.,1.05),vec2(arch.x+f*arch.y,1.62+f*.34),.34));
    float on=calm>.5?.7:.28+.72*pow(.5+.5*cos(time*1.7-f*1.15),3.);
    vec3 n=mix(r1,r2,mod(f,2.));
    c+=n*on*lit*(.055/(.05+d*1.1)*.62);
    float core=smoothstep(.026,.012,d), hot=smoothstep(.012,.004,d);
    c=mix(c,mix(n,vec3(1.),.05+.42*hot)*(.4+.75*on*lit),core);
    al=max(al,core*on*lit);
  }
  c*=smoothstep(-.4,.9,p.y+.35)*.8+.2;
  o=vec4(c,al);
}
`;

/** Glossy tiles, the pool of light and the turntable's glowing rim. */
export const FLOOR_FRAG = HEAD + `in vec3 w;
in vec2 q;
out vec4 o;
uniform sampler2D R;
uniform vec2 res;
uniform vec3 eye,r1,r2,spot,hub;
uniform float lit,ang,turn,rad,time;
float h(vec2 p){
  return fract(sin(dot(p,vec2(12.98,78.2)))*43758.5);
}
void main(){
  vec2 t=w.xz*1.55;
  vec2 id=floor(t), f=abs(fract(t)-.5);
  float ck=mod(id.x+id.y,2.);
  vec2 aa=fwidth(t);
  float gr=smoothstep(.5,.5-max(aa.x,aa.y)*1.2-.012,max(f.x,f.y));
  vec3 E=normalize(eye-w);
  float fr=.16+.84*pow(1.-max(E.y,0.),3.);
  vec2 u=gl_FragCoord.xy/res;
  float dist=length(eye-w);
  vec2 wob=(vec2(h(id),h(id+7.))-.5)*.010;
  float lod=1.+ck*1.5;
  vec3 rf=textureLod(R,u+wob,lod).rgb*.6+textureLod(R,u+wob+vec2(0.,-.012),lod+1.5).rgb*.4;
  vec3 c=mix(vec3(.018,.019,.045),vec3(.032,.036,.08),ck)*gr;
  c+=rf*fr*mix(1.9,1.35,ck)*(.55+.45*gr);
  float sd=length((w.xz-spot.xz-vec2(0.,.25))/vec2(1.15,.95));
  float pool=smoothstep(1.12,.72,sd)*lit;
  c+=pool*(vec3(.13,.14,.19)+mix(r1,r2,.3)*.10)*(.6+.6*ck)*gr;
  vec2 hp=w.xz-hub.xz;
  float hr=length(hp);
  float e=rad+.92;
  float rd=abs(hr-e);
  float a=atan(hp.x,hp.y)-ang;
  float tick=abs(fract(a/turn*4.+.5)-.5)*turn/4.*hr;
  vec3 n=mix(r1,r2,.5+.5*sin(a*3.));
  float ring=smoothstep(.034,.016,rd);
  float tk=smoothstep(.02,.008,tick)*smoothstep(.10,.06,abs(hr-e+.13));
  c+=mix(n,vec3(1.),.35)*(ring+.8*tk)*lit*1.2+n*lit*.02/(.04+rd*rd*3.)*.6;
  c*=exp(-max(0.,-w.z-1.)*.12);
  c*=smoothstep(9.,3.,abs(w.x));
  o=vec4(c,(ring+.6*tk)*lit*.6);
}
`;

/** The neon sign, letter by letter. */
export const SIGN_FRAG = HEAD + `in vec2 q;
out vec4 o;
uniform sampler2D T;
uniform float time,lit,calm;
void main(){
  vec2 u=q*vec2(.5,-.5)+.5;
  vec4 c=texture(T,u);
  float i=floor(u.x*6.);
  float f=1.;
  if(calm<.5){
    float s=time*1.;
    f=step(.25+i*.13+.12*sin(i*9.),s);
    f*=1.-.75*step(.96,fract(sin(floor(s*13.)+i*7.)*91.7))*step(4.5,i)*step(i,5.5);
  }
  o=vec4(c.rgb*(.10+.95*f*lit), 0.);
  o.a=c.a*f*lit*.5;
}
`;

/** The lamp's beam. */
export const BEAM_VERT = HEAD + `layout(location=0) in vec3 p;
uniform mat4 VP;
uniform vec3 spot;
out float y;
out vec3 n,w;
void main(){
  float r=mix(.10,1.28,1.-p.y);
  w=vec3(spot.x+p.x*r, p.y*5.6, spot.z+.2+p.y*1.5+p.z*r);
  y=p.y;
  n=normalize(vec3(p.x,.2,p.z));
  gl_Position=VP*vec4(w,1.);
}
`;

/** Dithered on a coarse grid, like the games' own pixels. */
export const BEAM_FRAG = HEAD + `in float y;
in vec3 n,w;
out vec4 o;
uniform vec3 eye,tint;
uniform float lit,cell,spotz;
const float B[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
void main(){
  float v=abs(dot(normalize(n),normalize(eye-w)));
  float a=pow(v,1.6)*mix(.18,1.,smoothstep(.0,.9,y))*lit*.62*smoothstep(.75,-.15,w.z-spotz-y*1.5);
  ivec2 c=ivec2(gl_FragCoord.xy/cell)&3;
  float b=(B[c.y*4+c.x]+.5)/16.;
  float d=step(b,a);
  o=vec4(tint*(a*.10+d*.075),0.);
}
`;

/** Dust drifting in the beam. */
export const DUST_VERT = HEAD + `layout(location=0) in vec3 p;
uniform mat4 VP;
uniform vec3 spot;
uniform float time,px;
out float a;
void main(){
  vec3 q=p;
  q.y=fract(p.y-time*.012*(.5+p.x));
  float r=1.2*(1.-q.y)*sqrt(p.x);
  float t=p.z*6.283+time*.1;
  vec3 w=vec3(spot.x+cos(t)*r,q.y*4.6,spot.z+.2+q.y*1.3+sin(t)*r);
  gl_Position=VP*vec4(w,1.);
  gl_PointSize=px*(2.+2.*step(.8,p.x));
  a=.35+.5*fract(p.x*17.);
}
`;

export const DUST_FRAG = HEAD + `in float a;
out vec4 o;
uniform float lit;
uniform vec3 tint;
void main(){
  o=vec4(mix(tint,vec3(1.),.5)*a*lit*.5,0.);
}
`;

/** Covers the whole screen, for the passes below. */
export const SCREEN_VERT = HEAD + `layout(location=0) in vec3 p;
out vec2 u;
void main(){
  u=p.xy*.5+.5;
  gl_Position=vec4(p.xy,0.,1.);
}
`;

/** Keeps what glows. */
export const BRIGHT_FRAG = HEAD + `in vec2 u;
out vec4 o;
uniform sampler2D T;
void main(){
  vec4 c=textureLod(T,u,1.);
  vec3 b=max(c.rgb-.72,0.)*.6;
  o=vec4(c.rgb*c.a+b,1.);
}
`;

/** One direction of a Gaussian blur. */
export const BLUR_FRAG = HEAD + `in vec2 u;
out vec4 o;
uniform sampler2D T;
uniform vec2 d;
void main(){
  vec3 c=texture(T,u).rgb*.227;
  c+=(texture(T,u+d*1.385).rgb+texture(T,u-d*1.385).rgb)*.316;
  c+=(texture(T,u+d*3.231).rgb+texture(T,u-d*3.231).rgb)*.0703;
  o=vec4(c,1.);
}
`;

/** Adds the glow, a vignette and a little grain. `dive` zooms and washes out as the camera enters a screen. */
export const FINAL_FRAG = HEAD + `in vec2 u;
out vec4 o;
uniform sampler2D T,B1,B2;
uniform float dive,time,asp;
void main(){
  vec2 q=u-.5;
  vec3 c=vec3(0.);
  if(dive>.001){
    for(int i=0;i<8;i++){
      float s=1.-dive*.05*float(i);
      c+=vec3(texture(T,.5+q*s*(1.+dive*.01)).r,texture(T,.5+q*s).g,texture(T,.5+q*s*(1.-dive*.01)).b);
    } c/=8.;
  } else c=texture(T,u).rgb;
  c+=texture(B1,u).rgb*.75+texture(B2,u).rgb*1.05;
  c=c/(1.+max(c-.82,0.)*.55);
  c*=1.-.42*smoothstep(.35,1.0,length(q*vec2(min(asp,1.2),1.)*1.25));
  c+=smoothstep(.82,1.,dive)*1.2;
  c+=(fract(sin(dot(gl_FragCoord.xy+fract(time)*61.,vec2(12.98,78.2)))*43758.5)-.5)*.018;
  o=vec4(c,1.);
}
`;
