import http from "node:http";
import worker from "./generated/demo.mjs";
import { database } from "./local.mjs";
const DB = database();
http
  .createServer(async (req, res) => {
    const parts = [];
    for await (const p of req) parts.push(p);
    const url = new URL(req.url, "http://" + req.headers.host);
    if (url.pathname === "/qa") {
      res.setHeader("content-type", "text/html");
      return res.end(
        '<iframe width="375" height="812" src="/"></iframe><script>const f=document.querySelector("iframe");setInterval(()=>{let d=f.contentDocument,c=d.querySelector("canvas");document.title="width="+d.documentElement.scrollWidth+" png="+(c?c.width+"x"+c.height+" "+c.toDataURL().slice(0,22):"")},300)</script>',
      );
    }
    const headers = new Headers(req.headers);
    headers.set("oai-authenticated-user-id", "preview");
    if (req.method === "POST") headers.set("origin", url.origin);
    const r = await worker.fetch(
      new Request(url, {
        method: req.method,
        headers,
        body: parts.length ? Buffer.concat(parts) : undefined,
      }),
      { DB },
    );
    res.writeHead(r.status, Object.fromEntries(r.headers));
    res.end(Buffer.from(await r.arrayBuffer()));
  })
  .listen(
    Number(process.argv[process.argv.indexOf("--port") + 1] || 4173),
    "127.0.0.1",
  );
