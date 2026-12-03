/* =========================================================================
   FindIt — Campus Lost & Found Portal
   Single-page app. Hash routes: #home #browse #report-lost #report-found
   #item?id=... #about #admin
   All data lives in localStorage, in this one browser. There is no server
   and no real backend — see the Admin section below for what that means
   for the "admin PIN".
   ========================================================================= */

const STORAGE_KEY = "findit_items_v1";
const ADMIN_SESSION_KEY = "findit_admin_session";

/* NOTE ON THE ADMIN PIN
   This is a frontend-only project: there is no server to keep a secret on.
   Anyone who opens this file (or the browser DevTools) can read ADMIN_PIN
   in plain text, so this lock only stops a casual user from clicking into
   the admin screen — it is NOT real security. That's an expected and
   normal limitation for a localStorage-only student project, not a bug. */
const ADMIN_PIN = "3695085415";

const DEMO_ITEMS = [
  {id:"demo-1",name:"Black Wallet",category:"Wallet & Money",description:"Black leather wallet found near the library entrance. No cash details included.",location:"Central Library",date:"2026-09-23",contactName:"Aarav",contact:"demo@example.com",status:"found",resolved:false,image:"",createdAt:"2026-09-23T10:00:00"},
  {id:"demo-2",name:"Wireless Earbuds",category:"Electronics",description:"White wireless earbuds in a small charging case.",location:"Computer Lab",date:"2026-09-22",contactName:"Riya",contact:"98765 43210",status:"lost",resolved:false,image:"",createdAt:"2026-09-22T14:20:00"},
  {id:"demo-3",name:"Blue Notebook",category:"Books & Stationery",description:"Blue ruled notebook with a small name label on the first page.",location:"Seminar Hall",date:"2026-09-21",contactName:"Kunal",contact:"demo2@example.com",status:"lost",resolved:false,image:"",createdAt:"2026-09-21T09:15:00"},
  {id:"demo-4",name:"Keychain",category:"Keys",description:"Metal keychain with two keys, found near the main gate.",location:"Main Gate",date:"2026-09-20",contactName:"Neha",contact:"91234 56789",status:"found",resolved:true,image:"",createdAt:"2026-09-20T16:40:00"}
];

/* ---------------------------------------------------------------------
   Data layer
   --------------------------------------------------------------------- */
function getItems(){
  const saved = localStorage.getItem(STORAGE_KEY);
  if(saved){
    try{ return JSON.parse(saved); }catch(e){ /* fall through to reset */ }
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(DEMO_ITEMS));
  return [...DEMO_ITEMS];
}
function saveItems(items){ localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); }
function addItem(item){ const items=getItems(); items.unshift(item); saveItems(items); }
function getItemById(id){ return getItems().find(item=>item.id===id); }
function deleteItem(id){ saveItems(getItems().filter(item=>item.id!==id)); }
function updateItem(id, changes){
  const items=getItems().map(i=>i.id===id?{...i,...changes}:i);
  saveItems(items);
}
function resetDemoData(){ saveItems(DEMO_ITEMS.map(i=>({...i}))); }

/* ---------------------------------------------------------------------
   Small helpers
   --------------------------------------------------------------------- */
function escapeHtml(value=""){return String(value).replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[m]));}
function formatDate(date){return new Date(date+"T00:00:00").toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"});}
function val(id){return document.getElementById(id).value.trim();}
let toastTimer=null;
function toast(message,type="success"){
  const box=document.getElementById("toast");
  box.textContent=message;
  box.className=`toast ${type} show`;
  box.hidden=false;
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>{ box.classList.remove("show"); setTimeout(()=>box.hidden=true,200); },2600);
}
function showMessage(message,type){const box=document.getElementById("formMessage");if(!box)return;box.hidden=false;box.className=`form-message ${type}`;box.textContent=message;}

/* ---------------------------------------------------------------------
   Admin session (sessionStorage only — clears when the tab is closed)
   --------------------------------------------------------------------- */
