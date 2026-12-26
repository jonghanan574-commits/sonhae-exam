// Signed-in browser fixture. Block every API request, including metrics and writes.
module.exports = async function studySession(page,{bridge=false}={}) {
  const events=[];
  await page.route('**/api/**',route=>{
    const req=route.request(),path=new URL(req.url()).pathname;
    if(path==='/api/user/event')events.push(req.postDataJSON());
    return route.fulfill({json:path==='/api/auth/me'?
      {ok:true,provider:'kakao',nick:'연습생',uid:'fixture-local'}:{ok:true}});
  });
  await page.addInitScript(useBridge=>{
    sessionStorage.setItem('sonhae_sw_reload',String(Date.now()));
    if(!useBridge)return;
    window.interstitials=[]; window.rewards=[];
    window.AndroidAd={
      showInterstitial(reason){interstitials.push(reason);setTimeout(()=>window.__sonhaeAdClosed(reason),950);return true;},
      showRewarded(reason){rewards.push(reason);return true;},
      hideBanner(){}
    };
  },bridge);
  return events;
};
