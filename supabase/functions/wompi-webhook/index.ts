// Bodega Collective · aviso de pagos de Wompi
// Wompi manda aquí cada cambio de una transacción ("URL de eventos").
// La firma y lo que se hace con el pago viven en la base: public.pay_webhook
// (supabase/migrations/0005_wompi.sql). Esta función solo se la pasa.
// Se publica sin verificación de JWT, porque Wompi no manda llave de Supabase.

const URL_ = Deno.env.get("SUPABASE_URL")!;
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("ok", { status: 200 });
  let body: unknown;
  try { body = await req.json(); } catch { return new Response("bad json", { status: 400 }); }
  const r = await fetch(URL_ + "/rest/v1/rpc/pay_webhook", {
    method: "POST",
    headers: { apikey: KEY, Authorization: "Bearer " + KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ body }),
  });
  const out = await r.text();
  if (!r.ok) { console.error("pay_webhook", r.status, out); return new Response("error", { status: 500 }); }
  let res: { ok?: boolean; error?: string } = {};
  try { res = JSON.parse(out); } catch { /* */ }
  if (res.error === "bad_signature") return new Response("bad signature", { status: 401 });
  return new Response(JSON.stringify(res), { status: 200, headers: { "Content-Type": "application/json" } });
});
