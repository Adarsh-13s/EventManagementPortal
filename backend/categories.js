export const categories=['Technology','Workshops','Music','Business','Wellness','Arts'];
export const timeZone='Asia/Kolkata';
export function dateTimeMs(date,time){return Date.parse(date+'T'+time+':00+05:30')}
export function localDate(offset=0){const now=new Date(Date.now()+offset*86400000);return new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).format(now)}