function isAdminAuthed(){ return sessionStorage.getItem(ADMIN_SESSION_KEY)==="true"; }
function adminLogin(pin){
  if(pin===ADMIN_PIN){ sessionStorage.setItem(ADMIN_SESSION_KEY,"true"); return true; }
  return false;
}
function adminLogout(){ sessionStorage.removeItem(ADMIN_SESSION_KEY); go("#admin"); }

/* ---------------------------------------------------------------------
   Card + shared markup
   --------------------------------------------------------------------- */
function itemCard(item){
  const image=item.image?`<img src="${item.image}" alt="${escapeHtml(item.name)}">`:`<div class="placeholder"><i class="fa-regular fa-image"></i></div>`;
  const resolvedTag=item.resolved?`<span class="badge resolved">Resolved</span>`:"";
  return `<article class="item-card${item.resolved?" is-resolved":""}"><div class="item-image">${image}<span class="badge ${item.status}">${item.status}</span>${resolvedTag}</div><div class="item-content"><h3>${escapeHtml(item.name)}</h3><div class="item-meta"><span><i class="fa-solid fa-tag"></i> ${escapeHtml(item.category)}</span><span><i class="fa-solid fa-location-dot"></i> ${escapeHtml(item.location)}</span></div><p>${escapeHtml(item.description)}</p><div class="card-footer"><span class="item-meta"><i class="fa-regular fa-calendar"></i> ${formatDate(item.date)}</span><a class="view-link" href="#item?id=${encodeURIComponent(item.id)}">View details →</a></div></div></article>`;
}
function renderRecent(){
  const el=document.getElementById("recentItems");
  if(!el)return;
  const items=getItems().filter(i=>!i.resolved).slice(0,3);
  el.innerHTML=items.length?items.map(itemCard).join(""):`<div class="empty-state"><i class="fa-regular fa-folder-open"></i><h3>No reports yet</h3><p>Be the first to report a lost or found item.</p></div>`;
}
function updateStats(){
  const items=getItems();
  const set=(id,v)=>{const e=document.getElementById(id);if(e)e.textContent=v};
  set("statTotal",items.length);
  set("statLost",items.filter(i=>i.status==="lost").length);
  set("statFound",items.filter(i=>i.status==="found").length);
  set("statCategories",new Set(items.map(i=>i.category)).size);
}

/* ---------------------------------------------------------------------
   Router
   --------------------------------------------------------------------- */
function route(){
  const hash=location.hash || "#home";
  const [raw,queryString=""]=hash.split("?");
  const routeName=raw.replace("#","");
  const views={
    home:renderHomePage,
    browse:renderBrowsePage,
    "report-lost":()=>renderReportPage("lost"),
    "report-found":()=>renderReportPage("found"),
    item:()=>renderItemPage(new URLSearchParams(queryString).get("id")),
    about:renderAboutPage,
    admin:renderAdminPage
  };
  const render=views[routeName]||renderHomePage;
  document.getElementById("app").innerHTML="";
  render();
  setupMenu();
  window.scrollTo(0,0);
}
function go(routeHash){ location.hash=routeHash; }
function setupMenu(){
  const toggle=document.querySelector(".menu-toggle"), links=document.querySelector(".nav-links");
  if(toggle) toggle.addEventListener("click",()=>links.classList.toggle("open"));
}

/* ---------------------------------------------------------------------
   Shell / footer
   --------------------------------------------------------------------- */
