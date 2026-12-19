'use client';
import { useEffect } from 'react';

/**
 * First-visit loading counter for the home hero.
 *
 * The page underneath is the real, server-rendered hero from the first byte; this only lays a
 * paper veil over it while the hero's critical assets arrive, then slides away and lets the
 * hero's own CSS entrance (letters, image mask, chip, script) play, overlapping the exit.
 *
 * The logic runs in two tiny inline scripts, not in React, so it never waits for the JS bundle:
 *  - GATE (before the hero): decides whether to show the veil at all, before anything paints.
 *  - TRACK (right after the hero): measures the critical assets, drives the digits, exits.
 * React only cleans up if the page unmounts mid-intro.
 *
 * Honesty rules:
 *  - The percentage is measured: done / total over the Archivo display face and every
 *    <img data-critical> in the hero. No timer drives it: an odometer springs toward the last
 *    measured value and never goes backwards.
 *  - A failed asset counts as done: the hero has grey placeholders, which is a safe fallback.
 *  - MAX_WAIT caps the wait. Past it the page is revealed, whatever is still loading.
 *
 * When it does not show at all (direct reveal):
 *  - JavaScript is off or broken (GATE never adds the class, so the veil stays display:none);
 *  - prefers-reduced-motion: reduce;
 *  - it already ran in this tab (sessionStorage), or this is a client-side navigation
 *    (React does not run inline scripts it inserts);
 *  - everything critical is already ready when the hero is parsed (cached).
 *
 * Any key, click, touch or wheel skips straight to the reveal.
 */

/** Timings. The matching CSS durations live in codedfit-theme.css (search "hero-intro"). */
export const INTRO_TIMING = {
  /** Hard cap on waiting for critical assets (ms), counted from when the hero is parsed. */
  MAX_WAIT: 3000,
  /** Spring smoothing time (s) of the odometer: lower is snappier. ~0.5 s for a full 0→100. */
  SMOOTH: 0.16,
  /** Floor on the odometer's speed (units/s), so the spring's tail never crawls into 100. */
  MIN_SPEED: 40,
  /** Pause on 100 before the exit (ms). */
  SETTLE: 120,
  /** From the start of the exit to releasing the hero's entrance (ms): the overlap. */
  RELEASE_HERO_AT: 250,
  /** From the start of the exit to removing the veil (ms). Keep >= CSS --hi-lift-delay + --hi-lift. */
  EXIT_TOTAL: 860,
  /** If TRACK never runs (the hero failed to render), GATE reveals the page itself (ms). */
  FAILSAFE: 4000,
};

const T = INTRO_TIMING;

// State lives in classes on <html> (veil shown / hero entrance paused / veil leaving).
// The digits are moved by writing a transform straight onto each strip: no CSS variables on
// <html>, which would make the browser restyle the whole page every frame (very costly in WebKit).
const GATE = `(function(){try{
var d=document.documentElement;
if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
if(sessionStorage.getItem('cf-intro-seen'))return;
sessionStorage.setItem('cf-intro-seen','1');
d.classList.add('cf-intro','cf-intro-hold');
window.__cfIntroFailsafe=setTimeout(function(){d.classList.remove('cf-intro','cf-intro-hold','cf-intro-out')},${T.FAILSAFE});
}catch(e){}})();`;

