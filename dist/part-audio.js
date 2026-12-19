// Keep each gain envelope inside the source's original time slot. On a seek or
// pause, fade only what's audible and cancel all future sounds immediately.
export function createVoices(){
  const active=new Set();
  function connect(source,output,start,duration,level=1,attack=.005,release=.007){
    const volume=source.context.createGain();
    const gain=volume.gain,end=start+duration;
    const up=Math.min(attack,duration/2),down=Math.min(release,duration-up);
    gain.setValueAtTime(0,start);
    gain.linearRampToValueAtTime(level,start+up);
    gain.setValueAtTime(level,end-down);
    gain.linearRampToValueAtTime(0,end);
    source.connect(volume).connect(output);
    function dispose(){
      active.delete(stop);
      source.onended=null;
      source.disconnect();
      volume.disconnect();
    }
    function fade(){
      const ctx=source.context,now=ctx.currentTime;
      if(ctx.state==='running'&&start<now&&now<end){
        const until=Math.min(end,now+.006);
        // Pin the ramp's *start time* explicitly. Without this event a new
        // linear ramp can start at the previous automation point, dropping the
        // level abruptly even with cancelAndHoldAtTime in some browsers.
        const current=level*Math.min(1,(now-start)/up,(end-now)/down);
        gain.cancelScheduledValues(now);
        gain.setValueAtTime(current,now);
        gain.linearRampToValueAtTime(0,until);
        source.stop(until);
      }else{
        source.stop();dispose();
      }
    }
    function stop(){
      try{fade();}catch{dispose();}
    }
    active.add(stop);
    source.onended=dispose;
  }
  function stop(){
    for(const cancel of active)cancel();
    active.clear();
  }
  return {connect,stop};
}
