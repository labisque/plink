// !!! SPOILERS !!! The epic and legendary marbles. The owner wants to find them by himself: do not name or describe them to him.
// Each one is a small shader of its own, compiled when it is first needed. `body` is the color at a point of the sphere,
// `halo` is light that it throws outside itself. t = seconds, e = 0..1 how much it moves, Q = its rotation, S = its seed.
export const GEMS = [
  { id: 'e1', tier: 1, name: 'Aurora', c: ['#3dffb0', '#7a4dff'], glsl: `
vec3 body(vec3 n, vec3 R){
  vec3 rd = refract(vec3(0,0,-1), n, .69); float len = -2.*dot(n,rd), tr = 1.; vec3 acc = vec3(0);
  for (int i=0;i<22;i++){
    vec3 v = rot(Q, n + rd*len*(float(i)+.5)/22.);
    float w = v.x + .26*sin(v.z*2.6 + t*.7 + S) + .16*sin(v.z*6.1 - t*1.1);
    float sheet = exp(-pow(w*12.,2.)) + .6*exp(-pow((w-.46)*13.,2.)) + .5*exp(-pow((w+.5)*13.,2.));
    float up = smoothstep(-.75,-.35,v.y)*smoothstep(.95,-.1,v.y), str = .55 + .45*noise(vec3(v.z*9.+t*.5, v.x*3., S));
    float a = sheet*up*str*smoothstep(1.,.8,length(v))*.2;
    vec3 c = mix(vec3(.12,1.,.6), mix(vec3(.2,.75,1.),vec3(.72,.25,1.),smoothstep(0.,.6,v.y)), smoothstep(-.45,.35,v.y));
    acc += tr*a*c*(1.25+.8*e); tr *= 1.-a*.6;
  }
  float st = smoothstep(.988,1.,hash(floor(rot(Q,n)*13.+S)));
  return acc + tr*mix(vec3(.012,.02,.07), vec3(.03,.09,.16), n.y*.5+.5) + st*.5*(.6+.4*sin(t*3.+n.x*20.));
}
vec3 halo(float d){ return vec3(.15,.9,.6)*.3*pow(max(0.,1.35-d)/.35,2.); }` },

  { id: 'e2', tier: 1, name: 'Storm', c: ['#9fd0ff', '#4a3fd6'], glsl: `
vec3 body(vec3 n, vec3 R){
  vec3 rd = refract(vec3(0,0,-1), n, .69); float len = -2.*dot(n,rd), tr = 1.; vec3 acc = vec3(0);
  float beat = t*(1.3+1.6*e), k = floor(beat), f = fract(beat), on = step(.3-.25*e, hash(vec3(k,S,2.)));
  float flash = on*(exp(-f*7.) + .7*exp(-abs(f-.22)*26.));
  vec3 at = normalize(vec3(hash(vec3(k,1.,S)),hash(vec3(k,2.,S)),hash(vec3(k,3.,S)))-.5)*.42;
  for (int i=0;i<20;i++){
    vec3 v = rot(Q, n + rd*len*(float(i)+.5)/20.);
    float c = fbm(v*2.7 + vec3(t*.12,0.,t*.08) + S), a = smoothstep(.47,.66,c)*.5;
    float lit = flash*.5/(.05+dot(v-at,v-at)*5.);
    vec3 b = v - at; float bolt = abs(b.x + .2*(noise(vec3(v.y*5.,k,S))-.5) + .1*(noise(vec3(v.y*14.,k,7.))-.5)) + abs(b.z*.7);
    acc += tr*(a*(mix(vec3(.07,.07,.17),vec3(.36,.4,.6),smoothstep(-.7,.8,(n+rd*len*(float(i)+.5)/20.).y)) + vec3(.5,.55,1.)*lit) + vec3(.85,.9,1.)*flash*smoothstep(.13,.0,bolt)*smoothstep(.95,.7,length(v))*1.2);
    tr *= 1.-a;
  }
  return acc + tr*(vec3(.03,.03,.09) + vec3(.3,.3,.9)*flash*.25);
}
vec3 halo(float d){ float k=floor(t*(1.3+1.6*e)), f=fract(t*(1.3+1.6*e)); return vec3(.45,.5,1.)*step(.3-.25*e,hash(vec3(k,S,2.)))*(exp(-f*7.)+.7*exp(-abs(f-.22)*26.))*.8*pow(max(0.,1.35-d)/.35,2.); }` },

  { id: 'e3', tier: 1, name: 'Mercury', c: ['#eef3f8', '#8e9bab'], glsl: `
vec3 body(vec3 n, vec3 R){
  vec3 v = rot(Q,n); float am = .22 + .5*e, q = t*(.6+1.4*e);
  vec3 g = vec3(noise(v*2.3+vec3(q,0,S))-.5, noise(v*2.3+vec3(4.,q,S))-.5, noise(v*2.3+vec3(9.,S,q))-.5)*am*2. + (vec3(noise(v*5.+q),noise(v*5.+q+7.),noise(v*5.+q+13.))-.5)*am*.5;
  vec3 m = normalize(n+g), r = reflect(vec3(0,0,-1),m);
  float sky = smoothstep(-.1,.9,r.y), hor = exp(-pow((r.y+.06)*7.,2.));
  vec3 c = mix(vec3(.05,.06,.09), vec3(.93,.96,1.), sky) + hor*vec3(.55,.62,.75)*.6 + smoothstep(-.4,-1.,r.y)*vec3(.34,.38,.46);
  c += .16*hue(r.x*.4+r.y*.3+.5)*(1.-abs(r.z));
  return c + pow(max(0.,dot(r,normalize(vec3(-.5,.7,.5)))),40.)*1.2;
}
vec3 halo(float d){ return vec3(0); }` },

  { id: 'e4', tier: 1, name: 'Firefly jar', c: ['#ffe45c', '#1c6b3c'], glsl: `
vec3 body(vec3 n, vec3 R){
  vec3 rd = refract(vec3(0,0,-1), n, .69); float len = -2.*dot(n,rd); vec3 acc = vec3(0);
  for (int j=0;j<9;j++){
    float g = float(j), h = hash(vec3(g,S,1.)), s = .25+.35*h+.9*e;
    vec3 c = vec3(sin(t*s+g*2.1),sin(t*s*1.27+g*4.7),cos(t*s*.83+g*1.3))*(.35+.36*hash(vec3(g,S,5.)));
    float blink = smoothstep(-.25,.9,sin(t*(.9+h*1.3)+g*2.7+4.*e));
    vec3 o = rot(Q,n), dr = rot(Q,rd); float u = clamp(dot(c-o,dr),0.,len); vec3 q = o+dr*u-c; float r2 = dot(q,q);
    acc += blink*(vec3(1.,.95,.55)*.0016/(r2+.0007) + vec3(.75,1.,.25)*.012/(r2+.018));
  }
  vec3 v = rot(Q, n + rd*len*.8); float leaf = smoothstep(.45,.75,fbm(v*3.+S));
  return min(acc,vec3(1.3)) + mix(vec3(.01,.045,.04),vec3(.03,.16,.09),leaf)*(.7+.5*n.y);
}
vec3 halo(float d){ return vec3(.8,.95,.3)*.2*(.7+.3*sin(t*1.4))*pow(max(0.,1.35-d)/.35,2.); }` },

  { id: 'e5', tier: 1, name: 'Tide', c: ['#38d6ff', '#0b3f8f'], glsl: `
vec3 body(vec3 n, vec3 R){
  vec3 rd = refract(vec3(0,0,-1), n, .75); float len = -2.*dot(n,rd); vec3 col = mix(vec3(.62,.86,1.),vec3(.93,.97,1.),n.y*.5+.5)*.62; float hit = 0.;
  for (int i=0;i<26;i++){
    vec3 v = n + rd*len*(float(i)+.5)/26.;                               // stays level however the marble rolls
    float am = .055+.17*e, y = .06 + am*sin(v.x*4.6+t*2.3+S) + am*.6*sin(v.x*8.+v.z*5.-t*3.1);
    if (v.y < y && hit < .5){
      hit = 1.; float dep = smoothstep(.0,-.95,v.y-y), foam = smoothstep(.07,.0,y-v.y)*(.45+.55*noise(vec3(v.x*13.+t,v.z*13.,t*.6)));
      vec2 c = v.xz*5.+vec2(v.y*3.,t*.7); float ca = pow(1.-abs(noise(vec3(c,t*.8))-.5)*2.,7.);
      col = mix(vec3(.1,.74,.88),vec3(.015,.1,.4),dep) + ca*.55*(1.-dep)*vec3(.6,1.,1.) + foam*.75;
      vec3 b = vec3(v.x*6.,v.y*6.-t*1.6,v.z*6.); col += smoothstep(.09,.05,abs(length(fract(b)-.5)-.12))*step(.72,hash(floor(b)+S))*.35;
    }
  }
  return col*(.72+.4*max(0.,dot(n,normalize(vec3(-.45,.72,.55)))));
}
vec3 halo(float d){ return vec3(0); }` },

  { id: 'e6', tier: 1, name: 'Stained glass', c: ['#ff5d73', '#3b7dff'], glsl: `
vec3 body(vec3 n, vec3 R){
  vec3 v = rot(Q,n)*2.35 + S*.7, b = floor(v); float d1 = 9., d2 = 9.; vec3 id = vec3(0);
  for (int x=-1;x<=1;x++) for (int y=-1;y<=1;y++) for (int z=-1;z<=1;z++){
    vec3 g = b+vec3(float(x),float(y),float(z)), o = g+vec3(hash(g),hash(g+9.1),hash(g+4.7))-v; float d = dot(o,o);
    if (d<d1){ d2=d1; d1=d; id=g; } else if (d<d2) d2=d;
  }
  float lead = smoothstep(.05,.13,sqrt(d2)-sqrt(d1)), h = hash(id+2.), pulse = .5+.5*sin(t*(.5+h*.9)+h*20.);
  vec3 c = h<.17 ? vec3(.86,.07,.16) : h<.34 ? vec3(.07,.25,.82) : h<.5 ? vec3(1.,.66,.1) : h<.64 ? vec3(.05,.55,.42) : h<.8 ? vec3(.48,.12,.72) : h<.9 ? vec3(.98,.9,.72) : vec3(.96,.36,.12);
  float back = pow(max(0.,dot(n,normalize(vec3(.3,-.6,.5)))),1.5);
  float grain = .82+.3*noise(rot(Q,n)*14.);
  return mix(vec3(.045,.04,.05)+.25*pow(max(0.,dot(n,normalize(vec3(-.4,.7,.6)))),6.), c*grain*(.5+.6*back+.5*pulse+.5*e), lead);
}
vec3 halo(float d){ return hue(t*.05)*.16*pow(max(0.,1.35-d)/.35,2.); }` },

  { id: 'e7', tier: 1, name: 'Snow globe', c: ['#ffffff', '#5aa8e8'], glsl: `
vec3 body(vec3 n, vec3 R){
  vec3 rd = refract(vec3(0,0,-1), n, .78); float len = -2.*dot(n,rd); vec3 acc = mix(vec3(.62,.78,.93),vec3(.1,.2,.46),smoothstep(-.7,.8,n.y));
  acc += vec3(.95,.93,.8)*smoothstep(.2,.17,length(n.xy-vec2(.38,.44)));
  for (int i=0;i<24;i++){                                                 // far to near
    float u = 1.-(float(i)+.5)/24.; vec3 v = n+rd*len*u; float ground = -.42+.1*sin(v.x*2.6+1.)+.07*sin(v.z*3.+v.x);
    if (v.y < ground) acc = mix(vec3(.72,.83,.96),vec3(1.),smoothstep(-.35,0.,v.y-ground))*(.8+.2*u);
    for (int j=0;j<3;j++){ float g = float(j); vec2 c = vec2(-.42+g*.4,-.1-.24*mod(g,2.)); float y = v.y+.5-.04*g, w = .3*(1.02-y/.72)*(1.18-.62*fract(y*5.2)); if (y>0. && y<.72 && length(v.xz-c)<w) acc = mix(vec3(.05,.27,.21),vec3(.93,.97,1.),smoothstep(.5,.72,fract(y*5.2)))*(.75+.35*u); }
  }
  for (int l=0;l<4;l++){ float g = float(l), sc = 3.1+g*1.25, sp = .22+.07*g+.9*e; vec2 q = n.xy*sc*(1.+.1*g)+vec2(sin(t*.7+g*2.+n.y*3.)*(.35+2.*e),t*sp*sc*.5+g*7.), i = floor(q), f = fract(q)-.5; float h = hash(vec3(i,g+S)); vec2 o = vec2(h-.5,hash(vec3(i,g+3.))-.5)*.6; acc = mix(acc,vec3(1.),smoothstep(.15,.06,length(f-o))*step(.5,h)*.95); }
  return acc;
}
vec3 halo(float d){ return vec3(0); }` },

  { id: 'e8', tier: 1, name: 'Chameleon', c: ['#ff8a3d', '#2fd6a0'], glsl: `
vec3 body(vec3 n, vec3 R){
  vec3 v = rot(Q,n); float a = atan(v.z,v.x)/6.2831, y = asin(clamp(v.y,-1.,1.))/3.1416; vec2 g = vec2(a*22.,y*17.);
  g.x += .5*mod(floor(g.y),2.); vec2 i = floor(g), f = fract(g)-.5;
  float sc = length(vec2(f.x,f.y+.25*f.x*f.x)*vec2(1.,1.1)), rim = smoothstep(.56,.4,sc), up = smoothstep(-.5,.5,f.y);
  float wave = t*.16 + e*.5 + y*.9 + .25*sin(a*6.2831+t*.4) + .1*hash(vec3(i,S));
  vec3 c = hue(wave); c = mix(c, hue(wave+.16), up); c = pow(c,vec3(1.35));
  float irid = pow(1.-n.z,1.6);
  float dif = max(0.,dot(normalize(n+vec3(f*.55,0.)),normalize(vec3(-.45,.72,.55))));
  return mix(c*.2,c,rim)*(.35+.85*dif) + hue(wave+.4+irid)*irid*.45 + pow(dif,18.)*rim*.4;
}
vec3 halo(float d){ return vec3(0); }` },

  { id: 'l1', tier: 2, name: 'Little sun', c: ['#ffb42e', '#ff4d12'], gloss: 0, glsl: `
vec3 body(vec3 n, vec3 R){
  vec3 v = rot(Q,n); float a = fbm(v*2.4+vec3(0.,t*.22,S)), b = fbm(v*5.2+a*2.+vec3(t*.35,0.,0.)), cell = 1.-abs(noise(v*9.+b*2.+t*.4)-.5)*2.;
  float h = .3+a*.65+b*.45+cell*.16-.2+.35*e; float dark = smoothstep(.34,.2,a);
  vec3 c = mix(vec3(.75,.09,.0),vec3(1.,.42,.03),smoothstep(.25,.62,h)); c = mix(c,vec3(1.,.83,.32),smoothstep(.58,.95,h)); c = mix(c,vec3(1.,1.,.88),smoothstep(.95,1.3,h));
  c = mix(c,vec3(.32,.03,.0),dark*.75);
  return c*(1.12-.42*pow(1.-n.z,1.5)) + vec3(1.,.5,.12)*pow(1.-n.z,3.)*.7;
}
vec3 halo(float d){
  float a = atan(p.y,p.x), f = d-1.; vec2 u = p/max(d,.001);
  float fl = fbm(vec3(u*2.6,f*2.2-t*.75+S)), arc = fbm(vec3(u*5.5,f*4.-t*1.3));
  float cor = exp(-f*5.)*.75 + smoothstep(.36+f*.55,.95,fl+.35*arc)*exp(-f*2.1)*(1.1+e);
  float ray = pow(.5+.5*sin(a*7.+t*.3+sin(a*3.-t*.2)*1.5),4.)*exp(-f*2.8)*.35;
  return mix(vec3(1.,.8,.38),vec3(1.,.27,.03),smoothstep(0.,.75,f))*(cor+ray);
}` },

  { id: 'l2', tier: 2, name: 'Black hole', c: ['#ffb066', '#6a5cff'], gloss: 0, glsl: `
vec3 disk(vec2 q){                                                        // a tilted ring of fire, seen from slightly above
  float r = length(q), a = atan(q.y,q.x), w = a*1.+9./(r+.25)-t*(2.6+2.5*e);
  float s = .5+.5*noise(vec3(cos(w)*2.2,sin(w)*2.2,r*8.))+.45*noise(vec3(cos(w*2.)*3.,sin(w*2.)*3.,r*17.)), in_ = smoothstep(.95,1.18,r)*smoothstep(2.15,1.25,r);
  vec3 c = mix(vec3(1.,.93,.8),mix(vec3(1.,.5,.13),vec3(.5,.12,.5),smoothstep(1.5,2.1,r)),smoothstep(1.02,1.5,r));
  return c*in_*s*(1.15-.6*cos(a+.3));
}
vec3 body(vec3 n, vec3 R){
  vec2 c = tw(p,.32); float d = length(p); vec3 o = vec3(0);
  if (c.y < 0.) o += disk(vec2(c.x,c.y/.2)*1.0);
  float ring = exp(-pow((d-.97)*13.,2.)); o += vec3(1.,.72,.42)*ring*(.95+.25*sin(atan(p.y,p.x)-t*2.));
  o += vec3(1.,.5,.2)*smoothstep(.72,1.,d)*.3; return o;
}
vec3 halo(float d){
  vec2 c = tw(p,.32); vec3 o = disk(vec2(c.x,c.y/.2)); float a = atan(p.y,p.x);
  float bend = exp(-pow(max(0.,d-1.02)*7.5,2.)); o += vec3(1.,.66,.36)*bend*(.7+.3*noise(vec3(p*5.,t*.8)));
  float sw = pow(.5+.5*sin(a*3.+d*9.-t*(2.+3.*e)),6.)*exp(-(d-1.)*2.6)*.35; return o + mix(vec3(1.,.5,.25),vec3(.4,.3,1.),smoothstep(1.,1.9,d))*sw;
}` },

  { id: 'l3', tier: 2, name: 'Crystal heart', c: ['#ff4fa3', '#7ad7ff'], glsl: `
float heart(vec3 v){ v.y -= .06; v *= 1.75; float z = v.z*1.55; vec3 q = vec3(v.x*1.08,v.y-.05,z); float a = dot(q,q)-.62; return a*a*a - q.x*q.x*q.y*q.y*q.y*1.0 - .11*z*z*q.y*q.y*q.y; }
vec3 body(vec3 n, vec3 R){
  float bt = fract(t*(.95+.9*e)), beat = exp(-bt*9.)+.6*exp(-pow((bt-.24)*11.,2.));
  vec3 rd = refract(vec3(0,0,-1),n,.8); float len = -2.*dot(n,rd), done = 0., gl = 0.; vec3 col = mix(vec3(.1,.02,.13),vec3(.25,.06,.26),n.y*.5+.5), z = vec3(0);
  float an = t*.55; float k = 1.-.13*beat;
  float ph = 1.;
  for (int i=0;i<40;i++){
    float u = (float(i)+.5)/40.; vec3 v = (n+rd*len*u)*k; v.xz = tw(v.xz,an);
    float h = heart(v); gl += .012/(.035+max(0.,h)*2.4);
    if (h < 0. && done < .5){ done = 1.; for (int j=0;j<4;j++){ u -= .025*(j==0?.5:j==1?.25:j==2?.125:.0625)*(heart(v)<0.?1.:-1.); v = (n+rd*len*u)*k; v.xz = tw(v.xz,an); } h = heart(v); vec2 o = vec2(.02,0.); vec3 g = normalize(vec3(heart(v+o.xyy)-h,heart(v+o.yxy)-h,heart(v+o.yyx)-h)); g = normalize(floor(g*2.2+.5)*.55+g); g.xz = tw(g.xz,-an);
      vec3 rr = reflect(vec3(0,0,-1),g); float f = pow(1.-abs(g.z),1.4); vec3 fire = hue(rr.x*.7+rr.y*.5+t*.06);
      z = mix(vec3(1.,.12,.45),vec3(1.,.5,.76),smoothstep(-.4,.9,g.y)) *(.55+.5*max(0.,g.y)+.35*beat)+ fire*f*.55 + pow(max(0.,dot(rr,normalize(vec3(-.45,.6,.65)))),9.)*1.1; }
  }
  return mix(col,z,done) + vec3(1.,.22,.52)*min(gl,1.4)*(.16+.6*beat)*(1.-.6*done);
}
vec3 halo(float d){
  float bt = fract(t*(.95+.9*e)), beat = exp(-bt*9.)+.6*exp(-pow((bt-.24)*11.,2.)), f = d-1.;
  float ring = exp(-pow((f-bt*1.15)*13.,2.))*(1.-bt)*.75;
  float sp = 0.;
  for (int i=0;i<9;i++){ float g = float(i), h = hash(vec3(g,S,3.)), a = g*.698+t*(.25+.3*h), rr = 1.18+.75*h+.08*sin(t*1.7+g); vec2 q = abs(p-vec2(cos(a),sin(a))*rr); float tws = pow(.5+.5*sin(t*(2.+2.*h)+g*3.),3.); sp += tws*(.0011/(q.x*q.y*9.+dot(q,q)*1.6+.0009))*smoothstep(.2,.02,length(q)); }
  return vec3(1.,.3,.62)*(exp(-f*4.6)*(.28+.75*beat)+ring) + vec3(1.,.85,.95)*min(sp,1.);
}` },

  { id: 'l4', tier: 2, name: 'Tiny Earth', c: ['#4db8ff', '#2f9e5b'], gloss: .25, glsl: `
vec3 body(vec3 n, vec3 R){
  vec3 v = rot(Q,n); v.xz = tw(v.xz,t*.16); vec3 w = v*1.75+S*.37+3.;
  float h = fbm(w)+.3*(noise(w*3.6)-.5)+.12*(noise(w*9.)-.5), land = smoothstep(.505,.52,h), pole = smoothstep(.76,.86,abs(v.y)+.12*noise(v*6.));
  vec3 sun = normalize(vec3(cos(t*.12)*.95,.35,.35+sin(t*.12)*.75)); float day = smoothstep(-.12,.35,dot(n,sun));
  vec3 sea = mix(vec3(.02,.15,.42),vec3(.05,.45,.68),smoothstep(.4,.52,h)), gr = mix(vec3(.16,.44,.17),vec3(.6,.5,.27),smoothstep(.58,.7,h+.1*noise(w*2.)));
  vec3 c = mix(mix(sea,gr,land),vec3(.95,.97,1.),pole); c += (1.-land)*pow(max(0.,dot(reflect(-sun,n),vec3(0,0,1))),24.)*.55;
  vec3 cw = v*2.5; cw.xz = tw(cw.xz,t*.07); float cl = smoothstep(.6,.8,fbm(cw*vec3(1.,1.8,1.)+vec3(t*.05,0.,S))+.14*noise(cw*6.));
  c = mix(c,vec3(1.),cl*.88);
  float city = land*(1.-pole)*step(.8,hash(floor(v*26.)+S))*smoothstep(.5,.2,length(fract(v*26.)-.5))*(1.-cl);
  float bk = floor(t*2.7), fl = step(.6,hash(vec3(bk,S,1.)))*exp(-fract(t*2.7)*8.)*smoothstep(.5,.0,length(v-normalize(vec3(hash(vec3(bk,2.,S)),hash(vec3(bk,3.,S)),hash(vec3(bk,4.,S)))-.5)))*cl;
  c = c*(day*1.08+.035) + (1.-day)*(vec3(1.,.74,.32)*city*1.5 + vec3(.6,.7,1.)*fl*1.3);
  return c + vec3(.3,.62,1.)*pow(1.-n.z,2.4)*(.25+.95*day);
}
vec3 halo(float d){
  float f = d-1.; vec3 sun = normalize(vec3(cos(t*.12)*.95,.35,.35+sin(t*.12)*.75)); float s = .5+.5*dot(p/max(d,.001),normalize(sun.xy));
  vec3 o = vec3(.28,.62,1.)*(exp(-f*9.)*.85+exp(-f*3.)*.16)*(.3+.85*s);
  float a = t*.75; vec2 m = vec2(cos(a)*1.62,sin(a)*.5); m = tw(m,.35); float r = length(p-m)/.155, front = step(0.,-sin(a)); r = r;
  float moon = smoothstep(1.,.86,r)*(.35+.65*max(0.,dot(vec3((p-m)/.155,sqrt(max(0.,1.-r*r))),sun)));
  return o + vec3(.92,.9,.86)*moon*(.85+.2*noise(vec3((p-m)*30.,1.)));
}` },
];

