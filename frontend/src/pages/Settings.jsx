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
    <div className="nh-page nh-settings">
<style>{`
  .nh-settings {
    --nh-bg: #f4f6f9;
    --nh-surface: #ffffff;
    --nh-border: #dce3eb;
    --nh-line: #e8edf3;
    --nh-text: #182536;
    --nh-muted: #526176;
    --nh-blue: #356cae;
    width: 100%;
    min-width: 0;
    color: var(--nh-text);
    font-family: Inter, "Segoe UI", Arial, sans-serif;
    font-size: 16px;
    line-height: 1.5;
  }
  .nh-settings *, .nh-settings *::before, .nh-settings *::after { box-sizing: border-box; }
  .nh-settings .grid { gap: 16px; }
  .nh-settings .section-gap { margin-top: 18px; }
  .nh-settings .card {
    min-width: 0;
    padding: 19px;
    background: var(--nh-surface);
    border: 1px solid var(--nh-border);
    border-radius: 8px;
    box-shadow: 0 1px 2px rgb(16 24 40 / 4%);
  }
  .nh-settings .card-title, .nh-settings .card h2, .nh-settings .card h3 {
    color: #1d2939;
    font-size: 19px;
    line-height: 1.4;
    font-weight: 720;
    letter-spacing: -.2px;
  }
  .nh-settings .page-head, .nh-settings .pagehead {
    margin-bottom: 20px;
  }
  .nh-settings .page-head h1, .nh-settings .pagehead h1,
  .nh-settings .page-title {
    color: #172335;
    font-size: 30px;
    line-height: 1.25;
    font-weight: 750;
    letter-spacing: -.55px;
  }
  .nh-settings .muted, .nh-settings .metric-label {
    color: var(--nh-muted);
    font-size: 15px;
    line-height: 1.5;
  }
  .nh-settings .metric {
    color: #172335;
    font-size: clamp(29px, 2.2vw, 36px);
    font-weight: 760;
    line-height: 1.2;
    letter-spacing: -.5px;
    font-variant-numeric: tabular-nums;
    overflow-wrap: anywhere;
  }
  .nh-settings .stat-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    min-width: 0;
    padding: 12px 0;
    border-bottom: 1px solid var(--nh-line);
    color: var(--nh-muted);
    font-size: 16px;
    line-height: 1.45;
  }
  .nh-settings .stat-row:last-child { border-bottom: 0; }
  .nh-settings .stat-row > span { min-width: 0; overflow-wrap: anywhere; }
  .nh-settings .stat-row strong {
    color: #1d2939;
    font-size: 16px;
    font-weight: 720;
    text-align: right;
    overflow-wrap: anywhere;
    font-variant-numeric: tabular-nums;
  }
  .nh-settings .btn {
    min-height: 40px;
    padding: 9px 14px;
    border-radius: 6px;
    font-size: 15px;
    font-weight: 650;
  }
  .nh-settings .btn.primary {
    background: #285f9e;
    border-color: #285f9e;
    color: #fff;
  }
  .nh-settings .notice {
    padding: 13px 15px;
    border-radius: 6px;
    font-size: 15px;
    line-height: 1.55;
  }
  .nh-settings .table-wrap { width: 100%; overflow-x: auto; }
  .nh-settings .table {
    width: 100%;
    border-collapse: separate;
    border-spacing: 0;
    font-size: 15px;
  }
  .nh-settings .table th {
    padding: 12px 13px;
    background: #f6f8fb;
    color: #344256;
    font-size: 14px;
    font-weight: 750;
    text-align: left;
    white-space: nowrap;
    border-bottom: 1px solid var(--nh-border);
  }
  .nh-settings .table td {
    padding: 13px;
    color: #344256;
    border-bottom: 1px solid var(--nh-line);
    vertical-align: middle;
  }
  .nh-settings .table tbody tr:hover td { background: #fafbfd; }
  .nh-settings .kpi-strip { gap: 12px; }
  .nh-settings .kpi {
    min-width: 0;
    padding: 15px;
    background: #f7f9fc;
    border: 1px solid var(--nh-border);
    border-radius: 7px;
  }
  .nh-settings .field label {
    display: block;
    margin-bottom: 7px;
    color: #344256;
    font-size: 15px;
    font-weight: 650;
  }
  .nh-settings input, .nh-settings select, .nh-settings textarea {
    max-width: 100%;
    min-height: 42px;
    padding: 10px 12px;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    background: #fff;
    color: #182536;
    font: inherit;
  }
  .nh-settings button:focus-visible, .nh-settings input:focus-visible,
  .nh-settings select:focus-visible, .nh-settings textarea:focus-visible {
    outline: 3px solid rgb(53 108 174 / 22%);
    outline-offset: 2px;
  }
  @media (max-width: 760px) {
    .nh-settings .card { padding: 15px; }
    .nh-settings .page-head h1, .nh-settings .pagehead h1,
    .nh-settings .page-title { font-size: 27px; }
    .nh-settings .grid { gap: 12px; }
    .nh-settings .stat-row { font-size: 15px; }
  }

  .nh-settings .settings-grid {
    display: grid;
    grid-template-columns: minmax(210px, .72fr) minmax(0, 1.8fr);
    align-items: start;
    gap: 17px;
  }
  .nh-settings .settings-nav { display: grid; gap: 5px; }
  .nh-settings .settings-nav button {
    width: 100%; min-height: 43px; padding: 10px 12px;
    border: 1px solid transparent; border-radius: 6px;
    background: transparent; color: #344256; text-align: left;
    font: inherit; font-size: 15px; font-weight: 600; cursor: pointer;
  }
  .nh-settings .settings-nav button:hover { background: #f6f8fb; }
  .nh-settings .settings-nav button.active {
    color: #244f83; background: #edf4fc; border-color: #d7e5f5;
  }
  .nh-settings .toggle-row {
    display: flex; align-items: center; justify-content: space-between;
    gap: 18px; padding: 15px 0; border-bottom: 1px solid var(--nh-line);
  }
  .nh-settings .toggle-row strong { font-size: 16px !important; color: #1d2939; }
  .nh-settings .toggle-row .muted { font-size: 14px !important; }
  .nh-settings .toggle { flex-shrink: 0; }
  @media (max-width: 700px) {
    .nh-settings .settings-grid { grid-template-columns: minmax(0, 1fr); }
  }

`}</style>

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
                <span>Frontend API</span>
                <Badge tone="blue">
                  http://localhost:5173/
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
                  Virtual Ad-Hoc Network simulation
                </Badge>
              </div>

              <div
                className="notice info"
                style={{marginTop:12}}
              >
               @ 2026 Network Heal. All rights reserved. 
              </div>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}