// Centring: the row is shifted (transform only, so no layout shift) by half a cell while the
// hundreds wheel is blank, and by half the hanging % so digits + % sit optically centred.
// Odometer: units roll continuously; tens and hundreds carry over only while the column below
// passes 9→0, like real number wheels. Strips are 0–9 plus a trailing 0, so a units wrap is an
// instant jump between two identical "0" cells.
// Each new measurement precomputes the path of a critically damped spring from the current value
// and velocity to the new value (never overshooting, never going backwards), then hands it to the
// browser as Web Animations transform keyframes. Those run on the compositor, so the roll stays
// smooth even while the main thread is busy hydrating the page, which is where WebKit stuttered.
const TRACK = `(function(){try{
var d=document.documentElement,w=window;if(!d.classList.contains('cf-intro'))return;
clearTimeout(w.__cfIntroFailsafe);
var q=function(s){return document.querySelector('.hero-intro '+s)},H=q('.hi-h'),Tc=q('.hi-t'),U=q('.hi-u'),row=q('.hi-row');
var timers=[],anims=[],seg=null,lastV=0,done=0,target=0,leaving=false,ev=['keydown','pointerdown','wheel','touchstart'];
var tasks=[],imgs=document.querySelectorAll('.hero2 img[data-critical]');
function stop(){anims.forEach(function(a){a.cancel()});anims=[]}
function finish(){stop();timers.forEach(clearTimeout);ev.forEach(function(e){removeEventListener(e,skip)});d.classList.remove('cf-intro','cf-intro-hold','cf-intro-out');w.__cfIntro=null}
function skip(){leaving=true;finish()}
function leave(){if(leaving)return;leaving=true;d.classList.add('cf-intro-out');
timers.push(setTimeout(function(){d.classList.remove('cf-intro-hold')},${T.RELEASE_HERO_AT}));
timers.push(setTimeout(finish,${T.EXIT_TOTAL}))}
function xf(p,n){return 'translate3d(0,'+(-p*100/n).toFixed(3)+'%,0)'}
function pT(v){return Math.floor(v/10)+Math.max(0,v%10-9)}
function pH(v){return Math.min(1,Math.floor(v/100)+Math.max(0,v%100-99))}
function rX(v,m){return 'translate3d('+(-(1-pH(v))*m[0]/2-m[1]/2).toFixed(2)+'px,0,0)'}
function cw(){var c=H.parentNode.getBoundingClientRect(),pc=row.lastElementChild.getBoundingClientRect(),r=row.getBoundingClientRect();return[c.width,Math.max(0,pc.right-r.right)]}
function put(v){var c=cw();U.style.transform=xf(v%10,11);Tc.style.transform=xf(pT(v),11);H.style.transform=xf(pH(v),2);row.style.transform=rX(v,c)}
function now(){if(!seg||!anims[0])return[lastV,0];var a=anims[0],t=(a.currentTime||0)/1000,s=seg;
if(a.playState==='finished'||t>=s[s.length-1][0])return[lastV,0];
for(var i=1;i<s.length;i++)if(s[i][0]>=t){var k=(t-s[i-1][0])/(s[i][0]-s[i-1][0]);return[s[i-1][1]+(s[i][1]-s[i-1][1])*k,(s[i][1]-s[i-1][1])/(s[i][0]-s[i-1][0])]}return[lastV,0]}
function sim(v,vel,tg){var s=[[0,v]],t=0,dt=1/120,o=2/${T.SMOOTH};
while(v<tg&&t<5){var x=o*dt,e=1/(1+x+.48*x*x+.235*x*x*x),c=v-tg,tp=(vel+o*c)*dt;vel=(vel-o*tp)*e;
var n=Math.max(tg+(c+tp)*e,v+${T.MIN_SPEED}*dt);if(n>=tg){n=tg;vel=0}t+=dt;v=n;s.push([t,v])}return s}
function run(s){var D=s[s.length-1][0],end=s[s.length-1][1],c=cw(),kU=[],kT=[],kH=[],kR=[];
for(var i=0;i<s.length;i++){var t=s[i][0],v=s[i][1],o=D?t/D:1;
if(i){var p=s[i-1][1];for(var k=Math.floor(p/10)+1;k<=Math.floor(v/10);k++){var oc=(s[i-1][0]+(t-s[i-1][0])*(10*k-p)/(v-p))/D;kU.push({offset:oc,transform:xf(10,11)},{offset:oc,transform:xf(0,11)})}}
kU.push({offset:o,transform:xf(v%10,11)});kT.push({offset:o,transform:xf(pT(v),11)});kH.push({offset:o,transform:xf(pH(v),2)});kR.push({offset:o,transform:rX(v,c)})}
stop();put(end);lastV=end;seg=s;
if(!D||!U.animate){return arrived(end)}
var opt={duration:D*1000,easing:'linear'};
anims=[U.animate(kU,opt),Tc.animate(kT,opt),H.animate(kH,opt),row.animate(kR,opt)];
var a=anims[0];a.onfinish=function(){if(anims[0]===a)arrived(end)}}
function arrived(v){if(v>=100)timers.push(setTimeout(leave,${T.SETTLE}))}
function set(v){if(leaving||v<=target)return;target=v;var c=now();run(sim(c[0],c[1],v))}
function one(){done++;set(Math.round(done/tasks.length*100))}
var pending=0;
if(document.fonts&&document.fonts.load){tasks.push(1);if(document.fonts.check('800 100px Archivo'))done++;else{pending++;document.fonts.load('800 100px Archivo','CODED FIT 0123456789').then(one,one)}}
for(var i=0;i<imgs.length;i++){tasks.push(1);if(imgs[i].complete)done++;else{pending++;imgs[i].addEventListener('load',one,{once:true});imgs[i].addEventListener('error',one,{once:true})}}
if(!pending||!U){d.classList.remove('cf-intro','cf-intro-hold');return}
ev.forEach(function(e){addEventListener(e,skip,{passive:true,once:true})});
put(0);if(done)set(Math.round(done/tasks.length*100));
timers.push(setTimeout(function(){set(100)},${T.MAX_WAIT}));
w.__cfIntro={dispose:finish};
}catch(e){document.documentElement.classList.remove('cf-intro','cf-intro-hold','cf-intro-out')}})();`;

const WHEEL = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
const FIGURE_SPACE = '\u2007'; // same advance as a tabular digit: keeps the width stable

// The inline script writes transforms on these nodes before React hydrates them, hence
// suppressHydrationWarning (it covers this element's own attributes only).
function Column({ glyphs, name }: { glyphs: string[]; name: 'h' | 't' | 'u' }) {
  return (
    <span className="hi-col">
      <span className={`hi-strip hi-${name}`} suppressHydrationWarning>
        {glyphs.map((g, i) => <span key={i}>{g}</span>)}
      </span>
    </span>
  );
}

/** The veil and its gate script. Place it as the first child of the home page, before the hero. */
export function HeroIntro() {
  // Deterministic cleanup: leaving the page mid-intro (client navigation) reveals and disposes.
  useEffect(() => () => {
    const w = window as unknown as { __cfIntro?: { dispose: () => void } | null };
    w.__cfIntro?.dispose();
    document.documentElement.classList.remove('cf-intro', 'cf-intro-hold', 'cf-intro-out');
  }, []);

  return (
    <>
      {/* Purely visual: the real content under it is already in the accessibility tree. */}
      <div className="hero-intro" aria-hidden="true">
        <span className="hi-brand">Coded Fit</span>
        <span className="hi-label">Loading the A/W 26 edit</span>
        <span className="hi-line">
          <span className="hi-num">
            <span className="hi-row" suppressHydrationWarning>
              <Column name="h" glyphs={[FIGURE_SPACE, '1']} />
              <Column name="t" glyphs={WHEEL} />
              <Column name="u" glyphs={WHEEL} />
              <span className="hi-pct">%</span>
            </span>
          </span>
        </span>
      </div>
      <script dangerouslySetInnerHTML={{ __html: GATE }} />
    </>
  );
}

/** Place directly after the hero section: measures its critical assets and runs the counter. */
export function IntroProbe() {
  return <script dangerouslySetInnerHTML={{ __html: TRACK }} />;
}
