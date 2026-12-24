import fs from 'node:fs';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {localDate} from './categories.js';
const samples=[
 {title:'Future Forward: Tech Summit',category:'Technology',day:5,time:'10:00',venue:'Innovation Hall, Mumbai',capacity:120,description:'Connect with curious builders and creative technologists. Explore practical talks on software, emerging tools, and the future of digital experiences. A relaxed networking session follows the talks.'},
 {title:'Design Thinking Studio',category:'Workshops',day:8,time:'14:00',venue:'The Design Studio, Mumbai',capacity:35,description:'A hands-on workshop for turning ideas into prototypes. Collaborate in small groups, learn creative problem-solving methods, and leave with a concept you can keep developing. All experience levels welcome.'},
 {title:'Acoustic Sunset Sessions',category:'Music',day:12,time:'17:30',venue:'Garden Amphitheatre, Pune',capacity:100,description:'An open-air gathering celebrating acoustic performances and local creativity. Enjoy a laid-back evening and connect with fellow music lovers. Bring your friends and a sense of discovery.'},
 {title:'Founders & Coffee',category:'Business',day:16,time:'09:30',venue:'Community Co-work, Mumbai',capacity:50,description:'Meet entrepreneurs, students, and independent professionals for an informal morning of conversations and practical idea-sharing. Bring your questions, projects, or simply your curiosity.'},
 {title:'Mindful Morning Flow',category:'Wellness',day:19,time:'08:00',venue:'Sunlight Studio, Bengaluru',capacity:24,description:'Take a break from the everyday with a gentle group movement and mindfulness session. The session is designed for beginners and includes plenty of time to pause and reset.'},
 {title:'Colour in Motion: Art Walk',category:'Arts',day:23,time:'15:00',venue:'Creative Gallery, Delhi',capacity:45,description:'Explore contemporary artworks and the stories behind them in a welcoming gallery setting. Enjoy a guided conversation about colour, composition, and creative expression.'}
];
export function openDatabase(file=process.env.SQLITE_FILE||path.resolve('data/eventhub.sqlite')){
 if(file!==':memory:')fs.mkdirSync(path.dirname(path.resolve(file)),{recursive:true});
 const db=new DatabaseSync(file);
 db.exec(`
 PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL,email TEXT NOT NULL UNIQUE,password_hash TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
 CREATE TABLE IF NOT EXISTS events(
 id INTEGER PRIMARY KEY AUTOINCREMENT, organizer_id INTEGER, title TEXT NOT NULL, category TEXT NOT NULL, description TEXT NOT NULL, venue TEXT NOT NULL, date TEXT NOT NULL, time TEXT NOT NULL, capacity INTEGER NOT NULL CHECK(capacity BETWEEN 1 AND 10000), status TEXT NOT NULL DEFAULT 'published' CHECK(status IN ('published','cancelled')), sample INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(organizer_id) REFERENCES users(id));
 CREATE INDEX IF NOT EXISTS event_owner ON events(organizer_id);
 CREATE TABLE IF NOT EXISTS registrations(
 id INTEGER PRIMARY KEY AUTOINCREMENT,event_id INTEGER NOT NULL,user_id INTEGER NOT NULL,code TEXT NOT NULL UNIQUE,checked_in INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(event_id,user_id),FOREIGN KEY(event_id) REFERENCES events(id) ON DELETE CASCADE,FOREIGN KEY(user_id) REFERENCES users(id));
 CREATE INDEX IF NOT EXISTS reg_user ON registrations(user_id);
 CREATE TABLE IF NOT EXISTS settings(name TEXT PRIMARY KEY,value TEXT NOT NULL);
 `);
 if(!db.prepare("SELECT value FROM settings WHERE name='seeded'").get()){
  db.exec('BEGIN IMMEDIATE');
  try{
   const insert=db.prepare('INSERT INTO events(title,category,description,venue,date,time,capacity,sample) VALUES(?,?,?,?,?,?,?,1)');
   for(const s of samples)insert.run(s.title,s.category,s.description,s.venue,localDate(s.day),s.time,s.capacity);
   db.prepare("INSERT INTO settings(name,value) VALUES('seeded','1')").run();db.exec('COMMIT');
  }catch(e){db.exec('ROLLBACK');throw e;}
 }
 return db;
}
