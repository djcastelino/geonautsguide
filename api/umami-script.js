// Proxies self-hosted Umami script with lightweight automation hygiene.
// Skips ONLY clear headless/automation signals and owner localStorage opt-out;
// preserves mobile browsers, FB/IG in-app webviews, Android TWA, and all real countries/screen sizes.
const GUARD_PREFIX = `(function(){try{
if(typeof window==='undefined'||typeof navigator==='undefined')return;
try{var d=window.localStorage&&window.localStorage.getItem('umami.disabled');if(d==='1'||d==='true')return;}catch(e){}
if(navigator.webdriver===true)return;
var ua=navigator.userAgent||'';
if(/HeadlessChrome|PhantomJS|Playwright|Puppeteer|Selenium|WebDriver|Cypress|SlimerJS|Splash/i.test(ua))return;
if(window.__nightmare||window._phantom||window.callPhantom||window.__playwright||window.__pw_manual||window.Cypress||window.domAutomation||window.domAutomationController)return;
if(Array.isArray(navigator.languages)&&navigator.languages.length===0&&!navigator.language)return;
`;

const GUARD_SUFFIX = `
try{
  var k='gg_engaged_v1';
  if(!window.sessionStorage||!window.sessionStorage.getItem(k)){
    var done=false;
    var send=function(){
      if(done)return;
      done=true;
      ['pointerdown','keydown','touchstart','scroll'].forEach(function(ev){
        window.removeEventListener(ev,send,{passive:true});
      });
      try{if(window.sessionStorage)window.sessionStorage.setItem(k,'1');}catch(e){}
      try{if(window.umami&&typeof window.umami.track==='function')window.umami.track('human_engaged');}catch(e){}
    };
    ['pointerdown','keydown','touchstart','scroll'].forEach(function(ev){
      window.addEventListener(ev,send,{passive:true});
    });
  }
}catch(e){}
}catch(e){}})();`;

export default async function handler(req, res) {
  try {
    const response = await fetch('http://192.227.172.231:3005/script.js', {
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`Upstream ${response.status}`);
    const text = await response.text();
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.status(200).send(`${GUARD_PREFIX}${text}\n${GUARD_SUFFIX}`);
  } catch {
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=60');
    return res.status(200).send('');
  }
}
