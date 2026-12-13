
"use client";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import JSZip from "jszip";
import { Code2, Folder, Play, Package, Smartphone, Terminal, Download, Plus, FileCode2, RefreshCw } from "lucide-react";

const Editor = dynamic(() => import("@monaco-editor/react"), { ssr: false });
type ProjectFile = { name: string; path: string; language: string; content: string };
const starter: ProjectFile[] = [
 {name:"settings.gradle",path:"settings.gradle",language:"groovy",content:"pluginManagement { repositories { google(); mavenCentral(); gradlePluginPortal() } }\ndependencyResolutionManagement { repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS); repositories { google(); mavenCentral() } }\nrootProject.name = 'MyFirstApp'\ninclude ':app'\n"},
 {name:"build.gradle",path:"build.gradle",language:"groovy",content:"plugins {\n    id 'com.android.application' version '8.7.3' apply false\n}\n"},
 {name:"build.gradle",path:"app/build.gradle",language:"groovy",content:"plugins { id 'com.android.application' }\n\nandroid {\n    namespace 'com.example.myfirstapp'\n    compileSdk 35\n    defaultConfig { applicationId 'com.example.myfirstapp'; minSdk 23; targetSdk 35; versionCode 1; versionName '1.0' }\n}\n"},
 {name:"MainActivity.java",path:"app/src/main/java/com/example/myfirstapp/MainActivity.java",language:"java",content:"package com.example.myfirstapp;\n\nimport android.app.Activity;\nimport android.os.Bundle;\nimport android.widget.TextView;\n\npublic class MainActivity extends Activity {\n  @Override public void onCreate(Bundle state) {\n    super.onCreate(state);\n    TextView view = new TextView(this);\n    view.setText(\"Hello from CodeBuilder!\");\n    view.setTextSize(24);\n    setContentView(view);\n  }\n}\n"},
 {name:"AndroidManifest.xml",path:"app/src/main/AndroidManifest.xml",language:"xml",content:"<manifest xmlns:android=\"http://schemas.android.com/apk/res/android\"><application android:theme=\"@android:style/Theme.Material.Light.NoActionBar\" android:label=\"My First App\"><activity android:name=\".MainActivity\" android:exported=\"true\"><intent-filter><action android:name=\"android.intent.action.MAIN\"/><category android:name=\"android.intent.category.LAUNCHER\"/></intent-filter></activity></application></manifest>\n"}
];
export default function Home() {
 const [files,setFiles]=useState(starter); const [active,setActive]=useState(starter[3].path);
 const [logs,setLogs]=useState("Welcome to CodeBuilder. Open a project or edit the sample Android project.");
 const [busy,setBusy]=useState(false); const [jobId,setJobId]=useState(""); const [artifact,setArtifact]=useState("");
 const current=files.find(f=>f.path===active) || files[0];
 const api=process.env.NEXT_PUBLIC_BUILD_API_URL || "http://localhost:4000";
 const update=(value:string|undefined)=>setFiles(old=>old.map(f=>f.path===active?{...f,content:value??""}:f));
 async function addFile(){const path=prompt("New file path (example: app/src/main/res/values/strings.xml)");if(!path)return;if(files.some(f=>f.path===path)){alert("File already exists");return;}const ext=path.split(".").pop()||"";const langs:Record<string,string>={java:"java",kt:"kotlin",xml:"xml",gradle:"groovy",js:"javascript",ts:"typescript",html:"html",css:"css",py:"python",json:"json"};const f={name:path.split("/").pop()!,path,language:langs[ext]||"plaintext",content:""};setFiles(v=>[...v,f]);setActive(path);}
 async function build(kind:"apk"|"aab"){
  setBusy(true);setArtifact("");setJobId("");setLogs("Preparing project archive...");
  try{
   const zip=new JSZip(); files.forEach(f=>zip.file(f.path,f.content));
   const blob=await zip.generateAsync({type:"blob"});
   const form=new FormData();form.append("project",blob,"project.zip");form.append("kind",kind);
   const res=await fetch(`${api}/api/builds`,{method:"POST",body:form});
   if(!res.ok)throw new Error(await res.text());
   const data=await res.json();setJobId(data.id);setLogs(`Build queued: ${data.id}`);
   let done=false;
   while(!done){
    await new Promise(r=>setTimeout(r,2500));
    const status=await fetch(`${api}/api/builds/${data.id}`);
    const result=await status.json();setLogs(result.logs||result.status);
    if(result.status==="success"){setArtifact(`${api}/api/builds/${data.id}/artifact`);done=true;}
    if(result.status==="failed"){done=true;throw new Error(result.error||"Build failed");}
   }
  }catch(e){setLogs(`Build error: ${e instanceof Error?e.message:String(e)}`);}
  finally{setBusy(false);}
 }
 async function downloadProject(){const zip=new JSZip();files.forEach(f=>zip.file(f.path,f.content));const blob=await zip.generateAsync({type:"blob"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="codebuilder-project.zip";a.click();URL.revokeObjectURL(url);}
 return <main className="shell">
  <header className="top"><div className="brand"><div className="logo"><Code2 size={21}/></div><b>CodeBuilder</b><span className="tag">BETA</span></div><div className="topright"><span className="online">● Cloud builder</span><button className="ghost" onClick={downloadProject}><Download size={15}/> Export project</button></div></header>
  <section className="toolbar"><div className="project"><Folder size={16}/> MyFirstApp <span className="muted">/ Android</span></div><div className="actions"><button className="secondary" onClick={addFile}><Plus size={15}/> New file</button><button className="build" disabled={busy} onClick={()=>build("apk")}><Package size={15}/> {busy?"Building…":"Build APK"}</button><button className="build alt" disabled={busy} onClick={()=>build("aab")}><Smartphone size={15}/> Build AAB</button></div></section>
  <section className="workspace"><aside className="sidebar"><div className="sidehead">EXPLORER <button title="New file" onClick={addFile}><Plus size={15}/></button></div><div className="tree">{files.map(f=><button key={f.path} className={`file ${active===f.path?"selected":""}`} onClick={()=>setActive(f.path)}><FileCode2 size={14}/><span>{f.path}</span></button>)}</div><div className="sidefoot"><Terminal size={14}/> Build tools ready</div></aside>
   <div className="editorpane"><div className="tab"><FileCode2 size={14}/>{current.path}<span className="muted">●</span></div><Editor height="100%" theme="vs-dark" language={current.language} value={current.content} onChange={update} options={{fontSize:14,minimap:{enabled:false},automaticLayout:true,wordWrap:"on",scrollBeyondLastLine:false,padding:{top:14},tabSize:2}}/></div>
  </section>
  <section className="console"><div className="consolehead"><div><Terminal size={15}/> BUILD OUTPUT</div><button onClick={()=>setLogs("Console cleared.")}><RefreshCw size={13}/> Clear</button></div><pre>{logs}</pre>{artifact&&<a className="artifact" href={artifact}><Download size={15}/> Download build artifact</a>}{jobId&&<small>Build ID: {jobId}</small>}</section>
  <footer><span>CodeBuilder Cloud IDE</span><span>Monaco Editor · Android Gradle Build</span></footer>
 </main>;
}