function renderShell(active){
  return `<header class="site-header"><nav class="navbar container">
  <a class="brand" href="#home"><span class="brand-mark"><i class="fa-solid fa-magnifying-glass"></i></span><span>Find<span>It</span></span></a>
  <button class="menu-toggle" aria-label="Open menu"><i class="fa-solid fa-bars"></i></button>
  <div class="nav-links">
    <a class="${active==="home"?"active":""}" href="#home">Home</a>
    <a class="${active==="browse"?"active":""}" href="#browse">Browse Items</a>
    <a class="${active==="report-lost"?"active":""}" href="#report-lost">Report Lost</a>
    <a class="${active==="report-found"?"active":""}" href="#report-found">Report Found</a>
    <a class="${active==="about"?"active":""}" href="#about">About</a>
  </div></nav></header>`;
}
function renderFooter(){return `<footer class="footer"><div class="container footer-grid"><div><a class="brand footer-brand" href="#home"><span class="brand-mark"><i class="fa-solid fa-magnifying-glass"></i></span><span>Find<span>It</span></span></a><p>Lost something? Found something? Find it here.</p></div><div><strong>Quick Links</strong><a href="#browse">Browse Items</a><a href="#report-lost">Report Lost</a><a href="#report-found">Report Found</a></div><div><strong>Project</strong><a href="#about">About FindIt</a><a href="#admin"><i class="fa-solid fa-lock"></i> Admin</a><span>Frontend + localStorage demo</span></div></div><div class="container footer-bottom">© 2026 FindIt · College Project · No login or backend required</div></footer>`}

/* ---------------------------------------------------------------------
   Home
   --------------------------------------------------------------------- */
function renderHomePage(){
  const app=document.getElementById("app");
  app.innerHTML=renderShell("home")+`<main>
  <section class="hero"><div class="container hero-grid"><div>
  <div class="eyebrow"><i class="fa-solid fa-location-dot"></i> Student Lost & Found Portal</div>
  <h1>Lost something? <span>Found something?</span> Find it here.</h1>
  <p class="hero-text">FindIt helps students report, discover and reconnect lost belongings through a simple local web portal.</p>
  <div class="hero-actions"><a class="btn btn-primary" href="#report-lost"><i class="fa-solid fa-circle-exclamation"></i> Report Lost Item</a><a class="btn btn-secondary" href="#report-found"><i class="fa-solid fa-hand-holding-heart"></i> Report Found Item</a></div>
  <form id="heroSearch" class="hero-search"><i class="fa-solid fa-magnifying-glass"></i><input name="search" type="search" placeholder="Search for an item, category or location..."><button class="btn btn-dark">Search</button></form>
  </div><div class="hero-card"><div class="hero-card-top"><span class="status-dot"></span> FindIt student community</div><div class="mini-search"><i class="fa-solid fa-magnifying-glass"></i><span>Searching campus listings...</span></div>
  <div class="mini-item"><div class="mini-icon"><i class="fa-solid fa-wallet"></i></div><div><strong>Black Wallet</strong><small>Found · Library</small></div><span>›</span></div>
  <div class="mini-item"><div class="mini-icon"><i class="fa-solid fa-key"></i></div><div><strong>Keychain</strong><small>Lost · Main Gate</small></div><span>›</span></div>
  <div class="mini-item"><div class="mini-icon"><i class="fa-solid fa-headphones"></i></div><div><strong>Wireless Earbuds</strong><small>Lost · Computer Lab</small></div><span>›</span></div>
  <div class="hero-card-footer"><i class="fa-solid fa-shield-heart"></i> Demo data stays in your browser</div></div></div></section>
  <section class="section"><div class="container"><div class="section-heading"><div><span class="section-kicker">RECENT ACTIVITY</span><h2>Recently reported items</h2></div><a class="text-link" href="#browse">View all <i class="fa-solid fa-arrow-right"></i></a></div><div id="recentItems" class="card-grid"></div></div></section>
  <section class="section section-soft"><div class="container"><div class="center-heading"><span class="section-kicker">HOW IT WORKS</span><h2>Three simple steps</h2><p>Designed for a straightforward college demonstration without a backend.</p></div><div class="steps-grid">
  <div class="step-card"><span>01</span><i class="fa-solid fa-pen-to-square"></i><h3>Report</h3><p>Add the item's details, location, contact information and optional image.</p></div>
  <div class="step-card"><span>02</span><i class="fa-solid fa-magnifying-glass"></i><h3>Search</h3><p>Browse listings and use search, category, status and location filters.</p></div>
  <div class="step-card"><span>03</span><i class="fa-solid fa-handshake"></i><h3>Reconnect</h3><p>Open the item details and use the displayed contact information.</p></div></div></div></section>
  <section class="section"><div class="container"><div class="stats-grid"><div class="stat"><i class="fa-solid fa-layer-group"></i><strong id="statTotal">0</strong><span>Total reports</span></div><div class="stat"><i class="fa-solid fa-circle-exclamation"></i><strong id="statLost">0</strong><span>Lost reports</span></div><div class="stat"><i class="fa-solid fa-hand-holding-heart"></i><strong id="statFound">0</strong><span>Found reports</span></div><div class="stat"><i class="fa-solid fa-tags"></i><strong id="statCategories">0</strong><span>Categories</span></div></div></div></section></main>${renderFooter()}`;
  document.getElementById("heroSearch").addEventListener("submit",e=>{e.preventDefault();go("#browse?search="+encodeURIComponent(e.target.search.value))});
  renderRecent(); updateStats();
}

