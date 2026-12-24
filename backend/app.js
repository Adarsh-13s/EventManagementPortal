import express from 'express';
import cookieParser from 'cookie-parser';
import bcrypt from 'bcryptjs';
import {rateLimit} from 'express-rate-limit';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import {createAuth,publicUser} from './auth.js';
import {categories,dateTimeMs} from './categories.js';

const wrap=fn=>(req,res,next)=>Promise.resolve().then(()=>fn(req,res,next)).catch(next);
const fail=(status,message)=>Object.assign(Error(message),{status});
const clean=(v,max)=>typeof v==='string'?v.trim().slice(0,max):'';
const emailValid=v=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const passwordValid=v=>typeof v==='string'&&v.length>=8&&Buffer.byteLength(v)<=72;
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&d>='2000-01-01'&&d<='9998-12-31'&&!Number.isNaN(Date.parse(d))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const validTime=t=>typeof t==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t);
const eventSelect=`SELECT e.id,e.organizer_id AS organizerId,e.title,e.category,e.description,e.venue,e.date,e.time,e.capacity,e.status,e.sample,COALESCE(u.name,'Gather Community') AS organizer,
  (SELECT COUNT(*) FROM registrations r WHERE r.event_id=e.id) AS registered,
  (SELECT COUNT(*) FROM registrations r WHERE r.event_id=e.id AND r.checked_in=1) AS checkedIn
  FROM events e LEFT JOIN users u ON u.id=e.organizer_id`;
