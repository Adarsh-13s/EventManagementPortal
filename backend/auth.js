import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import jwt from 'jsonwebtoken';
export const publicUser=({id,name,email})=>({id,name,email});
export function getSecret(env=process.env){
 if(env.JWT_SECRET){if(env.JWT_SECRET.length<32)throw Error('JWT_SECRET must contain at least 32 characters.');return env.JWT_SECRET;}
 if(env.NODE_ENV==='production')throw Error('Set a strong JWT_SECRET for production.');
 const file=path.resolve('data/.jwt-secret');fs.mkdirSync(path.dirname(file),{recursive:true});
 if(!fs.existsSync(file)){try{fs.writeFileSync(file,crypto.randomBytes(48).toString('hex'),{mode:0o600,flag:'wx'});}catch(e){if(e.code!=='EEXIST')throw e;}}
 return fs.readFileSync(file,'utf8');
}
export function createAuth(db,secret,secure=false){
 const options={httpOnly:true,sameSite:'strict',secure,path:'/'};
 function setSession(res,user){res.cookie('gather_session',jwt.sign({},secret,{subject:String(user.id),algorithm:'HS256',expiresIn:'8h'}),{...options,maxAge:28800000});}
 function currentUser(req){try{const token=req.cookies.gather_session;if(!token)return null;const p=jwt.verify(token,secret,{algorithms:['HS256']});return db.prepare('SELECT id,name,email FROM users WHERE id=?').get(Number(p.sub))||null;}catch{return null;}}
 function requireUser(req,res,next){const u=currentUser(req);if(!u)return res.status(401).json({error:'Sign in to continue.'});req.user=u;next();}
 return {setSession,currentUser,requireUser,clearSession:res=>res.clearCookie('gather_session',options)};
}