/* ---------------------------------------------------------------------
   Browse
   --------------------------------------------------------------------- */
function renderBrowsePage(){
  document.getElementById("app").innerHTML=renderShell("browse")+`<main><section class="page-hero"><div class="container"><span class="section-kicker">EXPLORE LISTINGS</span><h1>Browse lost & found items</h1><p>Search local demo reports and filter them by status, category, location or date.</p></div></section><section class="section"><div class="container">
  <div class="filter-panel"><div class="search-field full"><i class="fa-solid fa-magnifying-glass"></i><input id="searchInput" type="search" placeholder="Search item, description, category or location..."></div><select id="statusFilter"><option value="all">All status</option><option value="lost">Lost</option><option value="found">Found</option></select><select id="categoryFilter"><option value="all">All categories</option></select><input id="locationFilter" placeholder="Location"><select id="dateFilter"><option value="all">Any date</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option></select><select id="sortFilter"><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="name">Name A-Z</option></select></div>
  <label class="checkbox-field"><input type="checkbox" id="showResolved"> Show resolved items</label>
  <div class="results-bar"><strong id="resultCount">0 items</strong><button id="clearFilters" class="btn btn-small btn-outline"><i class="fa-solid fa-rotate-left"></i> Clear filters</button></div><div id="browseItems" class="card-grid"></div></div></section></main>${renderFooter()}`;
  const p=new URLSearchParams((location.hash.split("?")[1]||""));
  document.getElementById("searchInput").value=p.get("search")||"";
  const category=document.getElementById("categoryFilter");
  [...new Set(getItems().map(i=>i.category))].sort().forEach(c=>category.insertAdjacentHTML("beforeend",`<option>${escapeHtml(c)}</option>`));
  ["searchInput","statusFilter","categoryFilter","locationFilter","dateFilter","sortFilter"].forEach(id=>document.getElementById(id).addEventListener("input",renderBrowseResults));
  document.getElementById("showResolved").addEventListener("change",renderBrowseResults);
  document.getElementById("clearFilters").addEventListener("click",()=>{
    ["searchInput","locationFilter"].forEach(id=>document.getElementById(id).value="");
    ["statusFilter","categoryFilter","dateFilter"].forEach(id=>document.getElementById(id).value="all");
    document.getElementById("sortFilter").value="newest";
    document.getElementById("showResolved").checked=false;
    renderBrowseResults();
  });
  renderBrowseResults();
}
function renderBrowseResults(){
  let items=getItems();
  const q=document.getElementById("searchInput").value.trim().toLowerCase(),
        status=document.getElementById("statusFilter").value,
        cat=document.getElementById("categoryFilter").value,
        loc=document.getElementById("locationFilter").value.trim().toLowerCase(),
        days=document.getElementById("dateFilter").value,
        sort=document.getElementById("sortFilter").value,
        showResolved=document.getElementById("showResolved").checked;
  if(!showResolved) items=items.filter(i=>!i.resolved);
  if(q) items=items.filter(i=>[i.name,i.category,i.description,i.location].some(v=>v.toLowerCase().includes(q)));
  if(status!=="all") items=items.filter(i=>i.status===status);
  if(cat!=="all") items=items.filter(i=>i.category===cat);
  if(loc) items=items.filter(i=>i.location.toLowerCase().includes(loc));
  if(days!=="all"){const cutoff=new Date();cutoff.setDate(cutoff.getDate()-Number(days));items=items.filter(i=>new Date(i.date)>=cutoff);}
  if(sort==="newest") items.sort((a,b)=>new Date(b.date)-new Date(a.date));
  if(sort==="oldest") items.sort((a,b)=>new Date(a.date)-new Date(b.date));
  if(sort==="name") items.sort((a,b)=>a.name.localeCompare(b.name));
  document.getElementById("resultCount").textContent=`${items.length} item${items.length===1?"":"s"}`;
  document.getElementById("browseItems").innerHTML=items.length?items.map(itemCard).join(""):`<div class="empty-state"><i class="fa-regular fa-folder-open"></i><h3>No matching items</h3><p>Try changing your search or filters.</p></div>`;
}

