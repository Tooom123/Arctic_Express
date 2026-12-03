import {afterEach,expect,it,vi} from "vitest";
import {Client} from "@modelcontextprotocol/sdk/client/index.js";
import {InMemoryTransport} from "@modelcontextprotocol/sdk/inMemory.js";
import {buildMcpServer} from "./server";

afterEach(()=>vi.unstubAllGlobals());
it("passes structured historical proofs from MCP to the HTTP API",async()=>{
  const fetcher=vi.fn().mockResolvedValue(new Response(JSON.stringify({decisionId:"decision-test"}),{headers:{"Content-Type":"application/json"}}));
  vi.stubGlobal("fetch",fetcher);
  const server=buildMcpServer("http://localhost:3001","test-token",null);
  const client=new Client({name:"integration-test",version:"1.0"});
  const [a,b]=InMemoryTransport.createLinkedPair();
  try{
    await server.connect(a);await client.connect(b);
    const proof={url:"https://example.com/archive",quote:"Historical revenue increased"};
    const result=await client.callTool({name:"submit_decision",arguments:{runId:"run-test",itemId:"NVDA",side:"long",confidence:.5,proofs:[proof],rationale:"evidence"}});
    expect(result.isError).not.toBe(true);
    expect(JSON.parse(fetcher.mock.calls[0][1].body).proofs).toEqual([proof]);
  }finally{await client.close();await server.close();}
});

