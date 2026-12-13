
import express from "express";
import cors from "cors";
import multer from "multer";
import { v4 as uuid } from "uuid";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawn, execFile } from "node:child_process";

type Job = { id:string; status:"queued"|"running"|"success"|"failed"; kind:"apk"|"aab"; logs:string; error?:string; dir:string; artifact?:string };
const app=express();
const PORT=Number(process.env.PORT||4000);
const ROOT=path.resolve(process.env.BUILD_ROOT||path.join(os.tmpdir(),"codebuilder-jobs"));
fs.mkdirSync(ROOT,{recursive:true});
fs.mkdirSync(path.join(ROOT,"uploads"),{recursive:true});
app.use(cors({origin:process.env.WEB_ORIGIN||"http://localhost:3000"}));
app.use(express.json());
const upload=multer({dest:path.join(ROOT,"uploads"),limits:{fileSize:Number(process.env.MAX_UPLOAD_MB||50)*1024*1024}});
const jobs=new Map<string,Job>();
const timeout=Number(process.env.BUILD_TIMEOUT_MS||900000);
app.get("/health",(_req,res)=>res.json({ok:true,service:"CodeBuilder Build API"}));

function runDocker(job:Job,zipPath:string){
 job.status="running";job.logs="Starting isolated Android build container...\n";
 execFile("unzip",["-Z1",zipPath],(listErr,stdout)=>{
  if(listErr){fs.rmSync(zipPath,{force:true});return fail(job,"Could not inspect project ZIP.");}
  const entries=stdout.split(/\r?\n/).filter(Boolean);
  if(entries.some(entry=>path.isAbsolute(entry)||entry.split(/[\\\\/]/).includes(".."))){
   fs.rmSync(zipPath,{force:true});return fail(job,"ZIP contains an unsafe file path.");
  }
  const extract=spawn("unzip",["-q",zipPath,"-d",job.dir]);
  extract.on("error",e=>fail(job,String(e)));
  extract.on("close",code=>{
  fs.rmSync(zipPath,{force:true});
  if(code!==0)return fail(job,"Could not extract project ZIP.");
  const gradleTask=job.kind==="apk"?"assembleDebug":"bundleRelease";
  const args=["run","--rm","--network","none","--memory","5g","--cpus","3","--pids-limit","512","-v",`${job.dir}:/workspace`,"-w","/workspace","codebuilder-android:latest","gradle",gradleTask,"--no-daemon","--stacktrace"];
  const child=spawn("docker",args,{stdio:["ignore","pipe","pipe"]});
  let finished=false;
  const timer=setTimeout(()=>{if(!finished){child.kill("SIGKILL");fail(job,"Build timed out.");}},timeout);
  const append=(s:Buffer)=>{job.logs=(job.logs+s.toString()).slice(-30000);};
  child.stdout.on("data",append);child.stderr.on("data",append);
  child.on("error",e=>{finished=true;clearTimeout(timer);fail(job,`Docker error: ${e.message}. Is Docker installed and is the build image available?`);});
  child.on("close",code=>{
   if(finished)return;finished=true;clearTimeout(timer);
   if(code!==0)return fail(job,`Gradle exited with code ${code}. Check build logs.`);
   const artifact=job.kind==="apk"?path.join(job.dir,"app/build/outputs/apk/debug/app-debug.apk"):path.join(job.dir,"app/build/outputs/bundle/release/app-release.aab");
   if(!fs.existsSync(artifact))return fail(job,"Build completed but expected artifact was not found.");
   job.artifact=artifact;job.status="success";job.logs+="\nBUILD SUCCESSFUL\n";
  });
  });
 });
}
function fail(job:Job,message:string){job.status="failed";job.error=message;job.logs+=`\nERROR: ${message}\n`;}
app.post("/api/builds",upload.single("project"),(req,res)=>{
 if(!req.file)return res.status(400).send("Missing project ZIP file.");
 const kind=req.body.kind;
 if(kind!=="apk"&&kind!=="aab"){fs.rmSync(req.file.path,{force:true});return res.status(400).send("kind must be apk or aab");}
 const id=uuid();const dir=path.join(ROOT,id);fs.mkdirSync(dir,{recursive:true});
 const job:Job={id,status:"queued",kind,logs:"Queued\n",dir};jobs.set(id,job);
 runDocker(job,req.file.path);
 res.status(202).json({id,status:job.status});
});
app.get("/api/builds/:id",(req,res)=>{
 const job=jobs.get(req.params.id);if(!job)return res.status(404).json({error:"Build not found"});
 res.json({id:job.id,status:job.status,kind:job.kind,logs:job.logs,error:job.error});
});
app.get("/api/builds/:id/artifact",(req,res)=>{
 const job=jobs.get(req.params.id);if(!job||job.status!=="success"||!job.artifact)return res.status(404).send("Artifact not ready");
 res.download(job.artifact,job.kind==="apk"?"app-debug.apk":"app-release.aab");
});
app.listen(PORT,()=>console.log(`CodeBuilder Build API listening on :${PORT}`));