/* ---------------------------------------------------------------------
   Report lost / found
   --------------------------------------------------------------------- */
function renderReportPage(status){
  const found=status==="found",
        heading=found?"Report a found item":"Report a lost item",
        locationWord=found?"found":"lost";
  document.getElementById("app").innerHTML=renderShell(found?"report-found":"report-lost")+`<main><section class="page-hero"><div class="container"><span class="section-kicker">REPORT AN ITEM</span><h1>${heading}</h1><p>Share enough detail for another student to identify the item.</p></div></section><section class="section"><div class="container narrow"><form id="reportForm" class="form-card" novalidate><div id="formMessage" class="form-message" hidden></div><div class="form-grid">
  <label>Item name *<input id="itemName" required maxlength="80" placeholder="e.g. Black wallet"></label><label>Category *<select id="category" required><option value="">Select category</option><option>Electronics</option><option>Documents</option><option>Keys</option><option>Wallet & Money</option><option>Bag</option><option>Books & Stationery</option><option>Clothing</option><option>Accessories</option><option>Other</option></select></label>
  <label class="full-field">Description *<textarea id="description" required maxlength="500" placeholder="Describe colour, brand, identifying marks, etc."></textarea></label>
  <label>Location ${locationWord} *<input id="location" required maxlength="100" placeholder="e.g. Library"></label><label>Date ${locationWord} *<input id="itemDate" type="date" required></label>
  <label>Contact name *<input id="contactName" required maxlength="80" placeholder="Your name"></label><label>Contact number / email *<input id="contact" required maxlength="120" placeholder="Phone or email"></label>
  <label class="full-field">Item image <input id="imageInput" type="file" accept="image/*"><small class="help-text">Optional. Image is resized and stored in browser localStorage.</small><div id="imagePreview" class="image-preview"><i class="fa-regular fa-image"></i><span>Image preview will appear here</span></div></label></div>
  <div class="form-actions"><a href="#browse" class="btn btn-outline">Cancel</a><button class="btn btn-primary" type="submit"><i class="fa-solid fa-paper-plane"></i> Submit Report</button></div></form></div></section></main>${renderFooter()}`;
  document.getElementById("itemDate").value=new Date().toISOString().slice(0,10);
  const input=document.getElementById("imageInput"),preview=document.getElementById("imagePreview");
  input.addEventListener("change",()=>{
    const file=input.files[0]; if(!file)return;
    if(!file.type.startsWith("image/")){input.value="";showMessage("Please select an image file.","error");return;}
    const reader=new FileReader();
    reader.onload=()=>{preview.innerHTML=`<img src="${reader.result}" alt="Selected image">`;preview.dataset.image=reader.result};
    reader.readAsDataURL(file);
  });
  document.getElementById("reportForm").addEventListener("submit",e=>{
    e.preventDefault();
    if(!e.target.checkValidity()){e.target.reportValidity();return;}
    const item={id:`item-${Date.now()}`,name:val("itemName"),category:val("category"),description:val("description"),location:val("location"),date:val("itemDate"),contactName:val("contactName"),contact:val("contact"),status,resolved:false,image:preview.dataset.image||"",createdAt:new Date().toISOString()};
    addItem(item);
    showMessage("Report saved successfully. Opening item details...","success");
    setTimeout(()=>go("#item?id="+encodeURIComponent(item.id)),700);
  });
}

