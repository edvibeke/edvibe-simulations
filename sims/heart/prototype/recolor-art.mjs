import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const inPath = path.join(root, 'art', 'heart-anatomy.svg');
const outPath = path.join(root, 'art', 'heart-anatomy-true.svg');
const src = fs.readFileSync(inPath, 'utf8');

function clamp01(x){ return Math.min(1, Math.max(0, x)); }
function hexToRgb(hex){
  const h = hex.replace('#','');
  const v = h.length === 3 ? h.split('').map(c=>c+c).join('') : h;
  const n = parseInt(v, 16);
  return { r:(n>>16)&255, g:(n>>8)&255, b:n&255, a:1, fmt: h.length===3?'hex3':'hex6' };
}
function rgbToHex({r,g,b}, fmt){
  const to = (n)=>Math.round(clamp01(n/255)*255).toString(16).padStart(2,'0');
  const h = `#${to(r)}${to(g)}${to(b)}`;
  if(fmt==='hex3' && h[1]==h[2] && h[3]==h[4] && h[5]==h[6]) return `#${h[1]}${h[3]}${h[5]}`;
  return h;
}
function rgbToHsl({r,g,b}){
  let rn=r/255, gn=g/255, bn=b/255;
  const max=Math.max(rn,gn,bn), min=Math.min(rn,gn,bn);
  let h=0,s=0,l=(max+min)/2;
  const d=max-min;
  if(d!==0){
    s=d/(1-Math.abs(2*l-1));
    switch(max){
      case rn: h=((gn-bn)/d)%6; break;
      case gn: h=(bn-rn)/d+2; break;
      default: h=(rn-gn)/d+4;
    }
    h*=60; if(h<0) h+=360;
  }
  return {h,s,l};
}
function hue2rgb(p,q,t){ if(t<0) t+=1; if(t>1) t-=1; if(t<1/6) return p+(q-p)*6*t; if(t<1/2) return q; if(t<2/3) return p+(q-p)*(2/3-t)*6; return p; }
function hslToRgb({h,s,l}){
  s=clamp01(s); l=clamp01(l); h=((h%360)+360)%360;
  let r,g,b;
  if(s===0){ r=g=b=l; }
  else {
    const q=l<0.5? l*(1+s): l+s-l*s;
    const p=2*l-q;
    r=hue2rgb(p,q,h/360+1/3); g=hue2rgb(p,q,h/360); b=hue2rgb(p,q,h/360-1/3);
  }
  return {r:r*255,g:g*255,b:b*255};
}
function parseColor(token){
  const t = token.trim();
  let m;
  if((m=t.match(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/))){
    return {type:'hex', ...hexToRgb(t)};
  }
  if((m=t.match(/^rgb\(\s*([0-9.]+%?)\s*[,\s]\s*([0-9.]+%?)\s*[,\s]\s*([0-9.]+%?)(?:\s*[\/,]\s*([0-9.]+%?))?\s*\)$/i))){
    const parseC=(v)=>v.endsWith('%')?clamp01(parseFloat(v)/100)*255:parseFloat(v);
    const parseA=(v)=>v==null?1:(v.endsWith('%')?clamp01(parseFloat(v)/100):clamp01(parseFloat(v)));
    return {type:'rgb', r:parseC(m[1]), g:parseC(m[2]), b:parseC(m[3]), a:parseA(m[4]), raw:t};
  }
  if((m=t.match(/^hsl\(\s*([0-9.]+)(?:deg)?\s*[,\s]\s*([0-9.]+)%\s*[,\s]\s*([0-9.]+)%(?:\s*[\/,]\s*([0-9.]+%?))?\s*\)$/i))){
    const parseA=(v)=>v==null?1:(v.endsWith('%')?clamp01(parseFloat(v)/100):clamp01(parseFloat(v)));
    const rgb=hslToRgb({h:parseFloat(m[1]), s:parseFloat(m[2])/100, l:parseFloat(m[3])/100});
    return {type:'hsl', ...rgb, a:parseA(m[4]), raw:t, hsla:{h:parseFloat(m[1]),s:parseFloat(m[2])/100,l:parseFloat(m[3])/100,a:parseA(m[4])}};
  }
  return null;
}
function formatColor(orig, mappedRgb){
  if(orig.type==='hex') return rgbToHex(mappedRgb, orig.fmt);
  const r=Math.round(clamp01(mappedRgb.r/255)*255);
  const g=Math.round(clamp01(mappedRgb.g/255)*255);
  const b=Math.round(clamp01(mappedRgb.b/255)*255);
  if(orig.type==='rgb'){
    const a = orig.a==null?1:orig.a;
    return a===1 ? `rgb(${r}, ${g}, ${b})` : `rgb(${r} ${g} ${b} / ${+a.toFixed(3)})`;
  }
  if(orig.type==='hsl'){
    const hsl=rgbToHsl({r,g,b});
    const H=Math.round(((hsl.h%360)+360)%360);
    const S=+(hsl.s*100).toFixed(2);
    const L=+(hsl.l*100).toFixed(2);
    const a=orig.a==null?1:orig.a;
    return a===1 ? `hsl(${H}, ${S}%, ${L}%)` : `hsl(${H} ${S}% ${L}% / ${+a.toFixed(3)})`;
  }
  return orig.raw;
}

