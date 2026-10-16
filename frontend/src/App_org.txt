import React,{useEffect,useState} from "react";
import {
  Navigate,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate
} from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  BrainCircuit,
  Clock3,
  LogOut,
  Network,
  Settings as SettingsIcon,
  ShieldCheck
} from "lucide-react";
import {
  auth,
  configured,
  onAuthStateChanged,
  signOut
} from "./services/firebase";
import {useManet} from "./context/ManetContext";

import Dashboard from "./pages/Dashboard";
import LiveNetwork from "./pages/LiveNetwork";
import AIPrediction from "./pages/AIPrediction";
import OperatorPanel from "./pages/OperatorPanel";
import RecoveryHistory from "./pages/RecoveryHistory";
import Analytics from "./pages/Analytics";
import Settings from "./pages/Settings";
import Login from "./pages/Login";

const nav=[
  ["/dashboard","Dashboard",Activity],
  ["/live-network","Live Network",Network],
  ["/ai-prediction","AI Prediction",BrainCircuit],
  ["/operator-panel","Operator Panel",AlertTriangle],
  ["/recovery-history","Recovery & Fault History",Clock3],
  ["/analytics","Network Analytics",BarChart3],
  ["/settings","Settings",SettingsIcon]
];

function Shell({user,onLogout}){
  const {
    running,
    incidents=[],
    nodes=[]
  }=useManet();
  const location=useLocation();
  const navigate=useNavigate();

  const title=
      nav.find(([path])=>path===location.pathname)?.[1]||
      "Dashboard";

  const activeIncidents=incidents.filter(
      incident=>{
        if(incident.status==="Recovered"){
          return false;
        }

        /*
         * Keep the navbar synchronized with the actual live-node state.
         * If an AI-owned incident is left in a stale WebSocket snapshot but
         * the node is already ACTIVE + HEALTHY + reintegrated, it is no longer
         * an active incident and must not keep the navbar at "1 active".
         *
         * Operator-owned incidents are intentionally not hidden here.
         */
        const aiOwned =
            incident?.aiCanHeal===true ||
            String(incident?.status??"").toLowerCase()==="ai recovery";

        if(!aiOwned){
          return true;
        }

        const nodeId=String(
            incident?.nodeId ??
            incident?.node?.nodeId ??
            incident?.node?.id ??
            ""
        ).trim();

        const node=nodes.find(
            item=>String(
                item?.nodeId ??
                item?.id ??
                ""
            ).trim()===nodeId
        );

        const aiRecoveryCompleted =
            node &&
            String(node?.status??"").toUpperCase()==="ACTIVE" &&
            String(node?.health??"").toUpperCase()==="HEALTHY" &&
            node?.isolated!==true;

        return !aiRecoveryCompleted;
      }
  );

  const operatorAlerts=activeIncidents.filter(
      incident=>incident.status==="Operator Action"
  );

  const logout=async()=>{
    try{
      if(configured&&auth){
        await signOut(auth);
      }
    }catch(error){
      console.error("Logout failed:",error);
    }finally{
      localStorage.removeItem("neuroheal_user");
      sessionStorage.removeItem("neuroheal_user");
      await onLogout();
      navigate("/login",{replace:true});
    }
  };

  return(
      <div className="app">
        <aside className="sidebar">
          <div className="brand">
            <div className="brand-mark">NH</div>

            <div className="brand-copy">
              <h1>Network Heal</h1>
              <span>Mesh Operations Console</span>
            </div>
          </div>

          <nav className="nav">
            {nav.map(([path,label,Icon])=>(
                <NavLink
                    key={path}
                    to={path}
                    className={({isActive})=>
                        `nav-item ${isActive?"active":""}`
                    }
                    style={{
                      textDecoration:"none",
                      color:"inherit"
                    }}
                >
                  <Icon
                      size={18}
                      strokeWidth={1.8}
                  />

                  <span className="nav-label">
                {label}
              </span>
                </NavLink>
            ))}
          </nav>

          <div className="sidebar-foot">
            <div className="security-pill">
              <ShieldCheck
                  size={15}
                  strokeWidth={1.8}
              />

              <span className="nav-label">
              Operator access secured
            </span>
            </div>
          </div>
        </aside>

        <main className="main">
          <header className="topbar">
            <div>
              <div className="top-title">
                {title}
              </div>

              <div className="top-sub">
                AI-Powered Self-Healing Mesh Network
              </div>
            </div>

            <div className="top-actions">
              <div className="status-chip">
              <span
                  className="status-dot"
                  style={{
                    background:running
                        ?"#18a35b"
                        :"#9aa6b5"
                  }}
              />

                {running
                    ?"Network Running"
                    :"Network Paused"}
              </div>

              <button
                  type="button"
                  className="alert-chip"
                  onClick={()=>{
                    if(operatorAlerts.length>0){
                      navigate("/operator-panel");
                    }else{
                      navigate("/operator-panel");
                    }
                  }}
                  title={
                    operatorAlerts.length>0
                        ?"Open operator alerts"
                        :"Open operator panel"
                  }
              >
                <AlertTriangle
                    size={15}
                    strokeWidth={1.8}
                />

                {activeIncidents.length} active
              </button>

              <div className="operator-chip">
                <div className="avatar">
                  OP
                </div>

                <span>
                {user?.email||"Operator"}
              </span>
              </div>

              <button
                  type="button"
                  className="logout-btn"
                  title="Logout"
                  aria-label="Logout"
                  onClick={logout}
              >
                <LogOut
                    size={18}
                    strokeWidth={1.8}
                />
              </button>
            </div>
          </header>

          <div className="content">
            <Routes>
              <Route
                  path="/dashboard"
                  element={<Dashboard/>}
              />

              <Route
                  path="/live-network"
                  element={<LiveNetwork/>}
              />

              <Route
                  path="/ai-prediction"
                  element={<AIPrediction/>}
              />

              <Route
                  path="/operator-panel"
                  element={<OperatorPanel/>}
              />

              <Route
                  path="/recovery-history"
                  element={<RecoveryHistory/>}
              />

              <Route
                  path="/analytics"
                  element={<Analytics/>}
              />

              <Route
                  path="/settings"
                  element={<Settings/>}
              />

              <Route
                  path="*"
                  element={
                    <Navigate
                        to="/dashboard"
                        replace
                    />
                  }
              />
            </Routes>
          </div>
        </main>
      </div>
  );
}