/* ---------------------------------------------------------------------
   Item detail
   --------------------------------------------------------------------- */
function renderItemPage(id){
  const item=id?getItemById(id):null;
  document.getElementById("app").innerHTML=renderShell("");
  if(!item){
    document.getElementById("app").innerHTML+=`<main><section class="section"><div class="container"><div class="empty-state"><i class="fa-regular fa-circle-xmark"></i><h2>Item not found</h2><p>The listing may have been deleted.</p><br><a class="btn btn-primary" href="#browse">Back to Browse</a></div></div></section></main>${renderFooter()}`;
    return;
  }
  const image=item.image?`<img src="${item.image}" alt="${escapeHtml(item.name)}">`:`<div class="placeholder"><i class="fa-regular fa-image"></i></div>`;
  const resolvedNote=item.resolved?`<div class="resolved-note"><i class="fa-solid fa-circle-check"></i> This item has been marked resolved by an admin.</div>`:"";
  document.getElementById("app").innerHTML+=`<main><section class="section"><div class="container"><a class="text-link" href="#browse">← Back to items</a><div class="detail-card" style="margin-top:18px"><div class="detail-image">${image}</div><div class="detail-info"><span class="badge ${item.status}" style="position:static;display:inline-block">${item.status}</span><h1>${escapeHtml(item.name)}</h1>${resolvedNote}<p>${escapeHtml(item.description)}</p><div class="detail-list"><div><small>Category</small><strong>${escapeHtml(item.category)}</strong></div><div><small>Location</small><strong>${escapeHtml(item.location)}</strong></div><div><small>Date</small><strong>${formatDate(item.date)}</strong></div><div><small>Posted by</small><strong>${escapeHtml(item.contactName)}</strong></div></div><div class="form-card" style="padding:18px"><strong>Contact information</strong><p style="margin-top:6px">${escapeHtml(item.contact)}</p></div><div class="form-actions"><a href="#browse" class="btn btn-primary">Browse more</a></div></div></div></div></section></main>${renderFooter()}`;
}

/* ---------------------------------------------------------------------
   About
   --------------------------------------------------------------------- */
function renderAboutPage(){
  document.getElementById("app").innerHTML=renderShell("about")+`<main><section class="page-hero"><div class="container"><span class="section-kicker">ABOUT FINDIT</span><h1>A simple portal for a common campus problem.</h1><p>FindIt is a frontend-only college project that demonstrates HTML, CSS, JavaScript and browser storage.</p></div></section><section class="section"><div class="container about-grid"><article class="about-card"><i class="fa-solid fa-bullseye"></i><h2>What is FindIt?</h2><p>FindIt is a Lost & Found Portal for students. Anyone can report a lost or found item without creating an account, then browse and search local listings.</p></article><article class="about-card"><i class="fa-solid fa-lightbulb"></i><h2>Why was it created?</h2><p>The project focuses on a realistic college use case while keeping the architecture easy to understand during a viva.</p></article><article class="about-card"><i class="fa-solid fa-code"></i><h2>How it works</h2><p>HTML provides structure, CSS provides the interface, JavaScript handles interaction, and localStorage keeps reports inside the current browser.</p></article><article class="about-card"><i class="fa-solid fa-triangle-exclamation"></i><h2>Important limitation</h2><p>This is not a real multi-user online service. Data is stored locally in one browser and is not automatically shared with other devices.</p></article></div></section><section class="section section-soft"><div class="container"><div class="center-heading"><span class="section-kicker">PROCESS</span><h2>How students can use it</h2></div><div class="timeline"><div><b>1</b><h3>Report</h3><p>Submit the item details and optional photo.</p></div><div><b>2</b><h3>Browse</h3><p>Search or filter existing reports.</p></div><div><b>3</b><h3>Open details</h3><p>Check description, location and contact.</p></div><div><b>4</b><h3>Reconnect</h3><p>Contact the person who posted the report.</p></div></div></div></section></main>${renderFooter()}`;
}

