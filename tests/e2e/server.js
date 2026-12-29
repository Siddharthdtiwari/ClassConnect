// Isolated end-to-end server for the React app: the REAL controllers and API routes on a LOCAL scratch MongoDB.
// Every key defined in .env is blanked by name first, so no real secret, database, mail or payment service can be reached.
// See tests/e2e/README.md.
// Throwaway end-to-end server: the REAL controllers and routes, a LOCAL scratch MongoDB, every secret blanked.
const path=require('path'); const R=path.resolve(__dirname,'..','..');
const MPORT=process.env.E2E_MONGO_PORT||'27999', HPORT=Number(process.env.E2E_PORT||3100);
const fs=require('fs');
// Blank every key the project's .env defines (names only), so dotenv cannot load the real values.
for (const l of fs.readFileSync(R+'/.env','utf8').split(/\r?\n/)) { const m=/^([A-Z0-9_]+)=/.exec(l); if (m) process.env[m[1]]=''; }
Object.assign(process.env,{SESSION_SECRET:'e2e-secret-not-real',MONGODB_URI:'mongodb://127.0.0.1:'+MPORT+'/e2e_scratch',CRON_SECRET:'x',RAZORPAY_KEY_ID:'rzp_test_dummy',RAZORPAY_KEY_SECRET:'dummy_secret',NODE_ENV:'development'});
process.chdir(R);
const express=require(R+'/node_modules/express'); const mongoose=require(R+'/node_modules/mongoose'); const bcrypt=require(R+'/node_modules/bcrypt');
(async()=>{
  await mongoose.connect(process.env.MONGODB_URI);
  if (!/127\.0\.0\.1:/.test(mongoose.connection.client.s.url||process.env.MONGODB_URI)) throw new Error('not scratch db');
  const KEEP=!!process.env.KEEP; if(!KEEP) await mongoose.connection.dropDatabase();
  const Teacher=require(R+'/models/Teacher'),Batch=require(R+'/models/Batch'),User=require(R+'/models/User'),Test=require(R+'/models/Test'),Fee=require(R+'/models/Fee');['Score','Attendance','Syllabus','StudyMaterial','Transaction','AuditLog','EmailLog','ExamTimetable','StudentSyllabusProgress','PaymentOrder'].forEach(n=>require(R+'/models/'+n));
  const { calculateCurrentAcademicYear }=require(R+'/utils/academicYear'); const yr=calculateCurrentAcademicYear();
  if(!KEEP){
  const pw=await bcrypt.hash('password123',4);
  await Teacher.create({teacherId:'OWN1',teacherName:'Demo Owner',email:'owner@example.test',subjects:['Maths'],password:pw,role:'owner'}); await Teacher.create({teacherId:'ADM1',teacherName:'Demo Admin',email:'admin@example.test',subjects:['Maths'],password:pw,role:'admin'});
  const b9=await Batch.create({name:'Class 9',academicYear:yr}), b10=await Batch.create({name:'Class 10',academicYear:yr});
  const mk=(id,name,b,fee)=>({studentId:id,studentName:name,email:id.toLowerCase()+'@example.test',password:pw,mobileNo:'98765432'+id.slice(-2),batch:b._id,monthlyFee:fee});
  const stus=await User.insertMany([mk('TH100','Aarav Sharma',b9,1500),mk('TH101','Diya Patil',b9,1500),mk('TH102','Vivaan Khan',b10,1800)]);
  await Test.create({testName:'Unit Test 1',batch:b9._id,subject:'Maths',topic:'Algebra',totalMarks:20,testDate:new Date()});
  }
  const app=express(); app.set('view engine','ejs'); app.set('views',R+'/views'); app.use(express.json()); app.use(express.urlencoded({extended:true}));
  app.use(express.static(R+'/public'));
  app.use('/api/v1/auth',require(R+'/routes/api/authRoutes'));
  app.use('/api/v1/staff',require(R+'/routes/api/staffRoutes'));
  app.use('/api/v1/student-web',require(R+'/routes/api/studentWebRoutes'));
  app.use('/assets',express.static(R+'/client/dist/assets')); app.use(require(R+'/utils/spaRoutes')(R+'/client/dist'));
  app.get('/__db/:m',async(q,r)=>{ const M=mongoose.model(q.params.m); r.json(await M.find().lean()); });
  app.use((e,q,r,n)=>{ console.error('ERR',q.method,q.originalUrl,e.message); r.status(500).json({error:e.message}); });
  app.listen(HPORT,()=>console.log('e2e up, year',yr));
})().catch(e=>{console.error('FATAL',e.message);process.exit(1)});