export default function App(){
  const [user,setUser]=useState(()=>{
    try{
      const stored=
          localStorage.getItem("neuroheal_user");

      return stored
          ?JSON.parse(stored)
          :null;
    }catch{
      return null;
    }
  });

  const [authLoading,setAuthLoading]=useState(
      configured&&!!auth
  );

  useEffect(()=>{
    if(!configured||!auth){
      setAuthLoading(false);
      return undefined;
    }

    const unsubscribe=onAuthStateChanged(
        auth,
        firebaseUser=>{
          if(firebaseUser){
            const userData={
              email:firebaseUser.email,
              uid:firebaseUser.uid
            };

            localStorage.setItem(
                "neuroheal_user",
                JSON.stringify(userData)
            );

            setUser(userData);
          }else{
            localStorage.removeItem(
                "neuroheal_user"
            );

            sessionStorage.removeItem(
                "neuroheal_user"
            );

            setUser(null);
          }

          setAuthLoading(false);
        }
    );

    return unsubscribe;
  },[]);

  const handleLogout=async()=>{
    localStorage.removeItem(
        "neuroheal_user"
    );

    sessionStorage.removeItem(
        "neuroheal_user"
    );

    setUser(null);
  };

  const handleLogin=authenticatedUser=>{
    if(!authenticatedUser)return;

    const userData={
      email:authenticatedUser.email,
      uid:authenticatedUser.uid
    };

    localStorage.setItem(
        "neuroheal_user",
        JSON.stringify(userData)
    );

    setUser(userData);
  };

  if(authLoading){
    return(
        <div
            style={{
              minHeight:"100vh",
              display:"flex",
              alignItems:"center",
              justifyContent:"center",
              background:"#f7f9fc",
              color:"#172b4d",
              fontSize:18,
              fontWeight:600
            }}
        >
         Please wait! Loading Network Heal...
        </div>
    );
  }

  if(!user){
    return(
        <Routes>
          <Route
              path="/login"
              element={
                <Login
                    onLogin={handleLogin}
                />
              }
          />

          <Route
              path="*"
              element={
                <Navigate
                    to="/login"
                    replace
                />
              }
          />
        </Routes>
    );
  }

  return(
      <Shell
          user={user}
          onLogout={handleLogout}
      />
  );
}