/* ---------------------------------------------------------------------
   Admin — PIN gate + dashboard
   --------------------------------------------------------------------- */
function renderAdminPage(){
  if(!isAdminAuthed()){ renderAdminLogin(); }
  else{ renderAdminDashboard(); }
}
function renderAdminLogin(){
  document.getElementById("app").innerHTML=renderShell("")+`<main><section class="section"><div class="container narrow"><div class="admin-lock">
  <div class="admin-lock-icon"><i class="fa-solid fa-lock"></i></div>
  <h1>Admin Access</h1>
  <p>Enter the admin PIN to manage reported items.</p>
  <form id="pinForm" class="pin-form">
    <input id="pinInput" type="password" inputmode="numeric" autocomplete="off" placeholder="Enter PIN" maxlength="20">
    <button class="btn btn-primary" type="submit"><i class="fa-solid fa-unlock"></i> Unlock</button>
  </form>
  <p id="pinError" class="pin-error" hidden>Incorrect PIN. Try again.</p>
  <p class="admin-note"><i class="fa-solid fa-circle-info"></i> This is a frontend-only demo: the PIN check runs in your browser, not on a server, so treat it as a screen against casual clicks — not real security.</p>
  </div></div></section></main>${renderFooter()}`;
  const form=document.getElementById("pinForm"),input=document.getElementById("pinInput"),error=document.getElementById("pinError");
  input.focus();
  form.addEventListener("submit",e=>{
    e.preventDefault();
    if(adminLogin(input.value.trim())){ error.hidden=true; renderAdminDashboard(); }
    else{
      error.hidden=false;
      input.value="";
      input.focus();
      const lock=document.querySelector(".admin-lock");
      lock.classList.remove("shake"); void lock.offsetWidth; lock.classList.add("shake");
    }
  });
}
function renderAdminDashboard(){
  const items=getItems();
  const total=items.length, lost=items.filter(i=>i.status==="lost").length, found=items.filter(i=>i.status==="found").length, resolved=items.filter(i=>i.resolved).length;
  document.getElementById("app").innerHTML=renderShell("")+`<main><section class="page-hero"><div class="container admin-header"><div><span class="section-kicker">ADMIN DASHBOARD</span><h1>Manage reported items</h1><p>Review, resolve or remove lost & found reports.</p></div><button id="adminLogoutBtn" class="btn btn-outline"><i class="fa-solid fa-right-from-bracket"></i> Log out</button></div></section>
  <section class="section"><div class="container">
  <div class="stats-grid admin-stats"><div class="stat"><i class="fa-solid fa-layer-group"></i><strong>${total}</strong><span>Total reports</span></div><div class="stat"><i class="fa-solid fa-circle-exclamation"></i><strong>${lost}</strong><span>Lost</span></div><div class="stat"><i class="fa-solid fa-hand-holding-heart"></i><strong>${found}</strong><span>Found</span></div><div class="stat"><i class="fa-solid fa-circle-check"></i><strong>${resolved}</strong><span>Resolved</span></div></div>
  <div class="filter-panel admin-filter"><div class="search-field full"><i class="fa-solid fa-magnifying-glass"></i><input id="adminSearch" type="search" placeholder="Search item, location or contact..."></div><select id="adminStatusFilter"><option value="all">All status</option><option value="lost">Lost</option><option value="found">Found</option></select><select id="adminResolvedFilter"><option value="all">All items</option><option value="active">Active only</option><option value="resolved">Resolved only</option></select></div>
  <div class="results-bar"><strong id="adminResultCount">0 items</strong><button id="resetDemoBtn" class="btn btn-small btn-outline"><i class="fa-solid fa-clock-rotate-left"></i> Reset demo data</button></div>
  <div id="adminTable" class="admin-table"></div>
  </div></section></main>${renderFooter()}`;

  document.getElementById("adminLogoutBtn").addEventListener("click",adminLogout);
  document.getElementById("resetDemoBtn").addEventListener("click",()=>{
    if(confirm("This replaces ALL current items with the original demo items. Continue?")){
      resetDemoData(); toast("Demo data reset."); renderAdminDashboard();
    }
  });
  ["adminSearch","adminStatusFilter","adminResolvedFilter"].forEach(id=>document.getElementById(id).addEventListener("input",renderAdminTable));
  renderAdminTable();
}
function renderAdminTable(){
  let items=getItems();
  const q=document.getElementById("adminSearch").value.trim().toLowerCase(),
        status=document.getElementById("adminStatusFilter").value,
        resolvedFilter=document.getElementById("adminResolvedFilter").value;
  if(q) items=items.filter(i=>[i.name,i.location,i.contactName,i.contact].some(v=>v.toLowerCase().includes(q)));
  if(status!=="all") items=items.filter(i=>i.status===status);
  if(resolvedFilter==="active") items=items.filter(i=>!i.resolved);
  if(resolvedFilter==="resolved") items=items.filter(i=>i.resolved);
  items.sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt));
  document.getElementById("adminResultCount").textContent=`${items.length} item${items.length===1?"":"s"}`;
  const wrap=document.getElementById("adminTable");
  if(!items.length){ wrap.innerHTML=`<div class="empty-state"><i class="fa-regular fa-folder-open"></i><h3>No matching items</h3></div>`; return; }
  wrap.innerHTML=items.map(item=>`
    <div class="admin-row${item.resolved?" is-resolved":""}">
      <div class="admin-row-main">
        <span class="badge ${item.status}" style="position:static;display:inline-block">${item.status}</span>
        ${item.resolved?'<span class="badge resolved" style="position:static;display:inline-block">Resolved</span>':""}
        <strong>${escapeHtml(item.name)}</strong>
        <span class="admin-row-meta">${escapeHtml(item.category)} · ${escapeHtml(item.location)} · ${formatDate(item.date)}</span>
        <span class="admin-row-meta">${escapeHtml(item.contactName)} — ${escapeHtml(item.contact)}</span>
      </div>
      <div class="admin-row-actions">
        <a class="btn btn-small btn-outline" href="#item?id=${encodeURIComponent(item.id)}">View</a>
        <button class="btn btn-small ${item.resolved?"btn-outline":"btn-secondary"}" data-action="toggle" data-id="${item.id}">${item.resolved?"Mark active":"Mark resolved"}</button>
        <button class="btn btn-small btn-outline btn-danger" data-action="delete" data-id="${item.id}">Delete</button>
      </div>
    </div>`).join("");
  wrap.querySelectorAll("[data-action='toggle']").forEach(btn=>btn.addEventListener("click",()=>{
    const item=getItemById(btn.dataset.id);
    updateItem(btn.dataset.id,{resolved:!item.resolved});
    toast(item.resolved?"Marked as active.":"Marked as resolved.");
    renderAdminDashboard();
  }));
  wrap.querySelectorAll("[data-action='delete']").forEach(btn=>btn.addEventListener("click",()=>{
    if(confirm("Delete this item permanently?")){ deleteItem(btn.dataset.id); toast("Item deleted."); renderAdminDashboard(); }
  }));
}

/* ---------------------------------------------------------------------
   Boot
   --------------------------------------------------------------------- */
window.addEventListener("hashchange",route);
document.addEventListener("DOMContentLoaded",route);
