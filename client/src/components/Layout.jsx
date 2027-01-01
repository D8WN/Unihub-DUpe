// Made with Claude (AI), based on wireframes by Dawn.
import React,{useEffect,useState}from"react";
import{NavLink,Outlet,useLocation,useNavigate}from"react-router-dom";
import{AuthContext}from"../context/AuthContext.jsx";
import api from"../api/axios.js";
import Icon from"./Icon.jsx";
// The menu, in groups, so the links are quicker to scan.
const menu=[
 ["",[["/","Dashboard","dashboard"]]],
 ["Study",[["/assignments","Assignments","assignments"],["/groups","Study Groups","groups"],["/resources","Resources","resources"]]],
 ["Community",[["/events","Events","calendar"],["/board","Discussion Board","board"]]],
 ["Account",[["/profile","Profile","profile"]]],
];
// The menu starts closed on the dashboard and open elsewhere, then remembers the last choice for each.
const wideScreen=()=>window.matchMedia("(min-width: 1100px)").matches;
const menuKey=home=>home?"unihub-menu-home":"unihub-menu-pages";
const savedMenu=home=>{if(!wideScreen())return false;const saved=localStorage.getItem(menuKey(home));return saved?saved==="open":!home};
export default function Layout(){
 const{user,logout}=React.useContext(AuthContext),nav=useNavigate(),location=useLocation();
 const[query,setQuery]=useState(""),[notices,setNotices]=useState([]),[showNotices,setShowNotices]=useState(false);
 const[dark,setDark]=useState(()=>localStorage.getItem("unihub-theme")==="dark");
 const isHome=location.pathname==="/",pageName=isHome?"home":location.pathname.split("/")[1];
 const[menuOpen,setMenuOpen]=useState(()=>savedMenu(isHome));
 const toggleMenu=()=>setMenuOpen(open=>{if(wideScreen())localStorage.setItem(menuKey(isHome),open?"closed":"open");return !open});
 useEffect(()=>{setMenuOpen(savedMenu(isHome))},[location.pathname,isHome]);
 useEffect(()=>{const close=event=>{if(event.key==="Escape"&&!wideScreen())setMenuOpen(false)};window.addEventListener("keydown",close);return()=>window.removeEventListener("keydown",close)},[]);
 const initials=(user?.name||"U").split(" ").map(p=>p[0]).slice(0,2).join("").toUpperCase(),firstName=user?.name?.split(" ")[0]||"Student";
 useEffect(()=>{document.documentElement.dataset.theme=dark?"dark":"light";localStorage.setItem("unihub-theme",dark?"dark":"light")},[dark]);
 useEffect(()=>{let alive=true;Promise.all([api.get("/assignments"),api.get("/events")]).then(([a,e])=>{if(!alive)return;const now=new Date();const tasks=a.data.filter(x=>x.status!=="done"&&x.dueDate).map(x=>({title:x.title,detail:"Assignment due "+new Date(x.dueDate).toLocaleDateString(),date:new Date(x.dueDate),kind:"assignment"}));const events=e.data.filter(x=>new Date(x.date)>=now).slice(0,5).map(x=>({title:x.title,detail:"Event · "+new Date(x.date).toLocaleString(),date:new Date(x.date),kind:"event"}));setNotices([...tasks,...events].sort((x,y)=>x.date-y.date).slice(0,8))}).catch(()=>{});return()=>{alive=false}},[]);
 const search=e=>{e.preventDefault();nav("/groups?q="+encodeURIComponent(query.trim()))};
 return <div className={`layout page-${pageName}${menuOpen?" menu-open":""}`}>
  <aside className="sidebar" id="main-menu">
   <div className="menu-head"><button className="menu-button" aria-label="Close menu" aria-expanded={menuOpen} aria-controls="main-menu" onClick={toggleMenu}><Icon name="close" size={22}/></button><div className="brand"><div className="brand-mark"><Icon name="groups"/></div><h2>UniHub</h2></div></div>
   <nav aria-label="Main">{menu.map(([group,links])=><React.Fragment key={group||"home"}>
    {group&&<div className="nav-group">{group}</div>}
    {links.map(([to,label,icon])=><NavLink key={to} end={to==="/"} to={to} className={({isActive})=>"navlink"+(isActive?" active":"")}><span className="nav-icon"><Icon name={icon}/></span>{label}</NavLink>)}
   </React.Fragment>)}</nav>
   <button className="logout" onClick={()=>{logout();nav("/login")}}><Icon name="logout"/> Sign Out</button>
  </aside>
  {menuOpen&&<button className="menu-scrim" aria-label="Close menu" onClick={()=>setMenuOpen(false)}/>}
  <div className="app-main"><header className="topbar"><button className="menu-button" aria-label="Open menu" aria-expanded={menuOpen} aria-controls="main-menu" onClick={toggleMenu}><Icon name="menu" size={24}/></button><div className="brand"><div className="brand-mark"><Icon name="groups"/></div><h2>UniHub</h2></div><form className="global-search" onSubmit={search}><Icon name="search"/><input aria-label="Search UniHub" placeholder="Search groups and subjects..." value={query} onChange={e=>setQuery(e.target.value)}/></form><div className="top-actions"><div className="notice-wrap"><button className="icon-button" aria-label="Notifications" title="Notifications" onClick={()=>setShowNotices(v=>!v)}><Icon name="bell"/>{notices.length>0&&<i className="notification-dot"/>}</button>{showNotices&&<div className="notice-menu"><div className="panel-heading"><strong>Notifications</strong><button className="icon-button" aria-label="Close notifications" onClick={()=>setShowNotices(false)}><Icon name="close"/></button></div>{notices.length?notices.map((n,i)=><button className="notice-item" key={i} onClick={()=>{nav(n.kind==="assignment"?"/assignments":"/events");setShowNotices(false)}}><span className={"notice-symbol "+n.kind}><Icon name={n.kind==="assignment"?"assignments":"calendar"}/></span><span><strong>{n.title}</strong><small>{n.detail}</small></span></button>):<p className="muted">You're all caught up.</p>}</div>}</div><button className="icon-button theme-toggle" aria-label="Toggle dark mode" title={dark?"Switch to light mode":"Switch to dark mode"} onClick={()=>setDark(v=>!v)}><Icon name={dark?"sun":"moon"}/></button><button className="top-profile profile-trigger" onClick={()=>nav("/profile")}><div className="avatar">{initials}</div><span>{firstName}</span></button></div></header><main className="content"><Outlet/></main></div></div>;
}