export const TIERS = ['Rare', 'Epic', 'Legendary'];
const REACH = [1, 1.35, 2.2];                       // how far outside itself a marble may paint, in radii
export const VERT = `
attribute vec2 aCorner; uniform vec2 uSize; uniform vec3 uAt; uniform float uReach; varying vec2 vp;
void main(){ vp = aCorner * vec2(1., -1.) * uReach; vec2 s = (uAt.xy + aCorner * uAt.z * uReach) / uSize * 2. - 1.; gl_Position = vec4(s.x, -s.y, 0., 1.); }`;
export const frag = g => `
precision highp float;
varying vec2 vp; uniform vec4 Q; uniform float t, e, S, uAlpha, uPx, uReach; vec2 p;
vec3 rot(vec4 q, vec3 v){ return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
float hash(vec3 v){ v = fract(v * .3183099 + .1); v *= 17.; return fract(v.x * v.y * v.z * (v.x + v.y + v.z)); }
float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 v){ return noise(v) * .55 + noise(v * 2.1 + 3.) * .3 + noise(v * 4.3 + 7.) * .15; }
vec2 tw(vec2 v, float a){ float s = sin(a), c = cos(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }
vec3 hue(float h){ return .55 + .45 * cos(6.2831 * (h + vec3(0., .33, .67))); }
${g.glsl}
void main(){
  p = vp; float d = length(p), edge = 1. - smoothstep(1. - 1.6 / uPx, 1., d); vec3 col = vec3(0.);
  if (d < 1.) {
    vec3 n = vec3(p, sqrt(max(0., 1. - d * d))), R = reflect(vec3(0., 0., -1.), n), L = normalize(vec3(-.45, .72, .55));
    col = body(n, R);
    float gloss = ${(g.gloss ?? 1).toFixed(2)}; vec2 w = R.xy - vec2(-.52, .66);
    float pane = smoothstep(.2, .15, abs(w.x + w.y * .25)) * smoothstep(.19, .14, abs(w.y)) * (.78 + .22 * smoothstep(0., .03, abs(w.x + w.y * .25 + .01)));
    col += gloss * (pane * .72 + pow(max(0., dot(R, L)), 60.) * .45 + pow(1. - n.z, 3.) * .14);
    col *= 1. - .24 * gloss * smoothstep(.86, 1., d);
  }
  vec3 h = d > .9 ? halo(max(d, 1.)) * smoothstep(uReach * .99, 1. + (uReach - 1.) * .45, d) : vec3(0.);
  gl_FragColor = vec4(min(col, 1.) * edge + min(h, 1.) * (1. - edge), edge) * uAlpha;
}`;
export const reach = g => REACH[g.tier];