function shouldMap(hsl){ return hsl.h >= 200 && hsl.h <= 290 && hsl.s >= 0.12; }
function mapHsl(hsl, bandTop = 0.48){
  const t = Math.min(1, Math.max(0, (hsl.l - 0.30) / 0.60));
  const l = 0.28 + (bandTop - 0.28) * t;
  return { h:350, s:0.55, l };
}
function familyName(hsl){
  const h=((hsl.h%360)+360)%360, s=hsl.s, l=hsl.l;
  if(s < 0.08) return l>0.9?'white/near-white':l<0.15?'black/near-black':'gray';
  if(h < 20 || h >= 340) return 'red/pink';
  if(h < 45) return 'orange/brown';
  if(h < 70) return 'yellow/tan';
  if(h < 170) return 'green';
  if(h < 200) return 'cyan';
  if(h < 290) return 'blue/purple';
  return 'magenta/pink';
}

let mapped=0, left=0;
const leftColors = new Map(); // original token -> count/family
const mappedColors = new Map();
const mappedDetails = [];

function replaceColorToken(token){
  const p = parseColor(token);
  if(!p) return token;
  const hsl = rgbToHsl(p);
  if(shouldMap(hsl)){
    const nhsl = mapHsl(hsl);
    const rgb = hslToRgb(nhsl);
    const out = formatColor(p, rgb);
    mapped++;
    const key = token.trim();
    mappedColors.set(key, (mappedColors.get(key)||0)+1);
    if(!mappedDetails.find(d=>d.before===key)) mappedDetails.push({before:key, after:out, beforeL:+hsl.l.toFixed(4), afterL:+nhsl.l.toFixed(4), beforeH:+hsl.h.toFixed(2), beforeS:+hsl.s.toFixed(4)});
    return out;
  }
  left++;
  const key=token.trim();
  if(!leftColors.has(key)) leftColors.set(key,{count:0,family:familyName(hsl),h:+hsl.h.toFixed(2),s:+hsl.s.toFixed(3),l:+hsl.l.toFixed(3)});
  leftColors.get(key).count++;
  return token;
}

// Replace in attributes fill/stroke/stop-color and style attribute contents
const colorAttrRe = /\b(fill|stroke|stop-color|flood-color|lighting-color)\s*=\s*"([^"]*)"/gi;
let out = src.replace(colorAttrRe, (full, attr, val) => {
  const v = val.trim();
  if(!v || v === 'none' || v === 'currentColor' || v === 'transparent' || v.startsWith('url(')) return full;
  return `${attr}="${replaceColorToken(v)}"`;
});

out = out.replace(/\bstyle\s*=\s*"([^"]*)"/gi, (full, style) => {
  const replaced = style.replace(/(fill|stroke|stop-color|flood-color|lighting-color)\s*:\s*([^;"]+)/gi, (m, prop, val) => {
    const v = val.trim();
    if(!v || v === 'none' || v === 'currentColor' || v === 'transparent' || v.startsWith('url(')) return m;
    return `${prop}:${replaceColorToken(v)}`;
  });
  return `style="${replaced}"`;
});

// Insert comment after XML declaration
const comment = '<!-- This file is a recoloured adaptation of heart-anatomy.svg (CC BY-SA 3.0, see CREDITS.md). -->\n';
if(out.startsWith('<?xml')){
  const idx = out.indexOf('?>');
  out = out.slice(0, idx+2) + '\n' + comment + out.slice(idx+2).replace(/^\s*\n/, '');
} else {
  out = comment + out;
}

fs.writeFileSync(outPath, out);

const leftByFamily = {};
for(const [color,info] of leftColors.entries()){
  (leftByFamily[info.family] ||= []).push({color,count:info.count,h:info.h,s:info.s,l:info.l});
}
for(const k of Object.keys(leftByFamily)) leftByFamily[k].sort((a,b)=>b.count-a.count);

console.log('MAPPED_COUNT='+mapped);
console.log('LEFT_COUNT='+left);
console.log('MAPPED_DISTINCT='+mappedColors.size);
console.log('LEFT_DISTINCT='+leftColors.size);
console.log('MAPPED_DETAILS='+JSON.stringify(mappedDetails));
console.log('LEFT_BY_FAMILY='+JSON.stringify(leftByFamily));
