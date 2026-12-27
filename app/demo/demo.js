"use strict";
// Stands in for the team server. Drivers are made up and the laps come from the PC app's simulated driver.
window.FV_DEMO=(()=>{
  const data=fetch("demo/data.json").then(r=>r.json());
  // Made-up setups, written the way Le Mans Ultimate saves them.
  const svm=(rw,arb,bb,psi,sp,tc)=>`VehicleClassSetting="Demo GT3"\n[GENERAL]\nFuelSetting=60//${tc>5?"18.5 gal":"10.6 gal"}\n[REARWING]\nRWSetting=${rw}//${rw}.0 deg\n[SUSPENSION]\nFrontAntiSwaySetting=${arb}//P${arb}\nRearAntiSwaySetting=3//P3\n[CONTROLS]\nRearBrakeSetting=9//${bb}\nTractionControlMapSetting=${tc}//${tc}\nAntilockBrakeSystemMapSetting=6//6\n`+["FRONTLEFT","FRONTRIGHT","REARLEFT","REARRIGHT"].map((c,i)=>`[${c}]\nPressureSetting=4//${(psi+(i>1?.4:0)).toFixed(1)} psi\nCamberSetting=9//${i>1?"-2.0":"-3.2"} deg\nSpringSetting=${sp}//${sp+(i>1?1:0)}\nRideHeightSetting=3//${i>1?"2.6":"2.2"} in\n`).join("");
  const mk=(id,driver,title,kind,lap_time,shared,notes,file)=>({id,driver,title,game:"LMU",track:"Circuit of the Americas",car:"Demo GT3",kind,lap_time,shared,notes,file_name:title.replace(/[^A-Za-z0-9]+/g,"_")+".svm",updated_at:"2026-12-20",file});
  let S=[mk("s1","Alex","Stable race, full tank","Race",127.606,true,"Easy on the rears. Push a little into T1, but safe through the esses.",svm(8,2,"53.0:47.0",19.6,5,7)),mk("s2","Riley","Qualifying, low fuel","Qualifying",126.788,true,"Turns in quicker. The back moves around on cold tires.",svm(6,3,"54.5:45.5",19.2,6,4)),mk("s3","Alex","Wet test","Wet",null,false,"",svm(10,1,"51.5:48.5",20.4,4,8))];
  return{start:{code:"demo",me:"Alex",pin:"0000",nohint:"1"},async rpc(fn,b){
    const d=await data,p=()=>d.people.find(x=>x.driver===b.p_driver);
    if(fn==="ps_sync_list")return d.laps.map(({d:_,...l})=>l);
    if(fn==="ps_sync_get")return d.laps.find(l=>l.id===b.p_id)?.d;
    if(fn==="ps_member_list")return d.people;
    if(fn==="ps_setup_list")return{status:"ok",setups:S.filter(s=>s.shared||s.driver===b.p_driver).map(({file,...s})=>s)};
    if(fn==="ps_setup_get")return{status:"ok",file:S.find(s=>s.id===b.p_id)?.file};
    if(fn==="ps_setup_delete"){S=S.filter(s=>s.id!==b.p_id);return{status:"ok"}}
    if(fn==="ps_setup_save"){const o=S.find(s=>s.id===b.p_id),n={...o,...b.p_data,id:o?.id||"n"+Date.now(),driver:b.p_driver,updated_at:String(Date.now())};if(b.p_file){n.file=b.p_file;n.file_name=b.p_file_name}S=[n,...S.filter(s=>s!==o)];return{status:"ok",id:n.id}}
    if(fn==="ps_member_save"){const m=p();if(m)m.data=b.p_data;else d.people.push({driver:b.p_driver,data:b.p_data})}
    return{status:"ok"}}};
})();
