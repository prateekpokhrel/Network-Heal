import React,{useEffect,useState} from "react";
import {
  Bell,
  Database,
  LockKeyhole,
  Save,
  ServerCog,
  UserRound
} from "lucide-react";
import {
  auth,
  configured,
  onAuthStateChanged
} from "../services/firebase";
import {useManet} from "../context/ManetContext";
import {Badge,Card,PageHead} from "../components/UI";

export default function Settings(){
  const {settings,setSettings}=useManet();
  const [tab,setTab]=useState("Account");
  const [saved,setSaved]=useState(false);
  const [user,setUser]=useState(null);

  const tabs=[
    ["Account",UserRound],
    ["Authentication",LockKeyhole],
    ["Notifications",Bell],
    ["Application",ServerCog],
    ["Network",Database]
  ];

  useEffect(()=>{
    if(!configured||!auth){
      setUser(null);
      return undefined;
    }

    const unsubscribe=onAuthStateChanged(
      auth,
      firebaseUser=>{
        setUser(firebaseUser||null);
      }
    );

    return unsubscribe;
  },[]);

  const saveSettings=()=>{
    localStorage.setItem(
      "neuroheal_settings",
      JSON.stringify(settings)
    );

    setSaved(true);

    setTimeout(()=>{
      setSaved(false);
    },1800);
  };

  const updateSetting=(key,value)=>{
    setSettings(current=>({
      ...current,
      [key]:value
    }));
  };

  return(
    <>
      <PageHead
        title="Settings"
        description="Operator account, authentication, notification and network application settings."
        actions={
          <button
            className="btn primary"
            onClick={saveSettings}
          >
            <Save size={15}/>
            Save settings
          </button>
        }
      />

      {saved&&(
        <div
          className="notice success"
          style={{marginBottom:14}}
        >
          Settings saved for the current console session.
        </div>
      )}

      <div className="settings-grid">
        <Card title="Settings sections">
          <div className="settings-nav">
            {tabs.map(([name,Icon])=>(
              <button
                key={name}
                className={tab===name?"active":""}
                onClick={()=>setTab(name)}
                type="button"
              >
                <Icon
                  size={15}
                  style={{
                    verticalAlign:"-3px",
                    marginRight:9
                  }}
                />
                {name}
              </button>
            ))}
          </div>
        </Card>

        <Card title={`${tab} settings`}>
          {tab==="Account"&&(
            <>
              <div className="stat-row">
                <span>Operator email</span>
                <strong>
                  {user?.email||"Not authenticated"}
                </strong>
              </div>

              <div className="stat-row">
                <span>Role</span>
                <Badge tone="blue">
                  Operator
                </Badge>
              </div>

              <div className="stat-row">
                <span>Access level</span>
                <strong>
                  Network Operations
                </strong>
              </div>

              <div className="stat-row">
                <span>Authentication session</span>
                <Badge
                  tone={
                    user
                      ?"green"
                      :"orange"
                  }
                >
                  {user
                    ?"Authenticated"
                    :"Not authenticated"}
                </Badge>
              </div>

              {user?.uid&&(
                <div className="stat-row">
                  <span>Firebase user ID</span>
                  <strong
                    style={{
                      fontSize:11,
                      wordBreak:"break-all"
                    }}
                  >
                    {user.uid}
                  </strong>
                </div>
              )}

              {!user&&(
                <div
                  className="notice warn"
                  style={{marginTop:12}}
                >
                  No authenticated Firebase operator
                  session is currently available.
                </div>
              )}
            </>
          )}

          {tab==="Authentication"&&(
            <>
              <div className="stat-row">
                <span>Firebase Authentication</span>

                <Badge
                  tone={
                    configured&&auth
                      ?"green"
                      :"orange"
                  }
                >
                  {configured&&auth
                    ?"Connected"
                    :"Configuration required"}
                </Badge>
              </div>

              <div className="stat-row">
                <span>Authentication provider</span>
                <strong>
                  Firebase Email / Password
                </strong>
              </div>

              <div className="stat-row">
                <span>Current session</span>

                <Badge
                  tone={
                    user
                      ?"green"
                      :"orange"
                  }
                >
                  {user
                    ?"Active"
                    :"Not signed in"}
                </Badge>
              </div>

              <div className="stat-row">
                <span>Environment configuration</span>

                <Badge
                  tone={
                    configured
                      ?"green"
                      :"orange"
                  }
                >
                  {configured
                    ?"Configured"
                    :"Missing"}
                </Badge>
              </div>

              <div
                className="notice info"
                style={{marginTop:12}}
              >
                Firebase credentials are loaded from
                VITE_FIREBASE_* environment variables.
                Authentication credentials are not stored
                in JSX or frontend source files.
              </div>

              {!configured&&(
                <div
                  className="notice danger"
                  style={{marginTop:10}}
                >
                  Firebase is not configured. Add the
                  required VITE_FIREBASE_* variables to
                  the frontend .env file and restart Vite.
                </div>
              )}
            </>
          )}

          {tab==="Notifications"&&(
            <>
              <div className="toggle-row">
                <div>
                  <strong style={{fontSize:13}}>
                    Operator alerts
                  </strong>

                  <div
                    className="muted"
                    style={{
                      fontSize:11,
                      marginTop:3
                    }}
                  >
                    Show repair-required incidents.
                  </div>
                </div>

                <button
                  type="button"
                  className={`toggle ${
                    settings.alerts?"on":""
                  }`}
                  onClick={()=>
                    updateSetting(
                      "alerts",
                      !settings.alerts
                    )
                  }
                  aria-label="Toggle operator alerts"
                >
                  <span/>
                </button>
              </div>

              <div className="toggle-row">
                <div>
                  <strong style={{fontSize:13}}>
                    Alert sound
                  </strong>

                  <div
                    className="muted"
                    style={{
                      fontSize:11,
                      marginTop:3
                    }}
                  >
                    Enable an audible notification
                    channel.
                  </div>
                </div>

                <button
                  type="button"
                  className={`toggle ${
                    settings.sound?"on":""
                  }`}
                  onClick={()=>
                    updateSetting(
                      "sound",
                      !settings.sound
                    )
                  }
                  aria-label="Toggle alert sound"
                >
                  <span/>
                </button>
              </div>
            </>
          )}

          {tab==="Application"&&(
            <>
              <div className="toggle-row">
                <div>
                  <strong style={{fontSize:13}}>
                    Auto refresh telemetry
                  </strong>

                  <div
                    className="muted"
                    style={{
                      fontSize:11,
                      marginTop:3
                    }}
                  >
                    Keep live values updating while
                    simulation runs.
                  </div>
                </div>

                <button
                  type="button"
                  className={`toggle ${
                    settings.autoRefresh?"on":""
                  }`}
                  onClick={()=>
                    updateSetting(
                      "autoRefresh",
                      !settings.autoRefresh
                    )
                  }
                  aria-label="Toggle auto refresh"
                >
                  <span/>
                </button>
              </div>

              <div
                className="field"
                style={{marginTop:16}}
              >
                <label>
                  Simulation update speed
                </label>

                <select
                  value={
                    settings.simulationSpeed
                  }
                  onChange={event=>
                    updateSetting(
                      "simulationSpeed",
                      event.target.value
                    )
                  }
                >
                  <option>Slow</option>
                  <option>Normal</option>
                  <option>Fast</option>
                </select>
              </div>
            </>
          )}

          {tab==="Network"&&(
            <>
              <div className="stat-row">
                <span>Frontend mode</span>
                <Badge tone="blue">
                  Phase 1
                </Badge>
              </div>

              <div className="stat-row">
                <span>Backend API</span>
                <strong>
                  http://localhost:8080/api
                </strong>
              </div>

              <div className="stat-row">
                <span>Database</span>
                <strong>
                  PostgreSQL
                </strong>
              </div>

              <div className="stat-row">
                <span>AI service</span>
                <strong>
                  Python AI Service
                </strong>
              </div>

              <div className="stat-row">
                <span>Current data source</span>
                <Badge tone="orange">
                  Local simulation
                </Badge>
              </div>

              <div
                className="notice info"
                style={{marginTop:12}}
              >
                Phase 1 runs the virtual mesh network
                locally in the frontend. Phase 2 will
                connect the console to the Spring Boot
                backend and PostgreSQL database. Phase 3
                will connect the AI prediction and recovery
                services.
              </div>
            </>
          )}
        </Card>
      </div>
    </>
  );
}