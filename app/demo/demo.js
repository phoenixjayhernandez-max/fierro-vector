"use strict";
// Stands in for the team server. Drivers are made up and the laps come from the PC app's simulated driver.
window.FV_DEMO=(()=>{
  const data=fetch("demo/data.json").then(r=>r.json());
  return{start:{code:"demo",me:"Alex",pin:"0000",nohint:"1"},async rpc(fn,b){
    const d=await data,p=()=>d.people.find(x=>x.driver===b.p_driver);
    if(fn==="ps_sync_list")return d.laps.map(({d:_,...l})=>l);
    if(fn==="ps_sync_get")return d.laps.find(l=>l.id===b.p_id)?.d;
    if(fn==="ps_member_list")return d.people;
    if(fn==="ps_member_save"){const m=p();if(m)m.data=b.p_data;else d.people.push({driver:b.p_driver,data:b.p_data})}
    return{status:"ok"}}};
})();
