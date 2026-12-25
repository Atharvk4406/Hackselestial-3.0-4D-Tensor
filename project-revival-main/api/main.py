"""EduTrack API: PostgreSQL-backed users, classes, consent and class-level reports."""
import os, secrets
from datetime import datetime
from typing import Optional
from fastapi import Depends, FastAPI, HTTPException, Header
from fastapi.middleware.cors import CORSMiddleware
from passlib.context import CryptContext
from pydantic import BaseModel, EmailStr
from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, JSON, String, create_engine, select
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, relationship, sessionmaker

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql+psycopg://edutrack:edutrack_local_only@localhost:5432/edutrack")
engine = create_engine(DATABASE_URL, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine)
passwords = CryptContext(schemes=["bcrypt"], deprecated="auto")
class Base(DeclarativeBase): pass
class User(Base):
  __tablename__="users"; id: Mapped[int]=mapped_column(primary_key=True); name: Mapped[str]=mapped_column(String(120)); email: Mapped[str]=mapped_column(String(255),unique=True,index=True); password_hash: Mapped[str]=mapped_column(String(255)); role: Mapped[str]=mapped_column(String(40),default="Teacher"); token: Mapped[Optional[str]]=mapped_column(String(100),nullable=True)
class Batch(Base):
  __tablename__="batches"; id: Mapped[str]=mapped_column(String(80),primary_key=True); name: Mapped[str]=mapped_column(String(160)); subject: Mapped[str]=mapped_column(String(80)); class_level: Mapped[str]=mapped_column(String(50)); schedule: Mapped[str]=mapped_column(String(160)); teacher: Mapped[str]=mapped_column(String(120)); capacity: Mapped[int]=mapped_column(Integer)
class Consent(Base):
  __tablename__="consents"; batch_id: Mapped[str]=mapped_column(ForeignKey("batches.id"),primary_key=True); students: Mapped[int]=mapped_column(Integer); consents: Mapped[int]=mapped_column(Integer,default=0); notice_sent: Mapped[bool]=mapped_column(Boolean,default=False)
class Report(Base):
  __tablename__="reports"; id: Mapped[str]=mapped_column(String(100),primary_key=True); batch_id: Mapped[str]=mapped_column(ForeignKey("batches.id")); date: Mapped[str]=mapped_column(String(10)); start_minute: Mapped[int]=mapped_column(Integer); interval_seconds: Mapped[int]=mapped_column(Integer); attention: Mapped[list]=mapped_column(JSON); created_at: Mapped[datetime]=mapped_column(DateTime,default=datetime.utcnow)
class Credentials(BaseModel): email: EmailStr; password: str; name: Optional[str]=None
class BatchIn(BaseModel): id: str; name: str; subject: str; classLevel: str; schedule: str; teacher: str; capacity: int
class ConsentIn(BaseModel): students: int; consents: int; noticeSent: bool
class ReportIn(BaseModel): id: str; batchId: str; date: str; startMinute: int; intervalSeconds: int; attention: list[Optional[int]]
def db():
  with SessionLocal() as session: yield session
def principal(authorization: Optional[str]=Header(None), session: Session=Depends(db)):
  token=(authorization or "").removeprefix("Bearer "); user=session.scalar(select(User).where(User.token==token))
  if not user: raise HTTPException(401,"Sign in required")
  return user