function eventView(e){return {...e,sample:Boolean(e.sample),remaining:e.capacity-e.registered,started:dateTimeMs(e.date,e.time)<=Date.now()};}
function eventInput(body){
 const title=clean(body?.title,100),category=body?.category,description=clean(body?.description,2000),venue=clean(body?.venue,160),date=body?.date,time=body?.time,capacity=body?.capacity;
 if(!title||!categories.includes(category)||!description||!venue||!validDate(date)||!validTime(time)||!Number.isInteger(capacity)||capacity<1||capacity>10000)throw fail(400,'Enter a title, description, valid category, venue, date, time and capacity (1–10,000).');
 if(dateTimeMs(date,time)<=Date.now())throw fail(400,'Choose a future date and time (IST).');
 return {title,category,description,venue,date,time,capacity};
}
function transaction(db,fn){db.exec('BEGIN IMMEDIATE');try{const out=fn();db.exec('COMMIT');return out;}catch(e){db.exec('ROLLBACK');throw e;}}
export function createApp(db,secret,{secureCookies=false,staticDir=path.resolve('frontend/dist'),trustProxy=false}={}){
 const app=express();app.disable('x-powered-by');if(trustProxy)app.set('trust proxy',1);
 app.use((req,res,next)=>{res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','same-origin');if(req.path.startsWith('/api/'))res.setHeader('Cache-Control','no-store');if(['POST','PUT','PATCH','DELETE'].includes(req.method)&&req.path.startsWith('/api/')&&!req.is('application/json'))return res.status(415).json({error:'Use application/json.'});next();});
 app.use(express.json({limit:'64kb'}));app.use(cookieParser());
 const auth=createAuth(db,secret,secureCookies);
 const limit=rateLimit({windowMs:15*60*1000,limit:35,standardHeaders:'draft-7',legacyHeaders:false,message:{error:'Too many authentication requests. Try again later.'}});
 const findEvent=id=>db.prepare(eventSelect+' WHERE e.id=?').get(Number(id));
 const ownerEvent=(id,user)=>{const e=findEvent(id);if(!e||e.organizerId!==user)throw fail(404,'Event not found in your workspace.');return e;};
 app.get('/api/health',(req,res)=>res.json({status:'ok'}));
 app.post('/api/auth/register',limit,wrap(async(req,res)=>{
  const name=clean(req.body?.name,80),email=clean(req.body?.email,254).toLowerCase(),password=req.body?.password;
  if(!name||!emailValid(email)||!passwordValid(password))throw fail(400,'Enter your name, valid email and a password of at least 8 characters (maximum 72 UTF-8 bytes).');
  if(db.prepare('SELECT id FROM users WHERE email=?').get(email))throw fail(409,'That email is already registered.');
  let id;try{id=Number(db.prepare('INSERT INTO users(name,email,password_hash) VALUES(?,?,?)').run(name,email,await bcrypt.hash(password,12)).lastInsertRowid);}catch(e){if(/UNIQUE constraint/i.test(e.message))throw fail(409,'That email is already registered.');throw e;}
  const user={id,name,email};auth.setSession(res,user);res.status(201).json({user});
 }));
 app.post('/api/auth/login',limit,wrap(async(req,res)=>{
  const email=clean(req.body?.email,254).toLowerCase(),password=req.body?.password;
  const user=emailValid(email)&&passwordValid(password)?db.prepare('SELECT * FROM users WHERE email=?').get(email):null;
  if(!user||!await bcrypt.compare(password,user.password_hash))throw fail(401,'Incorrect email or password.');
  auth.setSession(res,user);res.json({user:publicUser(user)});
 }));
 app.get('/api/auth/me',(req,res)=>{const u=auth.currentUser(req);res.json({user:u?publicUser(u):null});});
 app.post('/api/auth/logout',(req,res)=>{auth.clearSession(res);res.json({ok:true});});
 app.get('/api/events',(req,res)=>{
  const events=db.prepare(eventSelect+" WHERE e.status='published' ORDER BY e.date,e.time,e.id").all().map(eventView).filter(e=>!e.started);
  res.json({events,categories});
 });
 app.get('/api/events/:id',wrap((req,res)=>{
  const e=findEvent(req.params.id);if(!e)throw fail(404,'Event not found.');
  const u=auth.currentUser(req),registration=u?db.prepare('SELECT id,code,checked_in AS checkedIn FROM registrations WHERE event_id=? AND user_id=?').get(e.id,u.id)||null:null;
  res.json({event:eventView(e),registration});
 }));
 app.post('/api/events/:id/register',auth.requireUser,wrap((req,res)=>{
  const registration=transaction(db,()=>{
   const e=findEvent(req.params.id);if(!e)throw fail(404,'Event not found.');
   if(e.status!=='published'||dateTimeMs(e.date,e.time)<=Date.now())throw fail(409,'Registration is closed.');
   if(e.organizerId===req.user.id)throw fail(409,'You are the organizer of this event.');
   if(db.prepare('SELECT id FROM registrations WHERE event_id=? AND user_id=?').get(e.id,req.user.id))throw fail(409,'You are already registered.');
   if(e.registered>=e.capacity)throw fail(409,'This event is full.');
   const code=crypto.randomBytes(8).toString('hex').toUpperCase();
   const id=Number(db.prepare('INSERT INTO registrations(event_id,user_id,code) VALUES(?,?,?)').run(e.id,req.user.id,code).lastInsertRowid);
   return {id,code,checkedIn:0};
  });
  res.status(201).json({registration});
 }));
 app.delete('/api/events/:id/register',auth.requireUser,wrap((req,res)=>{
  transaction(db,()=>{
   const e=findEvent(req.params.id);if(!e)throw fail(404,'Event not found.');
   const r=db.prepare('SELECT id,checked_in FROM registrations WHERE event_id=? AND user_id=?').get(e.id,req.user.id);if(!r)throw fail(404,'Registration not found.');
   if(r.checked_in|| (e.status==='published'&&dateTimeMs(e.date,e.time)<=Date.now()))throw fail(409,'This registration can no longer be cancelled.');
   db.prepare('DELETE FROM registrations WHERE id=? AND user_id=?').run(r.id,req.user.id);
  });res.json({ok:true});
 }));
 app.get('/api/registrations',auth.requireUser,(req,res)=>{
  const rows=db.prepare(`SELECT r.id,r.code,r.checked_in AS checkedIn,r.created_at AS registeredAt,e.id AS eventId FROM registrations r JOIN events e ON e.id=r.event_id WHERE r.user_id=? ORDER BY e.date,e.time`).all(req.user.id);
  res.json({registrations:rows.map(r=>({...r,event:eventView(findEvent(r.eventId))}))});
 });
 app.get('/api/organizer/events',auth.requireUser,(req,res)=>{
  res.json({events:db.prepare(eventSelect+' WHERE e.organizer_id=? ORDER BY e.date DESC,e.id DESC').all(req.user.id).map(eventView)});
 });
 app.post('/api/organizer/events',auth.requireUser,wrap((req,res)=>{
  const e=eventInput(req.body),id=Number(db.prepare('INSERT INTO events(organizer_id,title,category,description,venue,date,time,capacity) VALUES(?,?,?,?,?,?,?,?)').run(req.user.id,e.title,e.category,e.description,e.venue,e.date,e.time,e.capacity).lastInsertRowid);
  res.status(201).json({event:eventView(findEvent(id))});
 }));
 app.put('/api/organizer/events/:id',auth.requireUser,wrap((req,res)=>{
  const e=eventInput(req.body);const result=transaction(db,()=>{
   const previous=ownerEvent(req.params.id,req.user.id);
   if(previous.status!=='published'||dateTimeMs(previous.date,previous.time)<=Date.now())throw fail(409,'Only upcoming published events can be edited.');
   if(e.capacity<previous.registered)throw fail(409,'Capacity cannot be below current registrations.');
   db.prepare('UPDATE events SET title=?,category=?,description=?,venue=?,date=?,time=?,capacity=? WHERE id=? AND organizer_id=?').run(e.title,e.category,e.description,e.venue,e.date,e.time,e.capacity,previous.id,req.user.id);return eventView(findEvent(previous.id));
  });res.json({event:result});
 }));
 app.patch('/api/organizer/events/:id/cancel',auth.requireUser,wrap((req,res)=>{
  const e=ownerEvent(req.params.id,req.user.id);
  if(dateTimeMs(e.date,e.time)<=Date.now())throw fail(409,'Past events cannot be cancelled.');
  db.prepare("UPDATE events SET status='cancelled' WHERE id=? AND organizer_id=?").run(e.id,req.user.id);res.json({ok:true});
 }));
 app.delete('/api/organizer/events/:id',auth.requireUser,wrap((req,res)=>{
  transaction(db,()=>{const e=ownerEvent(req.params.id,req.user.id);if(e.registered>0)throw fail(409,'Cancel an event with registrations instead of deleting it.');db.prepare('DELETE FROM events WHERE id=? AND organizer_id=?').run(e.id,req.user.id);});res.json({ok:true});
 }));
 app.get('/api/organizer/events/:id/attendees',auth.requireUser,wrap((req,res)=>{
  const e=ownerEvent(req.params.id,req.user.id);
  const attendees=db.prepare('SELECT r.id,r.code,r.checked_in AS checkedIn,r.created_at AS registeredAt,u.name,u.email FROM registrations r JOIN users u ON u.id=r.user_id WHERE r.event_id=? ORDER BY r.id').all(e.id);
  res.json({event:eventView(e),attendees});
 }));
 app.patch('/api/organizer/events/:id/attendees/:regId',auth.requireUser,wrap((req,res)=>{
  const e=ownerEvent(req.params.id,req.user.id);
  if(e.status!=='published')throw fail(409,'Cannot check in attendees to a cancelled event.');
  if(typeof req.body?.checkedIn!=='boolean')throw fail(400,'Provide a check-in status.');
  if(!db.prepare('UPDATE registrations SET checked_in=? WHERE id=? AND event_id=?').run(req.body.checkedIn?1:0,Number(req.params.regId),e.id).changes)throw fail(404,'Attendee not found.');
  res.json({ok:true});
 }));
 app.use('/api',(req,res)=>res.status(404).json({error:'API route not found.'}));
 if(fs.existsSync(path.join(staticDir,'index.html'))){app.use(express.static(staticDir));app.get('*',(req,res)=>res.sendFile(path.join(staticDir,'index.html')));}
 else app.get('/',(req,res)=>res.type('text').send('Gather API running. Open the Vite URL or build the frontend.'));
 app.use((e,req,res,next)=>{if(!e.status||e.status>=500)console.error(e);res.status(e.status||500).json({error:e.status&&e.status<500?e.message:'Something went wrong. Please try again.'});});
 return app;
}
