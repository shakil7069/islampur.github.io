
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";

import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

// FIREBASE CONFIG
const firebaseConfig = {
  apiKey: "AIzaSyBhlOde5sNC3X6CXVpA3XzbRywp2oL5vl4",
  authDomain: "islampur-school-management.firebaseapp.com",
  databaseURL: "https://islampur-school-management-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "islampur-school-management",
  storageBucket: "islampur-school-management.firebasestorage.app",
  messagingSenderId: "333169724117",
  appId: "1:333169724117:web:38de197622db607040f05c",
  measurementId: "G-CYFVXT35ZF"
};

// INITIALIZE
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

let studentsData = [];
let teachersData = [];

// SAFE TEXT
function cellText(value){
  return value == null ? "" : String(value);
}

// LOGIN
window.adminLogin = async function(){
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  if(!email || !password){
    alert("ইমেইল ও পাসওয়ার্ড লিখুন");
    return;
  }

  try{
    await signInWithEmailAndPassword(auth,email,password);
    alert("লগইন সফল হয়েছে");
    location.hash = "dashboard";
  }catch(error){
    alert("লগইন ব্যর্থ: " + error.message);
  }
};

// LOGOUT
window.adminLogout = async function(){
  if(!auth.currentUser) return;

  try{
    await signOut(auth);
    location.hash = "";
    alert("লগআউট সফল হয়েছে");
  }catch(error){
    alert("লগআউট সমস্যা: " + error.message);
  }
};

// AUTH STATUS
onAuthStateChanged(auth,async user=>{
  const login = document.getElementById("loginSection");
  const dashboard = document.getElementById("dashboardSection");

  login.style.display = user ? "none" : "block";
  dashboard.style.display = user ? "block" : "none";

  if(user){
    if(!location.hash) location.hash = "dashboard";
    window.showPage?.();

    await loadStudents();
    await loadTeachers();
    await loadNotices();
  }
});

// ADD STUDENT
window.addStudent = async function(){
  if(!auth.currentUser) return alert("আগে লগইন করুন");

  const name = document.getElementById("studentName").value.trim();
  const roll = document.getElementById("studentRoll").value.trim();
  const className = document.getElementById("studentClass").value.trim();

  if(!name || !roll || !className){
    return alert("শিক্ষার্থীর সব তথ্য পূরণ করুন");
  }

  try{
    await addDoc(collection(db,"students"),{
      name,
      roll,
      className,
      createdAt:serverTimestamp()
    });

    document.getElementById("studentName").value="";
    document.getElementById("studentRoll").value="";
    document.getElementById("studentClass").value="";

    alert("শিক্ষার্থী যোগ হয়েছে");
    await loadStudents();

  }catch(error){
    alert("সমস্যা: "+error.message);
  }
};

// LOAD STUDENTS
async function loadStudents(){
  const list = document.getElementById("studentList");

  try{
    const snapshot = await getDocs(collection(db,"students"));

    studentsData = snapshot.docs.map(d=>({
      id:d.id,
      ...d.data()
    }));

    document.getElementById("studentCount").textContent =
      snapshot.size;

    searchStudents();

  }catch(error){
    list.innerHTML = `<tr><td colspan="6">তথ্য লোড হয়নি: ${cellText(error.message)}</td></tr>`;
    console.error("Student error:",error);
  }
}

