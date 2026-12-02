// Design preview: deliberately no external calls.
export default {async fetch(){return new Response(JSON.stringify({error:'AI is disabled in the FinOS design preview.'}),{status:503,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}})}};
