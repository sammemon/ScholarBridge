import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';

const url=new URL(process.env.SUPABASE_URL || 'http://127.0.0.1:54321');
if(!['localhost','127.0.0.1','[::1]'].includes(url.hostname)){
 throw new Error('This fixture suite requires a local development Supabase instance.');
}
const key=process.env.SUPABASE_ANON_KEY,service=process.env.SUPABASE_SERVICE_ROLE_KEY;
if(!key||!service)throw new Error('Set local Supabase anon and service keys in the process environment.');
const options={auth:{persistSession:false,autoRefreshToken:false}};
const admin=createClient(url.href,service,options);
const created=[];
async function account(role){
 const password=randomBytes(24).toString('hex');
 const email='pilot-'+randomUUID()+'@example.test';
 const result=await admin.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{role,full_name:'Local pilot fixture'}});
 assert.ifError(result.error);created.push(result.data.user.id);
 const client=createClient(url.href,key,options);
 const auth=await client.auth.signInWithPassword({email,password});assert.ifError(auth.error);
 return {client,id:result.data.user.id,token:auth.data.session.access_token};
}
try{
 const student=await account('student'),other=await account('admin'),mentor=await account('mentor');
 const own=await other.client.from('profiles').select('role').single();
 assert.ifError(own.error);assert.equal(own.data.role,'student');
 const write=await student.client.from('academic_profiles').insert({user_id:student.id,details:{University:'Pilot fixture'},step:1});
 assert.ifError(write.error);
 const privateRows=await other.client.from('academic_profiles').select('*').eq('user_id',student.id);
 assert.ifError(privateRows.error);assert.deepEqual(privateRows.data,[]);
 const privatePath=mentor.id+'/fixture.pdf';
 const upload=await mentor.client.storage.from('mentor-evidence').upload(privatePath,new Blob(['Synthetic evidence fixture'],{type:'application/pdf'}));
 assert.ifError(upload.error);
 try{
  const denied=await other.client.storage.from('mentor-evidence').download(privatePath);
  assert.ok(denied.error);
  const ownDownload=await mentor.client.storage.from('mentor-evidence').download(privatePath);
  assert.ifError(ownDownload.error);
 }finally{
  const cleanup=await admin.storage.from('mentor-evidence').remove([privatePath]);assert.ifError(cleanup.error);
 }
 console.log('Live local Auth, profile ownership and private Storage checks passed.');
}finally{
 for(const id of created){const result=await admin.auth.admin.deleteUser(id);assert.ifError(result.error);}
}
