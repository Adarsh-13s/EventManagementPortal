import 'dotenv/config';
import {openDatabase} from './db.js';
import {createApp} from './app.js';
import {getSecret} from './auth.js';
const secret=getSecret(),db=openDatabase();
const app=createApp(db,secret,{secureCookies:process.env.SECURE_COOKIES==='true',trustProxy:process.env.TRUST_PROXY==='true'});
const host=process.env.HOST||'127.0.0.1',port=Number(process.env.PORT||4000);
const server=app.listen(port,host,()=>console.log(`Gather: http://${host}:${port}`));
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(()=>{db.close();process.exit(0);}));
