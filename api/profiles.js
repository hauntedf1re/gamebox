import { put } from "@vercel/blob";
const base=()=>String(process.env.BLOB_BASE_URL||"").replace(/\/$/,"");const file="profiles/public.json";
function user(req){const m=/(?:^|;\s*)sx_session=([^;]+)/.exec(req.headers.cookie||"");return m?m[1]:null}
export default async function handler(req,res){if(req.method!=="GET")return res.status(405).end();try{const b=base();if(!b)return res.json({profiles:[]});const r=await fetch(b+"/"+file+"?t="+Date.now());if(r.status===404)return res.json({profiles:[]});if(!r.ok)throw Error();return res.json(await r.json())}catch{return res.status(500).json({error:"Profiles unavailable."})}}
