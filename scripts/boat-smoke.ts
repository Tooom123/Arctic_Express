import assert from "node:assert/strict";
import {BoatClient} from "../src/exec/boat-api";
import {config} from "../src/lib/config";

const boat=new BoatClient(config.BOAT_API_KEY,config.BOAT_BASE_URL);
const started=Date.now();
const vm=await boat.create({name:"hindsight-integration-smoke",type:"small",ttlSeconds:300,noEnv:true,labels:{app:"hindsight",role:"integration-smoke"}});
try{
  await boat.waitReady(vm.id,120000);
  const runtime=await boat.exec(vm.id,"node --version",{timeoutSeconds:15});
  assert.equal(runtime.exitCode,0);
  await boat.setNetwork(vm.id,{mode:"allow",allow:["inference.verda.com"]});
  const blocked=await boat.exec(vm.id,"curl -sS --connect-timeout 5 --max-time 8 -o /dev/null -w '%{http_code}' https://www.google.com",{timeoutSeconds:15});
  assert.notEqual(blocked.exitCode,0,"Unlisted web domain must be blocked");
  const allowed=await boat.exec(vm.id,"curl -sS --connect-timeout 5 --max-time 10 -o /dev/null -w '%{http_code}' https://inference.verda.com/v1/models",{timeoutSeconds:15});
  assert.equal(allowed.exitCode,0,"Allow-listed inference host must be reachable");
  assert.ok(["200","401","403"].includes(allowed.stdout.trim()));
  console.log(JSON.stringify({vmId:vm.id,node:runtime.stdout.trim(),blockedGoogle:true,allowedInference:true,wallMs:Date.now()-started}));
}finally{
  await boat.destroy(vm.id);
  console.log("Temporary integration VM cleanup requested.");
}