def user_json(user): return {"name":user.name,"email":user.email,"role":user.role,"centre":"Saraswati Coaching Classes","token":user.token}
app=FastAPI(title="EduTrack AI API")
app.add_middleware(CORSMiddleware,allow_origins=os.getenv("CORS_ORIGINS","http://localhost:5173").split(","),allow_credentials=True,allow_methods=["*"],allow_headers=["*"])
@app.on_event("startup")
def initialise():
  Base.metadata.create_all(engine)
  with SessionLocal() as s:
    if not s.scalar(select(User).where(User.email=="meera.joshi@saraswaticoaching.in")):
      s.add(User(name="Meera Joshi",email="meera.joshi@saraswaticoaching.in",password_hash=passwords.hash("demo1234"),role="Admin"))
    for item in [("b1","Class 10 Maths — Board Prep","Mathematics","Class 10","Mon to Fri · 6:00–7:30 PM","Mrs. Kavita Deshpande",20),("b2","Class 12 Physics — JEE/CET","Physics","Class 12","Mon, Wed, Fri · 4:30–6:00 PM","Mr. Rohan Kulkarni",18),("b3","Class 9 Science — Foundation","Science","Class 9","Tue, Thu, Sat · 5:00–6:30 PM","Ms. Ananya Shah",16),("b4","Class 11 Commerce — Accounts","Accountancy","Class 11","Sat, Sun · 9:00–11:00 AM","Mr. Imran Shaikh",14)]:
      if not s.get(Batch,item[0]): s.add(Batch(id=item[0],name=item[1],subject=item[2],class_level=item[3],schedule=item[4],teacher=item[5],capacity=item[6])); s.add(Consent(batch_id=item[0],students=item[6],consents=item[6],notice_sent=True))
    s.commit()
@app.get("/health")
def health(): return {"status":"online","database":"postgresql"}
@app.post("/auth/login")
def login(data:Credentials, session:Session=Depends(db)):
  user=session.scalar(select(User).where(User.email==str(data.email).lower()))
  if not user or not passwords.verify(data.password,user.password_hash): raise HTTPException(401,"Invalid email or password")
  user.token=secrets.token_urlsafe(32); session.commit(); return user_json(user)
@app.post("/auth/signup")
def signup(data:Credentials, session:Session=Depends(db)):
  if session.scalar(select(User).where(User.email==str(data.email).lower())): raise HTTPException(409,"An account already exists for this email")
  user=User(name=data.name or "Centre Admin",email=str(data.email).lower(),password_hash=passwords.hash(data.password),role="Admin",token=secrets.token_urlsafe(32)); session.add(user);session.commit();return user_json(user)
@app.post("/auth/logout")
def logout(user:User=Depends(principal),session:Session=Depends(db)): user.token=None;session.commit();return {"ok":True}
@app.get("/batches")
def batches(_:User=Depends(principal),session:Session=Depends(db)): return [{"id":x.id,"name":x.name,"subject":x.subject,"classLevel":x.class_level,"schedule":x.schedule,"teacher":x.teacher,"capacity":x.capacity} for x in session.scalars(select(Batch)).all()]
@app.put("/batches/{batch_id}")
def save_batch(batch_id:str,data:BatchIn,_:User=Depends(principal),session:Session=Depends(db)):
  row=session.get(Batch,batch_id) or Batch(id=batch_id); row.name=data.name;row.subject=data.subject;row.class_level=data.classLevel;row.schedule=data.schedule;row.teacher=data.teacher;row.capacity=data.capacity;session.add(row);session.commit();return {"ok":True}
@app.get("/consents")
def consents(_:User=Depends(principal),session:Session=Depends(db)): return [{"batchId":x.batch_id,"students":x.students,"consents":x.consents,"noticeSent":x.notice_sent} for x in session.scalars(select(Consent)).all()]
@app.put("/consents/{batch_id}")
def save_consent(batch_id:str,data:ConsentIn,_:User=Depends(principal),session:Session=Depends(db)):
  row=session.get(Consent,batch_id) or Consent(batch_id=batch_id);row.students=data.students;row.consents=data.consents;row.notice_sent=data.noticeSent;session.add(row);session.commit();return {"ok":True}
@app.get("/reports")
def reports(_:User=Depends(principal),session:Session=Depends(db)): return [{"id":x.id,"batchId":x.batch_id,"date":x.date,"startMinute":x.start_minute,"intervalSeconds":x.interval_seconds,"attention":x.attention,"source":"live"} for x in session.scalars(select(Report).order_by(Report.created_at.desc())).all()]
@app.put("/reports/{report_id}")
def save_report(report_id:str,data:ReportIn,_:User=Depends(principal),session:Session=Depends(db)):
  row=Report(id=report_id,batch_id=data.batchId,date=data.date,start_minute=data.startMinute,interval_seconds=data.intervalSeconds,attention=data.attention); session.merge(row);session.commit();return {"ok":True}