// SHOW STUDENTS
window.searchStudents = function(){
  const list = document.getElementById("studentList");
  const search = document.getElementById("studentSearch").value.toLowerCase();

  const filtered = studentsData.filter(s=>
    [s.name,s.roll,s.className,s.id]
    .some(v=>cellText(v).toLowerCase().includes(search))
  );

  list.innerHTML="";

  if(!filtered.length){
    list.innerHTML='<tr><td colspan="6">কোনো শিক্ষার্থী পাওয়া যায়নি</td></tr>';
    return;
  }

  filtered.forEach((s,index)=>{
    const tr=document.createElement("tr");

    const values=[
      index+1,
      s.name,
      s.id,
      s.className,
      s.roll
    ];

    values.forEach(value=>{
      const td=document.createElement("td");
      td.textContent=cellText(value);
      tr.appendChild(td);
    });

    const action=document.createElement("td");

    const edit=document.createElement("button");
    edit.textContent="Edit";
    edit.className="action edit";
    edit.onclick=()=>editStudent(s.id);

    const remove=document.createElement("button");
    remove.textContent="Delete";
    remove.className="action delete";
    remove.onclick=()=>deleteStudent(s.id);

    action.append(edit,remove);
    tr.appendChild(action);
    list.appendChild(tr);
  });
};

// EDIT STUDENT
window.editStudent = async function(id){
  const s=studentsData.find(x=>x.id===id);
  if(!s) return;

  const name=prompt("শিক্ষার্থীর নাম:",s.name || "");
  if(name===null) return;

  const roll=prompt("রোল নম্বর:",s.roll || "");
  if(roll===null) return;

  const className=prompt("শ্রেণি:",s.className || "");
  if(className===null) return;

  if(!name.trim() || !roll.trim() || !className.trim()){
    return alert("সব তথ্য পূরণ করতে হবে");
  }

  try{
    await updateDoc(doc(db,"students",id),{
      name:name.trim(),
      roll:roll.trim(),
      className:className.trim()
    });

    alert("শিক্ষার্থীর তথ্য আপডেট হয়েছে");
    await loadStudents();

  }catch(error){
    alert("আপডেট সমস্যা: "+error.message);
  }
};

// DELETE STUDENT
window.deleteStudent = async function(id){
  if(!confirm("এই শিক্ষার্থীর তথ্য মুছে ফেলতে চান?")) return;

  try{
    await deleteDoc(doc(db,"students",id));
    alert("শিক্ষার্থীর তথ্য মুছে ফেলা হয়েছে");
    await loadStudents();

  }catch(error){
    alert("মুছতে সমস্যা: "+error.message);
  }
};

// ADD TEACHER
window.addTeacher = async function(){
  if(!auth.currentUser) return alert("আগে লগইন করুন");

  const name=document.getElementById("teacherName").value.trim();
  const subject=document.getElementById("teacherSubject").value.trim();
  const phone=document.getElementById("teacherPhone").value.trim();

  if(!name || !subject || !phone){
    return alert("শিক্ষকের সব তথ্য পূরণ করুন");
  }

  try{
    await addDoc(collection(db,"teachers"),{
      name,
      subject,
      phone,
      createdAt:serverTimestamp()
    });

    document.getElementById("teacherName").value="";
    document.getElementById("teacherSubject").value="";
    document.getElementById("teacherPhone").value="";

    alert("শিক্ষক যোগ হয়েছে");
    await loadTeachers();

  }catch(error){
    alert("সমস্যা: "+error.message);
  }
};

// LOAD TEACHERS
async function loadTeachers(){
  const list=document.getElementById("teacherList");

  try{
    const snapshot=await getDocs(collection(db,"teachers"));

    teachersData=snapshot.docs.map(d=>({
      id:d.id,
      ...d.data()
    }));

    document.getElementById("teacherCount").textContent=
      snapshot.size;

    searchTeachers();

  }catch(error){
    list.innerHTML=`<tr><td colspan="6">তথ্য লোড হয়নি: ${cellText(error.message)}</td></tr>`;
    console.error("Teacher error:",error);
  }
}

