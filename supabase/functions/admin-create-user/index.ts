import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders, isAllowedOrigin } from '../_shared/cors.ts';
const json=(req:Request,body:Record<string,unknown>,status=200)=>new Response(JSON.stringify(body),{status,headers:{...corsHeaders(req),'Content-Type':'application/json'}});
const assignablePages=['dashboard','employee_records','employees_data','shift_board','mining_report','attendance','monthly_attendance','leave','stock_management','ppe_issue_records','stock_returns','reports','accounting'];
const rolePages:Record<string,string[]>={admin:[...assignablePages,'audit_log','user_management'],hr:assignablePages,accountant:assignablePages,store:assignablePages,mechanical:assignablePages,mine_mate:assignablePages,foreman:assignablePages,project_manager:assignablePages,assistant_project_manager:assignablePages,director:assignablePages};
function pageAccess(input:unknown,role:string):Record<string,boolean>|null{
  const allowed=rolePages[role]||[];if(input===undefined)return Object.fromEntries(allowed.map(key=>[key,true]));
  if(!input||typeof input!=='object'||Array.isArray(input))return null;
  const requested=input as Record<string,unknown>,adminOnly=['audit_log','user_management'];if(Object.keys(requested).some(key=>requested[key]===true&&!allowed.includes(key)&&!(role!=='admin'&&adminOnly.includes(key))))return null;
  return Object.fromEntries(allowed.filter(key=>key==='dashboard'||requested[key]===true).map(key=>[key,true]));
}

function apiKey(legacyName:string,mapName:string):string|null{
  const legacy=Deno.env.get(legacyName);
  if(legacy)return legacy;
  const raw=Deno.env.get(mapName);
  if(!raw)return null;
  try{const keys=JSON.parse(raw);const candidate=keys.default??Object.values(keys)[0];return typeof candidate==='string'?candidate:null}catch{return null}
}

Deno.serve(async req=>{
  const respond=(body:Record<string,unknown>,status=200)=>json(req,body,status);
  if(!isAllowedOrigin(req.headers.get('Origin')))return respond({error:'Origin is not allowed.'},403);
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:corsHeaders(req)});
  if(req.method!=='POST')return respond({error:'Use POST to create a user.'},405);

  const url=Deno.env.get('SUPABASE_URL');
  const publishable=apiKey('SUPABASE_ANON_KEY','SUPABASE_PUBLISHABLE_KEYS');
  const secret=apiKey('SUPABASE_SERVICE_ROLE_KEY','SUPABASE_SECRET_KEYS');
  if(!url||!publishable||!secret)return respond({error:'Supabase function keys are not configured.'},500);

  const authorization=req.headers.get('Authorization');
  if(!authorization?.startsWith('Bearer '))return respond({error:'Sign in with an administrator account first.'},401);
  const token=authorization.slice(7);
  const caller=createClient(url,publishable,{global:{headers:{Authorization:`Bearer ${token}`}},auth:{persistSession:false,autoRefreshToken:false}});
  const {data:userData,error:userError}=await caller.auth.getUser(token);
  if(userError||!userData.user)return respond({error:'Your session is invalid. Sign in again.'},401);

  const {data:profile,error:profileError}=await caller.from('user_profiles').select('role').eq('id',userData.user.id).maybeSingle();
  if(profileError)return respond({error:`Could not verify your role: ${profileError.message}`},403);
  if(profile?.role!=='admin')return respond({error:'Only administrators can create accounts.'},403);

  let input:Record<string,unknown>;
  try{input=await req.json()}catch{return respond({error:'Request body must be valid JSON.'},400)}
  const fullName=typeof input.fullName==='string'?input.fullName.trim():'';
  const designation=typeof input.designation==='string'?input.designation.trim():'';
  const email=typeof input.email==='string'?input.email.trim().toLowerCase():'';
  const password=typeof input.password==='string'?input.password:'';
  const role=typeof input.role==='string'?input.role:'';
  if(!fullName||fullName.length>120)return respond({error:'Enter a name up to 120 characters.'},400);
  if(!designation||designation.length>80)return respond({error:'Enter a designation up to 80 characters.'},400);
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return respond({error:'Enter a valid email address.'},400);
  if(password.length<6||password.length>12)return respond({error:'Temporary password must be 6 to 12 characters.'},400);
  if(!['admin','hr','accountant','store','mechanical','mine_mate','foreman','project_manager','assistant_project_manager','director'].includes(role))return respond({error:'Choose a valid access role.'},400);
  const selectedPageAccess=pageAccess(input.pageAccess,role);
  if(!selectedPageAccess)return respond({error:'Page access contains pages that are not available for this role.'},400);

  const admin=createClient(url,secret,{global:{headers:{'x-audit-actor-id':userData.user.id}},auth:{persistSession:false,autoRefreshToken:false}});
  const {data:created,error:createError}=await admin.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{full_name:fullName,designation}});
  if(createError)return respond({error:createError.message},400);
  if(!created.user)return respond({error:'Supabase did not return the new account.'},500);

  const {error:profileWriteError}=await admin.from('user_profiles').upsert({id:created.user.id,email,full_name:fullName,designation,role,page_access:selectedPageAccess},{onConflict:'id'});
  if(profileWriteError){await admin.auth.admin.deleteUser(created.user.id);return respond({error:`Could not save the application role: ${profileWriteError.message}`},500)}
  return respond({id:created.user.id,email,fullName,role,pageAccess:selectedPageAccess},201);
});
