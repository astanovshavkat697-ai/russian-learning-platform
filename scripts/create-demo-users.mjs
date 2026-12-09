// Run only with server-side environment variables. No credentials are stored here.
import { createClient } from '@supabase/supabase-js';
import { randomBytes } from 'node:crypto';
const required=['NEXT_PUBLIC_SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY','DEMO_TEACHER_EMAIL','DEMO_TEACHER_PASSWORD','DEMO_STUDENT1_EMAIL','DEMO_STUDENT1_PASSWORD','DEMO_STUDENT2_EMAIL','DEMO_STUDENT2_PASSWORD'];
for(const key of required)if(!process.env[key])throw new Error(`Missing environment variable ${key}`);
const supabase=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}});
async function ensure(email,password,name,role){const{data,error}=await supabase.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{full_name:name}});if(error&&!error.message.includes('already'))throw error;let id=data.user?.id;if(!id){const list=await supabase.auth.admin.listUsers();id=list.data.users.find(u=>u.email===email)?.id;}if(!id)throw new Error(`Could not create ${email}`);const{error:profileError}=await supabase.from('profiles').upsert({id,email,full_name:name,role,active:true});if(profileError)throw profileError;return{id,email,password};}
const teacher=await ensure(process.env.DEMO_TEACHER_EMAIL,process.env.DEMO_TEACHER_PASSWORD,'Demo Teacher','teacher');
const students=[];for(let i=1;i<=2;i++)students.push(await ensure(process.env[`DEMO_STUDENT${i}_EMAIL`],process.env[`DEMO_STUDENT${i}_PASSWORD`],`Demo Student ${i}`,'student'));
for(let i=1;i<=6;i++)await ensure(`fictional.roster.${i}@example.test`,randomBytes(24).toString('base64url'),['Amelia Roberts','Daniel Kim','Sofia Martinez','Liam O’Connor','Priya Shah','Noah Bennett'][i-1],'student');
const{data:classroom,error}=await supabase.from('classrooms').upsert({teacher_id:teacher.id,name:'Russian 101 — Demo',code:'RUS-101',pace:10,revision_enabled:true},{onConflict:'code'}).select().single();if(error)throw error;
const roster=await supabase.auth.admin.listUsers();const ids=roster.data.users.filter(u=>u.email?.startsWith('fictional.roster.')||students.some(s=>s.email===u.email)).map(u=>({classroom_id:classroom.id,student_id:u.id}));const{error:enrollError}=await supabase.from('enrollments').upsert(ids);if(enrollError)throw enrollError;
console.log(JSON.stringify({teacher:{email:teacher.email,password:teacher.password},students:students.map(s=>({email:s.email,password:s.password})),classCode:'RUS-101'},null,2));