// SHOW TEACHERS
window.searchTeachers=function(){
  const list=document.getElementById("teacherList");
  const search=document.getElementById("teacherSearch").value.toLowerCase();

  const filtered=teachersData.filter(t=>
    [t.name,t.subject,t.phone,t.id]
    .some(v=>cellText(v).toLowerCase().includes(search))
  );

  list.innerHTML="";

  if(!filtered.length){
    list.innerHTML='<tr><td colspan="6">কোনো শিক্ষক পাওয়া যায়নি</td></tr>';
    return;
  }

  filtered.forEach((t,index)=>{
    const tr=document.createElement("tr");

    [index+1,t.name,t.id,t.subject,t.phone].forEach(value=>{
      const td=document.createElement("td");
      td.textContent=cellText(value);
      tr.appendChild(td);
    });

    const action=document.createElement("td");

    const edit=document.createElement("button");
    edit.textContent="Edit";
    edit.className="action edit";
    edit.onclick=()=>editTeacher(t.id);

    const remove=document.createElement("button");
    remove.textContent="Delete";
    remove.className="action delete";
    remove.onclick=()=>deleteTeacher(t.id);

    action.append(edit,remove);
    tr.appendChild(action);
    list.appendChild(tr);
  });
};

// EDIT TEACHER
window.editTeacher=async function(id){
  const t=teachersData.find(x=>x.id===id);
  if(!t) return;

  const name=prompt("শিক্ষকের নাম:",t.name || "");
  if(name===null) return;

  const subject=prompt("বিষয়:",t.subject || "");
  if(subject===null) return;

  const phone=prompt("মোবাইল নম্বর:",t.phone || "");
  if(phone===null) return;

  if(!name.trim() || !subject.trim() || !phone.trim()){
    return alert("সব তথ্য পূরণ করুন");
  }

  try{
    await updateDoc(doc(db,"teachers",id),{
      name:name.trim(),
      subject:subject.trim(),
      phone:phone.trim()
    });

    alert("শিক্ষকের তথ্য আপডেট হয়েছে");
    await loadTeachers();

  }catch(error){
    alert("আপডেট সমস্যা: "+error.message);
  }
};

// DELETE TEACHER
window.deleteTeacher=async function(id){
  if(!confirm("এই শিক্ষকের তথ্য মুছে ফেলতে চান?")) return;

  try{
    await deleteDoc(doc(db,"teachers",id));
    alert("শিক্ষকের তথ্য মুছে ফেলা হয়েছে");
    await loadTeachers();

  }catch(error){
    alert("মুছতে সমস্যা: "+error.message);
  }
};

// ADD NOTICE
window.addNotice=async function(){
  if(!auth.currentUser) return alert("আগে লগইন করুন");

  const title=document.getElementById("noticeTitle").value.trim();
  const message=document.getElementById("noticeMessage").value.trim();

  if(!title || !message){
    return alert("নোটিশের তথ্য লিখুন");
  }

  try{
    await addDoc(collection(db,"notices"),{
      title,
      message,
      createdAt:serverTimestamp()
    });

    document.getElementById("noticeTitle").value="";
    document.getElementById("noticeMessage").value="";

    alert("নোটিশ প্রকাশ হয়েছে");
    await loadNotices();

  }catch(error){
    alert("সমস্যা: "+error.message);
  }
};

// LOAD NOTICES
async function loadNotices(){
  const list=document.getElementById("noticeList");

  try{
    const snapshot=await getDocs(collection(db,"notices"));

    document.getElementById("noticeCount").textContent=
      snapshot.size;

    list.innerHTML="";

    if(snapshot.empty){
      list.textContent="এখনো কোনো নোটিশ প্রকাশ করা হয়নি";
      return;
    }

    snapshot.forEach(d=>{
      const n=d.data();

      const item=document.createElement("div");
      item.className="card";

      const heading=document.createElement("h4");
      heading.textContent=n.title || "";

      const paragraph=document.createElement("p");
      paragraph.textContent=n.message || "";

      item.append(heading,paragraph);
      list.appendChild(item);
    });

  }catch(error){
    list.textContent="নোটিশ লোড হয়নি: "+error.message;
    console.error("Notice error:",error);
  }
}
