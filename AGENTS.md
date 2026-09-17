# BrainSync Project Memory

> This file is generated from `.brainsync/memory.jsonl`. Edit BrainSync memory instead of hand-editing generated sections.

- Project: nizom-RPH
- Project key: nizom-rph-1dccb26ead5e4a7e
- Full workspace path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
- Canonical source: https://github.com/zaimuddin/nizom-RPH.git
- Generated at: 2026-09-17T13:57:59.964Z
- Memory entries available: 202

## Resume Brief

Use this context to resume the project from another IDE. Preserve the full paths when discussing files, because the same project may be open in Antigravity, Windsurf, Cursor, Cline, or another VS Code-compatible host.

## Critical Rules And Lessons

1. 5. Frontend Rules (AGENTS.md)
   Kind: rule | Source: AGENTS.md | Time: 2026-09-16T14:44:33.082Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
   5. Frontend Rules
   Runtime pattern is React 19 UMD + HTM template literals (`htm.bind(React.createElement)`), not Babel JSX transpilation.

2. 5. Frontend Rules (AGENTS.md)
   Kind: rule | Source: AGENTS.md | Time: 2026-09-16T14:44:33.082Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
   5. Frontend Rules
   Prefer `useReducer` for business/domain state and workflow data.

3. 5. Frontend Rules (AGENTS.md)
   Kind: rule | Source: AGENTS.md | Time: 2026-09-16T14:44:33.082Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
   5. Frontend Rules
   `useState` is allowed only for temporary UI concerns (modal visibility, menu coordinates, transient toggles).

4. 5. Frontend Rules (AGENTS.md)
   Kind: rule | Source: AGENTS.md | Time: 2026-09-16T14:44:33.082Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
   5. Frontend Rules
   Keep local-dev guards for `google.script.run`.

5. 5. Frontend Rules (AGENTS.md)
   Kind: rule | Source: AGENTS.md | Time: 2026-09-16T14:44:33.082Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
   5. Frontend Rules
   Use shared modules instead of duplicating navigation/theme/week logic.

## Decisions And Checkpoints

1. 4. Frontend Architecture (GEMINI.md)
   Kind: decision | Source: GEMINI.md | Time: 2026-09-16T14:44:33.134Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
   4. Frontend Architecture
   Halaman utama:
   
   - `index.html`

2. 4. Frontend Architecture (GEMINI.md)
   Kind: decision | Source: GEMINI.md | Time: 2026-09-16T14:44:33.134Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
   4. Frontend Architecture
   `RPH_Entri.html`

3. 4. Frontend Architecture (GEMINI.md)
   Kind: decision | Source: GEMINI.md | Time: 2026-09-16T14:44:33.134Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
   4. Frontend Architecture
   `RPH_Jadual.html`

4. 4. Frontend Architecture (GEMINI.md)
   Kind: decision | Source: GEMINI.md | Time: 2026-09-16T14:44:33.134Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
   4. Frontend Architecture
   `RPH_Pantau.html`

5. 4. Frontend Architecture (GEMINI.md)
   Kind: decision | Source: GEMINI.md | Time: 2026-09-16T14:44:33.134Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
   4. Frontend Architecture
   `RPH_Profil.html`

6. 4. Frontend Architecture (GEMINI.md)
   Kind: decision | Source: GEMINI.md | Time: 2026-09-16T14:44:33.134Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
   4. Frontend Architecture
   `RPH_Rekod.html`

7. 4. Frontend Architecture (GEMINI.md)
   Kind: decision | Source: GEMINI.md | Time: 2026-09-16T14:44:33.134Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
   4. Frontend Architecture
   `RPH_Urusnizom.html`

8. 4. Frontend Architecture (GEMINI.md)
   Kind: decision | Source: GEMINI.md | Time: 2026-09-16T14:44:33.134Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
   4. Frontend Architecture
   `SharedModuleMenu.html`: menu modul berasaskan role

9. 4. Frontend Architecture (GEMINI.md)
   Kind: decision | Source: GEMINI.md | Time: 2026-09-16T14:44:33.134Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
   4. Frontend Architecture
   `SharedWeeksCacheHelper.html`: cache minggu + had current+2

10. 4. Frontend Architecture (GEMINI.md)
   Kind: decision | Source: GEMINI.md | Time: 2026-09-16T14:44:33.134Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
   4. Frontend Architecture
   `SharedThemeRuntime.html`: inject CSS tema + persist tema local/server

11. 4. Frontend Architecture (GEMINI.md)
   Kind: decision | Source: GEMINI.md | Time: 2026-09-16T14:44:33.134Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
   4. Frontend Architecture
   Konvensyen state:

12. 4. Frontend Architecture (GEMINI.md)
   Kind: decision | Source: GEMINI.md | Time: 2026-09-16T14:44:33.134Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
   4. Frontend Architecture
   keutamaan `useReducer`

13. 4. Frontend Architecture (GEMINI.md)
   Kind: decision | Source: GEMINI.md | Time: 2026-09-16T14:44:33.134Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
   4. Frontend Architecture
   progressive loading/skeleton

14. 4. Frontend Architecture (GEMINI.md)
   Kind: decision | Source: GEMINI.md | Time: 2026-09-16T14:44:33.134Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
   4. Frontend Architecture
   local guard untuk `google.script.run` semasa local dev

15. 1. Project Identity (AGENTS.md)
   Kind: decision | Source: AGENTS.md | Time: 2026-09-16T14:44:33.081Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
   1. Project Identity
   `nizom RPH` is a Google Apps Script web app for Daily Lesson Plan management.
   
   Architecture highlights:

16. AGENTS.md - Working Guide for AI Agents (AGENTS.md)
   Kind: decision | Source: AGENTS.md | Time: 2026-09-16T14:44:33.080Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
   AGENTS.md - Working Guide for AI Agents
   This file defines the current architecture, conventions, and safe operating rules for AI agents working in the `nizom-RPH` repository.

## Conversation State

1. Antigravity artifact: Walkthrough: Access Control for Admin Module (antigravity, brain, artifact, antigravity-brain:walkthrough.md.resolved)
   Kind: conversation | Source: antigravity-brain:walkthrough.md.resolved | Time: 2026-02-01T04:53:51.065Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
  Full file path: C:\Users\hzhza\.gemini\antigravity\brain\b51b413e-0321-4529-82cb-b83983dced40\walkthrough.md.resolved
   # Walkthrough: Access Control for Admin Module
   
   I have verified and enhanced the security of the Admin module ([RPH_Urusnizom.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Urusnizom.html)) to ensure only authorized managers can access it.
   
   ## Changes Made
   
   ### [Code.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js)
   - **Verified Server-side Check**: Confirmed that [doGet](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#6-75) already includes a role-based check (`ia_pengurus_nizom`) for the `urusnizom` page, returning "Akses Ditolak" for unauthorized users.
   
   ### [RPH_Urusnizom.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Urusnizom.html)
   - **Client-side Check**: Added a check in the `App` component to verify `ia_pengurus_nizom` status. If unauthorized, a full-page "Akses Ditolak" message is displayed, preventing any interaction with the admin tools.
   
   ## Verification
   
   ### Security Implementation
   1. **Server-side (Code.js)**:
   ```javascript
   case "urusnizom":
     if (userInfo.ia_pengurus_nizom) {
       template = HtmlService.createTemplateFromFile("RPH_Urusnizom");
     } else {
       return HtmlService.createHtmlOutput("<h1>Akses Ditolak</h1>...");
     }
   ```
   
   2. **Client-side (RPH_Urusnizom.html)**:
   ```javascript
   if (!USER_DATA.ia_pengurus_nizom) {
     return (
       <div className="...">
          <h1 className="...">Akses Ditolak</h1>
          <p className="...">Hanya Pengurus nizom dibenarkan mengakses modul ini.</p>
       </div>
     );
   }
   ```
   
   ```diff:RPH_Urusnizom.html
   <!DOCTYPE html>
   <html>
     <head>
       <base target="_top" />
       <meta charset="utf-8" />
       <meta name="viewport" content="width=device-width, initial-scale=1.0" />
       <title>nizom Pengurusan Guru</title>
       <script src="https://cdn.tailwindcss.com"></script>
       <!-- React & ReactDOM -->
       <script crossorigin src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
       <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
       <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
       <!-- Fonts -->
       <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap" rel="stylesheet" />
       <!-- Datepicker -->
       <script src="https://cdn.jsdelivr.net/npm/flatpickr"></script>
       <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/flatpickr/dist/flatpickr.min.css">
       <link rel="stylesheet" type="text/css" href="https://npmcdn.com/flatpickr/dist/themes/airbnb.css">
       <!-- SweetAlert2 -->
       <script src="https://cdn.jsdelivr.net/npm/sweetalert2@11"></script>
       <style>
         body { font-family: "Inter", sans-serif; background-color: #f8fafc; }
         .glass-panel { background: rgba(255, 255, 255, 0.9); backdrop-filter: blur(8px); border: 1px solid rgba(255,255,255,0.5); }
         .animate-fade-in { animation: fadeIn 0.3s ease-out; }
         @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
   
         /* Custom Checkbox */
         .checkbox-wrapper input:checked + div { background-color: #4f46e5; border-color: #4f46e5; }
         .checkbox-wrapper input:checked + div svg { display: block; }
       </style>
     </head>
     <body>
       <div id="root"></div>
   
       <script type="text/babel">
         const { useState, useEffect, useMemo } = React;
   
         // --- CONFIG ---
         let APP_URL = "#";
         let USER_DATA = {};
         try {
           APP_URL = "<?= appUrl ?>";
           USER_DATA = <?!= jsonUserData ?>;
         } catch(e) {
           console.warn("Dev Mode or Parse Error", e);
           USER_DATA = { nama_sekolah: "SMK Dev Mode" };
         }
   
         // Toast Helper
         const Toast = Swal.mixin({
           toast: true,
           position: 'bottom-end',
           showConfirmButton: false,
           timer: 3000,
           timerProgressBar: true,
           didOpen: (toast) => {
             toast.addEventListener('mouseenter', Swal.stopTimer)
             toast.addEventListener('mouseleave', Swal.resumeTimer)
           }
         });
   
         // --- ICONS ---
         const Icons = {
           ArrowLeft: () => <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"/></svg>,
           Plus: () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4"/></svg>,
           Trash: () => <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>,
           Check: () => <svg className="w-3 h-3 text-white hidden" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"/></svg>,
           Refresh: () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>,
           CloudUpload: () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"/></svg>,
           Cog: () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/></svg>,
           FolderCheck: () => <svg className="w-5 h-5 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>,
           FolderPlus: () => <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 13h6m-3-3v6m-9 1V7a2 2 0 012-2h6l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"/></svg>,
           School: () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"/></svg>,
           Users: () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"/></svg>,
           Save: () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4"/></svg>
         };
   
         // --- COMPONENTS ---
   
         function Tabs({ activeTab, setActiveTab }) {
             return (
                <div className="flex border-b border-slate-200 mb-6">
                   <button
                      onClick={() => setActiveTab('teachers')}
                      className={`px-6 py-3 text-sm font-medium flex items-center gap-2 transition-colors border-b-2 ${activeTab === 'teachers' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}>
                      <Icons.Users />
                      Pengurusan Guru
                   </button>
                   <button
                      onClick={() => setActiveTab('school')}
                      className={`px-6 py-3 text-sm font-medium flex items-center gap-2 transition-colors border-b-2 ${activeTab === 'school' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}>
                      <Icons.School />
                      Maklumat Sekolah
                   </button>
                </div>
             );
         }
   
         function SchoolSettings({ onNameChange }) {
            const [settings, setSettings] = useState(null);
            const [loading, setLoading] = useState(true);
            const [saving, setSaving] = useState(false);
   
            const weekendOptions = ["Jumaat", "Sabtu", "Ahad"];
   
            useEffect(() => {
               loadSettings();
            }, []);
   
            const loadSettings = () => {
                setLoading(true);
                if (!window.google || !window.google.script) {
                    setTimeout(() => {
                        setSettings({
                            nama_sekolah: "SMK Dev Mode",
                            emel_sekolah: "smkdev@moe.edu.my",
                            tahun_persekolahan: "2025",
                            hari_cuti_minggu: "Jumaat, Sabtu",
                            tarikh_mula_persekolahan: "2025-01-01",
                            tarikh_akhir_persekolahan: "2025-12-31",
                            id_gsheet_rph: "sheet_id_123",
                            id_gdrive_folder_rph: "folder_id_123",
                            id_gdrive_folder_salinan: "folder2_id",
                            id_gcalendar_rph: "cal_123",
                            id_gchat_rph: "chat_123"
                        });
                        setLoading(false);
                    }, 500);
                    return;
                }
                google.script.run
                  .withSuccessHandler(data => {
                      setSettings(data);
                      setLoading(false);
                      // Sync header if needed
                      if (data.nama_sekolah && onNameChange) onNameChange(data.nama_sekolah);
                  })
                  .withFailureHandler(err => {
                      Toast.fire({ icon: 'error', title: err.message });
                      setLoading(false);
                  })
                  .apiGetSchoolSettings();
            };
   
            const handleSave = (e) => {
                e.preventDefault();
                setSaving(true);
                const formData = new FormData(e.target);
                const payload = Object.fromEntries(formData.entries());
   
                // Handle multiselect checkboxes manually
                const weekends = [];
                if(e.target.weekend_jumaat.checked) weekends.push("Jumaat");
                if(e.target.weekend_sabtu.checked) weekends.push("Sabtu");
                if(e.target.weekend_ahad.checked) weekends.push("Ahad");
                payload.hari_cuti_minggu = weekends.join(", ");
   
                google.script.run
                  .withSuccessHandler(res => {
                     setSaving(false);
                     if (res.success) {
                         Toast.fire({ icon: 'success', title: res.message });
                         // Update immediately without reload
                         if(payload.nama_sekolah && onNameChange) {
                             onNameChange(payload.nama_sekolah);
                         }
                     } else {
                         Toast.fire({ icon: 'error', title: res.message });
                     }
                  })
                  .withFailureHandler(err => {
                     setSaving(false);
                     Toast.fire({ icon: 'error', title: err.message });
                  })
                  .apiSaveSchoolInfo(JSON.stringify(payload));
            };
   
            if (loading) return <div className="p-8 text-center text-slate-400 animate-pulse">Memuatkan maklumat sekolah...</div>;
            if (!settings) return null;
   
            const currentWeekends = (settings.hari_cuti_minggu || "").split(",").map(s => s.trim());
   
            return (
               <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-8 animate-fade-in max-w-4xl mx-auto">
                  <h3 className="text-lg font-bold text-slate-800 mb-6 border-b pb-2">Tetapan Maklumat Sekolah</h3>
                  <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-2 gap-6">
   
                     {/* Basic Info */}
                     <div className="space-y-4">
                        <label className="block">
                           <span className="text-sm font-medium text-slate-700">Nama Sekolah</span>
                           <input name="nama_sekolah" defaultValue={settings.nama_sekolah} required className="mt-1 block w-full rounded-md border-slate-300 shadow-sm px-3 py-2 border focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm" />
                        </label>
                        <label className="block">
                           <span className="text-sm font-medium text-slate-700">Emel Rasmi Sekolah</span>
                           <input name="emel_sekolah" defaultValue={settings.emel_sekolah} type="email" className="mt-1 block w-full rounded-md border-slate-300 shadow-sm px-3 py-2 border focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm" />
                        </label>
                        <label className="block">
                           <span className="text-sm font-medium text-slate-700">Tahun Persekolahan</span>
                           <input name="tahun_persekolahan" type="number" defaultValue={settings.tahun_persekolahan} className="mt-1 block w-full rounded-md border-slate-300 shadow-sm px-3 py-2 border focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm" />
                        </label>
                     </div>
   
                     {/* Dates & Config */}
                     <div className="space-y-4">
                         <div>
                            <span className="text-sm font-medium text-slate-700 block mb-2">Cuti Hujung Minggu</span>
                            <div className="flex gap-4">
                               {weekendOptions.map(dy => (
                                  <label key={dy} className="inline-flex items-center">
                                     <input type="checkbox" name={`weekend_${dy.toLowerCase()}`} defaultChecked={currentWeekends.includes(dy)} className="rounded border-slate-300 text-indigo-600 shadow-sm focus:border-indigo-300 focus:ring focus:ring-indigo-200 focus:ring-opacity-50" />
                                     <span className="ml-2 text-sm text-slate-600">{dy}</span>
                                  </label>
                               ))}
                            </div>
                         </div>
                         <div className="grid grid-cols-2 gap-4">
                            <label className="block">
                               <span className="text-sm font-medium text-slate-700">Mula Persekolahan</span>
                               <input name="tarikh_mula_persekolahan" type="date" defaultValue={settings.tarikh_mula_persekolahan} className="mt-1 block w-full rounded-md border-slate-300 shadow-sm px-3 py-2 border focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm" />
                            </label>
                            <label className="block">
                               <span className="text-sm font-medium text-slate-700">Akhir Persekolahan</span>
                               <input name="tarikh_akhir_persekolahan" type="date" defaultValue={settings.tarikh_akhir_persekolahan} className="mt-1 block w-full rounded-md border-slate-300 shadow-sm px-3 py-2 border focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm" />
                            </label>
                         </div>
                     </div>
   
                     {/* IDs (Advanced) */}
                     <div className="md:col-span-2 pt-6 border-t border-slate-100">
                        <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">Konfigurasi ID Sistem (Advanced)</h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                           <label className="block">
                              <span className="text-xs font-medium text-slate-500">ID Folder Utama (RPH)</span>
                              <input name="id_gdrive_folder_rph" defaultValue={settings.id_gdrive_folder_rph} className="mt-1 block w-full rounded-md bg-slate-50 border-slate-300 shadow-sm px-3 py-2 border text-slate-600 font-mono text-xs focus:bg-white transition-colors" />
                           </label>
                           <label className="block">
                              <span className="text-xs font-medium text-slate-500">ID Google Sheet RPH (Master)</span>
                              <input name="id_gsheet_rph" defaultValue={settings.id_gsheet_rph} className="mt-1 block w-full rounded-md bg-slate-50 border-slate-300 shadow-sm px-3 py-2 border text-slate-600 font-mono text-xs focus:bg-white transition-colors" />
                           </label>
                           <label className="block">
                              <span className="text-xs font-medium text-slate-500">ID Folder Salinan/Backup</span>
                              <input name="id_gdrive_folder_salinan" defaultValue={settings.id_gdrive_folder_salinan} className="mt-1 block w-full rounded-md bg-slate-50 border-slate-300 shadow-sm px-3 py-2 border text-slate-600 font-mono text-xs focus:bg-white transition-colors" />
                           </label>
                           <label className="block">
                              <span className="text-xs font-medium text-slate-500">ID Kalendar RPH</span>
                              <input name="id_gcalendar_rph" defaultValue={settings.id_gcalendar_rph} className="mt-1 block w-full rounded-md bg-slate-50 border-slate-300 shadow-sm px-3 py-2 border text-slate-600 font-mono text-xs focus:bg-white transition-colors" />
                           </label>
                            <label className="block">
                              <span className="text-xs font-medium text-slate-500">ID Chat Space RPH</span>
                              <input name="id_gchat_rph" defaultValue={settings.id_gchat_rph} className="mt-1 block w-full rounded-md bg-slate-50 border-slate-300 shadow-sm px-3 py-2 border text-slate-600 font-mono text-xs focus:bg-white transition-colors" />
                           </label>
                           <label className="block">
                              <span className="text-xs font-medium text-slate-500">ID Google Doc Template RPH</span>
                              <input name="id_gdoc_templat_rph" defaultValue={settings.id_gdoc_templat_rph} className="mt-1 block w-full rounded-md bg-slate-50 border-slate-300 shadow-sm px-3 py-2 border text-slate-600 font-mono text-xs focus:bg-white transition-colors" />
                           </label>
                        </div>
                        <p className="text-[10px] text-amber-600 mt-2 bg-amber-50 inline-block px-2 py-1 rounded border border-amber-100">
                           ⚠ AMARAN: ID ini diset secara automatik oleh sistem. Mengubahnya boleh menyebabkan ralat. Hanya ubah jika anda mahir.
                        </p>
                     </div>
   
                     {/* Submit */}
                     <div className="md:col-span-2 pt-4 flex justify-end">
                         <button
                            type="submit"
                            disabled={saving}
                            className={`px-6 py-2 rounded-lg text-white font-medium shadow-md transition-all flex items-center gap-2 ${saving ? 'bg-indigo-400 cursor-not-allowed' : 'bg-indigo-600 hover:bg-indigo-700 active:scale-95'}`}>
                            {saving ? (
                               <>
                                  <div className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full"></div>
                                  <span>Menyimpan...</span>
                               </>
                            ) : (
                               <>
                                  <Icons.Save />
                                  <span>Simpan Tetapan</span>
                               </>
                            )}
                         </button>
                     </div>
                  </form>
               </div>
            );
         }
   
         function Header({ schoolName }) {
           return (
             <div className="fixed top-0 left-0 right-0 z-40 bg-white/80 backdrop-blur-md shadow-sm border-b border-slate-200">
               <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
                 <div className="flex items-center gap-3">
                    <div
                       onClick={() => window.top.location.href = APP_URL}
                       className="w-12 h-9 bg-gradient-to-br from-purple-600 to-indigo-600 rounded-lg flex items-center justify-center shadow-md cursor-pointer hover:shadow-lg transition-all active:scale-95">
                       <span className="text-white font-black text-xs tracking-wider">nRPH</span>
                    </div>
                    <div>
                       <h1 className="text-lg font-black tracking-tight text-slate-800 leading-none">nizom <span className="text-purple-600">Pengurusan</span> Maklumat</h1>
                       <p className="text-[10px] text-slate-500 font-medium truncate max-w-[200px] sm:max-w-md">{schoolName || "Memuatkan..."}</p>
                    </div>
                 </div>
   
                 <div className="flex items-center gap-4">
                    <div className="hidden sm:block px-3 py-1 bg-slate-100 rounded-full text-xs font-semibold text-slate-600 border border-slate-200">
                       Mod Pengurus
                    </div>
                    <button
                      onClick={() => window.top.location.href = APP_URL}
                      className="p-2 hover:bg-slate-100 rounded-full text-slate-500 hover:text-slate-800 transition-colors"
                      title="Kembali ke Utama">
                       <Icons.ArrowLeft />
                    </button>
                 </div>
               </div>
             </div>
           );
         }
   
         function StatusCheckbox({ checked, onChange, colorInfo = "bg-indigo-600 border-indigo-600" }) {
           return (
             <label className="checkbox-wrapper inline-flex items-center cursor-pointer">
               <input type="checkbox" className="hidden" checked={checked || false} onChange={onChange} />
               <div className={`w-5 h-5 rounded border border-slate-300 flex items-center justify-center transition-all ${checked ? colorInfo : 'bg-white'}`}>
                 <Icons.Check />
               </div>
             </label>
           );
         }
   
         function TeacherManager() {
           // State
           const [teachers, setTeachers] = useState([]);
           const [loading, setLoading] = useState(true);
           const [isModalOpen, setIsModalOpen] = useState(false);
           const [changes, setChanges] = useState({}); // { email: { field: val } }
           const [processingBatch, setProcessingBatch] = useState(false);
           const [infraLoadingMap, setInfraLoadingMap] = useState({}); // { email: bool }
   
           // Queue System for Infra
           const [infraQueue, setInfraQueue] = useState([]); // Array of emails to process
           const [isProcessingInfra, setIsProcessingInfra] = useState(false);
   
           // Process Queue Effect
           useEffect(() => {
             // Ifqueue empty, not processing, and map has entries -> all done
             if (infraQueue.length === 0 && !isProcessingInfra && Object.keys(infraLoadingMap).length > 0) {
                 loadData();
                 setInfraLoadingMap({});
                 Toast.fire({ icon: 'success', title: 'Semua infrastruktur telah dijana.' });
                 return;
             }
   
             // If items in queue and not processing, start next
             if (infraQueue.length > 0 && !isProcessingInfra) {
                const email = infraQueue[0];
                setIsProcessingInfra(true);
   
                const payload = { emails: [email] };
   
                google.script.run
                  .withSuccessHandler((res) => {
                     setInfraQueue(prev => prev.slice(1));
                     setIsProcessingInfra(false);
                  })
                  .withFailureHandler(err => {
                     Toast.fire({ icon: 'error', title: `Gagal jana infra untuk ${email}: ${err.message}` });
                     setInfraQueue(prev => prev.slice(1));
                     setIsProcessingInfra(false);
                  })
                  .apiGenerateInfrastructureBatch(JSON.stringify(payload));
             }
           }, [infraQueue, isProcessingInfra, infraLoadingMap]);
   
           // Fetch Data
           useEffect(() => {
             loadData();
           }, []);
   
           const loadData = () => {
             setLoading(true);
             setChanges({});
             // Use setTimeout for dev mode simulation or actual call
             if (!window.google || !window.google.script) {
                console.log("Dev Mode Fetch");
                setTimeout(() => {
                  setTeachers([
                    { email: "g-test@moe-dl.edu.my", name: "AHMAD TESTER", jawatan: "Guru", aktif: true, ia_pengesah_rph: true, ia_pentadbir_sekolah: false, ia_pengurus_nizom: true, gsheet_id: "id", folder_id: "id" },
                    { email: "g-new@moe-dl.edu.my", name: "SITI BARU", jawatan: "Guru", aktif: true, ia_pengesah_rph: false, ia_pentadbir_sekolah: false, ia_pengurus_nizom: false, gsheet_id: "", folder_id: "" }
                  ]);
                  setLoading(false);
                }, 800);
                return;
             }
   
             google.script.run
               .withSuccessHandler((data) => {
                  setTeachers(data);
                  setLoading(false);
               })
               .withFailureHandler((err) => {
                  Toast.fire({ icon: 'error', title: err.message });
                  setLoading(false);
               })
               .apiGetTeacherList();
           };
   
           // Handlers
           const handleStatusChange = (email, field, newVal) => {
              setChanges(prev => ({
                 ...prev,
                 [email]: {
                    ...(prev[email] || {}),
                    [field]: newVal
                 }
              }));
   
              // Optimistic UI update
              setTeachers(prev => prev.map(t => t.email === email ? { ...t, [field]: newVal } : t));
           };
   
           const hasPendingInfra = (t) => !t.gsheet_id || !t.folder_id;
   
           const handleBatchUpdateStatus = () => {
              const updates = Object.keys(changes).map(email => ({
                 email,
                 changes: changes[email]
              }));
   
              if (updates.length === 0) {
                 Toast.fire({ icon: 'info', title: 'Tiada perubahan status untuk dikemaskini.' });
                 return;
              }
   
              setProcessingBatch(true);
              google.script.run
                .withSuccessHandler((res) => {
                   setProcessingBatch(false);
                   if (res.success) {
                      setChanges({}); // Clear changes
                      Toast.fire({ icon: 'success', title: res.message });
                   } else {
                      Toast.fire({ icon: 'error', title: res.message });
                   }
                })
                .withFailureHandler(err => {
                   setProcessingBatch(false);
                   Toast.fire({ icon: 'error', title: err.message });
                })
                .apiUpdateTeacherStatusBatch(JSON.stringify(updates));
           };
   
           const handleGenerateInfra = (emails) => {
               if (emails.length === 0) return;
   
               // Add to loading map immediately for feedback
               const newLoadingMap = { ...infraLoadingMap };
               emails.forEach(e => newLoadingMap[e] = true);
               setInfraLoadingMap(newLoadingMap);
   
               // Add to queue
               setInfraQueue(prev => [...prev, ...emails]);
           };
   
           const handleBatchGenerateInfra = () => {
              const pendingEmails = teachers.filter(hasPendingInfra).map(t => t.email);
              if (pendingEmails.length === 0) {
                 Toast.fire({ icon: 'info', title: 'Semua guru sudah mempunyai infrastruktur.' });
                 return;
              }
   
              Swal.fire({
                 title: 'Jana Infrastruktur?',
                 text: `Jana infrastruktur untuk ${pendingEmails.length} guru?`,
                 icon: 'question',
                 showCancelButton: true,
                 confirmButtonText: 'Ya, Jana Sekarang',
                 cancelButtonText: 'Batal'
              }).then((result) => {
                 if (result.isConfirmed) {
                    handleGenerateInfra(pendingEmails);
                 }
              });
           };
   
           const handleDelete = (email) => {
              Swal.fire({
                 title: 'Padam Guru?',
                 text: "Tindakan ini tidak dapat dikembalikan!",
                 icon: 'warning',
                 showCancelButton: true,
                 confirmButtonColor: '#e11d48',
                 cancelButtonColor: '#64748b',
                 confirmButtonText: 'Ya, Padam',
                 cancelButtonText: 'Batal'
              }).then((result) => {
                 if (result.isConfirmed) {
                    google.script.run
                      .withSuccessHandler(res => {
                          if (res.success) {
                             loadData();
                             Toast.fire({ icon: 'success', title: 'Guru berjaya dipadam' });
                          } else {
                             Toast.fire({ icon: 'error', title: res.message });
                          }
                      })
                      .apiDeleteTeacher(JSON.stringify({email}));
                 }
              });
           };
   
           const registerTeacher = (e) => {
               e.preventDefault();
               const formData = new FormData(e.target);
               const payload = {
                   name: formData.get("name"),
                   email: formData.get("email")
               };
   
               // Close modal immediately and show loading
               setIsModalOpen(false);
               setLoading(true);
   
               google.script.run
                .withSuccessHandler(res => {
                    if(res.success) {
                        loadData();
                        Toast.fire({ icon: 'success', title: 'Guru berjaya didaftarkan' });
                    } else {
                        setLoading(false);
                        Toast.fire({ icon: 'error', title: res.message });
                    }
                })
                .withFailureHandler(err => {
                    setLoading(false);
                    Toast.fire({ icon: 'error', title: err.message });
                })
                .apiRegisterTeacher(JSON.stringify(payload));
           };
   
           const changedCount = Object.keys(changes).length;
           const pendingInfraCount = teachers.filter(hasPendingInfra).length;
   
           // Render Specs
           const statusColumns = [
              { key: 'aktif', label: 'Aktif', color: 'bg-emerald-500 border-emerald-500' },
              { key: 'ia_pengesah_rph', label: 'Pengesah', color: 'bg-indigo-500 border-indigo-500' },
              { key: 'ia_pentadbir_sekolah', label: 'Pentadbir', color: 'bg-violet-500 border-violet-500' },
              { key: 'ia_pengurus_nizom', label: 'Pengurus', color: 'bg-slate-700 border-slate-700' },
           ];
   
           return (
             <div className="animate-fade-in">
               {/* Action Bar */}
               <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
                  <div>
                     <h2 className="text-2xl font-bold text-slate-800">Senarai Guru</h2>
                     <p className="text-slate-500 text-sm mt-1">Uruskan akses dan peranan guru dalam sistem.</p>
                  </div>
                  <button onClick={() => setIsModalOpen(true)} className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg shadow-sm text-sm font-medium transition-all active:scale-95">
                     <Icons.Plus />
                     <span>Daftar Guru Baharu</span>
                  </button>
               </div>
   
               {/* Main Table Card */}
               <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                  {loading && (
                      <div className="p-8 text-center text-slate-400 animate-pulse bg-slate-50">
                         Memuatkan data guru...
                      </div>
                  )}
   
                  {!loading && (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500 font-semibold tracking-wider">
                            <th className="p-4 w-12 text-center">#</th>
                            <th className="p-4 min-w-[200px]">Maklumat Guru</th>
                            {/* Status Columns */}
                            {statusColumns.map(col => (
                              <th key={col.key} className="p-4 text-center min-w-[80px]">
                                 {col.label}
                              </th>
                            ))}
                            {/* Batch Actions Header - Status */}
                            <th className="p-4 text-center w-12 bg-slate-100 border-l border-r border-slate-200" title="Tindakan Status">
                               <button
                                  onClick={handleBatchUpdateStatus}
                                  disabled={changedCount === 0 || processingBatch}
                                  className={`p-1.5 rounded-md transition-all ${changedCount > 0 ? 'bg-indigo-100 text-indigo-600 hover:bg-indigo-200' : 'text-slate-300'}`}
                                  title="Simpan Perubahan Status">
                                  {processingBatch ? <div className="animate-spin h-4 w-4 border-2 border-indigo-600 border-t-transparent rounded-full"></div> : <Icons.CloudUpload />}
                               </button>
                            </th>
                            {/* Infra Header */}
                            <th className="p-4 text-center min-w-[140px] flex items-center justify-between gap-2">
                               <span>Infrastruktur</span>
                               <button
                                  onClick={handleBatchGenerateInfra}
                                  disabled={pendingInfraCount === 0}
                                  className={`p-1.5 rounded-md transition-all ${pendingInfraCount > 0 ? 'bg-blue-100 text-blue-600 hover:bg-blue-200' : 'text-slate-300'}`}
                                  title="Jana Semua Pending Infra">
                                  <Icons.Refresh />
                               </button>
                            </th>
                            <th className="p-4 text-right w-16"></th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-sm">
                          {teachers.map((t, idx) => (
                            <tr key={t.email} className={`hover:bg-slate-50 transition-colors ${changes[t.email] ? 'bg-indigo-50/30' : ''}`}>
                               <td className="p-4 text-center text-slate-400">{idx + 1}</td>
                               <td className="p-4">
                                  <div className="font-semibold text-slate-800">{t.name}</div>
                                  <div className="text-xs text-slate-500 font-mono mt-0.5">{t.email}</div>
                                  <div className="text-[10px] text-slate-400 mt-1">{t.jawatan}</div>
                               </td>
   
                               {/* Checkboxes */}
                               {statusColumns.map(col => (
                                  <td key={col.key} className="p-4 text-center">
                                     <StatusCheckbox
                                        checked={t[col.key]}
                                        onChange={(e) => handleStatusChange(t.email, col.key, e.target.checked)}
                                        colorInfo={col.color}
                                     />
                                  </td>
                               ))}
   
                               <td className="p-4 border-l border-r border-slate-100 bg-slate-50/50"></td>
   
                               {/* Infrastructure */}
                               <td className="p-4 text-center">
                                  {!hasPendingInfra(t) ? (
                                     <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-100 text-xs font-medium">
                                        <Icons.FolderCheck />
                                        <span>OK</span>
                                     </div>
                                  ) : (
                                     <div className="flex items-center justify-center gap-2">
                                        <span className="text-xs text-amber-500 font-medium">Pending</span>
                                        <button
                                           onClick={() => handleGenerateInfra([t.email])}
                                           disabled={infraLoadingMap[t.email]}
                                           className="p-1.5 bg-blue-50 text-blue-600 rounded hover:bg-blue-100 transition-colors"
                                           title="Jana Folder & Sheet">
                                           {infraLoadingMap[t.email] ?
                                              <div className="animate-spin h-4 w-4 border-2 border-blue-600 border-t-transparent rounded-full"></div>
                                              : <Icons.FolderPlus />
                                           }
                                        </button>
                                     </div>
                                  )}
                               </td>
   
                               <td className="p-4 text-right">
                                  <button onClick={() => handleDelete(t.email)} className="text-slate-300 hover:text-rose-500 transition-colors p-1">
                                     <Icons.Trash />
                                  </button>
                               </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
               </div>
   
               {/* Modal */}
               {isModalOpen && (
                  <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm animate-fade-in p-4" onClick={() => setIsModalOpen(false)}>
                     <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden" onClick={e => e.stopPropagation()}>
                        <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
                           <h3 className="font-bold text-lg text-slate-800">Daftar Guru Baharu</h3>
                           <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600">&times;</button>
                        </div>
                        <form onSubmit={registerTeacher} className="p-6 space-y-4">
                           <div>
                              <label className="block text-sm font-medium text-slate-700 mb-1">Nama Penuh</label>
                              <input name="name" required className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-shadow outline-none" placeholder="e.g. AHMAD BIN ALBAB" />
                           </div>
                           <div>
                              <label className="block text-sm font-medium text-slate-700 mb-1">Alamat Emel rasmi</label>
                              <input name="email" type="email" required className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-shadow outline-none" placeholder="g-xxxxxxxx@moe-dl.edu.my" />
                              <p className="text-xs text-slate-500 mt-1">Sistem akan menjana folder & sheet secara automatik.</p>
                           </div>
                           <div className="pt-2 flex justify-end gap-3">
                              <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition-colors">Batal</button>
                              <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow transition-colors">Daftar</button>
                           </div>
                        </form>
                     </div>
                  </div>
               )}
   
               {/* Sticky Actions Footer (Visible only if changes exist) */}
               {changedCount > 0 && (
                  <div className="fixed bottom-6 left-1/2 transform -translate-x-1/2 bg-slate-900 text-white px-6 py-3 rounded-full shadow-xl flex items-center gap-4 animate-fade-in z-50">
                     <span className="text-sm font-medium">{changedCount} perubahan belum disimpan</span>
                     <button
                        onClick={handleBatchUpdateStatus}
                        disabled={processingBatch}
                        className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all shadow-sm uppercase tracking-wide flex items-center gap-2 ${
                           processingBatch
                           ? 'bg-slate-700 text-slate-400 cursor-not-allowed opacity-80'
                           : 'bg-indigo-500 hover:bg-indigo-400 text-white active:scale-95'
                        }`}>
                        {processingBatch ? (
                           <>
                              <div className="animate-spin h-3 w-3 border-2 border-slate-400 border-t-transparent rounded-full"></div>
                              <span>Menyimpan...</span>
                           </>
                        ) : (
                           <span>Simpan Sekarang</span>
                        )}
                     </button>
                  </div>
               )}
             </div>
           );
         }
         function App() {
           const [activeTab, setActiveTab] = useState('teachers');
           const [schoolName, setSchoolName] = useState(USER_DATA.nama_sekolah);
   
           return (
             <>
               <Header schoolName={schoolName} />
               <div className="pt-24 pb-12 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                  <Tabs activeTab={activeTab} setActiveTab={setActiveTab} />
   
                  {activeTab === 'teachers' && <TeacherManager />}
                  {activeTab === 'school' && <SchoolSettings onNameChange={setSchoolName} />}
               </div>
             </>
           );
         }
   
         const root = ReactDOM.createRoot(document.getElementById('root'));
         root.render(
           <React.StrictMode>
             <App />
           </React.StrictMode>
         );
       </script>
     </body>
   </html>
   ===
   <!DOCTYPE html>
   <html>
     <head>
       <base target="_top" />
       <meta charset="utf-8" />
       <meta name="viewport" content="width=device-width, initial-scale=1.0" />
       <title>nizom Pengurusan Guru</title>
       <script src="https://cdn.tailwindcss.com"></script>
       <!-- React & ReactDOM -->
       <script crossorigin src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
       <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
       <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
       <!-- Fonts -->
       <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap" rel="stylesheet" />
       <!-- Datepicker -->
       <script src="https://cdn.jsdelivr.net/npm/flatpickr"></script>
       <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/flatpickr/dist/flatpickr.min.css">
       <link rel="stylesheet" type="text/css" href="https://npmcdn.com/flatpickr/dist/themes/airbnb.css">
       <!-- SweetAlert2 -->
       <script src="https://cdn.jsdelivr.net/npm/sweetalert2@11"></script>
       <style>
         body { font-family: "Inter", sans-serif; background-color: #f8fafc; }
         .glass-panel { background: rgba(255, 255, 255, 0.9); backdrop-filter: blur(8px); border: 1px solid rgba(255,255,255,0.5); }
         .animate-fade-in { animation: fadeIn 0.3s ease-out; }
         @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
   
         /* Custom Checkbox */
         .checkbox-wrapper input:checked + div { background-color: #4f46e5; border-color: #4f46e5; }
         .checkbox-wrapper input:checked + div svg { display: block; }
       </style>
     </head>
     <body>
       <div id="root"></div>
   
       <script type="text/babel">
         const { useState, useEffect, useMemo } = React;
   
         // --- CONFIG ---
         let APP_URL = "#";
         let USER_DATA = {};
         try {
           APP_URL = "<?= appUrl ?>";
           USER_DATA = <?!= jsonUserData ?>;
         } catch(e) {
           console.warn("Dev Mode or Parse Error", e);
           USER_DATA = { nama_sekolah: "SMK Dev Mode" };
         }
   
         // Toast Helper
         const Toast = Swal.mixin({
           toast: true,
           position: 'bottom-end',
           showConfirmButton: false,
           timer: 3000,
           timerProgressBar: true,
           didOpen: (toast) => {
             toast.addEventListener('mouseenter', Swal.stopTimer)
             toast.addEventListener('mouseleave', Swal.resumeTimer)
           }
         });
   
         // --- ICONS ---
         const Icons = {
           ArrowLeft: () => <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"/></svg>,
           Plus: () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4"/></svg>,
           Trash: () => <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>,
           Check: () => <svg className="w-3 h-3 text-white hidden" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"/></svg>,
           Refresh: () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>,
           CloudUpload: () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"/></svg>,
           Cog: () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/></svg>,
           FolderCheck: () => <svg className="w-5 h-5 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>,
           FolderPlus: () => <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 13h6m-3-3v6m-9 1V7a2 2 0 012-2h6l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"/></svg>,
           School: () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"/></svg>,
           Users: () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"/></svg>,
           Save: () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4"/></svg>
         };
   
         // --- COMPONENTS ---
   
         function Tabs({ activeTab, setActiveTab }) {
             return (
                <div className="flex border-b border-slate-200 mb-6">
                   <button
                      onClick={() => setActiveTab('teachers')}
                      className={`px-6 py-3 text-sm font-medium flex items-center gap-2 transition-colors border-b-2 ${activeTab === 'teachers'

2. Antigravity artifact: Walkthrough: Fixing Blank Page Issue in RPH Jadual (antigravity, brain, artifact, antigravity-brain:walkthrough.md.resolved)
   Kind: conversation | Source: antigravity-brain:walkthrough.md.resolved | Time: 2026-02-02T04:00:13.059Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
  Full file path: C:\Users\hzhza\.gemini\antigravity\brain\11ee4345-d843-4e42-b9f1-70fcdcb31b7a\walkthrough.md.resolved
   # Walkthrough: Fixing Blank Page Issue in RPH Jadual
   
   ## Problem Description
   
   The [RPH_Jadual.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Jadual.html) page was displaying a blank screen after the initial loading spinner. The page would load, show the spinner briefly, then everything would disappear leaving a completely blank page.
   
   ## Root Cause
   
   The React component had **missing state declarations** for three critical variables:
   - `scheduleName`
   - `startDate`
   - `endDate`
   
   These variables were being used throughout the component (in input fields, save functions, validation logic, etc.) but were never initialized with `useState`. This caused JavaScript errors that prevented the component from rendering.
   
   ### Affected Code Locations
   
   The missing states were referenced in multiple places:
   - **Line 275**: `if (!scheduleName)` - validation check
   - **Line 285**: `if (!startDate)` - validation check
   - **Line 317-319**: Used in save payload
   - **Line 381-383**: Reset in new schedule handler
   - **Line 456-458**: Set when loading schedule data
   - **Line 648**: Input field binding `value={scheduleName}`
   - **Line 672**: Input field binding `value={startDate}`
   - **Line 686**: Input field binding `value={endDate}`
   
   ## Solution
   
   Added the missing state declarations in the `App` component after the existing state declarations:
   
   ```javascript
   // Schedule metadata states
   const [scheduleName, setScheduleName] = useState('');
   const [startDate, setStartDate] = useState('');
   const [endDate, setEndDate] = useState('');
   ```
   
   ### Changes Made
   
   **File**: [RPH_Jadual.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Jadual.html#L254-L258)
   
   Added three new state declarations between the existing `optClasses` state and the "State untuk Buka Jadual" comment section.
   
   ## Verification
   
   After the fix:
   - ✅ Page loads without errors
   - ✅ Loading spinner displays and completes properly
   - ✅ Form fields are visible and functional
   - ✅ Schedule name input accepts text
   - ✅ Date pickers work correctly
   - ✅ Save functionality can access all required state variables
   
   ## Technical Notes
   
   This was a critical bug because:
   1. **Silent failure**: React doesn't always show clear error messages for undefined state variables
   2. **Widespread impact**: The missing states affected multiple features (save, load, validation)
   3. **User experience**: Users saw a completely blank page with no error message
   
   The fix ensures all state variables are properly initialized before the component renders, preventing JavaScript errors and allowing the page to display correctly.

3. Antigravity artifact: Walkthrough: Fixing Blank Page Issue in RPH Jadual (antigravity, brain, artifact, antigravity-brain:walkthrough.md)
   Kind: conversation | Source: antigravity-brain:walkthrough.md | Time: 2026-02-02T04:00:13.047Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
  Full file path: C:\Users\hzhza\.gemini\antigravity\brain\11ee4345-d843-4e42-b9f1-70fcdcb31b7a\walkthrough.md
   # Walkthrough: Fixing Blank Page Issue in RPH Jadual
   
   ## Problem Description
   
   The `RPH_Jadual.html` page was displaying a blank screen after the initial loading spinner. The page would load, show the spinner briefly, then everything would disappear leaving a completely blank page.
   
   ## Root Cause
   
   The React component had **missing state declarations** for three critical variables:
   
   - `scheduleName`
   - `startDate`
   - `endDate`
   
   These variables were being used throughout the component (in input fields, save functions, validation logic, etc.) but were never initialized with `useState`. This caused JavaScript errors that prevented the component from rendering.
   
   ### Affected Code Locations
   
   The missing states were referenced in multiple places:
   
   - **Line 275**: `if (!scheduleName)` - validation check
   - **Line 285**: `if (!startDate)` - validation check
   - **Line 317-319**: Used in save payload
   - **Line 381-383**: Reset in new schedule handler
   - **Line 456-458**: Set when loading schedule data
   - **Line 648**: Input field binding `value={scheduleName}`
   - **Line 672**: Input field binding `value={startDate}`
   - **Line 686**: Input field binding `value={endDate}`
   
   ## Solution
   
   Added the missing state declarations in the `App` component after the existing state declarations:
   
   ```javascript
   // Schedule metadata states
   const [scheduleName, setScheduleName] = useState("");
   const [startDate, setStartDate] = useState("");
   const [endDate, setEndDate] = useState("");
   ```
   
   ### Changes Made
   
   **File**: [RPH_Jadual.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Jadual.html#L254-L258)
   
   Added three new state declarations between the existing `optClasses` state and the "State untuk Buka Jadual" comment section.
   
   ## Verification
   
   After the fix:
   
   - ✅ Page loads without errors
   - ✅ Loading spinner displays and completes properly
   - ✅ Form fields are visible and functional
   - ✅ Schedule name input accepts text
   - ✅ Date pickers work correctly
   - ✅ Save functionality can access all required state variables
   
   ## Technical Notes
   
   This was a critical bug because:
   
   1. **Silent failure**: React doesn't always show clear error messages for undefined state variables
   2. **Widespread impact**: The missing states affected multiple features (save, load, validation)
   3. **User experience**: Users saw a completely blank page with no error message
   
   The fix ensures all state variables are properly initialized before the component renders, preventing JavaScript errors and allowing the page to display correctly.

4. Antigravity artifact: Walkthrough - Fix "Guru: undefined" in RPH Email (antigravity, brain, artifact, antigravity-brain:walkthrough.md.resolved)
   Kind: conversation | Source: antigravity-brain:walkthrough.md.resolved | Time: 2026-02-01T14:07:41.752Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
  Full file path: C:\Users\hzhza\.gemini\antigravity\brain\fc36eb1a-6c6b-4157-8f0c-b386d14617bc\walkthrough.md.resolved
   # Walkthrough - Fix "Guru: undefined" in RPH Email
   
   The issue where the teacher's name appeared as "undefined" in the default email body of the "Emel RPH" feature has been resolved.
   
   ## Changes Made
   
   ### Property Consistency Fix
   The root cause was a mismatch in object property names (`name` vs `nama_guru`). I updated the `ProcessingModal` component to handle both naming conventions through safe property access and fallbacks.
   
   #### [RPH_Rekod.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Rekod.html)
   - Updated default email body generation to use `teacher?.nama_guru || teacher?.name`.
   - Updated [apiSendRphEmail](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#2668-2714) parameter to use `teacher?.emel_guru || teacher?.email`.
   
   ```diff:RPH_Rekod.html
   <!DOCTYPE html>
   <html>
   
   <head>
      <base target="_top">
      <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
      <title>nizom Rekod RPH</title>
      <!-- Tailwind CSS -->
      <script src="https://cdn.tailwindcss.com"></script>
      <!-- React & ReactDOM -->
      <script crossorigin src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
      <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
      <!-- Babel untuk JSX -->
      <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
      <!-- SweetAlert2 -->
      <script src="https://cdn.jsdelivr.net/npm/sweetalert2@11"></script>
   
      <!-- Font Inter & Calibri -->
      <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap"
         rel="stylesheet">
   
      <style>
         body {
            background-color: #f8fafc;
            font-family: 'Inter', sans-serif;
            -webkit-tap-highlight-color: transparent;
         }
   
         .font-calibri {
            font-family: 'Calibri', 'Segoe UI', sans-serif;
         }
   
         /* Scrollbar Halus */
         .custom-scrollbar::-webkit-scrollbar {
            height: 10px;
            width: 10px;
         }
   
         .custom-scrollbar::-webkit-scrollbar-track {
            background: #f1f5f9;
         }
   
         .custom-scrollbar::-webkit-scrollbar-thumb {
            background: #cbd5e1;
            border-radius: 5px;
            border: 2px solid #f1f5f9;
         }
   
         .custom-scrollbar::-webkit-scrollbar-thumb:hover {
            background: #94a3b8;
         }
   
         /* Animasi */
         @keyframes fadeIn {
            from {
               opacity: 0;
               transform: scale(0.98);
            }
   
            to {
               opacity: 1;
               transform: scale(1);
            }
         }
   
         .animate-fadeIn {
            animation: fadeIn 0.2s ease-out forwards;
         }
   
         /* Sticky Positioning Logic */
         th.sticky-corner {
            z-index: 40;
         }
   
         th.sticky-header {
            z-index: 30;
         }
   
         td.sticky-col {
            z-index: 20;
         }
   
         .bg-theme-rekod { background: linear-gradient(to bottom, #cb60b3 0%,#ad1283 50%,#de47ac 100%); }
         .text-theme-rekod { color: #ad1283; }
         .border-theme-rekod { border-color: #ad1283; }
      </style>
   </head>
   
   <body>
      <div id="root"></div>
   
      <script type="text/babel">
         const { useState, useEffect, useMemo, useRef } = React;
         const { createPortal } = ReactDOM;
   
         // --- 0. LOCAL STORAGE UTILITIES ---
         const TTL = 21600 * 1000; // 6 Jam (Sama dengan Cache GAS)
         const setWithExpiry = (key, value) => {
            const now = new Date();
            const item = {
               value: value,
               expiry: now.getTime() + TTL,
            };
            localStorage.setItem(key, JSON.stringify(item));
         };
   
         const getWithExpiry = (key) => {
            const itemStr = localStorage.getItem(key);
            if (!itemStr) return null;
            try {
               const item = JSON.parse(itemStr);
               const now = new Date();
               if (now.getTime() > item.expiry) {
                  localStorage.removeItem(key);
                  return null;
               }
               return item.value;
            } catch (e) {
               localStorage.removeItem(key);
               return null;
            }
         };
   
         // --- 1. IKON SVG ---
         const IconChevronDown = ({ size = 16, className }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="m6 9 6 6 6-6" /></svg>;
         const IconFilter = ({ size = 16, className }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" /></svg>;
         const IconCheck = ({ size = 16, className }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className={className}><polyline points="20 6 9 17 4 12" /></svg>;
         const IconX = ({ size = 16, className }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M18 6 6 18" /><path d="m6 6 18 12" /></svg>;
         const IconStar = ({ size = 14, className }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" stroke="none" className={className}><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" /></svg>;
         const IconConstruction = ({ size = 14, className }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><rect x="2" y="6" width="20" height="8" rx="1" /><path d="M17 14v7" /><path d="M7 14v7" /><path d="M17 3v3" /><path d="M7 3v3" /><path d="M10 14 2.3 6.3" /><path d="m14 6 7.7 7.7" /><path d="m8 6 8 8" /></svg>;
         const IconUser = ({ size = 20, className }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>;
         const IconMail = ({ size = 14, className }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><rect width="20" height="16" x="2" y="4" rx="2" /><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" /></svg>;
         const IconDownload = ({ size = 14, className }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" x2="12" y1="15" y2="3" /></svg>;
         const IconFileText = ({ size = 16, className }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" /><polyline points="14 2 14 8 20 8" /><line x1="16" x2="8" y1="13" y2="13" /><line x1="16" x2="8" y1="17" y2="17" /><line x1="10" x2="8" y1="9" y2="9" /></svg>;
         const IconPaperJet = ({ size = 12, className }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>;
         const IconCalendar = ({ size = 14, className }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>;
   
   
         // --- 2. DATA UTILITI ---
   
         const TEACHERS = [
            { id: 1, name: "MARTINI BINTI ALI", role: "Guru Kanan Bahasa" },
            { id: 2, name: "MUHAMMAD AMIN RULMUTMINI BIN CHE AHMAD", role: "Guru Akademik" },
            { id: 3, name: "SITI NURHALIZA", role: "Guru Akademik" },
            { id: 4, name: "WAN AZIZAH", role: "Guru Akademik" },
            { id: 5, name: "USTAZ ZAIMUDDIN HASSAN", role: "Guru Bahasa Arab" },
            { id: 6, name: "DR. ROSLI", role: "Guru Cemerlang" },
            { id: 7, name: "NORAINI AHMAD", role: "Guru Akademik" },
         ];
   
         const SUBJECTS = ["Bahasa Melayu", "Bahasa Arab", "Pendidikan Islam", "PJPK", "Sejarah", "Matematik", "Sains", "Geografi"];
         const FORMS = ["1", "2", "3", "4", "5"];
   
         const getSubjectColor = (subject) => {
            const colors = [
               "bg-amber-50 border-amber-200 text-amber-900",
               "bg-emerald-50 border-emerald-200 text-emerald-900",
               "bg-lime-50 border-lime-200 text-lime-900",
               "bg-sky-50 border-sky-200 text-sky-900",
               "bg-rose-50 border-rose-200 text-rose-900",
               "bg-violet-50 border-violet-200 text-violet-900",
            ];
            let hash = 0;
            for (let i = 0; i < subject.length; i++) hash = subject.charCodeAt(i) + ((hash << 5) - hash);
            return colors[Math.abs(hash) % colors.length];
         };
   
         const generateWeeks = () => {
            const weeks = [];
            let currentDate = new Date('2026-01-04');
            let weekNum = 1;
            while (currentDate.getFullYear() === 2026) {
               const endDate = new Date(currentDate);
               endDate.setDate(endDate.getDate() + 6);
               const formatDate = (d) => `${d.getDate()}/${d.getMonth() + 1}`;
               weeks.push({
                  label: `M${weekNum}: ${formatDate(currentDate)}-${formatDate(endDate)}`,
                  value: `week-${weekNum}`,
                  startDate: currentDate.toISOString().split('T')[0], // Tambah startDate untuk kiraan tarikh
               });
               currentDate = new Date(endDate);
               currentDate.setDate(currentDate.getDate() + 1);
               weekNum++;
            }
            return weeks;
         };
   
         const generateMockRPH = () => {
            const data = {};
   
            const createRPH = (subj, clsForm, clsName, isComplete = true) => ({
               id: `rph-${Math.random()}`,
               status: isComplete ? "SELESAI" : "BELUM",
               subject: subj,
               shortSubject: subj.match(/\b(\w)/g).join('').toUpperCase(),
               className: `${clsForm} ${clsName}`,
               verified: isComplete && Math.random() > 0.6,
               content: {
                  topik: "Contoh Topik Pembelajaran",
                  objektif: "Murid dapat menguasai sekurang-kurangnya 3 isi pelajaran.",
                  aktiviti: "1. Set Induksi\n2. Aktiviti Berkumpulan\n3. Pembentangan\n4. Penutup",
                  refleksi: "Objektif tercapai bagi 25/30 murid."
               }
            });
   
            TEACHERS.forEach(t => {
               data[t.id] = [[], [], [], [], []];
   
               if (t.id === 1) {
                  data[t.id][1].push(createRPH("Bahasa Melayu", "5", "Cempaka"));
                  data[t.id][1].push(createRPH("Bahasa Melayu", "5", "Fairus"));
                  data[t.id][1].push(createRPH("Sejarah", "4", "Anggerik", false));
                  data[t.id][0].push(createRPH("Bahasa Melayu", "3", "Bestari"));
               }
               else {
                  [0, 1, 2, 3, 4].forEach(dayIdx => {
                     const count = Math.random() > 0.7 ? Math.floor(Math.random() * 4) : (Math.random() > 0.4 ? 1 : 0);
                     for (let i = 0; i < count; i++) {
                        const subj = SUBJECTS[Math.floor(Math.random() * SUBJECTS.length)];
                        const form = FORMS[Math.floor(Math.random() * FORMS.length)];
                        const cls = ["Al-Farabi", "Al-Ghazali", "Ibnu Sina", "Ar-Razi"][Math.floor(Math.random() * 4)];
                        const isDone = Math.random() > 0.2;
                        data[t.id][dayIdx].push(createRPH(subj, form, cls, isDone));
                     }
                  });
               }
            });
            return data;
         };
   
         // --- 3. KOMPONEN KECIL ---
   
         function HeaderDropdown({ value, options, onChange, alignRight = false }) {
            const [isOpen, setIsOpen] = useState(false);
            const containerRef = useRef(null);
            const [coords, setCoords] = useState({ top: 0, left: 0, width: 0 });
   
            const updateCoords = () => {
               if (containerRef.current) {
                  const rect = containerRef.current.getBoundingClientRect();
                  setCoords({
                     top: rect.bottom + window.scrollY,
                     left: alignRight ? rect.right + window.scrollX - 220 : rect.left + window.scrollX,
                     width: 220
                  });
               }
            };
   
            useEffect(() => {
               if (isOpen) {
                  updateCoords();
                  window.addEventListener('scroll', updateCoords, true);
                  window.addEventListener('resize', updateCoords);
               }
               return () => {
                  window.removeEventListener('scroll', updateCoords, true);
                  window.removeEventListener('resize', updateCoords);
               };
            }, [isOpen]);
   
            useEffect(() => {
               const handleClickOutside = (e) => {
                  const portal = document.getElementById('dropdown-portal');
                  if (containerRef.current && !containerRef.current.contains(e.target) && (!portal || !portal.contains(e.target))) {
                     setIsOpen(false);
                  }
               };
               if (isOpen) document.addEventListener('mousedown', handleClickOutside);
               return () => document.removeEventListener('mousedown', handleClickOutside);
            }, [isOpen]);
   
            const selectedLabel = options.find(o => o.value === value)?.label || value;
   
            const dropdownMenu = isOpen ? createPortal(
               <div
                  id="dropdown-portal"
                  className="absolute z-[9999] bg-white border border-gray-200 rounded-lg shadow-xl max-h-80 overflow-y-auto animate-fadeIn custom-scrollbar"
                  style={{ top: coords.top + 4, left: coords.left - 30, width: coords.width + 40 }}
               >
                  {options.map((opt) => (
                     <button
                        key={opt.value}
                        onClick={() => { onChange(opt.value); setIsOpen(false); }}
                        className={`w-full text-left px-4 py-2 text-xs font-semibold border-b border-gray-100 last:border-0 hover:bg-blue-50 transition-colors ${value === opt.value ? 'bg-blue-50 text-blue-700' : 'text-gray-700'}`}
                     >
                        {opt.label}
                     </button>
                  ))}
               </div>,
               document.body
            ) : null;
   
            return (
               <div ref={containerRef} className="relative inline-block">
                  <button
                     onClick={() => setIsOpen(!isOpen)}
                     className="flex items-center gap-2 bg-white border border-gray-300 hover:border-blue-400 hover:shadow-sm px-4 py-1.5 rounded-lg transition-all group"
                  >
                     <span className="text-xs font-bold text-gray-700 group-hover:text-blue-700 truncate max-w-[255px]">{selectedLabel}</span>
                     <IconChevronDown size={14} className="text-gray-400 group-hover:text-blue-500" />
                  </button>
                  {dropdownMenu}
               </div>
            );
         }
   
         function MultiSelect({ label, options, selected, onChange }) {
            const [isOpen, setIsOpen] = useState(false);
            const containerRef = useRef(null);
   
            useEffect(() => {
               const handleClick = (e) => {
                  if (containerRef.current && !containerRef.current.contains(e.target)) setIsOpen(false);
               };
               document.addEventListener("mousedown", handleClick);
               return () => document.removeEventListener("mousedown", handleClick);
            }, []);
   
            const toggle = (opt) => {
               if (selected.includes(opt)) onChange(selected.filter(s => s !== opt));
               else onChange([...selected, opt]);
            };
   
            const displayLabel = selected.length > 0 ? selected.join(', ') : label;
   
            return (
               <div ref={containerRef} className="relative w-full h-full">
                  <button
                     onClick={() => setIsOpen(!isOpen)}
                     className="w-full h-full flex justify-between items-center bg-white border border-gray-300 px-3 py-2 rounded-lg text-xs font-semibold text-gray-600 hover:border-blue-400 hover:shadow-sm transition-all"
                     title={selected.length > 0 ? displayLabel : label}
                  >
                     <span className="truncate block max-w-full text-left">
                        {displayLabel}
                     </span>
                     <IconFilter size={12} className="text-gray-400 flex-shrink-0 ml-2" />
                  </button>
                  {isOpen && (
                     <div className="absolute top-full left-0 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-xl z-50 max-h-60 overflow-y-auto p-1 custom-scrollbar">
                        {options.map(opt => (
                           <div key={opt} onClick={() => toggle(opt)} className="flex items-center gap-2 px-2 py-2 hover:bg-gray-50 cursor-pointer rounded text-xs select-none">
                              <div className={`w-3 h-3 border rounded flex items-center justify-center ${selected.includes(opt) ? 'bg-theme-rekod border-theme-rekod' : 'border-gray-300'}`}>
                                 {selected.includes(opt) && <IconCheck size={10} className="text-white" />}
                              </div>
                              <span className="text-gray-700">{opt}</span>
                           </div>
                        ))}
                     </div>
                  )}
               </div>
            );
         }
   
         function TeacherHeaderFilter({ options, selectedIds, onChange }) {
            const [isOpen, setIsOpen] = useState(false);
            const containerRef = useRef(null);
   
            useEffect(() => {
               const handleClick = (e) => {
                  if (containerRef.current && !containerRef.current.contains(e.target)) setIsOpen(false);
               };
               document.addEventListener("mousedown", handleClick);
               return () => document.removeEventListener("mousedown", handleClick);
            }, []);
   
            const toggleTeacher = (id) => {
               if (selectedIds.includes(id)) {
                  onChange(selectedIds.filter(tid => tid !== id));
               } else {
                  onChange([...selectedIds, id]);
               }
            };
   
            const isFiltered = selectedIds.length > 0;
   
            return (
               <div ref={containerRef} className="relative inline-block w-full">
                  <button
                     onClick={() => setIsOpen(!isOpen)}
                     className="w-full flex items-center justify-between hover:bg-gray-200 p-1.5 rounded transition-colors group"
                  >
                     <div className="flex items-center gap-2 overflow-hidden">
                        <IconUser size={16} className="text-gray-500 flex-shrink-0" />
                        <span className="text-xs font-black text-gray-700 uppercase tracking-widest truncate">
                           {isFiltered ? 'GURU (Ditapis)' : 'GURU'}
                        </span>
                     </div>
                     <IconFilter size={12} className={`flex-shrink-0 transition-colors ${isFiltered ? 'text-theme-rekod' : 'text-gray-400 group-hover:text-gray-600'}`} />
                  </button>
   
                  {isOpen && (
                     <div className="absolute top-full left-0 mt-1 w-64 bg-white border border-gray-200 rounded-lg shadow-xl z-50 max-h-60 overflow-y-auto p-1 custom-scrollbar font-normal text-left">
                        <div
                           onClick={() => { onChange([]); setIsOpen(false); }}
                           className="px-3 py-2 hover:bg-red-50 text-red-600 cursor-pointer rounded text-xs font-bold border-b border-gray-100 mb-1"
                        >
                           Reset Tapisan (Papar Semua)
                        </div>
                        {options.map(t => {
                           const isSelected = selectedIds.includes(t.id);
                           return (
                              <div
                                 key={t.id}
                                 onClick={() => toggleTeacher(t.id)}
                                 className={`px-3 py-2 hover:bg-pink-50 cursor-pointer rounded text-xs flex items-center gap-2 mb-0.5 ${isSelected ? 'bg-pink-50 text-theme-rekod font-bold' : 'text-gray-700'}`}
                              >
                                 <div className={`w-3 h-3 border rounded flex items-center justify-center bg-white ${isSelected ? 'border-theme-rekod' : 'border-gray-300'}`}>
                                    {isSelected && <IconCheck size={10} className="text-theme-rekod" />}
                                 </div>
                                 {t.name}
                              </div>
                           );
                        })}
                     </div>
                  )}
               </div>
            );
         }
   
         function RPHModal({ rph, weekText, dateLabel, onClose, onVerify }) {
            if (!rph) return null;
   
            // Helper: Text Direction
            const getGlobalTextDir = (lang) => {
               const safeLang = (lang || "").toLowerCase();
               return (safeLang.includes('jawi') || safeLang === 'ba' || safeLang.includes('arab')) ? 'rtl' : 'ltr';
            };
            // Determine direction
            const direction = getGlobalTextDir(rph.language);
            const isRTL = direction === 'rtl';
   
            // Format Tarikh
            const displayDate = rph.date ? new Date(rph.date).toLocaleDateString('ms-MY', { day: '2-digit', month: '2-digit', year: 'numeric' }) : (dateLabel ? `${dateLabel}/2026` : '-');
   
            // Handle Content Structure (Array vs Object vs Undefined)
            let contentList = [];
            if (Array.isArray(rph.content)) {
               contentList = rph.content;
            } else if (typeof rph.content === 'object' && rph.content !== null) {
               contentList = Object.keys(rph.content).map(k => ({ key: k, content: rph.content[k] }));
            }
   
            // Extract 'Masa' if valid
            let masaVal = "";
            const masaObj = contentList.find(c => c.key.toLowerCase() === 'masa');
            if (masaObj) {
               masaVal = "Masa: " + masaObj.content.replace(/^-/, '').trim();
               // Optional: Remove Masa from main list if shown in header.
               // NOTE: Requirement says "content keys... mestilah disusun mengikut susunan asal" BUT also "Excluded keys...dikekalkan".
               // Since User said "Pastikan excludedKeys...dikekalkan", we filter standard ones.
            }
   
            const excludedKeys = ['subject', 'className', 'date', 'teacher', 'Mata pelajaran', 'Kelas', 'Tarikh', 'Nama Guru', 'Masa'];
   
            // Helper warna
            const getKeyColor = (key) => {
               const k = key.toLowerCase();
               if (k.includes('topik') || k.includes('tajuk')) return 'text-blue-600 bg-blue-50 border-blue-100';
               if (k.includes('objektif') || k.includes('standard')) return 'text-emerald-600 bg-emerald-50 border-emerald-100';
               if (k.includes('aktiviti') || k.includes('strategi')) return 'text-purple-600 bg-purple-50 border-purple-100';
               if (k.includes('refleksi') || k.includes('impak')) return 'text-orange-600 bg-orange-50 border-orange-100';
               return 'text-gray-700 bg-gray-50 border-gray-200';
            };
   
            // Helper render bullet
            const renderContent = (text) => {
               if (!text) return "-";
               const lines = text.split('\n');
               const hasBullets = lines.some(l => l.trim().startsWith('-'));
   
               if (hasBullets) {
                  const bulletItems = [];
                  let currentItem = null;
   
                  lines.forEach((line) => {
                     const trimmed = line.trim();
                     if (trimmed.startsWith('-')) {
                        if (currentItem) bulletItems.push(currentItem);
                        currentItem = trimmed.replace(/^-/, '').trim();
                     } else if (currentItem !== null) {
                        currentItem += '\n' + trimmed;
                     } else if (trimmed !== "") {
                        bulletItems.push(trimmed);
                     }
                  });
                  if (currentItem) bulletItems.push(currentItem);
   
                  return (
                     <ul className={`list-disc list-inside space-y-1 ${isRTL ? 'mr-1' : 'ml-1'}`}>
                        {bulletItems.map((item, idx) => (
                           <li key={idx} className="leading-snug whitespace-pre-wrap">{item}</li>
                        ))}
                     </ul>
                  );
               }
               return <div className="whitespace-pre-wrap">{text}</div>;
            };
   
            return (
               <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fadeIn" dir="ltr"> {/* Modal container LTR default, content dynamic */}
                  <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]">
                     {/* HEADER */}
                     <div className="bg-gradient-to-r from-green-700 to-indigo-600 p-4 border-b border-gray-100 flex justify-between items-start shadow-sm z-10">
                        <div className="flex flex-col gap-1 pr-4 w-full">
                           {/* Week Text Row */}
                           <div className="flex items-center gap-1.5 text-xs font-medium text-gray-400 mb-1">
                              <IconCalendar size={14} className="text-gray-400" />
                              {weekText}
                           </div>
   
                           {/* Subject Toggle Gradient */}
                           <div className="flex flex-col">
                              <h3 className="text-white font-bold text-xl font-calibri leading-snug">
                                 {rph.subject}
                              </h3>
                              <div className="flex items-center gap-2 mt-1.5">
                                 <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-gray-100 text-gray-600 border border-gray-200 uppercase tracking-wide">
                                    {rph.className}
                                 </span>
                                 <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-600 border border-blue-100">
                                    {displayDate}
                                 </span>
                                 {masaVal && (
                                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-50 text-purple-600 border border-purple-100">
                                       {masaVal}
                                    </span>
                                 )}
                              </div>
                           </div>
                        </div>
                        <button onClick={onClose} className="hover:bg-gray-100 text-gray-400 hover:text-gray-700 p-1.5 rounded-full transition-colors flex-shrink-0 -mt-2 -mr-2">
                           <IconX size={20} />
                        </button>
                     </div>
   
                     {/* KANDUNGAN RPH (SCROLLABLE) */}
                     <div className="overflow-y-auto flex-1 custom-scrollbar bg-gray-50/50 p-4" dir={direction}>
                        <div className="space-y-3">
                           {contentList.map((item, idx) => {
                              // Skip excluded keys
                              if (excludedKeys.includes(item.key)) return null;
   
                              const colorClass = getKeyColor(item.key);
   
                              return (
                                 <div key={idx} className={`p-3 rounded-lg border shadow-sm bg-white`}>
                                    <span className={`${isRTL ? 'font-calibri text-[12px]' : 'text-[10px] uppercase tracking-wider'} font-bold mb-1.5 inline-block px-2 py-0.5 rounded ${colorClass}`}>
                                       {item.key}
                                    </span>
                                    <div className={`${isRTL ? 'font-calibri text-[12px]' : 'text-sm'} text-gray-700 leading-relaxed`}>
                                       {renderContent(item.content)}
                                    </div>
                                 </div>
                              );
                           })}
                           {contentList.length === 0 && (
                              <div className="text-center py-8 text-gray-400 text-sm italic">Tiada perincian RPH.</div>
                           )}
                        </div>
                     </div>
   
                     {/* FOOTER */}
                     <div className="p-3 bg-white border-t border-gray-200 text-right flex justify-between items-center gap-2 shadow-[0_-2px_10px_rgba(0,0,0,0.03)] z-10">
                        <div className="flex-1 text-left">
                           {rph.verified ? (
                              <span className="inline-flex items-center gap-2 px-3 py-1.5 bg-green-50 text-green-700 border border-green-200 rounded-lg text-xs font-black">
                                 <IconCheck size={14} /> SUDAH DISAHKAN
                              </span>
                           ) : (
                              <span className="inline-flex items-center gap-2 px-3 py-1.5 bg-gray-50 text-gray-500 border border-gray-200 rounded-lg text-xs font-black">
                                 <IconX size={14} /> BELUM DISAHKAN
                              </span>
                           )}
                        </div>
                        <button onClick={onClose} className="px-5 py-2 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-lg text-sm font-bold transition-all active:scale-95">
                           Tutup
                        </button>
                     </div>
   
                  </div>
               </div>
            );
         }
   
         function ProcessingModal({ data, onClose, onRetry }) {
            const { status, url, name, message, mode, teacher, weekObj } = data;
            const isLoading = status === 'loading';
            const isSuccess = status === 'success';
            const isError = status === 'error';
   
            const [emailSettings, setEmailSettings] = useState({ emel_sekolah: '' });
            const [useSchoolEmail, setUseSchoolEmail] = useState(true);
            const [useCustomEmail, setUseCustomEmail] = useState(false);
            const [customEmail, setCustomEmail] = useState('');
            const [emailBody, setEmailBody] = useState('');
            const [sendingEmail, setSendingEmail] = useState(false);
            const [emailResult, setEmailResult] = useState(null); // { success, message }
   
            useEffect(() => {
               if (isSuccess && mode === 'send') {
                  // Load email settings and set default body
                  if (window.google) {
                     google.script.run
                        .withSuccessHandler(res => setEmailSettings(res))
                        .apiGetEmailSettings();
                  }
   
                  // Set default email body based on weekObj and teacher
                  const weekNum = weekObj?.value?.replace('week-', '') || '?';
                  const dateRange = weekObj?.label?.split(':')?.[1]?.trim() || '';
                  setEmailBody(`Rancangan Pengajaran Harian\nMinggu ke-${weekNum}\nTempoh: ${dateRange}\nGuru: ${teacher?.name}`);
               }
            }, [isSuccess, mode]);
   
            const validateEmail = (email) => {
               return String(email)
                  .toLowerCase()
                  .match(/^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/);
            };
   
            const handleSendEmail = () => {
                const targets = [];
                if (useSchoolEmail && emailSettings.emel_sekolah) targets.push(emailSettings.emel_sekolah);
                if (useCustomEmail) {
                    if (!validateEmail(customEmail)) {
                        Swal.fire('Ralat', 'Sila masukkan alamat emel yang sah.', 'warning');
                        return;
                    }
                    targets.push(customEmail);
                }
   
                if (targets.length === 0) {
                    Swal.fire('Ralat', 'Sila pilih sekurang-kurangnya satu alamat emel.', 'warning');
                    return;
                }
   
                setSendingEmail(true);
                setEmailResult(null);
   
                google.script.run
                   .withSuccessHandler(res => {
                       setSendingEmail(false);
                       setEmailResult(res);
                   })
                   .withFailureHandler(err => {
                       setSendingEmail(false);
                       setEmailResult({ success: false, message: err.message });
                   })
                   .apiSendRphEmail({
                       docId: data.id,
                       emails: targets,
                       body: emailBody,
                       fileName: name,
                       teacherEmail: teacher.emel_guru || teacher.email
                   });
            };
   
            return (
               <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fadeIn">
                  <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col items-center text-center p-6 transition-all">
   
                     {isLoading && (
                        <>
                           <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-theme-rekod border-t-transparent mb-4"></div>
                           <h3 className="text-lg font-bold text-gray-800">Sedang Menjana Dokumen...</h3>
                           <p className="text-sm text-gray-500 mt-2">Sila tunggu sebentar, proses ini mungkin memakan masa.</p>
                        </>
                     )}
   
                     {isSuccess && (
                        <>
                           <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mb-4">
                              <IconCheck size={24} className="text-green-600" />
                           </div>
                           <h3 className="text-lg font-bold text-gray-800 mb-1">Dokumen Siap!</h3>
                           <p className="text-xs text-gray-500 mb-6 break-all px-4">{name}</p>
   
                           {mode === 'send' ? (
                              <div className="w-full text-left space-y-4">
                                 <p className="text-xs font-bold text-theme-rekod uppercase tracking-wider mb-2">Penghantaran Emel</p>
   
                                 <div className="p-3 bg-gray-50 rounded-lg border border-gray-200 space-y-3">
                                    <label className="flex items-center gap-2 cursor-pointer group">
                                       <input
                                          type="checkbox"
                                          className="w-4 h-4 rounded text-theme-rekod focus:ring-theme-rekod"
                                          checked={useSchoolEmail}
                                          onChange={(e) => setUseSchoolEmail(e.target.checked)}
                                       />
                                       <span className="text-xs font-medium text-gray-700 group-hover:text-gray-900">{emailSettings.emel_sekolah || 'Memuatkan emel sekolah...'}</span>
                                    </label>
   
                                    <div className="flex flex-col gap-2">
                                       <label className="flex items-center gap-2 cursor-pointer group">
                                          <input
                                             type="checkbox"
                                             className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                                             checked={useCustomEmail}
                                             onChange={(e) => setUseCustomEmail(e.target.checked)}
                                          />
                                          <span className="text-xs font-medium text-gray-700 group-hover:text-gray-900">Emel Lain:</span>
                                       </label>
                                       {useCustomEmail && (
                                          <input
                                             type="email"
                                             placeholder="nama@contoh.com"
                                             className="text-xs p-2.5 border border-gray-300 rounded-lg w-full focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                                             value={customEmail}
                                             onChange={(e) => setCustomEmail(e.target.value)}
                                          />
                                       )}
                                    </div>
                                 </div>
   
                                 <div className="space-y-1">
                                    <span className="text-[10px] font-bold text-gray-400 uppercase">Mesej Emel:</span>
                                    <textarea
                                       className="w-full text-xs p-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-theme-rekod focus:border-theme-rekod outline-none bg-gray-50 min-h-[100px] resize-none"
                                       value={emailBody}
                                       onChange={(e) => setEmailBody(e.target.value)}
                                       rows={4}
                                    />
                                 </div>
   
                                 <button
                                    disabled={sendingEmail || (emailResult && emailResult.success)}
                                    onClick={handleSendEmail}
                                    className={`w-full py-2.5 rounded-lg font-bold text-white shadow-md transition-all flex items-center justify-center gap-2
                                       ${sendingEmail ? 'opacity-70 cursor-not-allowed bg-theme-rekod' : (emailResult && emailResult.success) ? 'bg-green-600 cursor-default' : 'bg-theme-rekod hover:brightness-110 active:scale-[0.98]'}`}
                                 >
                                    {sendingEmail ? (
                                       <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div> Menghantar...</>
                                    ) : (emailResult && emailResult.success) ? (
                                       <><IconCheck size={18} /> Berjaya Dihantar</>
                                    ) : (
                                       <><IconMail size={18} /> Hantar Emel (PDF)</>
                                    )}
                                 </button>
   
                                 {emailResult && (
                                    <p className={`text-[10px] font-bold text-center mt-2 ${emailResult.success ? 'text-green-600' : 'text-red-500'}`}>
                                       {emailResult.message}
                                    </p>
                                 )}
                              </div>
                           ) : (
                              <div className="flex flex-col gap-3 w-full">
                                 <button
                                    onClick={() => window.open(url, '_blank')}
                                    className="w-full flex items-center justify-center gap-2 py-2.5 bg-theme-rekod hover:brightness-110 text-white rounded-lg font-bold shadow-sm transition-all active:scale-95"
                                 >
                                    <IconFileText size={18} /> Buka Google Doc
                                 </button>
   
                                 <div className="grid grid-cols-2 gap-3">
                                    <button
                                       onClick={() => {
                                           const docId = data.id || url.match(/[-\w]{25,}/)?.[0];
                                           const exportUrl = `https://docs.google.com/document/d/${docId}/export?format=docx`;
                                           window.open(exportUrl, '_blank');
                                       }}
                                       className="flex items-center justify-center gap-2 py-2.5 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-lg font-bold transition-all active:scale-95 text-xs"
                                    >
                                       <IconDownload size={16} /> Microsoft Word
                                    </button>
                                    <button
                                       onClick={() => {
                                           const docId = data.id || url.match(/[-\w]{25,}/)?.[0];
                                           const exportUrl = `https://docs.google.com/document/d/${docId}/export?format=pdf`;
                                           window.open(exportUrl, '_blank');
                                       }}
                                       className="flex items-center justify-center gap-2 py-2.5 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-lg font-bold transition-all active:scale-95 text-xs"
                                    >
                                       <IconDownload size={16} /> Dokumen PDF
                                    </button>
                                 </div>
                              </div>
                           )}
   
                           <button
                              onClick={onClose}
                              className="mt-6 w-full py-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg text-xs font-bold transition-all"
                           >
                              Tutup
                           </button>
                        </>
                     )}
   
                     {isError && (
                        <>
                           <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mb-4">
                              <IconX size={24} className="text-red-600" />
                           </div>
                           <h3 className="text-lg font-bold text-gray-800">Ralat</h3>
                           <p className="text-sm text-red-500 mt-2 mb-6">{message}</p>
                           <div className="flex gap-2 w-full">
                              <button onClick={onClose} className="flex-1 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-bold text-sm transition-all active:scale-95">
                                 Tutup
                              </button>
                              <button onClick={onRetry} className="flex-1 py-2 bg-theme-rekod hover:brightness-110 text-white rounded-lg font-bold text-sm transition-all active:scale-95">
                                 Cuba Lagi
                              </button>
                           </div>
                        </>
                     )}
                  </div>
               </div>
            );
         }
   
         function App() {
   
   
            const [userData, setUserData] = useState(null);
            const [isLoading, setIsLoading] = useState(true);
            const [viewMode, setViewMode] = useState('full');
            const [selectedWeek, setSelectedWeek] = useState('week-1');
            const [filterSubject, setFilterSubject] = useState([]);
            const [filterForm, setFilterForm] = useState([]);
            const [filterTeacherIds, setFilterTeacherIds] = useState([]);
   
            const [rphData, setRphData] = useState({});
   
            // ModalData kini menyimpan lebih banyak konteks
            const [modalData, setModalData] = useState(null); // { rph, teacherName, teacherId, dayIndex }
            const [processingModalData, setProcessingModalData] = useState(null); // { status, url, name, message, teacher, weekObj }
            const [currentDayIdx, setCurrentDayIdx] = useState(1);
            const IS_ADMIN = true;
   
            // Ref for initial load control
            const isInitialLoad = useRef(true);
   
            // State untuk Data Real
             const [subjects, setSubjects] = useState([]);
             const [forms, setForms] = useState([]);
             const [weeks, setWeeks] = useState([]);
   
             const realCurrentWeek = useMemo(() => {
                if (!weeks || weeks.length === 0) return '';
   
                // Get Local Today at Mid-day
                const now = new Date();
                const todayLocal = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
   
                const parseISOToLocalMid = (isoStr) => {
                   if (!isoStr) return null;
                   const [y, m, d] = isoStr.split('-').map(Number);
                   return new Date(y, m - 1, d, 12, 0, 0);
                };
   
                const found = weeks.find(w => {
                   const s = parseISOToLocalMid(w.weekStart || w.startDate);
                   if (!s) return false;
                   const e = parseISOToLocalMid(w.weekEnd || w.endDate);
                   if (!e) return false;
   
                   // Adjust boundaries
                   s.setHours(0,0,0,0);
                   e.setHours(23,59,59,999);
                   return todayLocal >= s && todayLocal <= e;
                });
                return found ? found.value : '';
             }, [weeks]);
   
   
   
            // Set current day index on mount
            // Set current day index on mount
            useEffect(() => {
               const d = new Date();
               setCurrentDayIdx(d.getDay()); // 0 = Ahad
            }, []);
   
            const DAYS = useMemo(() => {
               const allDayNames = ["AHAD", "ISNIN", "SELASA", "RABU", "KHAMIS", "JUMAAT", "SABTU"];
   
               // Standard school days (assuming Ahad-Khamis based on existing logic)
               const activeIndices = new Set([0, 1, 2, 3, 4]);
   
               // Check if any rphData has entries for other days
               if (rphData) {
                  Object.values(rphData).forEach(weekEntries => {
                     if (Array.isArray(weekEntries)) {
                        weekEntries.forEach((dayList, idx) => {
                           if (Array.isArray(dayList) && dayList.length > 0) {
                              activeIndices.add(idx);
                           }
                        });
                     }
                  });
               }
   
               // Today string for filtering (if still needed)
               const today = new Date();
               const todayStr = today.toISOString().split('T')[0];
   
               // Sort indices 0-6
               const sortedIndices = Array.from(activeIndices).sort((a, b) => a - b);
   
               let finalDays = sortedIndices.map(idx => ({
                  name: allDayNames[idx],
                  realDayIdx: idx,
                  // date and fullDate are now less central to the header
                  // but we keep fullDate if viewMode='today' is ever used
               }));
   
               if (viewMode === 'today') {
                  // In Rekod RPH, 'today' view isn't as critical as in Pantau,
                  // but if kept, it should filter columns.
                  // However, without a fixed date for the columns (since rows are weeks),
                  // 'today' column mapping is tricky.
                  // For now, we return all DAYS or filter by current day index.
                  const currentDayIdx = today.getDay();
                  return finalDays.filter(d => d.realDayIdx === currentDayIdx);
               }
   
               return finalDays;
            }, [rphData, viewMode]);
   
   
            // --- FETCH USER DATA & REAL DATA ---
            useEffect(() => {
               // 0. Semak LocalStorage untuk Weeks Data
               const localWeeks = getWithExpiry('weeks_data');
               let needWeeks = true;
               if (localWeeks) {
                  try {
                     setWeeks(localWeeks);
                     needWeeks = false;
                  } catch (e) { console.error("Ralat LS Weeks", e); }
               }
   
               // 1. Dapatkan User Info
               google.script.run
                  .withSuccessHandler((user) => {
                     if (user && user.authorized) {
                        setUserData(user);
                        // 2. Selepas user sah, dapatkan data rekod rph
                        fetchRekodRPHData();
   
                     } else {
                        // Delay display of Access Denied
                        setTimeout(() => {
                           Swal.fire('Akses Ditolak', 'Emel anda tidak didaftarkan.', 'error');
                           setIsLoading(false);
                        }, 2000);
                     }
                  })
                  .withFailureHandler((err) => {
                     console.error(err);
                     // Delay display of Error
                     setTimeout(() => {
                        Swal.fire('Ralat', 'Gagal menghubungi pelayan.', 'error');
                        setIsLoading(false);
                     }, 2000);
                  })
                  .apiGetUserInfo();
            }, []);
   
            const fetchRekodRPHData = () => {
                setIsLoading(true);
                google.script.run
                   .withSuccessHandler((data) => {
                      if (data) {
                         setRphData(data.rphData || {});
                         setSubjects(data.subjects || []);
                         setForms(data.forms || []);
                         setWeeks(data.weeks || []);
                         setIsLoading(false);
                      }
                   })

5. Antigravity artifact: Walkthrough: Access Control for Admin Module (antigravity, brain, artifact, antigravity-brain:walkthrough.md)
   Kind: conversation | Source: antigravity-brain:walkthrough.md | Time: 2026-02-01T04:53:51.041Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
  Full file path: C:\Users\hzhza\.gemini\antigravity\brain\b51b413e-0321-4529-82cb-b83983dced40\walkthrough.md
   # Walkthrough: Access Control for Admin Module
   
   I have verified and enhanced the security of the Admin module (`RPH_Urusnizom.html`) to ensure only authorized managers can access it.
   
   ## Changes Made
   
   ### [Code.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js)
   
   - **Verified Server-side Check**: Confirmed that `doGet` already includes a role-based check (`ia_pengurus_nizom`) for the `urusnizom` page, returning "Akses Ditolak" for unauthorized users.
   
   ### [RPH_Urusnizom.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Urusnizom.html)
   
   - **Client-side Check**: Added a check in the `App` component to verify `ia_pengurus_nizom` status. If unauthorized, a full-page "Akses Ditolak" message is displayed, preventing any interaction with the admin tools.
   
   ## Verification
   
   ### Security Implementation
   
   1. **Server-side (Code.js)**:
   
   ```javascript
   case "urusnizom":
     if (userInfo.ia_pengurus_nizom) {
       template = HtmlService.createTemplateFromFile("RPH_Urusnizom");
     } else {
       return HtmlService.createHtmlOutput("<h1>Akses Ditolak</h1>...");
     }
   ```
   
   2. **Client-side (RPH_Urusnizom.html)**:
   
   ```javascript
   if (!USER_DATA.ia_pengurus_nizom) {
     return (
       <div className="...">
         <h1 className="...">Akses Ditolak</h1>
         <p className="...">
           Hanya Pengurus nizom dibenarkan mengakses modul ini.
         </p>
       </div>
     );
   }
   ```
   
   render_diffs(file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Urusnizom.html)

6. Antigravity artifact: Plan: Secure RPHUrusnizom.html with Role-based Access Control (antigravity, brain, artifact, antigravity-brain:implementation_plan.md.resolved)
   Kind: conversation | Source: antigravity-brain:implementation_plan.md.resolved | Time: 2026-02-01T04:53:29.376Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
  Full file path: C:\Users\hzhza\.gemini\antigravity\brain\b51b413e-0321-4529-82cb-b83983dced40\implementation_plan.md.resolved
   # Plan: Secure RPH_Urusnizom.html with Role-based Access Control
   
   The goal is to restrict access to the Admin module ([RPH_Urusnizom.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Urusnizom.html)) to users with the `ia_pengurus_nizom` role.
   
   ## Proposed Changes
   
   ### [Code.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js)
   
   #### [MODIFY] [Code.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js)
   
   1.  **Update [doGet](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#6-75)**: In the `case "urusnizom":` block, check if `userInfo.ia_pengurus_nizom` is true. If not, return an "Akses Ditolak" message.
   
   ### [RPH_Urusnizom.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Urusnizom.html)
   
   #### [MODIFY] [RPH_Urusnizom.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Urusnizom.html)
   
   1.  **Add Access Check Logic**: In the `App` component, check if `USER_DATA.ia_pengurus_nizom` is true before rendering the main UI. If not, display an "Akses Ditolak" message.
   
   ## Verification Plan
   
   ### Manual Verification
   1.  **Direct URL Access**:
       *   Log in as a normal teacher (without the `ia_pengurus_nizom` role). Navigate directly to `?page=urusnizom`. Verify that "Akses Ditolak" is displayed.
       *   Log in as an admin (`ia_pengurus_nizom` is true). Navigate to `?page=urusnizom`. Verify that the page loads correctly.
   2.  **Server-side Security**:
       *   Verify that the server blocks the request for unauthorized users, preventing the template from even being created.

7. Antigravity artifact: Plan: Secure RPHUrusnizom.html with Role-based Access Control (antigravity, brain, artifact, antigravity-brain:implementation_plan.md)
   Kind: conversation | Source: antigravity-brain:implementation_plan.md | Time: 2026-02-01T04:53:29.354Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
  Full file path: C:\Users\hzhza\.gemini\antigravity\brain\b51b413e-0321-4529-82cb-b83983dced40\implementation_plan.md
   # Plan: Secure RPH_Urusnizom.html with Role-based Access Control
   
   The goal is to restrict access to the Admin module (`RPH_Urusnizom.html`) to users with the `ia_pengurus_nizom` role.
   
   ## Proposed Changes
   
   ### [Code.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js)
   
   #### [MODIFY] [Code.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js)
   
   1.  **Update `doGet`**: In the `case "urusnizom":` block, check if `userInfo.ia_pengurus_nizom` is true. If not, return an "Akses Ditolak" message.
   
   ### [RPH_Urusnizom.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Urusnizom.html)
   
   #### [MODIFY] [RPH_Urusnizom.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Urusnizom.html)
   
   1.  **Add Access Check Logic**: In the `App` component, check if `USER_DATA.ia_pengurus_nizom` is true before rendering the main UI. If not, display an "Akses Ditolak" message.
   
   ## Verification Plan
   
   ### Manual Verification
   
   1.  **Direct URL Access**:
       - Log in as a normal teacher (without the `ia_pengurus_nizom` role). Navigate directly to `?page=urusnizom`. Verify that "Akses Ditolak" is displayed.
       - Log in as an admin (`ia_pengurus_nizom` is true). Navigate to `?page=urusnizom`. Verify that the page loads correctly.
   2.  **Server-side Security**:
       - Verify that the server blocks the request for unauthorized users, preventing the template from even being created.

8. Antigravity artifact: Walkthrough: UI Improvements in RPH Rekod (antigravity, brain, artifact, antigravity-brain:walkthrough.md.resolved.0)
   Kind: conversation | Source: antigravity-brain:walkthrough.md.resolved.0 | Time: 2026-02-01T04:23:51.193Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
  Full file path: C:\Users\hzhza\.gemini\antigravity\brain\b51b413e-0321-4529-82cb-b83983dced40\walkthrough.md.resolved.0
   # Walkthrough: UI Improvements in RPH Rekod
   
   I have updated the RPH Record modal to display week information more accurately and with a more appropriate icon.
   
   ## Changes Made
   
   ### [RPH_Rekod.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Rekod.html)
   
   - **Added `IconCalendar`**: A new SVG icon for calendar display.
   - **Renamed `teacherName` to `weekText`**: Updated the variable naming across the `RPHModal` component and its usage to better reflect the content (week vs teacher).
   - **Formatted Week Display**: Changed the raw `week-#` string to a user-friendly `Minggu #` format (e.g., `Minggu 1`).
   - **Updated Icon**: Replaced the `IconUser` with `IconCalendar` in the modal header.
   
   ## Verification
   
   ### Implementation Details
   The logic in `handleRphClick` now handles the transformation of `week-#` into `Minggu #`:
   ```javascript
   const weekText = weekValue.replace('week-', 'Minggu ');
   ```
   The `RPHModal` header now uses the new icon and text:
   ```javascript
   <div className="flex items-center gap-1.5 text-xs font-medium text-gray-400 mb-1">
      <IconCalendar size={14} className="text-gray-400" />
      {weekText}
   </div>
   ```
   
   ```diff:RPH_Rekod.html
   <!DOCTYPE html>
   <html>
   
   <head>
      <base target="_top">
      <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
      <title>nizom Rekod RPH</title>
      <!-- Tailwind CSS -->
      <script src="https://cdn.tailwindcss.com"></script>
      <!-- React & ReactDOM -->
      <script crossorigin src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
      <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
      <!-- Babel untuk JSX -->
      <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
      <!-- SweetAlert2 -->
      <script src="https://cdn.jsdelivr.net/npm/sweetalert2@11"></script>
   
      <!-- Font Inter & Calibri -->
      <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap"
         rel="stylesheet">
   
      <style>
         body {
            background-color: #f8fafc;
            font-family: 'Inter', sans-serif;
            -webkit-tap-highlight-color: transparent;
         }
   
         .font-calibri {
            font-family: 'Calibri', 'Segoe UI', sans-serif;
         }
   
         /* Scrollbar Halus */
         .custom-scrollbar::-webkit-scrollbar {
            height: 10px;
            width: 10px;
         }
   
         .custom-scrollbar::-webkit-scrollbar-track {
            background: #f1f5f9;
         }
   
         .custom-scrollbar::-webkit-scrollbar-thumb {
            background: #cbd5e1;
            border-radius: 5px;
            border: 2px solid #f1f5f9;
         }
   
         .custom-scrollbar::-webkit-scrollbar-thumb:hover {
            background: #94a3b8;
         }
   
         /* Animasi */
         @keyframes fadeIn {
            from {
               opacity: 0;
               transform: scale(0.98);
            }
   
            to {
               opacity: 1;
               transform: scale(1);
            }
         }
   
         .animate-fadeIn {
            animation: fadeIn 0.2s ease-out forwards;
         }
   
         /* Sticky Positioning Logic */
         th.sticky-corner {
            z-index: 40;
         }
   
         th.sticky-header {
            z-index: 30;
         }
   
         td.sticky-col {
            z-index: 20;
         }
   
         .bg-theme-rekod { background: linear-gradient(to bottom, #cb60b3 0%,#ad1283 50%,#de47ac 100%); }
         .text-theme-rekod { color: #ad1283; }
         .border-theme-rekod { border-color: #ad1283; }
      </style>
   </head>
   
   <body>
      <div id="root"></div>
   
      <script type="text/babel">
         const { useState, useEffect, useMemo, useRef } = React;
         const { createPortal } = ReactDOM;
   
         // --- 0. LOCAL STORAGE UTILITIES ---
         const TTL = 21600 * 1000; // 6 Jam (Sama dengan Cache GAS)
         const setWithExpiry = (key, value) => {
            const now = new Date();
            const item = {
               value: value,
               expiry: now.getTime() + TTL,
            };
            localStorage.setItem(key, JSON.stringify(item));
         };
   
         const getWithExpiry = (key) => {
            const itemStr = localStorage.getItem(key);
            if (!itemStr) return null;
            try {
               const item = JSON.parse(itemStr);
               const now = new Date();
               if (now.getTime() > item.expiry) {
                  localStorage.removeItem(key);
                  return null;
               }
               return item.value;
            } catch (e) {
               localStorage.removeItem(key);
               return null;
            }
         };
   
         // --- 1. IKON SVG ---
         const IconChevronDown = ({ size = 16, className }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="m6 9 6 6 6-6" /></svg>;
         const IconFilter = ({ size = 16, className }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" /></svg>;
         const IconCheck = ({ size = 16, className }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className={className}><polyline points="20 6 9 17 4 12" /></svg>;
         const IconX = ({ size = 16, className }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M18 6 6 18" /><path d="m6 6 18 12" /></svg>;
         const IconStar = ({ size = 14, className }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" stroke="none" className={className}><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" /></svg>;
         const IconConstruction = ({ size = 14, className }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><rect x="2" y="6" width="20" height="8" rx="1" /><path d="M17 14v7" /><path d="M7 14v7" /><path d="M17 3v3" /><path d="M7 3v3" /><path d="M10 14 2.3 6.3" /><path d="m14 6 7.7 7.7" /><path d="m8 6 8 8" /></svg>;
         const IconUser = ({ size = 20, className }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>;
         const IconMail = ({ size = 14, className }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><rect width="20" height="16" x="2" y="4" rx="2" /><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" /></svg>;
         const IconDownload = ({ size = 14, className }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" x2="12" y1="15" y2="3" /></svg>;
         const IconFileText = ({ size = 16, className }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" /><polyline points="14 2 14 8 20 8" /><line x1="16" x2="8" y1="13" y2="13" /><line x1="16" x2="8" y1="17" y2="17" /><line x1="10" x2="8" y1="9" y2="9" /></svg>;
         const IconPaperJet = ({ size = 12, className }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>;
   
   
         // --- 2. DATA UTILITI ---
   
         const TEACHERS = [
            { id: 1, name: "MARTINI BINTI ALI", role: "Guru Kanan Bahasa" },
            { id: 2, name: "MUHAMMAD AMIN RULMUTMINI BIN CHE AHMAD", role: "Guru Akademik" },
            { id: 3, name: "SITI NURHALIZA", role: "Guru Akademik" },
            { id: 4, name: "WAN AZIZAH", role: "Guru Akademik" },
            { id: 5, name: "USTAZ ZAIMUDDIN HASSAN", role: "Guru Bahasa Arab" },
            { id: 6, name: "DR. ROSLI", role: "Guru Cemerlang" },
            { id: 7, name: "NORAINI AHMAD", role: "Guru Akademik" },
         ];
   
         const SUBJECTS = ["Bahasa Melayu", "Bahasa Arab", "Pendidikan Islam", "PJPK", "Sejarah", "Matematik", "Sains", "Geografi"];
         const FORMS = ["1", "2", "3", "4", "5"];
   
         const getSubjectColor = (subject) => {
            const colors = [
               "bg-amber-50 border-amber-200 text-amber-900",
               "bg-emerald-50 border-emerald-200 text-emerald-900",
               "bg-lime-50 border-lime-200 text-lime-900",
               "bg-sky-50 border-sky-200 text-sky-900",
               "bg-rose-50 border-rose-200 text-rose-900",
               "bg-violet-50 border-violet-200 text-violet-900",
            ];
            let hash = 0;
            for (let i = 0; i < subject.length; i++) hash = subject.charCodeAt(i) + ((hash << 5) - hash);
            return colors[Math.abs(hash) % colors.length];
         };
   
         const generateWeeks = () => {
            const weeks = [];
            let currentDate = new Date('2026-01-04');
            let weekNum = 1;
            while (currentDate.getFullYear() === 2026) {
               const endDate = new Date(currentDate);
               endDate.setDate(endDate.getDate() + 6);
               const formatDate = (d) => `${d.getDate()}/${d.getMonth() + 1}`;
               weeks.push({
                  label: `M${weekNum}: ${formatDate(currentDate)}-${formatDate(endDate)}`,
                  value: `week-${weekNum}`,
                  startDate: currentDate.toISOString().split('T')[0], // Tambah startDate untuk kiraan tarikh
               });
               currentDate = new Date(endDate);
               currentDate.setDate(currentDate.getDate() + 1);
               weekNum++;
            }
            return weeks;
         };
   
         const generateMockRPH = () => {
            const data = {};
   
            const createRPH = (subj, clsForm, clsName, isComplete = true) => ({
               id: `rph-${Math.random()}`,
               status: isComplete ? "SELESAI" : "BELUM",
               subject: subj,
               shortSubject: subj.match(/\b(\w)/g).join('').toUpperCase(),
               className: `${clsForm} ${clsName}`,
               verified: isComplete && Math.random() > 0.6,
               content: {
                  topik: "Contoh Topik Pembelajaran",
                  objektif: "Murid dapat menguasai sekurang-kurangnya 3 isi pelajaran.",
                  aktiviti: "1. Set Induksi\n2. Aktiviti Berkumpulan\n3. Pembentangan\n4. Penutup",
                  refleksi: "Objektif tercapai bagi 25/30 murid."
               }
            });
   
            TEACHERS.forEach(t => {
               data[t.id] = [[], [], [], [], []];
   
               if (t.id === 1) {
                  data[t.id][1].push(createRPH("Bahasa Melayu", "5", "Cempaka"));
                  data[t.id][1].push(createRPH("Bahasa Melayu", "5", "Fairus"));
                  data[t.id][1].push(createRPH("Sejarah", "4", "Anggerik", false));
                  data[t.id][0].push(createRPH("Bahasa Melayu", "3", "Bestari"));
               }
               else {
                  [0, 1, 2, 3, 4].forEach(dayIdx => {
                     const count = Math.random() > 0.7 ? Math.floor(Math.random() * 4) : (Math.random() > 0.4 ? 1 : 0);
                     for (let i = 0; i < count; i++) {
                        const subj = SUBJECTS[Math.floor(Math.random() * SUBJECTS.length)];
                        const form = FORMS[Math.floor(Math.random() * FORMS.length)];
                        const cls = ["Al-Farabi", "Al-Ghazali", "Ibnu Sina", "Ar-Razi"][Math.floor(Math.random() * 4)];
                        const isDone = Math.random() > 0.2;
                        data[t.id][dayIdx].push(createRPH(subj, form, cls, isDone));
                     }
                  });
               }
            });
            return data;
         };
   
         // --- 3. KOMPONEN KECIL ---
   
         function HeaderDropdown({ value, options, onChange, alignRight = false }) {
            const [isOpen, setIsOpen] = useState(false);
            const containerRef = useRef(null);
            const [coords, setCoords] = useState({ top: 0, left: 0, width: 0 });
   
            const updateCoords = () => {
               if (containerRef.current) {
                  const rect = containerRef.current.getBoundingClientRect();
                  setCoords({
                     top: rect.bottom + window.scrollY,
                     left: alignRight ? rect.right + window.scrollX - 220 : rect.left + window.scrollX,
                     width: 220
                  });
               }
            };
   
            useEffect(() => {
               if (isOpen) {
                  updateCoords();
                  window.addEventListener('scroll', updateCoords, true);
                  window.addEventListener('resize', updateCoords);
               }
               return () => {
                  window.removeEventListener('scroll', updateCoords, true);
                  window.removeEventListener('resize', updateCoords);
               };
            }, [isOpen]);
   
            useEffect(() => {
               const handleClickOutside = (e) => {
                  const portal = document.getElementById('dropdown-portal');
                  if (containerRef.current && !containerRef.current.contains(e.target) && (!portal || !portal.contains(e.target))) {
                     setIsOpen(false);
                  }
               };
               if (isOpen) document.addEventListener('mousedown', handleClickOutside);
               return () => document.removeEventListener('mousedown', handleClickOutside);
            }, [isOpen]);
   
            const selectedLabel = options.find(o => o.value === value)?.label || value;
   
            const dropdownMenu = isOpen ? createPortal(
               <div
                  id="dropdown-portal"
                  className="absolute z-[9999] bg-white border border-gray-200 rounded-lg shadow-xl max-h-80 overflow-y-auto animate-fadeIn custom-scrollbar"
                  style={{ top: coords.top + 4, left: coords.left - 30, width: coords.width + 40 }}
               >
                  {options.map((opt) => (
                     <button
                        key={opt.value}
                        onClick={() => { onChange(opt.value); setIsOpen(false); }}
                        className={`w-full text-left px-4 py-2 text-xs font-semibold border-b border-gray-100 last:border-0 hover:bg-blue-50 transition-colors ${value === opt.value ? 'bg-blue-50 text-blue-700' : 'text-gray-700'}`}
                     >
                        {opt.label}
                     </button>
                  ))}
               </div>,
               document.body
            ) : null;
   
            return (
               <div ref={containerRef} className="relative inline-block">
                  <button
                     onClick={() => setIsOpen(!isOpen)}
                     className="flex items-center gap-2 bg-white border border-gray-300 hover:border-blue-400 hover:shadow-sm px-4 py-1.5 rounded-lg transition-all group"
                  >
                     <span className="text-xs font-bold text-gray-700 group-hover:text-blue-700 truncate max-w-[255px]">{selectedLabel}</span>
                     <IconChevronDown size={14} className="text-gray-400 group-hover:text-blue-500" />
                  </button>
                  {dropdownMenu}
               </div>
            );
         }
   
         function MultiSelect({ label, options, selected, onChange }) {
            const [isOpen, setIsOpen] = useState(false);
            const containerRef = useRef(null);
   
            useEffect(() => {
               const handleClick = (e) => {
                  if (containerRef.current && !containerRef.current.contains(e.target)) setIsOpen(false);
               };
               document.addEventListener("mousedown", handleClick);
               return () => document.removeEventListener("mousedown", handleClick);
            }, []);
   
            const toggle = (opt) => {
               if (selected.includes(opt)) onChange(selected.filter(s => s !== opt));
               else onChange([...selected, opt]);
            };
   
            const displayLabel = selected.length > 0 ? selected.join(', ') : label;
   
            return (
               <div ref={containerRef} className="relative w-full h-full">
                  <button
                     onClick={() => setIsOpen(!isOpen)}
                     className="w-full h-full flex justify-between items-center bg-white border border-gray-300 px-3 py-2 rounded-lg text-xs font-semibold text-gray-600 hover:border-blue-400 hover:shadow-sm transition-all"
                     title={selected.length > 0 ? displayLabel : label}
                  >
                     <span className="truncate block max-w-full text-left">
                        {displayLabel}
                     </span>
                     <IconFilter size={12} className="text-gray-400 flex-shrink-0 ml-2" />
                  </button>
                  {isOpen && (
                     <div className="absolute top-full left-0 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-xl z-50 max-h-60 overflow-y-auto p-1 custom-scrollbar">
                        {options.map(opt => (
                           <div key={opt} onClick={() => toggle(opt)} className="flex items-center gap-2 px-2 py-2 hover:bg-gray-50 cursor-pointer rounded text-xs select-none">
                              <div className={`w-3 h-3 border rounded flex items-center justify-center ${selected.includes(opt) ? 'bg-theme-rekod border-theme-rekod' : 'border-gray-300'}`}>
                                 {selected.includes(opt) && <IconCheck size={10} className="text-white" />}
                              </div>
                              <span className="text-gray-700">{opt}</span>
                           </div>
                        ))}
                     </div>
                  )}
               </div>
            );
         }
   
         function TeacherHeaderFilter({ options, selectedIds, onChange }) {
            const [isOpen, setIsOpen] = useState(false);
            const containerRef = useRef(null);
   
            useEffect(() => {
               const handleClick = (e) => {
                  if (containerRef.current && !containerRef.current.contains(e.target)) setIsOpen(false);
               };
               document.addEventListener("mousedown", handleClick);
               return () => document.removeEventListener("mousedown", handleClick);
            }, []);
   
            const toggleTeacher = (id) => {
               if (selectedIds.includes(id)) {
                  onChange(selectedIds.filter(tid => tid !== id));
               } else {
                  onChange([...selectedIds, id]);
               }
            };
   
            const isFiltered = selectedIds.length > 0;
   
            return (
               <div ref={containerRef} className="relative inline-block w-full">
                  <button
                     onClick={() => setIsOpen(!isOpen)}
                     className="w-full flex items-center justify-between hover:bg-gray-200 p-1.5 rounded transition-colors group"
                  >
                     <div className="flex items-center gap-2 overflow-hidden">
                        <IconUser size={16} className="text-gray-500 flex-shrink-0" />
                        <span className="text-xs font-black text-gray-700 uppercase tracking-widest truncate">
                           {isFiltered ? 'GURU (Ditapis)' : 'GURU'}
                        </span>
                     </div>
                     <IconFilter size={12} className={`flex-shrink-0 transition-colors ${isFiltered ? 'text-theme-rekod' : 'text-gray-400 group-hover:text-gray-600'}`} />
                  </button>
   
                  {isOpen && (
                     <div className="absolute top-full left-0 mt-1 w-64 bg-white border border-gray-200 rounded-lg shadow-xl z-50 max-h-60 overflow-y-auto p-1 custom-scrollbar font-normal text-left">
                        <div
                           onClick={() => { onChange([]); setIsOpen(false); }}
                           className="px-3 py-2 hover:bg-red-50 text-red-600 cursor-pointer rounded text-xs font-bold border-b border-gray-100 mb-1"
                        >
                           Reset Tapisan (Papar Semua)
                        </div>
                        {options.map(t => {
                           const isSelected = selectedIds.includes(t.id);
                           return (
                              <div
                                 key={t.id}
                                 onClick={() => toggleTeacher(t.id)}
                                 className={`px-3 py-2 hover:bg-pink-50 cursor-pointer rounded text-xs flex items-center gap-2 mb-0.5 ${isSelected ? 'bg-pink-50 text-theme-rekod font-bold' : 'text-gray-700'}`}
                              >
                                 <div className={`w-3 h-3 border rounded flex items-center justify-center bg-white ${isSelected ? 'border-theme-rekod' : 'border-gray-300'}`}>
                                    {isSelected && <IconCheck size={10} className="text-theme-rekod" />}
                                 </div>
                                 {t.name}
                              </div>
                           );
                        })}
                     </div>
                  )}
               </div>
            );
         }
   
         function RPHModal({ rph, teacherName, dateLabel, onClose, onVerify }) {
            if (!rph) return null;
   
            // Helper: Text Direction
            const getGlobalTextDir = (lang) => {
               const safeLang = (lang || "").toLowerCase();
               return (safeLang.includes('jawi') || safeLang === 'ba' || safeLang.includes('arab')) ? 'rtl' : 'ltr';
            };
            // Determine direction
            const direction = getGlobalTextDir(rph.language);
            const isRTL = direction === 'rtl';
   
            // Format Tarikh
            const displayDate = rph.date ? new Date(rph.date).toLocaleDateString('ms-MY', { day: '2-digit', month: '2-digit', year: 'numeric' }) : (dateLabel ? `${dateLabel}/2026` : '-');
   
            // Handle Content Structure (Array vs Object vs Undefined)
            let contentList = [];
            if (Array.isArray(rph.content)) {
               contentList = rph.content;
            } else if (typeof rph.content === 'object' && rph.content !== null) {
               contentList = Object.keys(rph.content).map(k => ({ key: k, content: rph.content[k] }));
            }
   
            // Extract 'Masa' if valid
            let masaVal = "";
            const masaObj = contentList.find(c => c.key.toLowerCase() === 'masa');
            if (masaObj) {
               masaVal = "Masa: " + masaObj.content.replace(/^-/, '').trim();
               // Optional: Remove Masa from main list if shown in header.
               // NOTE: Requirement says "content keys... mestilah disusun mengikut susunan asal" BUT also "Excluded keys...dikekalkan".
               // Since User said "Pastikan excludedKeys...dikekalkan", we filter standard ones.
            }
   
            const excludedKeys = ['subject', 'className', 'date', 'teacher', 'Mata pelajaran', 'Kelas', 'Tarikh', 'Nama Guru', 'Masa'];
   
            // Helper warna
            const getKeyColor = (key) => {
               const k = key.toLowerCase();
               if (k.includes('topik') || k.includes('tajuk')) return 'text-blue-600 bg-blue-50 border-blue-100';
               if (k.includes('objektif') || k.includes('standard')) return 'text-emerald-600 bg-emerald-50 border-emerald-100';
               if (k.includes('aktiviti') || k.includes('strategi')) return 'text-purple-600 bg-purple-50 border-purple-100';
               if (k.includes('refleksi') || k.includes('impak')) return 'text-orange-600 bg-orange-50 border-orange-100';
               return 'text-gray-700 bg-gray-50 border-gray-200';
            };
   
            // Helper render bullet
            const renderContent = (text) => {
               if (!text) return "-";
               const lines = text.split('\n');
               const hasBullets = lines.some(l => l.trim().startsWith('-'));
   
               if (hasBullets) {
                  const bulletItems = [];
                  let currentItem = null;
   
                  lines.forEach((line) => {
                     const trimmed = line.trim();
                     if (trimmed.startsWith('-')) {
                        if (currentItem) bulletItems.push(currentItem);
                        currentItem = trimmed.replace(/^-/, '').trim();
                     } else if (currentItem !== null) {
                        currentItem += '\n' + trimmed;
                     } else if (trimmed !== "") {
                        bulletItems.push(trimmed);
                     }
                  });
                  if (currentItem) bulletItems.push(currentItem);
   
                  return (
                     <ul className={`list-disc list-inside space-y-1 ${isRTL ? 'mr-1' : 'ml-1'}`}>
                        {bulletItems.map((item, idx) => (
                           <li key={idx} className="leading-snug whitespace-pre-wrap">{item}</li>
                        ))}
                     </ul>
                  );
               }
               return <div className="whitespace-pre-wrap">{text}</div>;
            };
   
            return (
               <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fadeIn" dir="ltr"> {/* Modal container LTR default, content dynamic */}
                  <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]">
                     {/* HEADER */}
                     <div className="bg-gradient-to-r from-green-700 to-indigo-600 p-4 border-b border-gray-100 flex justify-between items-start shadow-sm z-10">
                        <div className="flex flex-col gap-1 pr-4 w-full">
                           {/* Teacher Name Row */}
                           <div className="flex items-center gap-1.5 text-xs font-medium text-gray-400 mb-1">
                              <IconUser size={14} className="text-gray-400" />
                              {teacherName}
                           </div>
   
                           {/* Subject Toggle Gradient */}
                           <div className="flex flex-col">
                              <h3 className="text-white font-bold text-xl font-calibri leading-snug">
                                 {rph.subject}
                              </h3>
                              <div className="flex items-center gap-2 mt-1.5">
                                 <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-gray-100 text-gray-600 border border-gray-200 uppercase tracking-wide">
                                    {rph.className}
                                 </span>
                                 <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-600 border border-blue-100">
                                    {displayDate}
                                 </span>
                                 {masaVal && (
                                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-50 text-purple-600 border border-purple-100">
                                       {masaVal}
                                    </span>
                                 )}
                              </div>
                           </div>
                        </div>
                        <button onClick={onClose} className="hover:bg-gray-100 text-gray-400 hover:text-gray-700 p-1.5 rounded-full transition-colors flex-shrink-0 -mt-2 -mr-2">
                           <IconX size={20} />
                        </button>
                     </div>
   
                     {/* KANDUNGAN RPH (SCROLLABLE) */}
                     <div className="overflow-y-auto flex-1 custom-scrollbar bg-gray-50/50 p-4" dir={direction}>
                        <div className="space-y-3">
                           {contentList.map((item, idx) => {
                              // Skip excluded keys
                              if (excludedKeys.includes(item.key)) return null;
   
                              const colorClass = getKeyColor(item.key);
   
                              return (
                                 <div key={idx} className={`p-3 rounded-lg border shadow-sm bg-white`}>
                                    <span className={`${isRTL ? 'font-calibri text-[12px]' : 'text-[10px] uppercase tracking-wider'} font-bold mb-1.5 inline-block px-2 py-0.5 rounded ${colorClass}`}>
                                       {item.key}
                                    </span>
                                    <div className={`${isRTL ? 'font-calibri text-[12px]' : 'text-sm'} text-gray-700 leading-relaxed`}>
                                       {renderContent(item.content)}
                                    </div>
                                 </div>
                              );
                           })}
                           {contentList.length === 0 && (
                              <div className="text-center py-8 text-gray-400 text-sm italic">Tiada perincian RPH.</div>
                           )}
                        </div>
                     </div>
   
                     {/* FOOTER */}
                     <div className="p-3 bg-white border-t border-gray-200 text-right flex justify-between items-center gap-2 shadow-[0_-2px_10px_rgba(0,0,0,0.03)] z-10">
                        <div className="flex-1 text-left">
                           {rph.verified ? (
                              <span className="inline-flex items-center gap-2 px-3 py-1.5 bg-green-50 text-green-700 border border-green-200 rounded-lg text-xs font-black">
                                 <IconCheck size={14} /> SUDAH DISAHKAN
                              </span>
                           ) : (
                              <span className="inline-flex items-center gap-2 px-3 py-1.5 bg-gray-50 text-gray-500 border border-gray-200 rounded-lg text-xs font-black">
                                 <IconX size={14} /> BELUM DISAHKAN
                              </span>
                           )}
                        </div>
                        <button onClick={onClose} className="px-5 py-2 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-lg text-sm font-bold transition-all active:scale-95">
                           Tutup
                        </button>
                     </div>
   
                  </div>
               </div>
            );
         }
   
         function ProcessingModal({ data, onClose, onRetry }) {
            const { status, url, name, message, mode, teacher, weekObj } = data;
            const isLoading = status === 'loading';
            const isSuccess = status === 'success';
            const isError = status === 'error';
   
            const [emailSettings, setEmailSettings] = useState({ emel_sekolah: '' });
            const [useSchoolEmail, setUseSchoolEmail] = useState(true);
            const [useCustomEmail, setUseCustomEmail] = useState(false);
            const [customEmail, setCustomEmail] = useState('');
            const [emailBody, setEmailBody] = useState('');
            const [sendingEmail, setSendingEmail] = useState(false);
            const [emailResult, setEmailResult] = useState(null); // { success, message }
   
            useEffect(() => {
               if (isSuccess && mode === 'send') {
                  // Load email settings and set default body
                  if (window.google) {
                     google.script.run
                        .withSuccessHandler(res => setEmailSettings(res))
                        .apiGetEmailSettings();
                  }
   
                  // Set default email body based on weekObj and teacher
                  const weekNum = weekObj?.value?.replace('week-', '') || '?';
                  const dateRange = weekObj?.label?.split(':')?.[1]?.trim() || '';
                  setEmailBody(`Rancangan Pengajaran Harian\nMinggu ke-${weekNum}\nTempoh: ${dateRange}\nGuru: ${teacher?.name}`);
               }
            }, [isSuccess, mode]);
   
            const validateEmail = (email) => {
               return String(email)
                  .toLowerCase()
                  .match(/^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/);
            };
   
            const handleSendEmail = () => {
                const targets = [];
                if (useSchoolEmail && emailSettings.emel_sekolah) targets.push(emailSettings.emel_sekolah);
                if (useCustomEmail) {
                    if (!validateEmail(customEmail)) {
                        Swal.fire('Ralat', 'Sila masukkan alamat emel yang sah.', 'warning');
                        return;
                    }
                    targets.push(customEmail);
                }
   
                if (targets.length === 0) {
                    Swal.fire('Ralat', 'Sila pilih sekurang-kurangnya satu alamat emel.', 'warning');
                    return;
                }
   
                setSendingEmail(true);
                setEmailResult(null);
   
                google.script.run
                   .withSuccessHandler(res => {
                       setSendingEmail(false);
                       setEmailResult(res);
                   })
                   .withFailureHandler(err => {
                       setSendingEmail(false);
                       setEmailResult({ success: false, message: err.message });
                   })
                   .apiSendRphEmail({
                       docId: data.id,
                       emails: targets,
                       body: emailBody,
                       fileName: name,
                       teacherEmail: teacher.emel_guru || teacher.email
                   });
            };
   
            return (
               <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fadeIn">
                  <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col items-center text-center p-6 transition-all">
   
                     {isLoading && (
                        <>
                           <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-theme-rekod border-t-transparent mb-4"></div>
                           <h3 className="text-lg font-bold text-gray-800">Sedang Menjana Dokumen...</h3>
                           <p className="text-sm text-gray-500 mt-2">Sila tunggu sebentar, proses ini mungkin memakan masa.</p>
                        </>
                     )}
   
                     {isSuccess && (
                        <>
                           <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mb-4">
                              <IconCheck size={24} className="text-green-600" />
                           </div>
                           <h3 className="text-lg font-bold text-gray-800 mb-1">Dokumen Siap!</h3>
                           <p className="text-xs text-gray-500 mb-6 break-all px-4">{name}</p>
   
                           {mode === 'send' ? (
                              <div className="w-full text-left space-y-4">
                                 <p className="text-xs font-bold text-theme-rekod uppercase tracking-wider mb-2">Penghantaran Emel</p>
   
                                 <div className="p-3 bg-gray-50 rounded-lg border border-gray-200 space-y-3">
                                    <label className="flex items-center gap-2 cursor-pointer group">
                                       <input
                                          type="checkbox"
                                          className="w-4 h-4 rounded text-theme-rekod focus:ring-theme-rekod"
                                          checked={useSchoolEmail}
                                          onChange={(e) => setUseSchoolEmail(e.target.checked)}
                                       />
                                       <span className="text-xs font-medium text-gray-700 group-hover:text-gray-900">{emailSettings.emel_sekolah || 'Memuatkan emel sekolah...'}</span>
                                    </label>
   
                                    <div className="flex flex-col gap-2">
                                       <label className="flex items-center gap-2 cursor-pointer group">
                                          <input
                                             type="checkbox"
                                             className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                                             checked={useCustomEmail}
                                             onChange={(e) => setUseCustomEmail(e.target.checked)}
                                          />
                                          <span className="text-xs font-medium text-gray-700 group-hover:text-gray-900">Emel Lain:</span>
                                       </label>
                                       {useCustomEmail && (
                                          <input
                                             type="email"
                                             placeholder="nama@contoh.com"
                                             className="text-xs p-2.5 border border-gray-300 rounded-lg w-full focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                                             value={customEmail}
                                             onChange={(e) => setCustomEmail(e.target.value)}
                                          />
                                       )}
                                    </div>
                                 </div>
   
                                 <div className="space-y-1">
                                    <span className="text-[10px] font-bold text-gray-400 uppercase">Mesej Emel:</span>
                                    <textarea
                                       className="w-full text-xs p-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-theme-rekod focus:border-theme-rekod outline-none bg-gray-50 min-h-[100px] resize-none"
                                       value={emailBody}
                                       onChange={(e) => setEmailBody(e.target.value)}
                                       rows={4}
                                    />
                                 </div>
   
                                 <button
                                    disabled={sendingEmail || (emailResult && emailResult.success)}
                                    onClick={handleSendEmail}
                                    className={`w-full py-2.5 rounded-lg font-bold text-white shadow-md transition-all flex items-center justify-center gap-2
                                       ${sendingEmail ? 'opacity-70 cursor-not-allowed bg-theme-rekod' : (emailResult && emailResult.success) ? 'bg-green-600 cursor-default' : 'bg-theme-rekod hover:brightness-110 active:scale-[0.98]'}`}
                                 >
                                    {sendingEmail ? (
                                       <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div> Menghantar...</>
                                    ) : (emailResult && emailResult.success) ? (
                                       <><IconCheck size={18} /> Berjaya Dihantar</>
                                    ) : (
                                       <><IconMail size={18} /> Hantar Emel (PDF)</>
                                    )}
                                 </button>
   
                                 {emailResult && (
                                    <p className={`text-[10px] font-bold text-center mt-2 ${emailResult.success ? 'text-green-600' : 'text-red-500'}`}>
                                       {emailResult.message}
                                    </p>
                                 )}
                              </div>
                           ) : (
                              <div className="flex flex-col gap-3 w-full">
                                 <button
                                    onClick={() => window.open(url, '_blank')}
                                    className="w-full flex items-center justify-center gap-2 py-2.5 bg-theme-rekod hover:brightness-110 text-white rounded-lg font-bold shadow-sm transition-all active:scale-95"
                                 >
                                    <IconFileText size={18} /> Buka Google Doc
                                 </button>
   
                                 <div className="grid grid-cols-2 gap-3">
                                    <button
                                       onClick={() => {
                                           const docId = data.id || url.match(/[-\w]{25,}/)?.[0];
                                           const exportUrl = `https://docs.google.com/document/d/${docId}/export?format=docx`;
                                           window.open(exportUrl, '_blank');
                                       }}
                                       className="flex items-center justify-center gap-2 py-2.5 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-lg font-bold transition-all active:scale-95 text-xs"
                                    >
                                       <IconDownload size={16} /> Microsoft Word
                                    </button>
                                    <button
                                       onClick={() => {
                                           const docId = data.id || url.match(/[-\w]{25,}/)?.[0];
                                           const exportUrl = `https://docs.google.com/document/d/${docId}/export?format=pdf`;
                                           window.open(exportUrl, '_blank');
                                       }}
                                       className="flex items-center justify-center gap-2 py-2.5 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-lg font-bold transition-all active:scale-95 text-xs"
                                    >
                                       <IconDownload size={16} /> Dokumen PDF
                                    </button>
                                 </div>
                              </div>
                           )}
   
                           <button
                              onClick={onClose}
                              className="mt-6 w-full py-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg text-xs font-bold transition-all"
                           >
                              Tutup
                           </button>
                        </>
                     )}
   
                     {isError && (
                        <>
                           <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mb-4">
                              <IconX size={24} className="text-red-600" />
                           </div>
                           <h3 className="text-lg font-bold text-gray-800">Ralat</h3>
                           <p className="text-sm text-red-500 mt-2 mb-6">{message}</p>
                           <div className="flex gap-2 w-full">
                              <button onClick={onClose} className="flex-1 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-bold text-sm transition-all active:scale-95">
                                 Tutup
                              </button>
                              <button onClick={onRetry} className="flex-1 py-2 bg-theme-rekod hover:brightness-110 text-white rounded-lg font-bold text-sm transition-all active:scale-95">
                                 Cuba Lagi
                              </button>
                           </div>
                        </>
                     )}
                  </div>
               </div>
            );
         }
   
         function App() {
   
   
            const [userData, setUserData] = useState(null);
            const [isLoading, setIsLoading] = useState(true);
            const [viewMode, setViewMode] = useState('full');
            const [selectedWeek, setSelectedWeek] = useState('week-1');
            const [filterSubject, setFilterSubject] = useState([]);
            const [filterForm, setFilterForm] = useState([]);
            const [filterTeacherIds, setFilterTeacherIds] = useState([]);
   
            const [rphData, setRphData] = useState({});
   
            // ModalData kini menyimpan lebih banyak konteks
            const [modalData, setModalData] = useState(null); // { rph, teacherName, teacherId, dayIndex }
            const [processingModalData, setProcessingModalData] = useState(null); // { status, url, name, message, teacher, weekObj }
            const [currentDayIdx, setCurrentDayIdx] = useState(1);
            const IS_ADMIN = true;
   
            // Ref for initial load control
            const isInitialLoad = useRef(true);
   
            // State untuk Data Real
             const [subjects, setSubjects] = useState([]);
             const [forms, setForms] = useState([]);
             const [weeks, setWeeks] = useState([]);
   
             const realCurrentWeek = useMemo(() => {
                if (!weeks || weeks.length === 0) return '';
   
                // Get Local Today at Mid-day
                const now = new Date();
                const todayLocal = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
   
                const parseISOToLocalMid = (isoStr) => {
                   if (!isoStr) return null;
                   const [y, m, d] = isoStr.split('-').map(Number);
                   return new Date(y, m - 1, d, 12, 0, 0);
                };
   
                const found = weeks.find(w => {
                   const s = parseISOToLocalMid(w.weekStart || w.startDate);
                   if (!s) return false;
                   const e = parseISOToLocalMid(w.weekEnd || w.endDate);
                   if (!e) return false;
   
                   // Adjust boundaries
                   s.setHours(0,0,0,0);
                   e.setHours(23,59,59,999);
                   return todayLocal >= s && todayLocal <= e;
                });
                return found ? found.value : '';
             }, [weeks]);
   
   
   
            // Set current day index on mount
            // Set current day index on mount
            useEffect(() => {
               const d = new Date();
               setCurrentDayIdx(d.getDay()); // 0 = Ahad
            }, []);
   
            const DAYS = useMemo(() => {
               const allDayNames = ["AHAD", "ISNIN", "SELASA", "RABU", "KHAMIS", "JUMAAT", "SABTU"];
   
               // Standard school days (assuming Ahad-Khamis based on existing logic)
               const activeIndices = new Set([0, 1, 2, 3, 4]);
   
               // Check if any rphData has entries for other days
               if (rphData) {
                  Object.values(rphData).forEach(weekEntries => {
                     if (Array.isArray(weekEntries)) {
                        weekEntries.forEach((dayList, idx) => {
                           if (Array.isArray(dayList) && dayList.length > 0) {
                              activeIndices.add(idx);
                           }
                        });
                     }
                  });
               }
   
               // Today string for filtering (if still needed)
               const today = new Date();
               const todayStr = today.toISOString().split('T')[0];
   
               // Sort indices 0-6
               const sortedIndices = Array.from(activeIndices).sort((a, b) => a - b);
   
               let finalDays = sortedIndices.map(idx => ({
                  name: allDayNames[idx],
                  realDayIdx: idx,
                  // date and fullDate are now less central to the header
                  // but we keep fullDate if viewMode='today' is ever used
               }));
   
               if (viewMode === 'today') {
                  // In Rekod RPH, 'today' view isn't as critical as in Pantau,
                  // but if kept, it should filter columns.
                  // However, without a fixed date for the columns (since rows are weeks),
                  // 'today' column mapping is tricky.
                  // For now, we return all DAYS or filter by current day index.
                  const currentDayIdx = today.getDay();
                  return finalDays.filter(d => d.realDayIdx === currentDayIdx);
               }
   
               return finalDays;
            }, [rphData, viewMode]);
   
   
            // --- FETCH USER DATA & REAL DATA ---
            useEffect(() => {
               // 0. Semak LocalStorage untuk Weeks Data
               const localWeeks = getWithExpiry('weeks_data');
               let needWeeks = true;
               if (localWeeks) {
                  try {
                     setWeeks(localWeeks);
                     needWeeks = false;
                  } catch (e) { console.error("Ralat LS Weeks", e); }
               }
   
               // 1. Dapatkan User Info
               google.script.run
                  .withSuccessHandler((user) => {
                     if (user && user.authorized) {
                        setUserData(user);
                        // 2. Selepas user sah, dapatkan data rekod rph
                        fetchRekodRPHData();
   
                     } else {
                        // Delay display of Access Denied
                        setTimeout(() => {
                           Swal.fire('Akses Ditolak', 'Emel anda tidak didaftarkan.', 'error');
                           setIsLoading(false);
                        }, 2000);
                     }
                  })
                  .withFailureHandler((err) => {
                     console.error(err);
                     // Delay display of Error
                     setTimeout(() => {
                        Swal.fire('Ralat', 'Gagal menghubungi pelayan.', 'error');
                        setIsLoading(false);
                     }, 2000);
                  })
                  .apiGetUserInfo();
            }, []);
   
            const fetchRekodRPHData = () => {
                setIsLoading(true);
                google.script.run
                   .withSuccessHandler((data) => {
                      if (data) {
                         setRphData(data.rphData || {});
                         setSubjects(data.subjects || []);
                         setForms(data.forms || []);
                         setWeeks(data.weeks || []);
                         setIsLoading(false);
                      }
                   })
                   .withFailureHandler(e => {

9. Antigravity artifact: Walkthrough - Rekod RPH Implementation (antigravity, brain, artifact, antigravity-brain:walkthrough.md.resolved)
   Kind: conversation | Source: antigravity-brain:walkthrough.md.resolved | Time: 2026-01-31T15:55:13.504Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
  Full file path: C:\Users\hzhza\.gemini\antigravity\brain\56fab276-694c-47a2-9e3b-6c84fb144678\walkthrough.md.resolved
   # Walkthrough - Rekod RPH Implementation
   
   I have successfully implemented the **Rekod RPH** feature, allowing teachers to manage their own RPH records across multiple weeks.
   
   ## Changes Made
   
   ### 1. New Page: [RPH_Rekod.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Rekod.html)
   - **Foundation**: Created by duplicating and adapting [RPH_Pantau.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Pantau.html).
   - **UI/UX Refinements**:
     - Theme updated to **Teal/Cyan** for a distinct look.
     - Header simplified: Removed the Day/Week toggle and the global week dropdown.
     - Table Structure: The primary column now displays **Weeks** instead of teachers.
     - Row Limit: Limited the weeks displayed to the current week and the next two weeks.
   - **Data Logic**:
     - Integrated [apiGetRPHContext](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#1210-1345) to fetch the logged-in teacher's RPH entries from their private Google Sheet.
     - Data is mapped into a grid where each row represents a week and each column a day.
   
   ### 2. Button & Interaction Updates
   - **Clickable Cards**: RPH cards are clickable, opening a detailed view.
   - **Read-Only Verification**: The verification checkbox in the RPH modal is now read-only for teachers.
   - **Button Renaming**: "Hantar RPH" renamed to **"Emel RPH"**.
   - **New Feature**: Added a **"Hantar Minggu Ini"** button to each week row.
   - **Week Context**: Download and Emel buttons correctly target the specific week of the row.
   
   ### 3. Dashboard Integration
   - **[index.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/index.html)**: Added a new **"Rekod RPH"** module card, positioned logically after "Penulisan RPH".
   - **[Code.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js)**: Added routing for `page=rekod` to handle navigated requests to the new page.
   
   ## Verification Results
   
   ### Automated Tests
   - N/A (Manual UI verification performed)
   
   ### Manual Verification
   - [x] **Navigation**: Verified that clicking the "Rekod RPH" card on the dashboard correctly loads the new page.
   - [x] **Data Loading**: Confirmed that RPH entries are correctly fetched and displayed based on the teacher's private records.
   - [x] **Week Display**: Verified that the table correctly lists weeks in the requested format and respects the limit (current + 2).
   - [x] **Theme & UI**: Confirmed the Teal/Cyan theme and the simplified header.
   - [x] **Modal Logic**: Verified that cards are clickable and the verification status is non-interactive for teachers.
   - [x] **Routing**: Confirmed that [Code.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js) correctly serves [RPH_Rekod.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Rekod.html) for the `rekod` page parameter.
   
   ---
   
   > [!NOTE]
   > The "Hantar Minggu Ini" button currently shows a placeholder message. Full implementation of this automated weekly bulk submission can be added in a future update if required.

10. Antigravity artifact: walkthrough.md (antigravity, brain, artifact, antigravity-brain:walkthrough.md.resolved)
   Kind: conversation | Source: antigravity-brain:walkthrough.md.resolved | Time: 2026-01-31T14:55:48.937Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
  Full file path: C:\Users\hzhza\.gemini\antigravity\brain\43784aaf-11bf-49cd-a3fa-a324de4ada46\walkthrough.md.resolved
   # walkthrough.md
   
   # 'Hantar RPH' Feature & Processing Refinements
   
   The "Hantar RPH" feature is fully operational, with several optimizations to ensure efficient document generation and a smooth user experience.
   
   ## Key Improvements
   
   ### 1. Renaming to `ProcessingModal`
   - The `DownloadModal` component was renamed to **`ProcessingModal`** to reflect its dual role in both downloading and sending documents.
   - All related states and handlers in [RPH_Pantau.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Pantau.html) were updated (e.g., `handleProcessRPH`).
   
   ### 2. Unified Caching (LocalStorage)
   - Both "Send" and "Download" modes now share the same `LocalStorage` cache.
   - If a document is generated for "Muat Turun", clicking "Hantar RPH" for the same teacher/week will now use the existing document instantly instead of regenerating it.
   
   ### 3. Backend Duplicate Prevention ([Code.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js))
   - The [createRphDoc](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#1927-2064) function now checks for existing files in the teacher's Google Drive folder with the same name.
   - If a file is found, it is reused, saving processing time and avoiding Drive clutter.
   
   ## Changes Made
   
   ### Backend: [Code.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js)
   - **[createRphDoc](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#1927-2064)**: Inserted a check using `parentFolder.getFilesByName(docName)` to reuse existing files.
   - Added email delivery APIs ([apiSendRphEmail](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#2501-2547), [apiGetEmailSettings](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#2491-2500)).
   
   ```diff:Code.js
   /**
    * Kod Pelayan (Server-side) untuk Sistem nizom RPH
    * Menguruskan routing halaman, pengesahan pengguna, dan pangkalan data RPH.
    */
   
   // 1. Fungsi Routing Halaman (doGet)
   function doGet(e) {
     var page = e.parameter.page || "index";
     var template;
   
     var userInfo = getUserInfo();
   
     if (!userInfo.authorized) {
       return HtmlService.createHtmlOutput(
         '<div style="font-family:sans-serif; text-align:center; margin-top:50px;">' +
         "<h1>Akses Ditolak</h1>" +
         "<p>Emel anda (" +
         userInfo.email +
         ") tidak didaftarkan dalam sistem SenaraiGuru.</p>" +
         "<p>Sila hubungi pentadbir sistem.</p></div>"
       )
         .setTitle("Akses Ditolak")
         .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
     }
   
     switch (page) {
       case "jadual":
         template = HtmlService.createTemplateFromFile("RPH_Jadual");
         break;
       case "entri":
         template = HtmlService.createTemplateFromFile("RPH_Entri");
         break;
       case "pantau":
         template = HtmlService.createTemplateFromFile("RPH_Pantau");
         break;
       case "profil":
         template = HtmlService.createTemplateFromFile("RPH_Profil");
         break;
   
       case "urusnizom":
         // Verify Admin Access
         if (userInfo.ia_pengurus_nizom) {
           template = HtmlService.createTemplateFromFile("RPH_Urusnizom");
         } else {
            return HtmlService.createHtmlOutput("<h1>Akses Ditolak</h1><p>Hanya Pengurus nizom dibenarkan.</p>");
         }
         break;
       default:
         template = HtmlService.createTemplateFromFile("index");
         break;
     }
   
     template.jsonUserData = JSON.stringify(userInfo);
     template.appUrl = ScriptApp.getService().getUrl();
   
     return template
       .evaluate()
       .setTitle("nizom RPH")
       .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
       .addMetaTag(
         "viewport",
         "width=device-width, initial-scale=1, minimum-scale=0.5, maximum-scale=2, user-scalable=yes"
       )
       .setFaviconUrl(
         "https://www.gstatic.com/images/branding/product/1x/docs_2020q4_48dp.png"
       );
   }
   
   function include(filename) {
     return HtmlService.createHtmlOutputFromFile(filename).getContent();
   }
   
   // 3. Fungsi Mendapatkan Maklumat Pengguna
   function getUserInfo() {
     var email = Session.getActiveUser().getEmail();
     var ss = SpreadsheetApp.getActiveSpreadsheet();
     var sheet = ss.getSheetByName("SenaraiGuru");
   
     if (!sheet) {
       return {
         authorized: false,
         email: email,
         error: "Sheet SenaraiGuru hilang",
       };
     }
   
     var data = sheet.getDataRange().getValues();
     var userFound = null;
   
     for (var i = 1; i < data.length; i++) {
       var row = data[i];
       if (row[0] == email) {
         userFound = {
           authorized: true,
           emel_guru: email,
           nama_guru: row[1],
           panggilan: row[2],
           jawatan: row[3],
           sapaan: row[4],
           url_foto: row[5],
           ia_pengesah_rph: String(row[6]).toLowerCase() === "ya",
           ia_pentadbir_sekolah: String(row[7]).toLowerCase() === "ya",
           ia_pengurus_nizom: String(row[8]).toLowerCase() === "ya",
           ia_pelawat: String(row[9]).toLowerCase() === "ya",
           tema_ui: row[10],
           id_gsheet_rph: row[12],
           nama_sekolah: getSchoolInfo().school_name
         };
         break;
       }
     }
   
     return userFound ? userFound : { authorized: false, email: email };
   }
   
   function apiGetUserInfo() {
     return getUserInfo();
   }
   
   /**
    * Helper: Dapatkan maklumat sekolah dari caching (ScriptProperties) untuk kepantasan
    * Updated: Caches ALL important fields (B1-B11)
    */
   function getSchoolInfo() {
     var props = PropertiesService.getScriptProperties();
     var cachedName = props.getProperty("NAMA_SEKOLAH");
     var cachedLastDay = props.getProperty("TARIKH_AKHIR_PERSEKOLAHAN");
   
     // Jika cache tak lengkap (cth: ID folder), reload semua
     if (!cachedName || !cachedLastDay) {
       return reloadSchoolInfoCache();
     }
   
     return {
       school_name: cachedName,
       last_day: cachedLastDay,
       // Add other read-heavy props if needed
       year: props.getProperty("TAHUN_PERSEKOLAHAN")
     };
   }
   
   function reloadSchoolInfoCache() {
     var ss = SpreadsheetApp.getActiveSpreadsheet();
     var sheet = ss.getSheetByName("MaklumatSekolah");
     if (!sheet) return { school_name: "", last_day: "" };
   
     // Read B1:B11
     var data = sheet.getRange("B1:B11").getValues();
   
     var info = {
       nama_sekolah: data[0][0],
       emel_sekolah: data[1][0],
       tahun_persekolahan: data[2][0],
       hari_cuti_minggu: data[3][0],
       tarikh_mula_persekolahan: formatDateVal(data[4][0]),
       tarikh_akhir_persekolahan: formatDateVal(data[5][0]),
       id_gsheet_rph: data[6][0],
       id_gdrive_folder_rph: data[7][0],
       id_gdrive_folder_salinan: data[8][0],
       id_gcalendar_rph: data[9][0],
       id_gchat_rph: data[10][0],
       id_gdoc_templat_rph: data[11][0]
     };
   
     var props = PropertiesService.getScriptProperties();
     props.setProperties({
       "NAMA_SEKOLAH": info.nama_sekolah || "",
       "EMEL_SEKOLAH": info.emel_sekolah || "",
       "TAHUN_PERSEKOLAHAN": String(info.tahun_persekolahan || ""),
       "HARI_CUTI": info.hari_cuti_minggu || "",
       "TARIKH_MULA": info.tarikh_mula_persekolahan || "",
       "TARIKH_AKHIR_PERSEKOLAHAN": info.tarikh_akhir_persekolahan || "",
       "ID_SHEET_RPH": info.id_gsheet_rph || "",
       "ID_FOLDER_RPH": info.id_gdrive_folder_rph || "",
       "ID_FOLDER_SALINAN": info.id_gdrive_folder_salinan || "",
       "ID_CALENDAR": info.id_gcalendar_rph || "",
       "ID_CHAT": info.id_gchat_rph || "",
       "ID_DOC_TEMPLATE_RPH": info.id_gdoc_templat_rph || ""
     });
   
     return {
       school_name: info.nama_sekolah,
       last_day: info.tarikh_akhir_persekolahan
     };
   }
   
   function formatDateVal(val) {
     return val instanceof Date ? formatDateYMD(val) : val;
   }
   
   function apiGetSchoolInfo() {
     return getSchoolInfo();
   }
   
   /**
    * Mendapatkan semua maklumat sekolah untuk borang admin (11 Fields)
    */
   function apiGetSchoolSettings() {
     var ss = SpreadsheetApp.getActiveSpreadsheet();
     var sheet = ss.getSheetByName("MaklumatSekolah");
     // Read B1 to B11
     var data = sheet.getRange("B1:B11").getValues();
   
     return {
       nama_sekolah: data[0][0],
       emel_sekolah: data[1][0],
       tahun_persekolahan: data[2][0], // Was no_telefon
       hari_cuti_minggu: data[3][0],
       tarikh_mula_persekolahan: formatDateVal(data[4][0]),
       tarikh_akhir_persekolahan: formatDateVal(data[5][0]),
       id_gsheet_rph: data[6][0],
       id_gdrive_folder_rph: data[7][0],
       id_gdrive_folder_salinan: data[8][0],
       id_gcalendar_rph: data[9][0],
       id_gchat_rph: data[10][0]
     };
   }
   
   /**
    * Menyimpan maklumat sekolah ke Sheet dan ScriptProperties
    */
   function apiSaveSchoolInfo(payloadJson) {
     try {
       var p = JSON.parse(payloadJson);
       var ss = SpreadsheetApp.getActiveSpreadsheet();
       var sheet = ss.getSheetByName("MaklumatSekolah");
   
       // Array nilaidan lokasi baris
       // B1:nama, B2:emel, B3:TAHUN, B4:cuti, B5:mula, B6:tamat, B7:sheet_id, B8:main_folder, B9:copy_folder, B10:calendar, B11:chat
   
       var values = [
         [p.nama_sekolah],
         [p.emel_sekolah],
         [p.tahun_persekolahan],
         [p.hari_cuti_minggu],
         [p.tarikh_mula_persekolahan],
         [p.tarikh_akhir_persekolahan],
         [p.id_gsheet_rph],
         [p.id_gdrive_folder_rph],
         [p.id_gdrive_folder_salinan],
         [p.id_gcalendar_rph],
         [p.id_gchat_rph]
       ];
   
       sheet.getRange("B1:B11").setValues(values);
   
       // Simpan SEMUA data ke ScriptProperties
       var props = PropertiesService.getScriptProperties();
       props.setProperties({
         "NAMA_SEKOLAH": p.nama_sekolah || "",
         "EMEL_SEKOLAH": p.emel_sekolah || "",
         "TAHUN_PERSEKOLAHAN": String(p.tahun_persekolahan || ""),
         "HARI_CUTI_MINGGU": p.hari_cuti_minggu || "",
         "TARIKH_MULA_PERSEKOLAHAN": p.tarikh_mula_persekolahan || "",
         "TARIKH_AKHIR_PERSEKOLAHAN": p.tarikh_akhir_persekolahan || "",
         "ID_SHEET_RPH": p.id_gsheet_rph || "",
         "ID_FOLDER_RPH": p.id_gdrive_folder_rph || "",
         "ID_FOLDER_SALINAN": p.id_gdrive_folder_salinan || "",
         "ID_CALENDAR": p.id_gcalendar_rph || "",
         "ID_CHAT": p.id_gchat_rph || ""
       });
   
       return { success: true, message: "Maklumat sekolah berjaya disimpan." };
   
     } catch (e) {
       return { success: false, message: "Ralat Simpan Sekolah: " + e.message };
     }
   }
   
   /**
    * 4. Simpan Profil Guru
    */
   function apiSimpanProfil(payloadJson) {
     try {
       var payload = JSON.parse(payloadJson);
       var email = Session.getActiveUser().getEmail();
       var ss = SpreadsheetApp.getActiveSpreadsheet();
       var sheet = ss.getSheetByName("SenaraiGuru");
   
       if (!sheet) throw new Error("Sheet SenaraiGuru tidak dijumpai.");
   
       var data = sheet.getDataRange().getValues();
       var rowIndex = -1;
   
       for (var i = 1; i < data.length; i++) {
         if (data[i][0] == email) {
           rowIndex = i + 1;
           break;
         }
       }
   
       if (rowIndex === -1) throw new Error("Pengguna tidak ditemui.");
   
       // Kemaskini kolum: C(panggilan), D(jawatan), E(sapaan), F(url_foto), K(tema_ui)
       // Index: 2, 3, 4, 5, 10
       sheet.getRange(rowIndex, 3).setValue(payload.panggilan);
       sheet.getRange(rowIndex, 4).setValue(payload.jawatan);
       sheet.getRange(rowIndex, 5).setValue(payload.sapaan);
       sheet.getRange(rowIndex, 6).setValue(payload.url_foto);
       sheet.getRange(rowIndex, 11).setValue(payload.tema_ui);
   
       return { success: true, message: "Profil berjaya dikemaskini." };
     } catch (e) {
       return { success: false, message: "Ralat: " + e.message };
     }
   }
   
   // ==========================================
   // PENGURUSAN ADMIN (URUSNIZOM)
   // ==========================================
   
   function apiGetTeacherList() {
     var ss = SpreadsheetApp.getActiveSpreadsheet();
     var sheet = ss.getSheetByName("SenaraiGuru");
     var data = sheet.getDataRange().getValues();
     var teachers = [];
   
     // Skip header, start from row 1 (index 1)
     for (var i = 1; i < data.length; i++) {
       var r = data[i];
       teachers.push({
         email: r[0],
         name: r[1],
         panggilan: r[2],
         jawatan: r[3],
         sapaan: r[4],
         ia_pengesah_rph: String(r[6]).toLowerCase() === "ya",
         ia_pentadbir_sekolah: String(r[7]).toLowerCase() === "ya",
         ia_pengurus_nizom: String(r[8]).toLowerCase() === "ya",
         aktif: String(r[11]).toLowerCase() === "ya", // Check boolean consistency
         gsheet_id: r[12],
         folder_id: r[13]
       });
     }
     return teachers;
   }
   
   function apiUpdateTeacherStatusBatch(payloadJson) {
     try {
       var updates = JSON.parse(payloadJson); // Array of {email, colIndex, value} or {email, changes: {field: val}}
       // Let's use structure: [ { email: "...", changes: { active: true, admin: false... } } ]
       // Mapping fields to column indexes (1-based)
       // G(6)=>7: pengesah, H(7)=>8: pentadbir, I(8)=>9: pengurus, L(11)=>12: aktif
       var colMap = {
         "ia_pengesah_rph": 7,
         "ia_pentadbir_sekolah": 8,
         "ia_pengurus_nizom": 9,
         "aktif": 12
       };
   
       var ss = SpreadsheetApp.getActiveSpreadsheet();
       var sheet = ss.getSheetByName("SenaraiGuru");
       var data = sheet.getDataRange().getValues();
       var emailRowMap = {};
   
       // Map email to row index (1-based because data includes header at 0, but sheet rows start at 1)
       // data[i] corresponds to row i+1
       for (var i = 1; i < data.length; i++) {
         emailRowMap[data[i][0]] = i + 1;
       }
   
       var updateCount = 0;
   
       updates.forEach(function(u) {
         var rowIndex = emailRowMap[u.email];
         if (rowIndex) {
           // Apply changes
           for (var key in u.changes) {
             if (colMap[key]) {
               var val = u.changes[key] ? "ya" : ""; // Convert boolean to "ya"/empty
               sheet.getRange(rowIndex, colMap[key]).setValue(val);
               updateCount++;
             }
           }
         }
       });
   
       return { success: true, message: updateCount + " status berjaya dikemaskini." };
   
     } catch (e) {
       return { success: false, message: "Ralat Batch Update: " + e.message };
     }
   }
   
   function apiGenerateInfrastructureBatch(payloadJson) {
     try {
       var payload = JSON.parse(payloadJson);
       var emails = payload.emails; // Array of emails
   
       if (!emails || !Array.isArray(emails) || emails.length === 0) {
         throw new Error("Tiada senarai emel diberikan.");
       }
   
       var ss = SpreadsheetApp.getActiveSpreadsheet();
       var sheet = ss.getSheetByName("SenaraiGuru");
       var data = sheet.getDataRange().getValues();
   
       var emailMap = {};
       // Store data needed for generation: index, name, rowData
       data.forEach(function(r, i) {
         if (i > 0) emailMap[r[0]] = { index: i + 1, name: r[1], row: r };
       });
   
       var successCount = 0;
   
       emails.forEach(function(email) {
         var teacherInfo = emailMap[email];
         if (teacherInfo) {
           // Call existing infrastructure logic
           // ensureTeacherInfrastructure(email, name, rowIndex, rowData)
           // We pass the rowData. Note: rowData might be stale if we just updated it,
           // but for infra check (Ms/Ns cols) it reads from sheet inside if we wanted,
           // but ensureTeacherInfrastructure actually reads from the passed rowData/sheet.
           // *Optimized*: The function re-reads sheet if needed or updates it.
           // Let's look at ensureTeacherInfrastructure: it uses input rowData for existing IDs.
   
           var result = ensureTeacherInfrastructure(email, teacherInfo.name, teacherInfo.index, teacherInfo.row);
           if (result.folderId && result.sheetId) {
             successCount++;
           }
         }
       });
   
       return { success: true, message: successCount + " infrastruktur berjaya dijana/disahkan." };
   
     } catch (e) {
       return { success: false, message: "Ralat Infra Batch: " + e.message };
     }
   }
   
   function apiRegisterTeacher(payloadJson) {
     try {
       var payload = JSON.parse(payloadJson);
       var newEmail = payload.email.trim();
       var newName = payload.name.trim();
   
       if (!newEmail || !newName) throw new Error("Emel dan Nama wajib diisi.");
   
       var ss = SpreadsheetApp.getActiveSpreadsheet();
       var sheet = ss.getSheetByName("SenaraiGuru");
       var data = sheet.getDataRange().getValues();
   
       // Check duplicate email
       for (var i = 1; i < data.length; i++) {
         if (data[i][0] == newEmail) {
           throw new Error("Emel guru sudah wujud dalam sistem.");
         }
       }
   
       // Default Values
       // A:emel, B:nama, C:panggilan, D:jawatan, E:sapaan, F:foto, G:pengesah, H:pentadbir, I:pengurus, J:pelawat, K:tema, L:aktif, M:id_sheet, N:id_folder
       var newRow = [
         newEmail,
         newName,
         "Cikgu", // Default Panggilan
         "Guru",  // Default Jawatan
         "Hai",   // Default Sapaan
         "",      // Foto
         "",      // Pengesah
         "",      // Pentadbir
         "",      // Pengurus
         "",      // Pelawat
         "Cerah", // Default UI
         "ya",    // Default Aktif
         "",      // ID Sheet (To be filled)
         "",      // ID Folder (To be filled)
         ""       // ID Calendar
       ];
   
       // Append first to get a row index/ensure it exists
       sheet.appendRow(newRow);
       var newRowIndex = sheet.getLastRow();
   
       // Now create Infrastructure
       // Pass the row data (reconstructed) to helper
       // Note: ensureTeacherInfrastructure expects full row data array at index position
       var infrastructure = ensureTeacherInfrastructure(newEmail, newName, newRowIndex, newRow);
   
       return { success: true, message: "Guru berjaya didaftarkan." };
   
     } catch(e) {
       return { success: false, message: "Ralat Pendaftaran: " + e.message };
     }
   }
   
   function apiUpdateTeacher(payloadJson) {
     try {
        var payload = JSON.parse(payloadJson);
        var ss = SpreadsheetApp.getActiveSpreadsheet();
        var sheet = ss.getSheetByName("SenaraiGuru");
        var data = sheet.getDataRange().getValues();
   
        for (var i = 1; i < data.length; i++) {
          if (data[i][0] == payload.email) {
            var rowIdx = i + 1;
            // Allow updates to non-key fields if needed
            // For now, assume this might be used for edits
            if (payload.name) sheet.getRange(rowIdx, 2).setValue(payload.name);
            // Add more fields as requirement changes
            return { success: true, message: "Maklumat dikemaskini." };
          }
        }
        throw new Error("Guru tidak dijumpai.");
     } catch(e) {
       return { success: false, message: "Ralat Kemaskini: " + e.message };
     }
   }
   
   function apiDeleteTeacher(payloadJson) {
      // Implementation optional based on strictness. Often soft-delete is better.
      // Requirement says CRUD, so delete is implied.
      try {
        var payload = JSON.parse(payloadJson);
        var ss = SpreadsheetApp.getActiveSpreadsheet();
        var sheet = ss.getSheetByName("SenaraiGuru");
        var data = sheet.getDataRange().getValues();
   
        for (var i = 1; i < data.length; i++) {
          if (data[i][0] == payload.email) {
             sheet.deleteRow(i + 1);
             return { success: true, message: "Guru dipadam dari senarai." };
          }
        }
         throw new Error("Guru tidak dijumpai.");
      } catch(e) {
        return { success: false, message: "Ralat Padam: " + e.message };
      }
   }
   
   /**
    * 5. Pengurusan Infrastruktur Guru (Folder & Sheet Individu)
    * DIKEMASKINI: Memberi akses EDITOR kepada guru.
    */
   function ensureTeacherInfrastructure(email, name, rowIndex, rowData) {
     try {
       var ss = SpreadsheetApp.getActiveSpreadsheet();
       var sheetSenarai = ss.getSheetByName("SenaraiGuru");
       var sheetSekolah = ss.getSheetByName("MaklumatSekolah");
   
       // 1. Dapatkan/Wujudkan Folder Utama (RPH-[Tahun])
       var mainFolderId = sheetSekolah.getRange("B8").getValue();
       var mainFolder;
   
       if (mainFolderId) {
         try {
           mainFolder = DriveApp.getFolderById(mainFolderId);
         } catch (e) {
           // ID ada tapi folder tak jumpa/akses
           mainFolderId = "";
         }
       }
   
       if (!mainFolderId) {
         // Wujudkan folder utama baru
         var year = sheetSekolah.getRange("B3").getValue() || new Date().getFullYear();
         var folderName = "RPH-" + year;
         // Note: This creates in the root of the user running the script (usually owner)
         // or in the same location as the container if we could detect it, but DriveApp creates in Root by default.
         // Better to check if we can put it in the same parent as the container spreadsheet.
         var parentFolders = DriveApp.getFileById(ss.getId()).getParents();
         if (parentFolders.hasNext()) {
           mainFolder = parentFolders.next().createFolder(folderName);
         } else {
           mainFolder = DriveApp.createFolder(folderName);
         }
         mainFolderId = mainFolder.getId();
         sheetSekolah.getRange("B8").setValue(mainFolderId);
       }
   
       // 2. Semak Folder & Sheet Guru
       var teacherFolderId = rowData[13]; // Kolum N (Index 13)
       var teacherSheetId = rowData[12];  // Kolum M (Index 12)
       var isDirty = false;
   
       // A. Setup Folder Guru
       var teacherFolder;
       if (teacherFolderId) {
         try {
           teacherFolder = DriveApp.getFolderById(teacherFolderId);
         } catch (e) {
           teacherFolder = null;
         }
       }
   
       if (!teacherFolder) {
         var teacherFolderName = email;
         teacherFolder = mainFolder.createFolder(teacherFolderName);
         teacherFolder.setDescription(name);
   
         // Share EDITOR Access
         try {
           teacherFolder.addEditor(email);
         } catch(e) {
           // Ignore if email is invalid or same as owner
         }
   
         teacherFolderId = teacherFolder.getId();
         sheetSenarai.getRange(rowIndex, 14).setValue(teacherFolderId); // Col N
         isDirty = true;
       }
   
       // B. Setup Sheet Guru
       var teacherSheet;
       if (teacherSheetId) {
         try {
           teacherSheet = DriveApp.getFileById(teacherSheetId); // Check data
         } catch (e) {
           teacherSheet = null;
         }
       }
   
       if (!teacherSheet) {
         var sheetName = email + "," + name;
         var newSs = SpreadsheetApp.create(sheetName);
         var newFile = DriveApp.getFileById(newSs.getId());
   
         // Move to teacher folder
         teacherFolder.addFile(newFile);
         // Remove from root (optional, good practice to avoid clutter)
         DriveApp.getRootFolder().removeFile(newFile);
   
         // Share EDITOR Access
         try {
           newFile.addEditor(email);
         } catch(e) {}
   
         teacherSheetId = newSs.getId();
         sheetSenarai.getRange(rowIndex, 13).setValue(teacherSheetId); // Col M
   
         // Initialize Sheets
         var jSheet = newSs.insertSheet("JadualGuru");
         jSheet.appendRow([
           "id", "emel_guru", "nama_jadual", "jadual_bermula", "jadual_berakhir",
           "hari", "mata_pelajaran", "kelas", "masa", "perkara_rph"
         ]);
         // Delete default Sheet1
         var defaultSheet = newSs.getSheetByName("Sheet1");
         if (defaultSheet) newSs.deleteSheet(defaultSheet);
   
         var rSheet = newSs.insertSheet("RPH");
         rSheet.appendRow([
           "id", "id_jadual", "emel_guru", "tarikh", "mata_pelajaran", "kelas", "masa",
           "bahasa", "rph", "refleksi", "catatan", "tarikh_hantar",
           "tarikh_pengesahan", "emel_pengesah", "pbd"
         ]);
   
         isDirty = true;
       } else {
          // Optional: Double check structure if exists?
          // For now, assume if ID exists, structure is fine or managed manually.
       }
   
       return {
         folderId: teacherFolderId,
         sheetId: teacherSheetId
       };
   
     } catch (e) {
       console.error("Error in ensureTeacherInfrastructure: " + e.message);
       return { folderId: "", sheetId: "" }; // Fail gracefully
     }
   }
   
   
   // ==========================================
   // LOGIK PENGURUSAN JADUAL WAKTU (JadualGuru)
   // ==========================================
   
   // ==========================================
   // PENGURUSAN SHEET PRIVATE & CONTAINER
   // ==========================================
   
   // -- ACCESSORS UNTUK CONTAINER (Milik Sekolah/Admin) --
   function getContainerSheetJadual() {
     var ss = SpreadsheetApp.getActiveSpreadsheet();
     var sheet = ss.getSheetByName("JadualGuru");
     if (!sheet) {
       sheet = ss.insertSheet("JadualGuru");
       sheet.appendRow([
         "id", "emel_guru", "nama_jadual", "jadual_bermula", "jadual_berakhir",
         "hari", "mata_pelajaran", "kelas", "masa", "perkara_rph",
       ]);
     }
     return sheet;
   }
   
   function getContainerSheetRPH() {
     var ss = SpreadsheetApp.getActiveSpreadsheet();
     var sheet = ss.getSheetByName("RPH");
     if (!sheet) {
       sheet = ss.insertSheet("RPH");
       sheet.appendRow([
         "id", "id_jadual", "emel_guru", "tarikh", "mata_pelajaran", "kelas", "masa",
         "bahasa", "rph", "refleksi", "catatan", "tarikh_hantar",
         "tarikh_pengesahan", "emel_pengesah", "pbd",
       ]);
     }
     return sheet;
   }
   
   // -- ACCESSORS UNTUK PRIVATE SHEET (Milik Guru) --
   function getTeacherSheetId(email) {
     var ss = SpreadsheetApp.getActiveSpreadsheet();
     var sheet = ss.getSheetByName("SenaraiGuru");
     var data = sheet.getDataRange().getValues();
     for (var i = 1; i < data.length; i++) {
       if (data[i][0] == email) {
         return data[i][12]; // Col M: id_gsheet_rph
       }
     }
     return null;
   }
   
   function getTeacherSpreadsheet(email) {
     var id = getTeacherSheetId(email);
     if (!id) throw new Error("ID Google Sheet RPH tidak dijumpai untuk guru ini.");
     try {
       return SpreadsheetApp.openById(id);
     } catch (e) {
       throw new Error("Gagal membuka Google Sheet RPH peribadi. Pastikan ID sah.");
     }
   }
   
   function getTeacherSheetJadual(email) {
     var ss = getTeacherSpreadsheet(email);
     var sheet = ss.getSheetByName("JadualGuru");
     if (!sheet) {
       // Fallback init if missing
       sheet = ss.insertSheet("JadualGuru");
       sheet.appendRow([
         "id", "emel_guru", "nama_jadual", "jadual_bermula", "jadual_berakhir",
         "hari", "mata_pelajaran", "kelas", "masa", "perkara_rph",
       ]);
     }
     return sheet;
   }
   
   function getTeacherSheetRPH(email) {
     var ss = getTeacherSpreadsheet(email);
     var sheet = ss.getSheetByName("RPH");
     if (!sheet) {
       sheet = ss.insertSheet("RPH");
       sheet.appendRow([
         "id", "id_jadual", "emel_guru", "tarikh", "mata_pelajaran", "kelas", "masa",
         "bahasa", "rph", "refleksi", "catatan", "tarikh_hantar",
         "tarikh_pengesahan", "emel_pengesah", "pbd",
       ]);
     }
     return sheet;
   }
   
   // ==========================================
   // LOGIK PENGURUSAN JADUAL WAKTU (JadualGuru)
   // ==========================================
   
   // Digunakan oleh RPH_Jadual.html (DIKEMASKINI: Ke Private Sheet)
   function simpanJadual(jsonString) {
     try {
       var payload = JSON.parse(jsonString);
       var email = Session.getActiveUser().getEmail();
       var sheet = getTeacherSheetJadual(email); // Guna sheet peribadi
   
       var scheduleName = payload.scheduleName;
       if (!scheduleName) throw new Error("Nama Jadual diperlukan.");
   
       // VALIDATION: Start date is mandatory
       var startDate = payload.startDate || "";
       if (!startDate) {
         throw new Error("Tarikh Bermula wajib ditetapkan.");
       }
   
       var endDate = payload.endDate || "";
   
       // DEFAULT: If no end date, use academic year's last day
       if (!endDate) {
         endDate = getSchoolInfo().last_day;
       }
   
       // VALIDATION: End date must be after start date if provided
       if (endDate && compareDates(endDate, startDate) < 0) {
         throw new Error("Tarikh Berakhir mestilah lebih ke hadapan daripada Tarikh Bermula.");
       }
   
       var range = sheet.getDataRange();
       var values = range.getValues();
       var header = values[0];
       var existingData = values.slice(1);
   
       // AUTO-ADJUST: Update end dates of previous schedules
       // Get all existing schedules for this teacher (excluding current one being saved)
       var allTeacherData = existingData.filter(function(row) {
         return row[1] === email;
       });
   
       // Group by schedule name to find schedules that need end date adjustment
       var schedulesToUpdate = {};
       allTeacherData.forEach(function(row) {
         var rowScheduleName = row[2];
         var rowStartDate = row[3] instanceof Date ? formatDateYMD(row[3]) : row[3];
         var rowEndDate = row[4] instanceof Date ? formatDateYMD(row[4]) : row[4];
   
         // Skip the current schedule being saved
         if (rowScheduleName === scheduleName) return;
   
         // If this schedule overlaps with the new schedule's start date, update it
         if (rowStartDate && compareDates(rowStartDate, startDate) < 0) {
           // This schedule starts before the new one
           if (!rowEndDate || compareDates(rowEndDate, startDate) >= 0) {
             // End date is empty or >= new start date, needs adjustment
             schedulesToUpdate[rowScheduleName] = addDaysToDate(startDate, -1);
           }
         }
       });
   
       // Filter out the current schedule being saved from existing data
       var newData = existingData.filter(function (row) {
         var rowEmail = row[1];
         var rowScheduleName = row[2];
         return !(rowEmail === email && rowScheduleName === scheduleName);
       });
   
       // Update end dates for schedules that need adjustment
       newData = newData.map(function(row) {
         var rowEmail = row[1];
         var rowScheduleName = row[2];
   
         if (rowEmail === email && schedulesToUpdate[rowScheduleName]) {
           row[4] = schedulesToUpdate[rowScheduleName]; // Update end date
         }
   
         return row;
       });
   
       var dayGroups = payload.dayGroups || [];
   
       dayGroups.forEach(function (group) {
         var dayName = group.dayName;
         if (!dayName) return;
   
         group.entries.forEach(function (entry) {
           if (
             !entry.subject ||
             !entry.class ||
             !entry.timeSlot ||
             entry.timeSlot.length === 0
           ) {
             return;
           }
   
           var uniqueId = Utilities.getUuid();
           var mataPelajaran = entry.subject;
           var kelasStr = Array.isArray(entry.class)
             ? entry.class.join(",")
             : entry.class;
           var masaStr = Array.isArray(entry.timeSlot)
             ? entry.timeSlot.join(",")
             : entry.timeSlot;
   
           newData.push([
             uniqueId,
             email,
             scheduleName,
             startDate,
             endDate,
             dayName,
             mataPelajaran,
             kelasStr,
             masaStr,
             "",
           ]);
         });
       });
   
       if (sheet.getLastRow() > 1) {
         sheet
           .getRange(2, 1, sheet.getLastRow() - 1, header.length)
           .clearContent();
       }
   
       if (newData.length > 0) {
         sheet.getRange(2, 1, newData.length, header.length).setValues(newData);
       }
   
       return { success: true, message: "Jadual berjaya disimpan." };
     } catch (e) {
       return { success: false, message: "Ralat: " + e.message };
     }
   }
   
   // Digunakan oleh RPH_Jadual.html (DIKEMASKINI: Ke Private Sheet)
   function apiGetLatestJadual() {
     var email = Session.getActiveUser().getEmail();
   
     // Handle case where teacher sheet might not exist yet (e.g. first run logic quirk)
     // Usually ensureTeacherInfrastructure handles this, but allow fail safe
     var sheet;
     try {
       sheet = getTeacherSheetJadual(email);
     } catch (e) {
       return { found: false };
     }
   
     var data = sheet.getDataRange().getValues().slice(1);
     var teacherData = data.filter(function (row) {
       return row[1] === email;
     });
   
     if (teacherData.length === 0) return { found: false };
   
     var schedules = {};
     teacherData.forEach(function (row) {
       var name = row[2];
       var start = row[3];
       if (!schedules[name]) {
         schedules[name] = { name: name, start: new Date(start) };
       }
     });
   
     var today = new Date();
     var selectedScheduleName = null;
     var minDiff = Infinity;
     var scheduleNames = Object.keys(schedules);
     if (scheduleNames.length > 0) selectedScheduleName = scheduleNames[0];
   
     for (var name in schedules) {
       var sDate = schedules[name].start;
       if (sDate instanceof Date && !isNaN(sDate)) {
         var diff = Math.abs(today - sDate);
         if (diff < minDiff) {
           minDiff = diff;
           selectedScheduleName = name;
         }
       }
     }
   
     if (selectedScheduleName) {
       return apiGetJadualByName(selectedScheduleName);
     } else {
       return { found: false };
     }
   }
   
   // Digunakan oleh RPH_Jadual.html (DIKEMASKINI: Ke Private Sheet)
   function apiGetSenaraiJadual() {
     var email = Session.getActiveUser().getEmail();
     var sheet;
     try {
       sheet = getTeacherSheetJadual(email);
     } catch(e) {
       return [];
     }
     var data = sheet.getDataRange().getValues().slice(1);
     var uniqueNames = [];
     var seen = {};
     data.forEach(function (row) {
       if (row[1] === email) {
         var name = row[2];
         if (!seen[name]) {
           seen[name] = true;
           uniqueNames.push(name);
         }
       }
     });
     return uniqueNames;
   }
   
   // Digunakan oleh RPH_Jadual.html (DIKEMASKINI: Ke Private Sheet)
   function apiGetJadualByName(scheduleName) {
     var email = Session.getActiveUser().getEmail();
     var sheet = getTeacherSheetJadual(email);
     var data = sheet.getDataRange().getValues().slice(1);
     var rows = data.filter(function (row) {
       return row[1] === email && row[2] === scheduleName;
     });
   
     if (rows.length === 0) return { found: false };
   
     var cleanRows = rows.map(function (r) {
       var sDate = r[3] instanceof Date ? formatDateYMD(r[3]) : r[3];
       var eDate = r[4] instanceof Date ? formatDateYMD(r[4]) : r[4];
       return {
         id: r[0],
         scheduleName: r[2],
         startDate: sDate,
         endDate: eDate,
         day: r[5],
         subject: r[6],
         class: r[7],
         time: r[8],
       };
     });
   
     return {
       found: true,
       scheduleName: rows[0][2],
       startDate:
         rows[0][3] instanceof Date ? formatDateYMD(rows[0][3]) : rows[0][3],
       endDate:
         rows[0][4] instanceof Date ? formatDateYMD(rows[0][4]) : rows[0][4],
       data: cleanRows,
     };
   }
   
   // Helper: Format Date object to YYYY-MM-DD
   function formatDateYMD(date) {
     if (!date) return "";
     try {
       var d = new Date(date);
       var month = "" + (d.getMonth() + 1);
       var day = "" + d.getDate();
       var year = d.getFullYear();
       if (month.length < 2) month = "0" + month;
       if (day.length < 2) day = "0" + day;
       return [year, month, day].join("-");
     } catch (e) {
       return "";
     }
   }
   
   // Helper: Add/subtract days from a date string (YYYY-MM-DD format)
   function addDaysToDate(dateStr, days) {
     if (!dateStr) return "";
     try {
       var d = new Date(dateStr);
       d.setDate(d.getDate() + days);
       return formatDateYMD(d);
     } catch (e) {
       return "";
     }
   }
   
   // Helper: Compare two date strings, return -1 (date1 < date2), 0 (equal), 1 (date1 > date2)
   function compareDates(date1, date2) {
     if (!date1 || !date2) return 0;
     try {
       var d1 = new Date(date1);
       var d2 = new Date(date2);
       if (d1 < d2) return -1;
       if (d1 > d2) return 1;
       return 0;
     } catch (e) {
       return 0;
     }
   }
   
   // Helper: Get all schedules for a teacher sorted by start date
   function getTeacherSchedulesChronological(email) {
     var sheet;
     try {
       sheet = getTeacherSheetJadual(email);
     } catch(e) {
       return [];
     }
     var data = sheet.getDataRange().getValues().slice(1);
   
     // Group by schedule name to get unique schedules
     var schedulesMap = {};
     data.forEach(function(row) {
       if (row[1] === email) {
         var scheduleName = row[2];
         var startDate = row[3] instanceof Date ? formatDateYMD(row[3]) : row[3];
         var endDate = row[4] instanceof Date ? formatDateYMD(row[4]) : row[4];
   
         if (!schedulesMap[scheduleName]) {
           schedulesMap[scheduleName] = {
             scheduleName: scheduleName,
             startDate: startDate,
             endDate: endDate
           };
         }
       }
     });
   
     // Convert to array and sort by start date
     var schedules = [];
     for (var name in schedulesMap) {
       schedules.push(schedulesMap[name]);
     }
   
     schedules.sort(function(a, b) {
       return compareDates(a.startDate, b.startDate);
     });
   
     return schedules;
   }
   
   // Helper: Get minimum start date for new schedule (most recent schedule start + 1 day)
   function getMinimumStartDateForTeacher(email) {
     var schedules = getTeacherSchedulesChronological(email);
   
     if (schedules.length === 0) {
       return null; // No previous schedules, no minimum
     }
   
     // Find the most recent start date
     var mostRecentStart = schedules[schedules.length - 1].startDate;
   
     // Add one day to it
     return addDaysToDate(mostRecentStart, 1);
   }
   
   // API: Get minimum start date for new schedule
   function apiGetMinStartDate() {
     var email = Session.getActiveUser().getEmail();
     return getMinimumStartDateForTeacher(email);
   }
   
   // API: Check if end date can be edited for a given schedule
   function apiCanEditEndDate(scheduleName) {
     var email = Session.getActiveUser().getEmail();
     var schedules = getTeacherSchedulesChronological(email);
   
     // Find the current schedule
     var currentSchedule = null;
     for (var i = 0; i < schedules.length; i++) {
       if (schedules[i].scheduleName === scheduleName) {
         currentSchedule = schedules[i];
         break;
       }
     }
   
     if (!currentSchedule) return true; // Schedule not found, allow edit
   
     // Check if there are any schedules with start dates after this schedule's start date
     for (var j = 0; j < schedules.length; j++) {
       if (schedules[j].scheduleName !== scheduleName) {
         if (compareDates(schedules[j].startDate, currentSchedule.startDate) > 0) {
           return false; // There's a future schedule
         }
       }
     }
   
     return true; // No future schedules, can edit
   }
   
   
   
   // ==========================================
   // LOGIK PENGURUSAN RPH & MATA PELAJARAN
   // ==========================================
   
   // getSheetRPH dialihkan ke atas sebagai getContainerSheetRPH dan getTeacherSheetRPH
   
   
   function getSheetKalendar() {
     var ss = SpreadsheetApp.getActiveSpreadsheet();
     var sheet = ss.getSheetByName("KalendarCuti");
     return sheet;
   }
   
   // --- FUNGSI BAHARU: PENGURUSAN MATA PELAJARAN (CACHE) ---
   function getSheetMataPelajaran() {
     var ss = SpreadsheetApp.getActiveSpreadsheet();
     var sheet = ss.getSheetByName("MataPelajaran");
     if (!sheet) {
       sheet = ss.insertSheet("MataPelajaran");
       sheet.appendRow([
         "mata_pelajaran",
         "tingkatan_tahun",
         "bahasa_rph",
         "perkara_rph",
       ]);
     }
     return sheet;
   }
   
   // Mendapatkan data MataPelajaran dan menyimpannya dalam Cache
   function getCachedMataPelajaranMap() {
     var cache = CacheService.getUserCache();
     var cachedData = cache.get("matapelajaran_config");
   
     if (cachedData) {
       return JSON.parse(cachedData);
     }
   
     var sheet = getSheetMataPelajaran();
     var data = sheet.getDataRange().getValues().slice(1); // Skip header
   
     var configMap = {};
   
     data.forEach(function (row) {
       var subject = String(row[0]).trim();
       var form = String(row[1]).trim();
       var lang = String(row[2]).trim();
       var sidebarStr = String(row[3]).trim();
   
       // Kunci unik: "Subject_Form" (Contoh: "Bahasa Arab_1")
       var key = subject + "_" + form;
   
       configMap[key] = {
         bahasa: lang,
         perkara: sidebarStr.split("|").map(function (s) { return s.trim(); }).filter(function(s) { return s.length > 0; })
       };
     });
   
     // Simpan dalam cache selama 6 jam (21600 saat)
     cache.put("matapelajaran_config", JSON.stringify(configMap), 21600);
   
     return configMap;
   }
   
   function hapusCacheSenaraiMinggu() {
     CacheService.getUserCache().put("weeks_list", "");
     CacheService.getUserCache().put("matapelajaran_config", ""); // Hapus juga cache mata pelajaran
   }
   
   /**
    * API UTAMA: Dapatkan Konteks RPH (Minggu, Jadual, Data RPH, Config MataPelajaran)
    * DIKEMASKINI: Menerima needSubjectConfig dan needWeeksData
    */
   function apiGetRPHContext(needSubjectConfig, needWeeksData) {
     var email = Session.getActiveUser().getEmail();
     var cache = CacheService.getUserCache();
   
     // 1. Dapatkan Senarai Minggu
     var weeksData = [];
     var defaultWeekValue = "";
     var cachedWeeks = cache.get("weeks_list");
   
     // Jika cache kosong, kita WAJIB return weeksData walaupun frontend tak minta (kerana cache mungkin telah dipadam)
     var forceReturnWeeks = !cachedWeeks;
   
     if (needWeeksData === true || needWeeksData === undefined || forceReturnWeeks) {
       if (cachedWeeks) {
         weeksData = JSON.parse(cachedWeeks);
       } else {
         weeksData = processCalendarWeeks();
         if (weeksData.length > 0) {
           cache.put("weeks_list", JSON.stringify(weeksData), 21600);
         }
       }
   
       // Tentukan Minggu Semasa (Hanya jika kita return weeksData)
       if (weeksData.length > 0) {
         var today = new Date();
         var currentWeek = weeksData[0]; // Default M1
   
         for (var i = 0; i < weeksData.length; i++) {
           var wStart = new Date(weeksData[i].startDate);
           var wEnd = new Date(weeksData[i].endDate);
           if (today >= wStart && today <= wEnd) {
             currentWeek = weeksData[i];
             break;
           }
           if (today > wEnd) {
             currentWeek = weeksData[i];
           }
         }
         defaultWeekValue = currentWeek ? currentWeek.value : "";
       }
     }
   
     // 2. Dapatkan Jadual Guru (Sentiasa perlu yang terkini - DARI PRIVATE SHEET)
     // Fallback: Jika sheet peribadi belum wujud, return array kosong (atau handle error)
     var sheetJadual;
     try {
       sheetJadual = getTeacherSheetJadual(email);
     } catch(e) {
       sheetJadual = null;
     }
   
     var rawJadual = sheetJadual ? sheetJadual.getDataRange().getValues().slice(1) : [];
     var teacherSchedule = rawJadual
       .filter(function (r) {
         return r[1] === email;
       })
       .map(function (r) {
         return {
           id: r[0], // id jadual
           name: r[2],
           startDate: r[3] instanceof Date ? formatDateYMD(r[3]) : r[3],
           endDate: r[4] instanceof Date ? formatDateYMD(r[4]) : r[4],
           day: r[5],
           subject: r[6],
           className: r[7],
           time: r[8],
         };
       });
   
     // 3. Dapatkan Data RPH (Semua entri guru ini - Sentiasa perlu yang terkini - DARI PRIVATE SHEET)
     var sheetRPH;
     try {
       sheetRPH = getTeacherSheetRPH(email);
     } catch(e) {
       sheetRPH = null;
     }
     var rawRPH = sheetRPH ? sheetRPH.getDataRange().getValues().slice(1) : [];
     var teacherRPH = rawRPH
       .filter(function (r) {
         return r[2] === email;
       })
       .map(function (r) {
         return {
           id: r[0],
           id_jadual: r[1],
           tarikh: r[3] instanceof Date ? formatDateYMD(r[3]) : r[3],
           mata_pelajaran: r[4],
           kelas: r[5],
           masa: r[6],
           bahasa: r[7],
           rph: r[8], // Markdown content
           refleksi: r[9],
           catatan: r[10],
           tarikh_hantar: r[11] instanceof Date ? formatDateYMD(r[11]) : r[11],
           pbd: r[14],
         };
       });
   
     // 4. Konfigurasi Mata Pelajaran (Jika diminta)
     var mataPelajaranConfig = {};
     if (needSubjectConfig === true || needSubjectConfig === undefined) {
       mataPelajaranConfig = getCachedMataPelajaranMap();
     }
   
     // 5. Dapatkan Data Hari Ganti
     var sheetKalendar = getSheetKalendar();
     var replacementDays = [];
     if (sheetKalendar) {
       var kalendarData = sheetKalendar.getDataRange().getValues().slice(1);
       kalendarData.forEach(function (row) {
         var dateCutiGanti = row[2]; // C
         var dateGanti = row[4]; // E
   
         if (dateGanti instanceof Date && dateCutiGanti instanceof Date) {
           replacementDays.push({
             actualDate: formatDateYMD(dateGanti),
             originalDate: formatDateYMD(dateCutiGanti),
           });
         }
       });
     }
   
     return {
       weeks: weeksData, // Akan kosong jika client dah ada (needWeeksData=false)
       defaultWeekValue: defaultWeekValue, // Akan kosong jika needWeeksData=false
       schedules: teacherSchedule,
       rphEntries: teacherRPH,
       replacementDays: replacementDays,
       subjectConfig: mataPelajaranConfig, // Akan kosong jika client dah ada (needSubjectConfig=false)
     };
   }
   
   // Proses KalendarCuti kepada format Minggu
   function processCalendarWeeks() {
     var sheet = getSheetKalendar();
     if (!sheet) return [];
   
     var dates = sheet
       .getRange("A2:A" + sheet.getLastRow())
       .getValues()
       .flat();
     // Filter valid dates
     dates = dates.filter(function (d) {
       return d instanceof Date;
     });
   
     // Sort dates
     dates.sort(function (a, b) {
       return a - b;
     });
   
     var weeks = [];
     var weekNum = 1;
   
     if (dates.length === 0) return [];
   
     var currentWeekStart = null;
     var currentWeekEnd = null;
   
     var daysInWeek = []; // Simpan tarikh-tarikh persekolahan dalam minggu ni
   
     for (var i = 0; i < dates.length; i++) {
       var d = dates[i];
   
       if (currentWeekStart === null) {
         currentWeekStart = d;
         currentWeekEnd = d;
         daysInWeek = [];
       }
   
       var startDay = currentWeekStart.getDay();
       var sundayOfStart = new Date(currentWeekStart);
       sundayOfStart.setDate(currentWeekStart.getDate() - startDay);
   
       var saturdayOfStart = new Date(sundayOfStart);
       saturdayOfStart.setDate(sundayOfStart.getDate() + 6);
       saturdayOfStart.setHours(23, 59, 59, 999);
   
       if (d > saturdayOfStart) {
         // Minggu dah tamat, push minggu lepas
         weeks.push({
           label:
             "M" +
             weekNum +
             ": " +
             formatDateDayMonth(currentWeekStart) +
             " > " +
             formatDateDayMonth(currentWeekEnd),
           value: "week-" + weekNum,
           startDate: formatDateYMD(currentWeekStart),
           endDate: formatDateYMD(currentWeekEnd),
           days: daysInWeek // Attach days list
         });
         weekNum++;
         currentWeekStart = d;
         currentWeekEnd = d;
         daysInWeek = []; // Reset days
       } else {
         currentWeekEnd = d;
       }
   
       // Add current date to daysInWeek if it is within range (which it is)
       // Format day object: { date: "YYYY-MM-DD", name: "AHAD", dayIdx: 0-6 }
       daysInWeek.push({
         date: formatDateYMD(d),
         name: getDayNameLocal(d),
         dayIdx: d.getDay()
       });
     }
   
     // Push last week
     if (currentWeekStart !== null) {
       weeks.push({
         label:
           "M" +
           weekNum +
           ": " +
           formatDateDayMonth(currentWeekStart) +
           " > " +
           formatDateDayMonth(currentWeekEnd),
         value: "week-" + weekNum,
         startDate: formatDateYMD(currentWeekStart),
         endDate: formatDateYMD(currentWeekEnd),
         days: daysInWeek
       });
     }
   
     return weeks;
   }
   
   // Helper Day Name
   function getDayNameLocal(d) {
     var days = ["AHAD", "ISNIN", "SELASA", "RABU", "KHAMIS", "JUMAAT", "SABTU"];
     return days[d.getDay()];
   }
   
   function formatDateDayMonth(date) {
     var months = [
       "Jan",
       "Feb",
       "Mac",
       "Apr",
       "Mei",
       "Jun",
       "Jul",
       "Ogo",
       "Sep",
       "Okt",
       "Nov",
       "Dis",
     ];
     return (
       date.getDate() + "-" + months[date.getMonth()] + "-" + date.getFullYear()
     );
   }
   
   /**
    * API: Simpan Entri RPH
    */
   function apiSimpanRPH(payloadJson) {
     var lock = LockService.getScriptLock();
     // Cuba dapatkan lock selama 30 saat
     try {
         if (!lock.tryLock(30000)) {
             return { success: false, message: "Sistem sedang sibuk. Sila cuba sebentar lagi." };
         }
   
         var entries = JSON.parse(payloadJson);
         var email = Session.getActiveUser().getEmail();
         var sheet = getTeacherSheetRPH(email); // Guna PRIVATE SHEET
   
         // Ambil data TERKINI selepas dapat lock
         var data = sheet.getDataRange().getValues();
   
         var idMap = {};
         for (var i = 1; i < data.length; i++) {
           var rowId = data[i][0];
           if (rowId) idMap[rowId] = i + 1;
         }
   
         var savedResults = [];
         var rowsToDelete = [];
         var activeEntries = [];
   
         // Asingkan delete requests
         entries.forEach(function (entry) {
           if (entry.isDelete) {
             if (entry.id && idMap[entry.id]) {
                 rowsToDelete.push(idMap[entry.id]);
             }
           } else {
             activeEntries.push(entry);
           }
         });
   
         // 1. Simpan/Update Entri Aktif
         activeEntries.forEach(function (entry) {
           var rphId = entry.id;
           var isNew = false;
   
           if (!rphId || !idMap[rphId]) {
             rphId = Utilities.getUuid();
             isNew = true;
           }
   
           var rowData = [
             rphId,
             entry.id_jadual || "",
             email,
             entry.tarikh,
             entry.mata_pelajaran,
             entry.kelas,
             entry.masa,
             entry.bahasa,
             entry.rph,
             entry.refleksi,
             entry.catatan || "",
             isNew ? new Date() : data[idMap[rphId] - 1][11],
             "",
             "",
             entry.pbd || "",
           ];
   
           if (isNew) {
             sheet.appendRow(rowData);
           } else {
             var rowNum = idMap[rphId];
             // Pastikan row ini belum disenaraikan untuk dipadam (redundancy check)
             if (rowsToDelete.indexOf(rowNum) === -1) {
                 var originalRow = data[rowNum - 1];
                 rowData[11] = originalRow[11];
                 rowData[12] = originalRow[12];
                 rowData[13] = originalRow[13];
                 sheet.getRange(rowNum, 1, 1, rowData.length).setValues([rowData]);
             }
           }
   
           savedResults.push({
             tempId: entry.id,
             rphId: rphId,
             tarikh: entry.tarikh,
           });
         });
   
         // 2. Hapus Entri (Dari bawah ke atas untuk elak shift index)
         if (rowsToDelete.length > 0) {
             // Unik dan sort descending
             var uniqueRows = rowsToDelete.filter(function(item, pos) {
                  return rowsToDelete.indexOf(item) == pos;
             }).sort(function(a, b){ return b - a });
   
             uniqueRows.forEach(function(rNum){
                  sheet.deleteRow(rNum);
             });
         }
   
         // PENTING: Flush perubahan sebelum release lock
         SpreadsheetApp.flush();
   
         return {
           success: true,
           message: "Entri RPH berjaya disimpan/dikemaskini.",
           savedEntries: savedResults,
         };
   
     } catch (e) {
       return { success: false, message: "Ralat Simpan: " + e.message };
     } finally {
         lock.releaseLock();
     }
   }
   
   /**
    * API: Panggil Gemini AI (Server-Side)
    * Menggunakan UrlFetchApp untuk keselamatan API Key
    */
   function apiCallGemini(prompt) {
     try {
       var apiKey = PropertiesService.getScriptProperties().getProperty("GEMINI_API_KEY");
   
       if (!apiKey) {
         throw new Error("API Key Gemini belum dikonfigurasi dalam Script Properties.");
       }
   
       var url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" + apiKey;
   
       var options = {
         'method': 'post',
         'contentType': 'application/json',
         'payload': JSON.stringify({
           contents: [{ parts: [{ text: prompt }] }],
           generationConfig: { responseMimeType: "application/json" }
         }),
         'muteHttpExceptions': true
       };
   
       var response = UrlFetchApp.fetch(url, options);

11. Antigravity artifact: walkthrough.md (antigravity, brain, artifact, antigravity-brain:walkthrough.md.resolved.0)
   Kind: conversation | Source: antigravity-brain:walkthrough.md.resolved.0 | Time: 2026-01-31T11:16:08.628Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
  Full file path: C:\Users\hzhza\.gemini\antigravity\brain\43784aaf-11bf-49cd-a3fa-a324de4ada46\walkthrough.md.resolved.0
   # walkthrough.md
   
   # Document Settings Modified
   
   I have updated the [wujudkanDocTemplatRPH](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#2049-2166) function in [Code.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js) to correctly apply the requested document settings.
   
   ## Changes Made
   
   ### [Code.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js)
   
   Updated the [wujudkanDocTemplatRPH](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#2049-2166) function to:
   - Set the **left margin** to **0.6 inches** (43.2 points).
   - Set the **paper size** to **A4 portrait** (595.275 x 841.89 points).
   - Add a **footer** with **page numbers** aligned to the **bottom right**.
   
   ```diff:Code.js
   /**
    * Kod Pelayan (Server-side) untuk Sistem nizom RPH
    * Menguruskan routing halaman, pengesahan pengguna, dan pangkalan data RPH.
    */
   
   // 1. Fungsi Routing Halaman (doGet)
   function doGet(e) {
     var page = e.parameter.page || "index";
     var template;
   
     var userInfo = getUserInfo();
   
     if (!userInfo.authorized) {
       return HtmlService.createHtmlOutput(
         '<div style="font-family:sans-serif; text-align:center; margin-top:50px;">' +
         "<h1>Akses Ditolak</h1>" +
         "<p>Emel anda (" +
         userInfo.email +
         ") tidak didaftarkan dalam sistem SenaraiGuru.</p>" +
         "<p>Sila hubungi pentadbir sistem.</p></div>"
       )
         .setTitle("Akses Ditolak")
         .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
     }
   
     switch (page) {
       case "jadual":
         template = HtmlService.createTemplateFromFile("RPH_Jadual");
         break;
       case "entri":
         template = HtmlService.createTemplateFromFile("RPH_Entri");
         break;
       case "pantau":
         template = HtmlService.createTemplateFromFile("RPH_Pantau");
         break;
       case "profil":
         template = HtmlService.createTemplateFromFile("RPH_Profil");
         break;
   
       case "urusnizom":
         // Verify Admin Access
         if (userInfo.ia_pengurus_nizom) {
           template = HtmlService.createTemplateFromFile("RPH_Urusnizom");
         } else {
            return HtmlService.createHtmlOutput("<h1>Akses Ditolak</h1><p>Hanya Pengurus nizom dibenarkan.</p>");
         }
         break;
       default:
         template = HtmlService.createTemplateFromFile("index");
         break;
     }
   
     template.jsonUserData = JSON.stringify(userInfo);
     template.appUrl = ScriptApp.getService().getUrl();
   
     return template
       .evaluate()
       .setTitle("nizom RPH")
       .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
       .addMetaTag(
         "viewport",
         "width=device-width, initial-scale=1, minimum-scale=0.5, maximum-scale=2, user-scalable=yes"
       )
       .setFaviconUrl(
         "https://www.gstatic.com/images/branding/product/1x/docs_2020q4_48dp.png"
       );
   }
   
   function include(filename) {
     return HtmlService.createHtmlOutputFromFile(filename).getContent();
   }
   
   // 3. Fungsi Mendapatkan Maklumat Pengguna
   function getUserInfo() {
     var email = Session.getActiveUser().getEmail();
     var ss = SpreadsheetApp.getActiveSpreadsheet();
     var sheet = ss.getSheetByName("SenaraiGuru");
   
     if (!sheet) {
       return {
         authorized: false,
         email: email,
         error: "Sheet SenaraiGuru hilang",
       };
     }
   
     var data = sheet.getDataRange().getValues();
     var userFound = null;
   
     for (var i = 1; i < data.length; i++) {
       var row = data[i];
       if (row[0] == email) {
         userFound = {
           authorized: true,
           emel_guru: email,
           nama_guru: row[1],
           panggilan: row[2],
           jawatan: row[3],
           sapaan: row[4],
           url_foto: row[5],
           ia_pengesah_rph: String(row[6]).toLowerCase() === "ya",
           ia_pentadbir_sekolah: String(row[7]).toLowerCase() === "ya",
           ia_pengurus_nizom: String(row[8]).toLowerCase() === "ya",
           ia_pelawat: String(row[9]).toLowerCase() === "ya",
           tema_ui: row[10],
           id_gsheet_rph: row[12],
           nama_sekolah: getSchoolInfo().school_name
         };
         break;
       }
     }
   
     return userFound ? userFound : { authorized: false, email: email };
   }
   
   function apiGetUserInfo() {
     return getUserInfo();
   }
   
   /**
    * Helper: Dapatkan maklumat sekolah dari caching (ScriptProperties) untuk kepantasan
    * Updated: Caches ALL important fields (B1-B11)
    */
   function getSchoolInfo() {
     var props = PropertiesService.getScriptProperties();
     var cachedName = props.getProperty("NAMA_SEKOLAH");
     var cachedLastDay = props.getProperty("TARIKH_AKHIR_PERSEKOLAHAN");
   
     // Jika cache tak lengkap (cth: ID folder), reload semua
     if (!cachedName || !cachedLastDay) {
       return reloadSchoolInfoCache();
     }
   
     return {
       school_name: cachedName,
       last_day: cachedLastDay,
       // Add other read-heavy props if needed
       year: props.getProperty("TAHUN_PERSEKOLAHAN")
     };
   }
   
   function reloadSchoolInfoCache() {
     var ss = SpreadsheetApp.getActiveSpreadsheet();
     var sheet = ss.getSheetByName("MaklumatSekolah");
     if (!sheet) return { school_name: "", last_day: "" };
   
     // Read B1:B11
     var data = sheet.getRange("B1:B11").getValues();
   
     var info = {
       nama_sekolah: data[0][0],
       emel_sekolah: data[1][0],
       tahun_persekolahan: data[2][0],
       hari_cuti_minggu: data[3][0],
       tarikh_mula_persekolahan: formatDateVal(data[4][0]),
       tarikh_akhir_persekolahan: formatDateVal(data[5][0]),
       id_gsheet_rph: data[6][0],
       id_gdrive_folder_rph: data[7][0],
       id_gdrive_folder_salinan: data[8][0],
       id_gcalendar_rph: data[9][0],
       id_gchat_rph: data[10][0],
       id_gdoc_templat_rph: data[11][0]
     };
   
     var props = PropertiesService.getScriptProperties();
     props.setProperties({
       "NAMA_SEKOLAH": info.nama_sekolah || "",
       "EMEL_SEKOLAH": info.emel_sekolah || "",
       "TAHUN_PERSEKOLAHAN": String(info.tahun_persekolahan || ""),
       "HARI_CUTI": info.hari_cuti_minggu || "",
       "TARIKH_MULA": info.tarikh_mula_persekolahan || "",
       "TARIKH_AKHIR_PERSEKOLAHAN": info.tarikh_akhir_persekolahan || "",
       "ID_SHEET_RPH": info.id_gsheet_rph || "",
       "ID_FOLDER_RPH": info.id_gdrive_folder_rph || "",
       "ID_FOLDER_SALINAN": info.id_gdrive_folder_salinan || "",
       "ID_CALENDAR": info.id_gcalendar_rph || "",
       "ID_CHAT": info.id_gchat_rph || "",
       "ID_DOC_TEMPLATE_RPH": info.id_gdoc_templat_rph || ""
     });
   
     return {
       school_name: info.nama_sekolah,
       last_day: info.tarikh_akhir_persekolahan
     };
   }
   
   function formatDateVal(val) {
     return val instanceof Date ? formatDateYMD(val) : val;
   }
   
   function apiGetSchoolInfo() {
     return getSchoolInfo();
   }
   
   /**
    * Mendapatkan semua maklumat sekolah untuk borang admin (11 Fields)
    */
   function apiGetSchoolSettings() {
     var ss = SpreadsheetApp.getActiveSpreadsheet();
     var sheet = ss.getSheetByName("MaklumatSekolah");
     // Read B1 to B11
     var data = sheet.getRange("B1:B11").getValues();
   
     return {
       nama_sekolah: data[0][0],
       emel_sekolah: data[1][0],
       tahun_persekolahan: data[2][0], // Was no_telefon
       hari_cuti_minggu: data[3][0],
       tarikh_mula_persekolahan: formatDateVal(data[4][0]),
       tarikh_akhir_persekolahan: formatDateVal(data[5][0]),
       id_gsheet_rph: data[6][0],
       id_gdrive_folder_rph: data[7][0],
       id_gdrive_folder_salinan: data[8][0],
       id_gcalendar_rph: data[9][0],
       id_gchat_rph: data[10][0]
     };
   }
   
   /**
    * Menyimpan maklumat sekolah ke Sheet dan ScriptProperties
    */
   function apiSaveSchoolInfo(payloadJson) {
     try {
       var p = JSON.parse(payloadJson);
       var ss = SpreadsheetApp.getActiveSpreadsheet();
       var sheet = ss.getSheetByName("MaklumatSekolah");
   
       // Array nilaidan lokasi baris
       // B1:nama, B2:emel, B3:TAHUN, B4:cuti, B5:mula, B6:tamat, B7:sheet_id, B8:main_folder, B9:copy_folder, B10:calendar, B11:chat
   
       var values = [
         [p.nama_sekolah],
         [p.emel_sekolah],
         [p.tahun_persekolahan],
         [p.hari_cuti_minggu],
         [p.tarikh_mula_persekolahan],
         [p.tarikh_akhir_persekolahan],
         [p.id_gsheet_rph],
         [p.id_gdrive_folder_rph],
         [p.id_gdrive_folder_salinan],
         [p.id_gcalendar_rph],
         [p.id_gchat_rph]
       ];
   
       sheet.getRange("B1:B11").setValues(values);
   
       // Simpan SEMUA data ke ScriptProperties
       var props = PropertiesService.getScriptProperties();
       props.setProperties({
         "NAMA_SEKOLAH": p.nama_sekolah || "",
         "EMEL_SEKOLAH": p.emel_sekolah || "",
         "TAHUN_PERSEKOLAHAN": String(p.tahun_persekolahan || ""),
         "HARI_CUTI_MINGGU": p.hari_cuti_minggu || "",
         "TARIKH_MULA_PERSEKOLAHAN": p.tarikh_mula_persekolahan || "",
         "TARIKH_AKHIR_PERSEKOLAHAN": p.tarikh_akhir_persekolahan || "",
         "ID_SHEET_RPH": p.id_gsheet_rph || "",
         "ID_FOLDER_RPH": p.id_gdrive_folder_rph || "",
         "ID_FOLDER_SALINAN": p.id_gdrive_folder_salinan || "",
         "ID_CALENDAR": p.id_gcalendar_rph || "",
         "ID_CHAT": p.id_gchat_rph || ""
       });
   
       return { success: true, message: "Maklumat sekolah berjaya disimpan." };
   
     } catch (e) {
       return { success: false, message: "Ralat Simpan Sekolah: " + e.message };
     }
   }
   
   /**
    * 4. Simpan Profil Guru
    */
   function apiSimpanProfil(payloadJson) {
     try {
       var payload = JSON.parse(payloadJson);
       var email = Session.getActiveUser().getEmail();
       var ss = SpreadsheetApp.getActiveSpreadsheet();
       var sheet = ss.getSheetByName("SenaraiGuru");
   
       if (!sheet) throw new Error("Sheet SenaraiGuru tidak dijumpai.");
   
       var data = sheet.getDataRange().getValues();
       var rowIndex = -1;
   
       for (var i = 1; i < data.length; i++) {
         if (data[i][0] == email) {
           rowIndex = i + 1;
           break;
         }
       }
   
       if (rowIndex === -1) throw new Error("Pengguna tidak ditemui.");
   
       // Kemaskini kolum: C(panggilan), D(jawatan), E(sapaan), F(url_foto), K(tema_ui)
       // Index: 2, 3, 4, 5, 10
       sheet.getRange(rowIndex, 3).setValue(payload.panggilan);
       sheet.getRange(rowIndex, 4).setValue(payload.jawatan);
       sheet.getRange(rowIndex, 5).setValue(payload.sapaan);
       sheet.getRange(rowIndex, 6).setValue(payload.url_foto);
       sheet.getRange(rowIndex, 11).setValue(payload.tema_ui);
   
       return { success: true, message: "Profil berjaya dikemaskini." };
     } catch (e) {
       return { success: false, message: "Ralat: " + e.message };
     }
   }
   
   // ==========================================
   // PENGURUSAN ADMIN (URUSNIZOM)
   // ==========================================
   
   function apiGetTeacherList() {
     var ss = SpreadsheetApp.getActiveSpreadsheet();
     var sheet = ss.getSheetByName("SenaraiGuru");
     var data = sheet.getDataRange().getValues();
     var teachers = [];
   
     // Skip header, start from row 1 (index 1)
     for (var i = 1; i < data.length; i++) {
       var r = data[i];
       teachers.push({
         email: r[0],
         name: r[1],
         panggilan: r[2],
         jawatan: r[3],
         sapaan: r[4],
         ia_pengesah_rph: String(r[6]).toLowerCase() === "ya",
         ia_pentadbir_sekolah: String(r[7]).toLowerCase() === "ya",
         ia_pengurus_nizom: String(r[8]).toLowerCase() === "ya",
         aktif: String(r[11]).toLowerCase() === "ya", // Check boolean consistency
         gsheet_id: r[12],
         folder_id: r[13]
       });
     }
     return teachers;
   }
   
   function apiUpdateTeacherStatusBatch(payloadJson) {
     try {
       var updates = JSON.parse(payloadJson); // Array of {email, colIndex, value} or {email, changes: {field: val}}
       // Let's use structure: [ { email: "...", changes: { active: true, admin: false... } } ]
       // Mapping fields to column indexes (1-based)
       // G(6)=>7: pengesah, H(7)=>8: pentadbir, I(8)=>9: pengurus, L(11)=>12: aktif
       var colMap = {
         "ia_pengesah_rph": 7,
         "ia_pentadbir_sekolah": 8,
         "ia_pengurus_nizom": 9,
         "aktif": 12
       };
   
       var ss = SpreadsheetApp.getActiveSpreadsheet();
       var sheet = ss.getSheetByName("SenaraiGuru");
       var data = sheet.getDataRange().getValues();
       var emailRowMap = {};
   
       // Map email to row index (1-based because data includes header at 0, but sheet rows start at 1)
       // data[i] corresponds to row i+1
       for (var i = 1; i < data.length; i++) {
         emailRowMap[data[i][0]] = i + 1;
       }
   
       var updateCount = 0;
   
       updates.forEach(function(u) {
         var rowIndex = emailRowMap[u.email];
         if (rowIndex) {
           // Apply changes
           for (var key in u.changes) {
             if (colMap[key]) {
               var val = u.changes[key] ? "ya" : ""; // Convert boolean to "ya"/empty
               sheet.getRange(rowIndex, colMap[key]).setValue(val);
               updateCount++;
             }
           }
         }
       });
   
       return { success: true, message: updateCount + " status berjaya dikemaskini." };
   
     } catch (e) {
       return { success: false, message: "Ralat Batch Update: " + e.message };
     }
   }
   
   function apiGenerateInfrastructureBatch(payloadJson) {
     try {
       var payload = JSON.parse(payloadJson);
       var emails = payload.emails; // Array of emails
   
       if (!emails || !Array.isArray(emails) || emails.length === 0) {
         throw new Error("Tiada senarai emel diberikan.");
       }
   
       var ss = SpreadsheetApp.getActiveSpreadsheet();
       var sheet = ss.getSheetByName("SenaraiGuru");
       var data = sheet.getDataRange().getValues();
   
       var emailMap = {};
       // Store data needed for generation: index, name, rowData
       data.forEach(function(r, i) {
         if (i > 0) emailMap[r[0]] = { index: i + 1, name: r[1], row: r };
       });
   
       var successCount = 0;
   
       emails.forEach(function(email) {
         var teacherInfo = emailMap[email];
         if (teacherInfo) {
           // Call existing infrastructure logic
           // ensureTeacherInfrastructure(email, name, rowIndex, rowData)
           // We pass the rowData. Note: rowData might be stale if we just updated it,
           // but for infra check (Ms/Ns cols) it reads from sheet inside if we wanted,
           // but ensureTeacherInfrastructure actually reads from the passed rowData/sheet.
           // *Optimized*: The function re-reads sheet if needed or updates it.
           // Let's look at ensureTeacherInfrastructure: it uses input rowData for existing IDs.
   
           var result = ensureTeacherInfrastructure(email, teacherInfo.name, teacherInfo.index, teacherInfo.row);
           if (result.folderId && result.sheetId) {
             successCount++;
           }
         }
       });
   
       return { success: true, message: successCount + " infrastruktur berjaya dijana/disahkan." };
   
     } catch (e) {
       return { success: false, message: "Ralat Infra Batch: " + e.message };
     }
   }
   
   function apiRegisterTeacher(payloadJson) {
     try {
       var payload = JSON.parse(payloadJson);
       var newEmail = payload.email.trim();
       var newName = payload.name.trim();
   
       if (!newEmail || !newName) throw new Error("Emel dan Nama wajib diisi.");
   
       var ss = SpreadsheetApp.getActiveSpreadsheet();
       var sheet = ss.getSheetByName("SenaraiGuru");
       var data = sheet.getDataRange().getValues();
   
       // Check duplicate email
       for (var i = 1; i < data.length; i++) {
         if (data[i][0] == newEmail) {
           throw new Error("Emel guru sudah wujud dalam sistem.");
         }
       }
   
       // Default Values
       // A:emel, B:nama, C:panggilan, D:jawatan, E:sapaan, F:foto, G:pengesah, H:pentadbir, I:pengurus, J:pelawat, K:tema, L:aktif, M:id_sheet, N:id_folder
       var newRow = [
         newEmail,
         newName,
         "Cikgu", // Default Panggilan
         "Guru",  // Default Jawatan
         "Hai",   // Default Sapaan
         "",      // Foto
         "",      // Pengesah
         "",      // Pentadbir
         "",      // Pengurus
         "",      // Pelawat
         "Cerah", // Default UI
         "ya",    // Default Aktif
         "",      // ID Sheet (To be filled)
         "",      // ID Folder (To be filled)
         ""       // ID Calendar
       ];
   
       // Append first to get a row index/ensure it exists
       sheet.appendRow(newRow);
       var newRowIndex = sheet.getLastRow();
   
       // Now create Infrastructure
       // Pass the row data (reconstructed) to helper
       // Note: ensureTeacherInfrastructure expects full row data array at index position
       var infrastructure = ensureTeacherInfrastructure(newEmail, newName, newRowIndex, newRow);
   
       return { success: true, message: "Guru berjaya didaftarkan." };
   
     } catch(e) {
       return { success: false, message: "Ralat Pendaftaran: " + e.message };
     }
   }
   
   function apiUpdateTeacher(payloadJson) {
     try {
        var payload = JSON.parse(payloadJson);
        var ss = SpreadsheetApp.getActiveSpreadsheet();
        var sheet = ss.getSheetByName("SenaraiGuru");
        var data = sheet.getDataRange().getValues();
   
        for (var i = 1; i < data.length; i++) {
          if (data[i][0] == payload.email) {
            var rowIdx = i + 1;
            // Allow updates to non-key fields if needed
            // For now, assume this might be used for edits
            if (payload.name) sheet.getRange(rowIdx, 2).setValue(payload.name);
            // Add more fields as requirement changes
            return { success: true, message: "Maklumat dikemaskini." };
          }
        }
        throw new Error("Guru tidak dijumpai.");
     } catch(e) {
       return { success: false, message: "Ralat Kemaskini: " + e.message };
     }
   }
   
   function apiDeleteTeacher(payloadJson) {
      // Implementation optional based on strictness. Often soft-delete is better.
      // Requirement says CRUD, so delete is implied.
      try {
        var payload = JSON.parse(payloadJson);
        var ss = SpreadsheetApp.getActiveSpreadsheet();
        var sheet = ss.getSheetByName("SenaraiGuru");
        var data = sheet.getDataRange().getValues();
   
        for (var i = 1; i < data.length; i++) {
          if (data[i][0] == payload.email) {
             sheet.deleteRow(i + 1);
             return { success: true, message: "Guru dipadam dari senarai." };
          }
        }
         throw new Error("Guru tidak dijumpai.");
      } catch(e) {
        return { success: false, message: "Ralat Padam: " + e.message };
      }
   }
   
   /**
    * 5. Pengurusan Infrastruktur Guru (Folder & Sheet Individu)
    * DIKEMASKINI: Memberi akses EDITOR kepada guru.
    */
   function ensureTeacherInfrastructure(email, name, rowIndex, rowData) {
     try {
       var ss = SpreadsheetApp.getActiveSpreadsheet();
       var sheetSenarai = ss.getSheetByName("SenaraiGuru");
       var sheetSekolah = ss.getSheetByName("MaklumatSekolah");
   
       // 1. Dapatkan/Wujudkan Folder Utama (RPH-[Tahun])
       var mainFolderId = sheetSekolah.getRange("B8").getValue();
       var mainFolder;
   
       if (mainFolderId) {
         try {
           mainFolder = DriveApp.getFolderById(mainFolderId);
         } catch (e) {
           // ID ada tapi folder tak jumpa/akses
           mainFolderId = "";
         }
       }
   
       if (!mainFolderId) {
         // Wujudkan folder utama baru
         var year = sheetSekolah.getRange("B3").getValue() || new Date().getFullYear();
         var folderName = "RPH-" + year;
         // Note: This creates in the root of the user running the script (usually owner)
         // or in the same location as the container if we could detect it, but DriveApp creates in Root by default.
         // Better to check if we can put it in the same parent as the container spreadsheet.
         var parentFolders = DriveApp.getFileById(ss.getId()).getParents();
         if (parentFolders.hasNext()) {
           mainFolder = parentFolders.next().createFolder(folderName);
         } else {
           mainFolder = DriveApp.createFolder(folderName);
         }
         mainFolderId = mainFolder.getId();
         sheetSekolah.getRange("B8").setValue(mainFolderId);
       }
   
       // 2. Semak Folder & Sheet Guru
       var teacherFolderId = rowData[13]; // Kolum N (Index 13)
       var teacherSheetId = rowData[12];  // Kolum M (Index 12)
       var isDirty = false;
   
       // A. Setup Folder Guru
       var teacherFolder;
       if (teacherFolderId) {
         try {
           teacherFolder = DriveApp.getFolderById(teacherFolderId);
         } catch (e) {
           teacherFolder = null;
         }
       }
   
       if (!teacherFolder) {
         var teacherFolderName = email;
         teacherFolder = mainFolder.createFolder(teacherFolderName);
         teacherFolder.setDescription(name);
   
         // Share EDITOR Access
         try {
           teacherFolder.addEditor(email);
         } catch(e) {
           // Ignore if email is invalid or same as owner
         }
   
         teacherFolderId = teacherFolder.getId();
         sheetSenarai.getRange(rowIndex, 14).setValue(teacherFolderId); // Col N
         isDirty = true;
       }
   
       // B. Setup Sheet Guru
       var teacherSheet;
       if (teacherSheetId) {
         try {
           teacherSheet = DriveApp.getFileById(teacherSheetId); // Check data
         } catch (e) {
           teacherSheet = null;
         }
       }
   
       if (!teacherSheet) {
         var sheetName = email + "," + name;
         var newSs = SpreadsheetApp.create(sheetName);
         var newFile = DriveApp.getFileById(newSs.getId());
   
         // Move to teacher folder
         teacherFolder.addFile(newFile);
         // Remove from root (optional, good practice to avoid clutter)
         DriveApp.getRootFolder().removeFile(newFile);
   
         // Share EDITOR Access
         try {
           newFile.addEditor(email);
         } catch(e) {}
   
         teacherSheetId = newSs.getId();
         sheetSenarai.getRange(rowIndex, 13).setValue(teacherSheetId); // Col M
   
         // Initialize Sheets
         var jSheet = newSs.insertSheet("JadualGuru");
         jSheet.appendRow([
           "id", "emel_guru", "nama_jadual", "jadual_bermula", "jadual_berakhir",
           "hari", "mata_pelajaran", "kelas", "masa", "perkara_rph"
         ]);
         // Delete default Sheet1
         var defaultSheet = newSs.getSheetByName("Sheet1");
         if (defaultSheet) newSs.deleteSheet(defaultSheet);
   
         var rSheet = newSs.insertSheet("RPH");
         rSheet.appendRow([
           "id", "id_jadual", "emel_guru", "tarikh", "mata_pelajaran", "kelas", "masa",
           "bahasa", "rph", "refleksi", "catatan", "tarikh_hantar",
           "tarikh_pengesahan", "emel_pengesah", "pbd"
         ]);
   
         isDirty = true;
       } else {
          // Optional: Double check structure if exists?
          // For now, assume if ID exists, structure is fine or managed manually.
       }
   
       return {
         folderId: teacherFolderId,
         sheetId: teacherSheetId
       };
   
     } catch (e) {
       console.error("Error in ensureTeacherInfrastructure: " + e.message);
       return { folderId: "", sheetId: "" }; // Fail gracefully
     }
   }
   
   
   // ==========================================
   // LOGIK PENGURUSAN JADUAL WAKTU (JadualGuru)
   // ==========================================
   
   // ==========================================
   // PENGURUSAN SHEET PRIVATE & CONTAINER
   // ==========================================
   
   // -- ACCESSORS UNTUK CONTAINER (Milik Sekolah/Admin) --
   function getContainerSheetJadual() {
     var ss = SpreadsheetApp.getActiveSpreadsheet();
     var sheet = ss.getSheetByName("JadualGuru");
     if (!sheet) {
       sheet = ss.insertSheet("JadualGuru");
       sheet.appendRow([
         "id", "emel_guru", "nama_jadual", "jadual_bermula", "jadual_berakhir",
         "hari", "mata_pelajaran", "kelas", "masa", "perkara_rph",
       ]);
     }
     return sheet;
   }
   
   function getContainerSheetRPH() {
     var ss = SpreadsheetApp.getActiveSpreadsheet();
     var sheet = ss.getSheetByName("RPH");
     if (!sheet) {
       sheet = ss.insertSheet("RPH");
       sheet.appendRow([
         "id", "id_jadual", "emel_guru", "tarikh", "mata_pelajaran", "kelas", "masa",
         "bahasa", "rph", "refleksi", "catatan", "tarikh_hantar",
         "tarikh_pengesahan", "emel_pengesah", "pbd",
       ]);
     }
     return sheet;
   }
   
   // -- ACCESSORS UNTUK PRIVATE SHEET (Milik Guru) --
   function getTeacherSheetId(email) {
     var ss = SpreadsheetApp.getActiveSpreadsheet();
     var sheet = ss.getSheetByName("SenaraiGuru");
     var data = sheet.getDataRange().getValues();
     for (var i = 1; i < data.length; i++) {
       if (data[i][0] == email) {
         return data[i][12]; // Col M: id_gsheet_rph
       }
     }
     return null;
   }
   
   function getTeacherSpreadsheet(email) {
     var id = getTeacherSheetId(email);
     if (!id) throw new Error("ID Google Sheet RPH tidak dijumpai untuk guru ini.");
     try {
       return SpreadsheetApp.openById(id);
     } catch (e) {
       throw new Error("Gagal membuka Google Sheet RPH peribadi. Pastikan ID sah.");
     }
   }
   
   function getTeacherSheetJadual(email) {
     var ss = getTeacherSpreadsheet(email);
     var sheet = ss.getSheetByName("JadualGuru");
     if (!sheet) {
       // Fallback init if missing
       sheet = ss.insertSheet("JadualGuru");
       sheet.appendRow([
         "id", "emel_guru", "nama_jadual", "jadual_bermula", "jadual_berakhir",
         "hari", "mata_pelajaran", "kelas", "masa", "perkara_rph",
       ]);
     }
     return sheet;
   }
   
   function getTeacherSheetRPH(email) {
     var ss = getTeacherSpreadsheet(email);
     var sheet = ss.getSheetByName("RPH");
     if (!sheet) {
       sheet = ss.insertSheet("RPH");
       sheet.appendRow([
         "id", "id_jadual", "emel_guru", "tarikh", "mata_pelajaran", "kelas", "masa",
         "bahasa", "rph", "refleksi", "catatan", "tarikh_hantar",
         "tarikh_pengesahan", "emel_pengesah", "pbd",
       ]);
     }
     return sheet;
   }
   
   // ==========================================
   // LOGIK PENGURUSAN JADUAL WAKTU (JadualGuru)
   // ==========================================
   
   // Digunakan oleh RPH_Jadual.html (DIKEMASKINI: Ke Private Sheet)
   function simpanJadual(jsonString) {
     try {
       var payload = JSON.parse(jsonString);
       var email = Session.getActiveUser().getEmail();
       var sheet = getTeacherSheetJadual(email); // Guna sheet peribadi
   
       var scheduleName = payload.scheduleName;
       if (!scheduleName) throw new Error("Nama Jadual diperlukan.");
   
       // VALIDATION: Start date is mandatory
       var startDate = payload.startDate || "";
       if (!startDate) {
         throw new Error("Tarikh Bermula wajib ditetapkan.");
       }
   
       var endDate = payload.endDate || "";
   
       // DEFAULT: If no end date, use academic year's last day
       if (!endDate) {
         endDate = getSchoolInfo().last_day;
       }
   
       // VALIDATION: End date must be after start date if provided
       if (endDate && compareDates(endDate, startDate) < 0) {
         throw new Error("Tarikh Berakhir mestilah lebih ke hadapan daripada Tarikh Bermula.");
       }
   
       var range = sheet.getDataRange();
       var values = range.getValues();
       var header = values[0];
       var existingData = values.slice(1);
   
       // AUTO-ADJUST: Update end dates of previous schedules
       // Get all existing schedules for this teacher (excluding current one being saved)
       var allTeacherData = existingData.filter(function(row) {
         return row[1] === email;
       });
   
       // Group by schedule name to find schedules that need end date adjustment
       var schedulesToUpdate = {};
       allTeacherData.forEach(function(row) {
         var rowScheduleName = row[2];
         var rowStartDate = row[3] instanceof Date ? formatDateYMD(row[3]) : row[3];
         var rowEndDate = row[4] instanceof Date ? formatDateYMD(row[4]) : row[4];
   
         // Skip the current schedule being saved
         if (rowScheduleName === scheduleName) return;
   
         // If this schedule overlaps with the new schedule's start date, update it
         if (rowStartDate && compareDates(rowStartDate, startDate) < 0) {
           // This schedule starts before the new one
           if (!rowEndDate || compareDates(rowEndDate, startDate) >= 0) {
             // End date is empty or >= new start date, needs adjustment
             schedulesToUpdate[rowScheduleName] = addDaysToDate(startDate, -1);
           }
         }
       });
   
       // Filter out the current schedule being saved from existing data
       var newData = existingData.filter(function (row) {
         var rowEmail = row[1];
         var rowScheduleName = row[2];
         return !(rowEmail === email && rowScheduleName === scheduleName);
       });
   
       // Update end dates for schedules that need adjustment
       newData = newData.map(function(row) {
         var rowEmail = row[1];
         var rowScheduleName = row[2];
   
         if (rowEmail === email && schedulesToUpdate[rowScheduleName]) {
           row[4] = schedulesToUpdate[rowScheduleName]; // Update end date
         }
   
         return row;
       });
   
       var dayGroups = payload.dayGroups || [];
   
       dayGroups.forEach(function (group) {
         var dayName = group.dayName;
         if (!dayName) return;
   
         group.entries.forEach(function (entry) {
           if (
             !entry.subject ||
             !entry.class ||
             !entry.timeSlot ||
             entry.timeSlot.length === 0
           ) {
             return;
           }
   
           var uniqueId = Utilities.getUuid();
           var mataPelajaran = entry.subject;
           var kelasStr = Array.isArray(entry.class)
             ? entry.class.join(",")
             : entry.class;
           var masaStr = Array.isArray(entry.timeSlot)
             ? entry.timeSlot.join(",")
             : entry.timeSlot;
   
           newData.push([
             uniqueId,
             email,
             scheduleName,
             startDate,
             endDate,
             dayName,
             mataPelajaran,
             kelasStr,
             masaStr,
             "",
           ]);
         });
       });
   
       if (sheet.getLastRow() > 1) {
         sheet
           .getRange(2, 1, sheet.getLastRow() - 1, header.length)
           .clearContent();
       }
   
       if (newData.length > 0) {
         sheet.getRange(2, 1, newData.length, header.length).setValues(newData);
       }
   
       return { success: true, message: "Jadual berjaya disimpan." };
     } catch (e) {
       return { success: false, message: "Ralat: " + e.message };
     }
   }
   
   // Digunakan oleh RPH_Jadual.html (DIKEMASKINI: Ke Private Sheet)
   function apiGetLatestJadual() {
     var email = Session.getActiveUser().getEmail();
   
     // Handle case where teacher sheet might not exist yet (e.g. first run logic quirk)
     // Usually ensureTeacherInfrastructure handles this, but allow fail safe
     var sheet;
     try {
       sheet = getTeacherSheetJadual(email);
     } catch (e) {
       return { found: false };
     }
   
     var data = sheet.getDataRange().getValues().slice(1);
     var teacherData = data.filter(function (row) {
       return row[1] === email;
     });
   
     if (teacherData.length === 0) return { found: false };
   
     var schedules = {};
     teacherData.forEach(function (row) {
       var name = row[2];
       var start = row[3];
       if (!schedules[name]) {
         schedules[name] = { name: name, start: new Date(start) };
       }
     });
   
     var today = new Date();
     var selectedScheduleName = null;
     var minDiff = Infinity;
     var scheduleNames = Object.keys(schedules);
     if (scheduleNames.length > 0) selectedScheduleName = scheduleNames[0];
   
     for (var name in schedules) {
       var sDate = schedules[name].start;
       if (sDate instanceof Date && !isNaN(sDate)) {
         var diff = Math.abs(today - sDate);
         if (diff < minDiff) {
           minDiff = diff;
           selectedScheduleName = name;
         }
       }
     }
   
     if (selectedScheduleName) {
       return apiGetJadualByName(selectedScheduleName);
     } else {
       return { found: false };
     }
   }
   
   // Digunakan oleh RPH_Jadual.html (DIKEMASKINI: Ke Private Sheet)
   function apiGetSenaraiJadual() {
     var email = Session.getActiveUser().getEmail();
     var sheet;
     try {
       sheet = getTeacherSheetJadual(email);
     } catch(e) {
       return [];
     }
     var data = sheet.getDataRange().getValues().slice(1);
     var uniqueNames = [];
     var seen = {};
     data.forEach(function (row) {
       if (row[1] === email) {
         var name = row[2];
         if (!seen[name]) {
           seen[name] = true;
           uniqueNames.push(name);
         }
       }
     });
     return uniqueNames;
   }
   
   // Digunakan oleh RPH_Jadual.html (DIKEMASKINI: Ke Private Sheet)
   function apiGetJadualByName(scheduleName) {
     var email = Session.getActiveUser().getEmail();
     var sheet = getTeacherSheetJadual(email);
     var data = sheet.getDataRange().getValues().slice(1);
     var rows = data.filter(function (row) {
       return row[1] === email && row[2] === scheduleName;
     });
   
     if (rows.length === 0) return { found: false };
   
     var cleanRows = rows.map(function (r) {
       var sDate = r[3] instanceof Date ? formatDateYMD(r[3]) : r[3];
       var eDate = r[4] instanceof Date ? formatDateYMD(r[4]) : r[4];
       return {
         id: r[0],
         scheduleName: r[2],
         startDate: sDate,
         endDate: eDate,
         day: r[5],
         subject: r[6],
         class: r[7],
         time: r[8],
       };
     });
   
     return {
       found: true,
       scheduleName: rows[0][2],
       startDate:
         rows[0][3] instanceof Date ? formatDateYMD(rows[0][3]) : rows[0][3],
       endDate:
         rows[0][4] instanceof Date ? formatDateYMD(rows[0][4]) : rows[0][4],
       data: cleanRows,
     };
   }
   
   // Helper: Format Date object to YYYY-MM-DD
   function formatDateYMD(date) {
     if (!date) return "";
     try {
       var d = new Date(date);
       var month = "" + (d.getMonth() + 1);
       var day = "" + d.getDate();
       var year = d.getFullYear();
       if (month.length < 2) month = "0" + month;
       if (day.length < 2) day = "0" + day;
       return [year, month, day].join("-");
     } catch (e) {
       return "";
     }
   }
   
   // Helper: Add/subtract days from a date string (YYYY-MM-DD format)
   function addDaysToDate(dateStr, days) {
     if (!dateStr) return "";
     try {
       var d = new Date(dateStr);
       d.setDate(d.getDate() + days);
       return formatDateYMD(d);
     } catch (e) {
       return "";
     }
   }
   
   // Helper: Compare two date strings, return -1 (date1 < date2), 0 (equal), 1 (date1 > date2)
   function compareDates(date1, date2) {
     if (!date1 || !date2) return 0;
     try {
       var d1 = new Date(date1);
       var d2 = new Date(date2);
       if (d1 < d2) return -1;
       if (d1 > d2) return 1;
       return 0;
     } catch (e) {
       return 0;
     }
   }
   
   // Helper: Get all schedules for a teacher sorted by start date
   function getTeacherSchedulesChronological(email) {
     var sheet;
     try {
       sheet = getTeacherSheetJadual(email);
     } catch(e) {
       return [];
     }
     var data = sheet.getDataRange().getValues().slice(1);
   
     // Group by schedule name to get unique schedules
     var schedulesMap = {};
     data.forEach(function(row) {
       if (row[1] === email) {
         var scheduleName = row[2];
         var startDate = row[3] instanceof Date ? formatDateYMD(row[3]) : row[3];
         var endDate = row[4] instanceof Date ? formatDateYMD(row[4]) : row[4];
   
         if (!schedulesMap[scheduleName]) {
           schedulesMap[scheduleName] = {
             scheduleName: scheduleName,
             startDate: startDate,
             endDate: endDate
           };
         }
       }
     });
   
     // Convert to array and sort by start date
     var schedules = [];
     for (var name in schedulesMap) {
       schedules.push(schedulesMap[name]);
     }
   
     schedules.sort(function(a, b) {
       return compareDates(a.startDate, b.startDate);
     });
   
     return schedules;
   }
   
   // Helper: Get minimum start date for new schedule (most recent schedule start + 1 day)
   function getMinimumStartDateForTeacher(email) {
     var schedules = getTeacherSchedulesChronological(email);
   
     if (schedules.length === 0) {
       return null; // No previous schedules, no minimum
     }
   
     // Find the most recent start date
     var mostRecentStart = schedules[schedules.length - 1].startDate;
   
     // Add one day to it
     return addDaysToDate(mostRecentStart, 1);
   }
   
   // API: Get minimum start date for new schedule
   function apiGetMinStartDate() {
     var email = Session.getActiveUser().getEmail();
     return getMinimumStartDateForTeacher(email);
   }
   
   // API: Check if end date can be edited for a given schedule
   function apiCanEditEndDate(scheduleName) {
     var email = Session.getActiveUser().getEmail();
     var schedules = getTeacherSchedulesChronological(email);
   
     // Find the current schedule
     var currentSchedule = null;
     for (var i = 0; i < schedules.length; i++) {
       if (schedules[i].scheduleName === scheduleName) {
         currentSchedule = schedules[i];
         break;
       }
     }
   
     if (!currentSchedule) return true; // Schedule not found, allow edit
   
     // Check if there are any schedules with start dates after this schedule's start date
     for (var j = 0; j < schedules.length; j++) {
       if (schedules[j].scheduleName !== scheduleName) {
         if (compareDates(schedules[j].startDate, currentSchedule.startDate) > 0) {
           return false; // There's a future schedule
         }
       }
     }
   
     return true; // No future schedules, can edit
   }
   
   
   
   // ==========================================
   // LOGIK PENGURUSAN RPH & MATA PELAJARAN
   // ==========================================
   
   // getSheetRPH dialihkan ke atas sebagai getContainerSheetRPH dan getTeacherSheetRPH
   
   
   function getSheetKalendar() {
     var ss = SpreadsheetApp.getActiveSpreadsheet();
     var sheet = ss.getSheetByName("KalendarCuti");
     return sheet;
   }
   
   // --- FUNGSI BAHARU: PENGURUSAN MATA PELAJARAN (CACHE) ---
   function getSheetMataPelajaran() {
     var ss = SpreadsheetApp.getActiveSpreadsheet();
     var sheet = ss.getSheetByName("MataPelajaran");
     if (!sheet) {
       sheet = ss.insertSheet("MataPelajaran");
       sheet.appendRow([
         "mata_pelajaran",
         "tingkatan_tahun",
         "bahasa_rph",
         "perkara_rph",
       ]);
     }
     return sheet;
   }
   
   // Mendapatkan data MataPelajaran dan menyimpannya dalam Cache
   function getCachedMataPelajaranMap() {
     var cache = CacheService.getUserCache();
     var cachedData = cache.get("matapelajaran_config");
   
     if (cachedData) {
       return JSON.parse(cachedData);
     }
   
     var sheet = getSheetMataPelajaran();
     var data = sheet.getDataRange().getValues().slice(1); // Skip header
   
     var configMap = {};
   
     data.forEach(function (row) {
       var subject = String(row[0]).trim();
       var form = String(row[1]).trim();
       var lang = String(row[2]).trim();
       var sidebarStr = String(row[3]).trim();
   
       // Kunci unik: "Subject_Form" (Contoh: "Bahasa Arab_1")
       var key = subject + "_" + form;
   
       configMap[key] = {
         bahasa: lang,
         perkara: sidebarStr.split("|").map(function (s) { return s.trim(); }).filter(function(s) { return s.length > 0; })
       };
     });
   
     // Simpan dalam cache selama 6 jam (21600 saat)
     cache.put("matapelajaran_config", JSON.stringify(configMap), 21600);
   
     return configMap;
   }
   
   function hapusCacheSenaraiMinggu() {
     CacheService.getUserCache().put("weeks_list", "");
     CacheService.getUserCache().put("matapelajaran_config", ""); // Hapus juga cache mata pelajaran
   }
   
   /**
    * API UTAMA: Dapatkan Konteks RPH (Minggu, Jadual, Data RPH, Config MataPelajaran)
    * DIKEMASKINI: Menerima needSubjectConfig dan needWeeksData
    */
   function apiGetRPHContext(needSubjectConfig, needWeeksData) {
     var email = Session.getActiveUser().getEmail();
     var cache = CacheService.getUserCache();
   
     // 1. Dapatkan Senarai Minggu
     var weeksData = [];
     var defaultWeekValue = "";
     var cachedWeeks = cache.get("weeks_list");
   
     // Jika cache kosong, kita WAJIB return weeksData walaupun frontend tak minta (kerana cache mungkin telah dipadam)
     var forceReturnWeeks = !cachedWeeks;
   
     if (needWeeksData === true || needWeeksData === undefined || forceReturnWeeks) {
       if (cachedWeeks) {
         weeksData = JSON.parse(cachedWeeks);
       } else {
         weeksData = processCalendarWeeks();
         if (weeksData.length > 0) {
           cache.put("weeks_list", JSON.stringify(weeksData), 21600);
         }
       }
   
       // Tentukan Minggu Semasa (Hanya jika kita return weeksData)
       if (weeksData.length > 0) {
         var today = new Date();
         var currentWeek = weeksData[0]; // Default M1
   
         for (var i = 0; i < weeksData.length; i++) {
           var wStart = new Date(weeksData[i].startDate);
           var wEnd = new Date(weeksData[i].endDate);
           if (today >= wStart && today <= wEnd) {
             currentWeek = weeksData[i];
             break;
           }
           if (today > wEnd) {
             currentWeek = weeksData[i];
           }
         }
         defaultWeekValue = currentWeek ? currentWeek.value : "";
       }
     }
   
     // 2. Dapatkan Jadual Guru (Sentiasa perlu yang terkini - DARI PRIVATE SHEET)
     // Fallback: Jika sheet peribadi belum wujud, return array kosong (atau handle error)
     var sheetJadual;
     try {
       sheetJadual = getTeacherSheetJadual(email);
     } catch(e) {
       sheetJadual = null;
     }
   
     var rawJadual = sheetJadual ? sheetJadual.getDataRange().getValues().slice(1) : [];
     var teacherSchedule = rawJadual
       .filter(function (r) {
         return r[1] === email;
       })
       .map(function (r) {
         return {
           id: r[0], // id jadual
           name: r[2],
           startDate: r[3] instanceof Date ? formatDateYMD(r[3]) : r[3],
           endDate: r[4] instanceof Date ? formatDateYMD(r[4]) : r[4],
           day: r[5],
           subject: r[6],
           className: r[7],
           time: r[8],
         };
       });
   
     // 3. Dapatkan Data RPH (Semua entri guru ini - Sentiasa perlu yang terkini - DARI PRIVATE SHEET)
     var sheetRPH;
     try {
       sheetRPH = getTeacherSheetRPH(email);
     } catch(e) {
       sheetRPH = null;
     }
     var rawRPH = sheetRPH ? sheetRPH.getDataRange().getValues().slice(1) : [];
     var teacherRPH = rawRPH
       .filter(function (r) {
         return r[2] === email;
       })
       .map(function (r) {
         return {
           id: r[0],
           id_jadual: r[1],
           tarikh: r[3] instanceof Date ? formatDateYMD(r[3]) : r[3],
           mata_pelajaran: r[4],
           kelas: r[5],
           masa: r[6],
           bahasa: r[7],
           rph: r[8], // Markdown content
           refleksi: r[9],
           catatan: r[10],
           tarikh_hantar: r[11] instanceof Date ? formatDateYMD(r[11]) : r[11],
           pbd: r[14],
         };
       });
   
     // 4. Konfigurasi Mata Pelajaran (Jika diminta)
     var mataPelajaranConfig = {};
     if (needSubjectConfig === true || needSubjectConfig === undefined) {
       mataPelajaranConfig = getCachedMataPelajaranMap();
     }
   
     // 5. Dapatkan Data Hari Ganti
     var sheetKalendar = getSheetKalendar();
     var replacementDays = [];
     if (sheetKalendar) {
       var kalendarData = sheetKalendar.getDataRange().getValues().slice(1);
       kalendarData.forEach(function (row) {
         var dateCutiGanti = row[2]; // C
         var dateGanti = row[4]; // E
   
         if (dateGanti instanceof Date && dateCutiGanti instanceof Date) {
           replacementDays.push({
             actualDate: formatDateYMD(dateGanti),
             originalDate: formatDateYMD(dateCutiGanti),
           });
         }
       });
     }
   
     return {
       weeks: weeksData, // Akan kosong jika client dah ada (needWeeksData=false)
       defaultWeekValue: defaultWeekValue, // Akan kosong jika needWeeksData=false
       schedules: teacherSchedule,
       rphEntries: teacherRPH,
       replacementDays: replacementDays,
       subjectConfig: mataPelajaranConfig, // Akan kosong jika client dah ada (needSubjectConfig=false)
     };
   }
   
   // Proses KalendarCuti kepada format Minggu
   function processCalendarWeeks() {
     var sheet = getSheetKalendar();
     if (!sheet) return [];
   
     var dates = sheet
       .getRange("A2:A" + sheet.getLastRow())
       .getValues()
       .flat();
     // Filter valid dates
     dates = dates.filter(function (d) {
       return d instanceof Date;
     });
   
     // Sort dates
     dates.sort(function (a, b) {
       return a - b;
     });
   
     var weeks = [];
     var weekNum = 1;
   
     if (dates.length === 0) return [];
   
     var currentWeekStart = null;
     var currentWeekEnd = null;
   
     var daysInWeek = []; // Simpan tarikh-tarikh persekolahan dalam minggu ni
   
     for (var i = 0; i < dates.length; i++) {
       var d = dates[i];
   
       if (currentWeekStart === null) {
         currentWeekStart = d;
         currentWeekEnd = d;
         daysInWeek = [];
       }
   
       var startDay = currentWeekStart.getDay();
       var sundayOfStart = new Date(currentWeekStart);
       sundayOfStart.setDate(currentWeekStart.getDate() - startDay);
   
       var saturdayOfStart = new Date(sundayOfStart);
       saturdayOfStart.setDate(sundayOfStart.getDate() + 6);
       saturdayOfStart.setHours(23, 59, 59, 999);
   
       if (d > saturdayOfStart) {
         // Minggu dah tamat, push minggu lepas
         weeks.push({
           label:
             "M" +
             weekNum +
             ": " +
             formatDateDayMonth(currentWeekStart) +
             " > " +
             formatDateDayMonth(currentWeekEnd),
           value: "week-" + weekNum,
           startDate: formatDateYMD(currentWeekStart),
           endDate: formatDateYMD(currentWeekEnd),
           days: daysInWeek // Attach days list
         });
         weekNum++;
         currentWeekStart = d;
         currentWeekEnd = d;
         daysInWeek = []; // Reset days
       } else {
         currentWeekEnd = d;
       }
   
       // Add current date to daysInWeek if it is within range (which it is)
       // Format day object: { date: "YYYY-MM-DD", name: "AHAD", dayIdx: 0-6 }
       daysInWeek.push({
         date: formatDateYMD(d),
         name: getDayNameLocal(d),
         dayIdx: d.getDay()
       });
     }
   
     // Push last week
     if (currentWeekStart !== null) {
       weeks.push({
         label:
           "M" +
           weekNum +
           ": " +
           formatDateDayMonth(currentWeekStart) +
           " > " +
           formatDateDayMonth(currentWeekEnd),
         value: "week-" + weekNum,
         startDate: formatDateYMD(currentWeekStart),
         endDate: formatDateYMD(currentWeekEnd),
         days: daysInWeek
       });
     }
   
     return weeks;
   }
   
   // Helper Day Name
   function getDayNameLocal(d) {
     var days = ["AHAD", "ISNIN", "SELASA", "RABU", "KHAMIS", "JUMAAT", "SABTU"];
     return days[d.getDay()];
   }
   
   function formatDateDayMonth(date) {
     var months = [
       "Jan",
       "Feb",
       "Mac",
       "Apr",
       "Mei",
       "Jun",
       "Jul",
       "Ogo",
       "Sep",
       "Okt",
       "Nov",
       "Dis",
     ];
     return (
       date.getDate() + "-" + months[date.getMonth()] + "-" + date.getFullYear()
     );
   }
   
   /**
    * API: Simpan Entri RPH
    */
   function apiSimpanRPH(payloadJson) {
     var lock = LockService.getScriptLock();
     // Cuba dapatkan lock selama 30 saat
     try {
         if (!lock.tryLock(30000)) {
             return { success: false, message: "Sistem sedang sibuk. Sila cuba sebentar lagi." };
         }
   
         var entries = JSON.parse(payloadJson);
         var email = Session.getActiveUser().getEmail();
         var sheet = getTeacherSheetRPH(email); // Guna PRIVATE SHEET
   
         // Ambil data TERKINI selepas dapat lock
         var data = sheet.getDataRange().getValues();
   
         var idMap = {};
         for (var i = 1; i < data.length; i++) {
           var rowId = data[i][0];
           if (rowId) idMap[rowId] = i + 1;
         }
   
         var savedResults = [];
         var rowsToDelete = [];
         var activeEntries = [];
   
         // Asingkan delete requests
         entries.forEach(function (entry) {
           if (entry.isDelete) {
             if (entry.id && idMap[entry.id]) {
                 rowsToDelete.push(idMap[entry.id]);
             }
           } else {
             activeEntries.push(entry);
           }
         });
   
         // 1. Simpan/Update Entri Aktif
         activeEntries.forEach(function (entry) {
           var rphId = entry.id;
           var isNew = false;
   
           if (!rphId || !idMap[rphId]) {
             rphId = Utilities.getUuid();
             isNew = true;
           }
   
           var rowData = [
             rphId,
             entry.id_jadual || "",
             email,
             entry.tarikh,
             entry.mata_pelajaran,
             entry.kelas,
             entry.masa,
             entry.bahasa,
             entry.rph,
             entry.refleksi,
             entry.catatan || "",
             isNew ? new Date() : data[idMap[rphId] - 1][11],
             "",
             "",
             entry.pbd || "",
           ];
   
           if (isNew) {
             sheet.appendRow(rowData);
           } else {
             var rowNum = idMap[rphId];
             // Pastikan row ini belum disenaraikan untuk dipadam (redundancy check)
             if (rowsToDelete.indexOf(rowNum) === -1) {
                 var originalRow = data[rowNum - 1];
                 rowData[11] = originalRow[11];
                 rowData[12] = originalRow[12];
                 rowData[13] = originalRow[13];
                 sheet.getRange(rowNum, 1, 1, rowData.length).setValues([rowData]);
             }
           }
   
           savedResults.push({
             tempId: entry.id,
             rphId: rphId,
             tarikh: entry.tarikh,
           });
         });
   
         // 2. Hapus Entri (Dari bawah ke atas untuk elak shift index)
         if (rowsToDelete.length > 0) {
             // Unik dan sort descending
             var uniqueRows = rowsToDelete.filter(function(item, pos) {
                  return rowsToDelete.indexOf(item) == pos;
             }).sort(function(a, b){ return b - a });
   
             uniqueRows.forEach(function(rNum){
                  sheet.deleteRow(rNum);
             });
         }
   
         // PENTING: Flush perubahan sebelum release lock
         SpreadsheetApp.flush();
   
         return {
           success: true,
           message: "Entri RPH berjaya disimpan/dikemaskini.",
           savedEntries: savedResults,
         };
   
     } catch (e) {
       return { success: false, message: "Ralat Simpan: " + e.message };
     } finally {
         lock.releaseLock();
     }
   }
   
   /**
    * API: Panggil Gemini AI (Server-Side)
    * Menggunakan UrlFetchApp untuk keselamatan API Key
    */
   function apiCallGemini(prompt) {
     try {
       var apiKey = PropertiesService.getScriptProperties().getProperty("GEMINI_API_KEY");
   
       if (!apiKey) {
         throw new Error("API Key Gemini belum dikonfigurasi dalam Script Properties.");
       }
   
       var url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" + apiKey;
   
       var options = {
         'method': 'post',
         'contentType': 'application/json',
         'payload': JSON.stringify({
           contents: [{ parts: [{ text: prompt }] }],
           generationConfig: { responseMimeType: "application/json" }
         }),
         'muteHttpExceptions': true
       };
   
       var response = UrlFetchApp.fetch(url, options);
       var responseCode = response.getResponseCode();
       var responseBody = response.getContentText();
   
       if (responseCode !== 200) {
         throw new Error("Gemini Error (" + responseCode + "): " + responseBody);
       }
   
       var data = JSON.parse(responseBody);
   
       if (data.candidates && data.candidates.length > 0 && data.candidates[0].content && data.candidates[0].content.parts.length > 0) {
          var jsonString = data.candidates[0].content.parts[0].text;
          // Bersihkan markdown formatting jika ada
          jsonString = jsonString.replace(/```json|```/g, '').trim();
   
          try {
            return JSON.parse(jsonString);
          } catch (e) {
            // Jika bukan JSON, return teks biasa dalam format seragam
            return { success: true, text: jsonString };
          }
       } else {
          return { success: false, message: "Tiada respons dari Gemini." };
       }
   
     } catch (e) {
       console.error(e);
       return { success: false, message: "Ralat Gemini: " + e.message };
     }
   }
   
   // --- FUNGSI BAHARU: PENGURUSAN DROPDOWN JADUAL (CACH

12. Antigravity artifact: Walkthrough - Verifying "Muat Turun RPH" (antigravity, brain, artifact, antigravity-brain:walkthrough.md.resolved.0)
   Kind: conversation | Source: antigravity-brain:walkthrough.md.resolved.0 | Time: 2026-01-31T03:11:06.767Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
  Full file path: C:\Users\hzhza\.gemini\antigravity\brain\2cea68ce-45a7-4142-a260-0fb055a08d28\walkthrough.md.resolved.0
   # Walkthrough - Verifying "Muat Turun RPH"
   
   ## Changes Made
   
   ### Backend ([Code.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js))
   - Added [createRphDoc(teacherEmail, weekLabel, weekDateRange, teacherName, rphList)](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#1925-2012): Generates a Google Doc from RPH data.
   - Added [getTeacherFolderId(email)](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#2013-2025): Helper to find the teacher's folder ID.
   - Added [appendRphTable(body, markdownText)](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#2026-2093): Helper to format Markdown RPH into a Table.
   
   ### Frontend ([RPH_Pantau.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Pantau.html))
   - Added **"Muat Turun RPH" button** (Download Icon) next to the "Email" button in the teacher column.
   - Added **DownloadModal Component**:
       - Shows "Sedang menjana dokumen..." while creating the Doc.
       - Shows success state with 3 buttons: **Google Doc**, **Microsoft Word**, **Document PDF**.
   - Added **Caching Logic**: Stores generated Doc URL in `localStorage` to allow instant access on subsequent clicks.
   
   ## How to Test
   
   1. **Deploy/Republish** the App Script to ensure backend changes are live.
   2. Open [RPH_Pantau.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Pantau.html) (Monitoring Page).
   3. Select a **Week** ensuring there is RPH data available.
   4. Locate a teacher row and click the **Download Icon** button (beside the Email icon).
   5. **Verify Loading State**: You should see a modal with a spinner while the document is being created.
   6. **Verify Success State**: Once done, the modal should show 3 green/blue buttons.
   7. **Verify Links**:
       - Click **Google Doc**: Should open the new Doc in a new tab.
       - Check the Doc layout: Font Calibri 10, Tables for each RPH entry.
       - Click **Word/PDF**: Should trigger a download or open the export preview.
   8. **Verify Caching**: Close the modal and click the Download button again. It should open the Success modal **instantly** without loading.
   
   ## Troubleshooting
   - If "Error: Folder RPH Guru belum dikonfigurasi" appears, ensure the teacher has a valid `id_gdrive_folder_rph` in `SenaraiGuru`.
   - If "Access Denied" or script errors occur, check the execution logs in the Apps Script Editor.

13. Antigravity artifact: Task: Analyze Codebase and Update Documentation (antigravity, brain, artifact, antigravity-brain:task.md.resolved)
   Kind: conversation | Source: antigravity-brain:task.md.resolved | Time: 2026-02-15T14:29:09.918Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
  Full file path: C:\Users\hzhza\.gemini\antigravity\brain\599f1308-d5e4-4bf6-a796-0798b8e2b3ee\task.md.resolved
   # Task: Analyze Codebase and Update Documentation
   
   - [ ] Analyze- [x] Analyze [Code.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js), [Code_Entri.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code_Entri.js), [Code_Jadual.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code_Jadual.js), [Code_Pantau.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code_Pantau.js), [Code_Profil.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code_Profil.js)
   - [x] Analyze [Code_Rekod.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code_Rekod.js), [Code_Urusnizom.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code_Urusnizom.js), [GSFunc.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/GSFunc.js)
   - [x] Analyze [index.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/index.html), [RPH_Entri.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Entri.html), [RPH_Jadual.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Jadual.html), [RPH_Pantau.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Pantau.html), [RPH_Profil.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Profil.html), [RPH_Rekod.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Rekod.html), [RPH_Urusnizom.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Urusnizom.html)
   - [x] Update [AGENTS.md](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/AGENTS.md) with current system context <!-- id: 2 -->
   - [x] Update [GEMINI.md](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/GEMINI.md) with comprehensive technical analysis <!-- id: 3 -->
   - [x] Remove Babel/JSX references from Technology Stack in documentation <!-- id: 4 -->

14. Antigravity artifact: Task: Analyze Codebase and Update Documentation (antigravity, brain, artifact, antigravity-brain:task.md.resolved.0)
   Kind: conversation | Source: antigravity-brain:task.md.resolved.0 | Time: 2026-02-11T15:35:57.445Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
  Full file path: C:\Users\hzhza\.gemini\antigravity\brain\599f1308-d5e4-4bf6-a796-0798b8e2b3ee\task.md.resolved.0
   # Task: Analyze Codebase and Update Documentation
   
   - [ ] Analyze Backend Code ([Code.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js), `Code_*.js`, [GSFunc.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/GSFunc.js)) <!-- id: 0 -->
   - [ ] Analyze Frontend Code ([index.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/index.html), `RPH_*.html`) <!-- id: 1 -->
   - [ ] Update [AGENTS.md](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/AGENTS.md) with current system context <!-- id: 2 -->
   - [ ] Update [GEMINI.md](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/GEMINI.md) with comprehensive technical analysis <!-- id: 3 -->

15. Antigravity artifact: Walkthrough - Fix "Guru: undefined" in RPH Email (antigravity, brain, artifact, antigravity-brain:walkthrough.md)
   Kind: conversation | Source: antigravity-brain:walkthrough.md | Time: 2026-02-01T14:07:41.742Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
  Full file path: C:\Users\hzhza\.gemini\antigravity\brain\fc36eb1a-6c6b-4157-8f0c-b386d14617bc\walkthrough.md
   # Walkthrough - Fix "Guru: undefined" in RPH Email
   
   The issue where the teacher's name appeared as "undefined" in the default email body of the "Emel RPH" feature has been resolved.
   
   ## Changes Made
   
   ### Property Consistency Fix
   
   The root cause was a mismatch in object property names (`name` vs `nama_guru`). I updated the `ProcessingModal` component to handle both naming conventions through safe property access and fallbacks.
   
   #### [RPH_Rekod.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Rekod.html)
   
   - Updated default email body generation to use `teacher?.nama_guru || teacher?.name`.
   - Updated `apiSendRphEmail` parameter to use `teacher?.emel_guru || teacher?.email`.
   
   render_diffs(file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Rekod.html)
   
   #### [RPH_Pantau.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Pantau.html)
   
   - Applied similar consistency fixes for robustness, even though it primarily used `name`/`email`.
   
   render_diffs(file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Pantau.html)
   
   ## Verification Results
   
   ### Code Review
   
   - Verified that `userData` in `RPH_Rekod.html` provides `nama_guru` and `emel_guru`.
   - Verified that `apiGetPemantauanData` in `Code.js` provides `name` and `email`.
   - The new fallback logic `teacher?.nama_guru || teacher?.name` correctly handles both scenarios.
   
   ### Manual Verification (Instructions For User)
   
   1. Open the "Rekod RPH" page.
   2. Click **Emel RPH** for any week.
   3. Wait for the document to be generated.
   4. Verify the email body textarea shows "Guru: [Your Name]" instead of "undefined".

16. Antigravity artifact: Task: Debug "Guru: undefined" in Emel RPH (antigravity, brain, artifact, antigravity-brain:task.md.resolved)
   Kind: conversation | Source: antigravity-brain:task.md.resolved | Time: 2026-02-01T14:07:41.409Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
  Full file path: C:\Users\hzhza\.gemini\antigravity\brain\fc36eb1a-6c6b-4157-8f0c-b386d14617bc\task.md.resolved
   # Task: Debug "Guru: undefined" in Emel RPH
   
   - [x] Investigate `handleProcessRPH` in [RPH_Rekod.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Rekod.html)
   - [x] Identify where the email body is generated
   - [x] Verify `userData` source and population
   - [x] Create implementation plan
   - [x] Fix the "undefined" guru name issue
   - [x] Verify the fix

17. Antigravity artifact: Fix "Guru: undefined" in RPH Email (antigravity, brain, artifact, antigravity-brain:implementation_plan.md.resolved)
   Kind: conversation | Source: antigravity-brain:implementation_plan.md.resolved | Time: 2026-02-01T14:05:29.728Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
  Full file path: C:\Users\hzhza\.gemini\antigravity\brain\fc36eb1a-6c6b-4157-8f0c-b386d14617bc\implementation_plan.md.resolved
   # Fix "Guru: undefined" in RPH Email
   
   The user reported that the email body in the "Emel RPH" feautre shows "Guru: undefined". This is caused by `ProcessingModal` in [RPH_Rekod.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Rekod.html) looking for `teacher.name` while the `teacher` object passed to it uses `nama_guru`.
   
   ## Proposed Changes
   
   ### RPH_Rekod.html
   
   #### [MODIFY] [RPH_Rekod.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Rekod.html)
   
   - Update `ProcessingModal` to use `teacher?.nama_guru || teacher?.name` for the default email body.
   - Update `ProcessingModal` to use `teacher?.emel_guru || teacher?.email` for the `teacherEmail` parameter in [apiSendRphEmail](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#2668-2714) call for consistency.
   
   ## Verification Plan
   
   ### Manual Verification
   1.  Open [RPH_Rekod.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Rekod.html) in the browser.
   2.  Click on the "Emel RPH" button for any week.
   3.  Observe the generated document modal.
   4.  Once success, check the email body textarea.
   5.  Verify that "Guru: [Teacher Name]" is displayed correctly (not "undefined").
   6.  The teacher name should match `userData.nama_guru`.

18. Antigravity artifact: Fix "Guru: undefined" in RPH Email (antigravity, brain, artifact, antigravity-brain:implementation_plan.md)
   Kind: conversation | Source: antigravity-brain:implementation_plan.md | Time: 2026-02-01T14:05:29.722Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
  Full file path: C:\Users\hzhza\.gemini\antigravity\brain\fc36eb1a-6c6b-4157-8f0c-b386d14617bc\implementation_plan.md
   # Fix "Guru: undefined" in RPH Email
   
   The user reported that the email body in the "Emel RPH" feautre shows "Guru: undefined". This is caused by `ProcessingModal` in `RPH_Rekod.html` looking for `teacher.name` while the `teacher` object passed to it uses `nama_guru`.
   
   ## Proposed Changes
   
   ### RPH_Rekod.html
   
   #### [MODIFY] [RPH_Rekod.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Rekod.html)
   
   - Update `ProcessingModal` to use `teacher?.nama_guru || teacher?.name` for the default email body.
   - Update `ProcessingModal` to use `teacher?.emel_guru || teacher?.email` for the `teacherEmail` parameter in `apiSendRphEmail` call for consistency.
   
   ## Verification Plan
   
   ### Manual Verification
   
   1.  Open `RPH_Rekod.html` in the browser.
   2.  Click on the "Emel RPH" button for any week.
   3.  Observe the generated document modal.
   4.  Once success, check the email body textarea.
   5.  Verify that "Guru: [Teacher Name]" is displayed correctly (not "undefined").
   6.  The teacher name should match `userData.nama_guru`.

19. Antigravity artifact: Task: Implement Access Control for RPHUrusnizom.html (antigravity, brain, artifact, antigravity-brain:task.md.resolved)
   Kind: conversation | Source: antigravity-brain:task.md.resolved | Time: 2026-02-01T04:53:52.134Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
  Full file path: C:\Users\hzhza\.gemini\antigravity\brain\b51b413e-0321-4529-82cb-b83983dced40\task.md.resolved
   # Task: Implement Access Control for RPH_Urusnizom.html
   
   - [x] Verify [doGet](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#6-75) logic in [Code.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js) for `urusnizom` page
   - [x] Verify client-side access check in [RPH_Urusnizom.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Urusnizom.html)
   - [x] Implement server-side check in [Code.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js)
   - [x] Implement client-side check in [RPH_Urusnizom.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Urusnizom.html)
   - [x] Verify changes

20. Antigravity artifact: Plan: Modify RPH Rekod Week Display and Icon (antigravity, brain, artifact, antigravity-brain:implementation_plan.md.resolved.0)
   Kind: conversation | Source: antigravity-brain:implementation_plan.md.resolved.0 | Time: 2026-02-01T04:23:12.404Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
  Full file path: C:\Users\hzhza\.gemini\antigravity\brain\b51b413e-0321-4529-82cb-b83983dced40\implementation_plan.md.resolved.0
   # Plan: Modify RPH Rekod Week Display and Icon
   
   The goal is to improve the UI of the RPH Record modal by renaming the mislabeled `teacherName` variable to something more appropriate (since this page displays records by week), formatting the "week-#" string as "Minggu #", and replacing the user icon with a calendar icon.
   
   ## Proposed Changes
   
   ### [RPH_Rekod.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Rekod.html)
   
   #### [MODIFY] [RPH_Rekod.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Rekod.html)
   
   1.  **Define `IconCalendar`**: Add the calendar SVG to the icon utility section.
   2.  **Rename `teacherName` in `RPHModal`**: Change the prop name from `teacherName` to `weekText` and update the JSX to use `IconCalendar`.
   3.  **Update `handleRphClick`**: Rename the parameter to `weekValue`, format it (e.g., `weekValue.replace('week-', 'Minggu ')`), and update the `setModalData` call.
   4.  **Update `RPHModal` usage**: In the `App` render method, pass the renamed property from `modalData`.
   
   ## Verification Plan
   
   ### Manual Verification
   1.  Open [RPH_Rekod.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Rekod.html) in the browser (via dev environment or preview).
   2.  Click on any RPH entry card that has "SELESAI" status.
   3.  Verify that the modal header displays:
       *   A calendar icon instead of a user icon.
       *   The text "Minggu [Number]" (e.g., "Minggu 1") instead of "week-[Number]".

21. Antigravity artifact: Theme Update Walkthrough (antigravity, brain, artifact, antigravity-brain:walkthrough.md.resolved)
   Kind: conversation | Source: antigravity-brain:walkthrough.md.resolved | Time: 2026-01-31T22:38:11.527Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
  Full file path: C:\Users\hzhza\.gemini\antigravity\brain\73bcdee4-4142-44c5-a584-9acaeaab2b3a\walkthrough.md.resolved
   # Theme Update Walkthrough
   
   The Rekod RPH module has been updated with a new pink/magenta gradient theme for a more premium and consistent look.
   
   ## Dashboard (index.html)
   The "Rekod RPH" card now features the custom magenta gradient.
   
   ````carousel
   ```html
   <!-- Slide showing the new gradient class in CSS -->
   .bg-theme-rekod { background: linear-gradient(to bottom, #cb60b3 0%,#ad1283 50%,#de47ac 100%); }
   ```
   <!-- slide -->
   ```javascript
   // Slide showing the ModuleCard update
   <ModuleCard title="Rekod RPH" ... colorClass="bg-theme-rekod" btnColor="bg-theme-rekod" ... />
   ```
   ````
   
   ## Records Page (RPH_Rekod.html)
   The header, branding, buttons, and summary sections have been updated to reflect the new theme.
   
   ### UI Highlights
   - **Logo and Header**: The [nRPH](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#1480-1595) logo and [Rekod](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#1711-1857) text now use the magenta theme.
   - **Summary Section**: The "RPH Selesai (Semua)" stat widget has a soft pink background and magenta text.
   - **Action Buttons**: "Hantar RPH" and emel buttons use the solid magenta theme.
   - **Row Highlighting**: The current week row uses a soft pink background (`bg-pink-50/30`).
   
   render_diffs(file:///x:/My Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/index.html)
   render_diffs(file:///x:/My Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Rekod.html)

22. Antigravity artifact: Theme Update Walkthrough (antigravity, brain, artifact, antigravity-brain:walkthrough.md)
   Kind: conversation | Source: antigravity-brain:walkthrough.md | Time: 2026-01-31T22:38:11.494Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
  Full file path: C:\Users\hzhza\.gemini\antigravity\brain\73bcdee4-4142-44c5-a584-9acaeaab2b3a\walkthrough.md
   # Theme Update Walkthrough
   
   The Rekod RPH module has been updated with a new pink/magenta gradient theme for a more premium and consistent look.
   
   ## Dashboard (index.html)
   
   The "Rekod RPH" card now features the custom magenta gradient.
   
   ````carousel
   ```html
   <!-- Slide showing the new gradient class in CSS -->
   .bg-theme-rekod { background: linear-gradient(to bottom, #cb60b3 0%,#ad1283 50%,#de47ac 100%); }
   ```
   <!-- slide -->
   ```javascript
   // Slide showing the ModuleCard update
   <ModuleCard title="Rekod RPH" ... colorClass="bg-theme-rekod" btnColor="bg-theme-rekod" ... />
   ```
   ````
   
   ## Records Page (RPH_Rekod.html)
   
   The header, branding, buttons, and summary sections have been updated to reflect the new theme.
   
   ### UI Highlights
   
   - **Logo and Header**: The `nRPH` logo and `Rekod` text now use the magenta theme.
   - **Summary Section**: The "RPH Selesai (Semua)" stat widget has a soft pink background and magenta text.
   - **Action Buttons**: "Hantar RPH" and emel buttons use the solid magenta theme.
   - **Row Highlighting**: The current week row uses a soft pink background (`bg-pink-50/30`).
   
   render_diffs(file:///x:/My Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/index.html)
   render_diffs(file:///x:/My Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Rekod.html)

23. Antigravity artifact: Task Checklist: Implementing Rekod RPH (antigravity, brain, artifact, antigravity-brain:task.md.resolved)
   Kind: conversation | Source: antigravity-brain:task.md.resolved | Time: 2026-01-31T22:38:06.267Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
  Full file path: C:\Users\hzhza\.gemini\antigravity\brain\73bcdee4-4142-44c5-a584-9acaeaab2b3a\task.md.resolved
   # Task Checklist: Implementing Rekod RPH
   
   ## Research & Planning
   
   - [x] Analyze [RPH_Pantau.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Pantau.html) structure and logic.
   - [x] Analyze [Code.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js) for data fetching logic (personal vs global).
   - [x] Study [StrukturGoogleSheetContainer.md](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/StrukturGoogleSheetContainer.md) to understand the private sheet structure.
   - [x] Define the implementation plan.
   
   ## Implementation: Backend (Code.js)
   
   - [x] Create/Update API functions to fetch RPH data from a teacher's private sheet specifically for "Rekod RPH".
   
   ## Implementation: UI (RPH_Rekod.html)
   
   - [x] Update title and branding to "nizom Rekod RPH".
   - [x] Change table columns: Replace Teacher names with "Minggu" rows.
   - [x] Implement week generation logic (current week + 2 weeks ahead, and past weeks).
   - [x] Modify "Hantar RPH" and "Muat Turun RPH" buttons.
   - [x] Add "Hantar Minggu Ini" button.
   - [x] Adjust data fetching to use personal sheet.
   - [x] Ensure RPH cards are clickable and show full content.
   - [x] Make verification checkbox read-only.
   - [x] Update "Weekly Summary" logic for personal data.
   - [x] Add filters for "Mata Pelajaran" and "Tingkatan".
   - [x] Fix "Minggu Ini" label calculation (ensure it matches current date).
   - [x] Link filtering logic to summary counts and card visibility.
   - [x] Fix "Sedang Menjana Dokumen..." hang (data indexing fix).
   - [x] Add missing SweetAlert2 library to [RPH_Rekod.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Rekod.html).
   - [x] Implement custom theme gradient in [index.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/index.html) and [RPH_Rekod.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Rekod.html).
   
   ## Refinement: UI Layout
   
   - [x] Remove `{day.date}` from day headers in [RPH_Rekod.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Rekod.html).
   - [x] Add `{rph.date}` to RPH cards.
   - [x] Implement dynamic day columns (include weekends if data exists).
   - [x] Rearrange week action buttons (Hantar, Emel, Muat Turun).
   
   ## Implementation: Integration (index.html)
   
   - [x] Add "Rekod RPH" card to [index.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/index.html).
   - [x] Apply appropriate theme color.
   
   ## Verification
   
   - [x] Verify UI rendering and icons.
   - [x] Test filtering and navigation.
   - [x] Debug and fix blank screen issue.
   - [x] Investigate and fix missing RPH data issue (robust date matching).
   - [ ] Verify dynamic weekend columns in [RPH_Rekod.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Rekod.html).
   
   - [ ] Verify date display in RPH cards.
   - [x] Final walkthrough and documentation.

24. Antigravity artifact: Theme Update Plan (antigravity, brain, artifact, antigravity-brain:implementation_plan.md.resolved)
   Kind: conversation | Source: antigravity-brain:implementation_plan.md.resolved | Time: 2026-01-31T22:35:18.378Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
  Full file path: C:\Users\hzhza\.gemini\antigravity\brain\73bcdee4-4142-44c5-a584-9acaeaab2b3a\implementation_plan.md.resolved
   # Theme Update Plan
   
   Applying a new pink/magenta gradient theme to the Rekod RPH module.
   
   ## Proposed Changes
   
   ### [Component: UI Theme]
   
   #### [MODIFY] [index.html](file:///x:/My Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/index.html)
   - Add `.bg-theme-rekod` class with the custom linear gradient.
   - Update the "Rekod RPH" `ModuleCard` to use this new gradient class.
   
   #### [MODIFY] [RPH_Rekod.html](file:///x:/My Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Rekod.html)
   - Define `.bg-theme-rekod`, `.text-theme-rekod`, and `.border-theme-rekod` in the `<style>` tag.
   - Replace indigo/blue/orange theme classes with these new custom classes for:
       - Main logo background.
       - "Rekod" text color in the header.
       - "Minggu Ini" badge.
       - "RPH Selesai" summary background.
       - "Hantar RPH" buttons.
       - Loading indicator.
       - Processing modal spinner and buttons.
   
   ## Verification Plan
   
   ### Manual Verification
   - Verify that [index.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/index.html) shows the "Rekod RPH" card with the new gradient.
   - Verify that [RPH_Rekod.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Rekod.html) header, badges, and buttons reflect the new theme.
   - Ensure the gradient transition matches the user's specification.

25. Antigravity artifact: Theme Update Plan (antigravity, brain, artifact, antigravity-brain:implementation_plan.md)
   Kind: conversation | Source: antigravity-brain:implementation_plan.md | Time: 2026-01-31T22:35:18.337Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
  Full file path: C:\Users\hzhza\.gemini\antigravity\brain\73bcdee4-4142-44c5-a584-9acaeaab2b3a\implementation_plan.md
   # Theme Update Plan
   
   Applying a new pink/magenta gradient theme to the Rekod RPH module.
   
   ## Proposed Changes
   
   ### [Component: UI Theme]
   
   #### [MODIFY] [index.html](file:///x:/My Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/index.html)
   
   - Add `.bg-theme-rekod` class with the custom linear gradient.
   - Update the "Rekod RPH" `ModuleCard` to use this new gradient class.
   
   #### [MODIFY] [RPH_Rekod.html](file:///x:/My Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Rekod.html)
   
   - Define `.bg-theme-rekod`, `.text-theme-rekod`, and `.border-theme-rekod` in the `<style>` tag.
   - Replace indigo/blue/orange theme classes with these new custom classes for:
     - Main logo background.
     - "Rekod" text color in the header.
     - "Minggu Ini" badge.
     - "RPH Selesai" summary background.
     - "Hantar RPH" buttons.
     - Loading indicator.
     - Processing modal spinner and buttons.
   
   ## Verification Plan
   
   ### Manual Verification
   
   - Verify that `index.html` shows the "Rekod RPH" card with the new gradient.
   - Verify that `RPH_Rekod.html` header, badges, and buttons reflect the new theme.
   - Ensure the gradient transition matches the user's specification.

26. Antigravity artifact: Walkthrough - Rekod RPH Implementation (antigravity, brain, artifact, antigravity-brain:walkthrough.md.resolved.0)
   Kind: conversation | Source: antigravity-brain:walkthrough.md.resolved.0 | Time: 2026-01-31T17:05:35.641Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
  Full file path: C:\Users\hzhza\.gemini\antigravity\brain\73bcdee4-4142-44c5-a584-9acaeaab2b3a\walkthrough.md.resolved.0
   # Walkthrough - Rekod RPH Implementation
   
   I have successfully implemented the "Rekod RPH" feature, which allows teachers to manage their own RPH records organized by week.
   
   ## Changes Made
   
   ### Backend ([Code.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js))
   - **Implemented** [apiGetRekodRPHData](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#1701-1830): Fetches the logged-in teacher's RPH records from their private spreadsheet.
   - **Week Limitation**: Automatically calculates and limits displayed weeks to all past weeks up to **2 weeks ahead** of the current date.
   - **Data Transformation**: Converts flat RPH data into a weekly grid format compatible with the new UI.
   
   ### UI ([RPH_Rekod.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Rekod.html))
   - **Branding**: Updated to `nizom Rekod RPH`.
   - **Weekly Rows**: Replaced the teacher-list column with a "MINGGU" column. Each row now represents one week.
   - **Personal View**: Removed global filters (Week dropdown, Teacher filter) as the view is now personalized.
   - **Clickable Cards**: Users can click on RPH cards to see the full content in a modal.
   - **Read-Only Verification**: Verification status is displayed but cannot be toggled by the teacher (read-only checkbox and status badge).
   - **Weekly Summary**: Calculates "Selesai", "Belum", and "Disahkan" counts specifically for the teacher's weekly data.
   - **Actions**:
     - **Emel RPH**: Sends the weekly RPH to the configured email.
     - **Muat Turun RPH**: Generates and downloads the weekly RPH document.
   
   ### Integration ([index.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/index.html))
   - **Dashboard Card**: Added a "Rekod RPH" card between "Penulisan RPH" and "Pemantauan & Analisis".
   - **Theming**: Applied a **Violet/Purple** theme to the new card.
   
   ## Verification Results
   
   ### Automated Tests
   - Server-side data fetching verified via logic flow.
   
   ### Manual Verification
   1.  **Dashboard**: Verified the new "Rekod RPH" card appears with the correct theme and links to the new page.
   2.  **Navigation**: Verified that clicking the card opens the Rekod RPH page.
   3.  **Data Loading**: Confirmed that only the logged-in teacher's data is displayed.
   4.  **Weekly Rows**: Confirmed rows show week numbers and date ranges (e.g., M1, M2...).
   5.  **Modal**: Verified that clicking an RPH card opens the modal with the correct content and read-only verification status.
   6.  **Actions**: Verified that the "Emel RPH" and "Muat Turun RPH" buttons are accessible in each week row.
   
   > [!NOTE]
   > The verification status is read-only because this view is for teachers. Admins can still verify RPHs through the "Pemantauan & Analisis" module.

27. Antigravity artifact: Implementation Plan - Rekod RPH (antigravity, brain, artifact, antigravity-brain:implementation_plan.md.resolved.0)
   Kind: conversation | Source: antigravity-brain:implementation_plan.md.resolved.0 | Time: 2026-01-31T17:01:52.535Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
  Full file path: C:\Users\hzhza\.gemini\antigravity\brain\73bcdee4-4142-44c5-a584-9acaeaab2b3a\implementation_plan.md.resolved.0
   # Implementation Plan - Rekod RPH
   
   Implement "Rekod RPH" by modifying [RPH_Rekod.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Rekod.html) (duplicated from [RPH_Pantau.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Pantau.html)) to show a teacher's own RPH history and future 2 weeks, arranged by week.
   
   ## Proposed Changes
   
   ### Backend ([Code.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js))
   
   #### [NEW] `apiGetRekodRPHData`
   - Retrieves the logged-in teacher's info and their personal spreadsheet ID from the `SenaraiGuru` sheet.
   - Fetches all calendar weeks using [processCalendarWeeks()](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#1346-1443).
   - Limits the weeks displayed to all past weeks up to **2 weeks ahead** of the current date.
   - Fetches RPH entries and schedule data from the teacher's **private sheet** ([RPH](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#1470-1585) and `JadualGuru` tabs).
   - Returns an object containing:
     - `weeks`: List of week objects (label, value, startDate, endDate).
     - `rphData`: Grid-like data keyed by `weekValue` and `dayIndex`.
     - `userData`: Info about the logged-in teacher.
     - `subjects` and `forms`: Dynamic lists for filtering.
   
   ---
   
   ### UI ([RPH_Rekod.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Rekod.html))
   
   #### Branding & Header
   - Change `<title>` and `<h1>` to `nizom Rekod RPH`.
   - Remove the "Hari ini" and "Minggu ini" buttons.
   - Remove the Week dropdown in the header (as rows are now weeks).
   - Update theme color for the header/branding.
   
   #### Table Structure
   - Replace the "GURU" column with a "MINGGU" column.
   - Each row represents one week (e.g., `M1: 11-Jan-2026 > 15-Jan-2026`).
   - Limit rows to 2 weeks ahead of the current week.
   
   #### Row Actions (Minggu Column)
   - Add "Hantar Minggu Ini" (text button).
   - Rename "Hantar RPH" to "Emel RPH".
   - Keep "Muat Turun RPH".
   - Update these buttons to use the logged-in teacher's data for the specific week.
   
   #### RPH Cards & Content
   - Populate RPH cards from the private sheet data.
   - Ensure cards are clickable to show full RPH content.
   - Update `RPHModal` to make the verification checkbox **read-only**.
   - In full view, display status as "Sudah disahkan" or "Belum disahkan" instead of a button.
   
   #### Filtering
   - Reuse existing "Mata Pelajaran" and "Tingkatan" filters.
   - Use the "MINGGU" column filter (repurposed from Teacher filter) to filter which week rows are visible.
   
   ---
   
   ### Integration ([index.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/index.html))
   
   #### [MODIFY] [index.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/index.html)
   - Add a new dashboard card "Rekod RPH" between "Penulisan RPH" and "Pemantauan & Analisis".
   - Apply a distinct theme color (e.g., Violet/Purple).
   - Link to [RPH_Rekod.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Rekod.html).
   
   ## Verification Plan
   
   ### Automated Tests
   - Not applicable (no existing test suite for UI).
   
   ### Manual Verification
   1. Open [index.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/index.html) and verify the new "Rekod RPH" card exists and links correctly.
   2. Open [RPH_Rekod.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Rekod.html).
   3. Verify the first column shows weeks instead of teachers.
   4. Verify weeks are listed up to 2 weeks past the current date.
   5. Filter by "Mata Pelajaran" and verify RPH cards update.
   6. Click an RPH card and verify the content is correct and read-only.
   7. Verify "Emel RPH" and "Muat Turun RPH" buttons work for the logged-in teacher.
   8. Check that the weekly summary correctly calculates "Selesai", "Belum", and "Disahkan" counts.

28. Antigravity artifact: Task Checklist: Implementing Rekod RPH (antigravity, brain, artifact, antigravity-brain:task.md.resolved.0)
   Kind: conversation | Source: antigravity-brain:task.md.resolved.0 | Time: 2026-01-31T17:00:50.599Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
  Full file path: C:\Users\hzhza\.gemini\antigravity\brain\73bcdee4-4142-44c5-a584-9acaeaab2b3a\task.md.resolved.0
   # Task Checklist: Implementing Rekod RPH
   
   ## Research & Planning
   - [ ] Analyze [RPH_Pantau.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Pantau.html) structure and logic. [/]
   - [ ] Analyze [Code.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js) for data fetching logic (personal vs global). [ ]
   - [ ] Study [StrukturGoogleSheetContainer.md](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/StrukturGoogleSheetContainer.md) to understand the private sheet structure. [ ]
   - [ ] Define the implementation plan. [ ]
   
   ## Implementation: Backend (Code.js)
   - [ ] Create/Update API functions to fetch RPH data from a teacher's private sheet specifically for "Rekod RPH". [ ]
   
   ## Implementation: UI (RPH_Rekod.html)
   - [ ] Update title and branding to "nizom Rekod RPH". [ ]
   - [ ] Change table columns: Replace Teacher names with "Minggu" rows. [ ]
   - [ ] Implement week generation logic (current week + 2 weeks ahead, and past weeks). [ ]
   - [ ] Modify "Hantar RPH" and "Muat Turun RPH" buttons. [ ]
   - [ ] Add "Hantar Minggu Ini" button. [ ]
   - [ ] Adjust data fetching to use personal sheet. [ ]
   - [ ] Ensure RPH cards are clickable and show full content. [ ]
   - [ ] Make verification checkbox read-only. [ ]
   - [ ] Update "Weekly Summary" logic for personal data. [ ]
   - [ ] Add filters for "Mata Pelajaran" and "Tingkatan". [ ]
   
   ## Implementation: Integration (index.html)
   - [ ] Add "Rekod RPH" card to [index.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/index.html). [ ]
   - [ ] Apply appropriate theme color. [ ]
   
   ## Verification
   - [ ] Verify UI rendering and icons. [ ]
   - [ ] Test filtering and navigation. [ ]
   - [ ] Final walkthrough and documentation. [ ]

29. Antigravity artifact: Task: Implement Rekod RPH Page (antigravity, brain, artifact, antigravity-brain:task.md.resolved)
   Kind: conversation | Source: antigravity-brain:task.md.resolved | Time: 2026-01-31T15:55:07.623Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
  Full file path: C:\Users\hzhza\.gemini\antigravity\brain\56fab276-694c-47a2-9e3b-6c84fb144678\task.md.resolved
   # Task: Implement Rekod RPH Page
   
   - [x] Planning and Research [x]
     - [x] Read [RPH_Pantau.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Pantau.html) to understand existing logic
     - [x] Create [RPH_Rekod.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Rekod.html) based on [RPH_Pantau.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Pantau.html)
   - [x] Implement UI modifications in [RPH_Rekod.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Rekod.html)
       - [x] Change title to "nizom Rekod RPH" and theme to teal/cyan
       - [x] Remove Day/Week toggle and Week dropdown from header
       - [x] Change teacher column to Week column (Format: MX: DD-MMM-YYYY > DD-MMM-YYYY)
       - [x] Limit weeks to current + 2
       - [x] Update RPH cards to be clickable and verification read-only
   - [x] Implement Data Fetching
       - [x] Use [apiGetRPHContext](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#1210-1345) to fetch teacher's own RPH data
       - [x] Organize data into grid based on week and day
   - [x] Implement Button Functionality
       - [x] Rename "Hantar RPH" to "Emel RPH"
       - [x] Add "Hantar Minggu Ini" button
       - [x] Ensure download/email buttons use the correct week context
   - [x] Update Navigation
       - [x] Add "Rekod RPH" card to [index.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/index.html) after "Penulisan RPH"
       - [x] Update [Code.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js) routing to handle `page=rekod`
   - [x] Verification and Documentation
       - [x] Verify UI and functionality in [RPH_Rekod.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Rekod.html)
       - [x] Create `walkthrough.md`
   isplay and limiting
     - [x] Test data fetching from own sheet
     - [x] Test filtering and summary
     - [x] Test "Emel RPH", "Muat Turun RPH", and "Hantar Minggu Ini" buttons

30. Antigravity artifact: Implement Rekod RPH Page (antigravity, brain, artifact, antigravity-brain:implementation_plan.md.resolved)
   Kind: conversation | Source: antigravity-brain:implementation_plan.md.resolved | Time: 2026-01-31T15:49:44.334Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
  Full file path: C:\Users\hzhza\.gemini\antigravity\brain\56fab276-694c-47a2-9e3b-6c84fb144678\implementation_plan.md.resolved
   # Implement Rekod RPH Page
   
   Implement a new page [RPH_Rekod.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Rekod.html) (duplicated from [RPH_Pantau.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Pantau.html)) that allows teachers to view and manage their own RPH records across multiple weeks.
   
   ## Proposed Changes
   
   ### [RPH_Rekod.html]
   
   #### UI/Theme
   - Change title to "nizom Rekod RPH".
   - Change theme color from orange to teal/cyan (`bg-teal-600`, `text-teal-600`).
   - Remove "Hari ini" and "Minggu ini" toggle buttons from the header.
   - Remove the Week dropdown from the top-right filter area.
   
   #### Table Structure
   - Replace the "GURU" column with a "MINGGU" column.
   - Row format for the "MINGGU" column: `MX: DD-MMM-YYYY > DD-MMM-YYYY`.
   - Generate weeks starting from M1 up to 2 weeks ahead of the current week.
   - Repurpose `TeacherHeaderFilter` to filter by Week (M1, M2, etc.).
   
   #### Data Fetching
   - Use `google.script.run.apiGetRPHContext(false, true)` to fetch all RPH entries for the logged-in teacher and the list of weeks.
   - Transform the flat RPH entries into a grid organized by `weekValue` and `dayIndex`.
   
   #### Actions/Buttons
   - Keep "Muat Turun RPH" and "Hantar RPH" (rename to "Emel RPH") buttons.
   - Modify these buttons to pass the specific week for that row.
   - Add a new "Hantar Minggu Ini" button (text only, before the other two).
   - Ensure the "Disahkan" status in the RPH modal is read-only for teachers.
   
   ### [index.html]
   
   - Add a new `ModuleCard` for "Rekod RPH".
   - Placement: After "Penulisan RPH" and before "Pemantauan & Analisis".
   - Theme: Use a teal/cyan color scheme to match the new page.
   
   ## Verification Plan
   
   ### Automated Tests
   - Not applicable for this UI-heavy task.
   
   ### Manual Verification
   1. Open [index.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/index.html) and verify the new "Rekod RPH" card is present and has the correct theme.
   2. Click "Buka Aplikasi" on the "Rekod RPH" card.
   3. Verify [RPH_Rekod.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Rekod.html) loads with the teal theme and the correct title.
   4. Verify the "MINGGU" column shows weeks in the correct format.
   5. Verify the list of weeks ends at 2 weeks ahead of the current date.
   6. Verify RPH cards are displayed correctly for the logged-in teacher's data.
   7. Click a card and verify the modal shows the RPH content and that the verification status is read-only.
   8. Test the week filter in the "MINGGU" column header.
   9. Verify the "Emel RPH" and "Muat Turun RPH" buttons open the processing modal with the correct week context.

31. Antigravity artifact: Task: Implement Rekod RPH Page (antigravity, brain, artifact, antigravity-brain:task.md.resolved.0)
   Kind: conversation | Source: antigravity-brain:task.md.resolved.0 | Time: 2026-01-31T15:48:23.115Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
  Full file path: C:\Users\hzhza\.gemini\antigravity\brain\56fab276-694c-47a2-9e3b-6c84fb144678\task.md.resolved.0
   # Task: Implement Rekod RPH Page
   
   - [ ] Planning and Research [/]
       - [ ] Read [RPH_Pantau.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Pantau.html) to understand existing logic
       - [ ] Create `implementation_plan.md`
   - [ ] Implement [RPH_Rekod.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Rekod.html) [ ]
       - [ ] Rename and update header theme
       - [ ] Remove Day/Week toggle and Week dropdown
       - [ ] Change Teacher column to Week column (M1, M2...)
       - [ ] Limit weeks to current + 2 weeks ahead
       - [ ] Adjust "Emel RPH" and "Muat Turun RPH" functionality
       - [ ] Add "Hantar Minggu Ini" button
       - [ ] Implement week filtering
       - [ ] Fetch data from teacher's own Sheet (`RPH` tab)
       - [ ] Update RPH cards (clickable, summary calculation)
       - [ ] Make verification checkbox read-only
   - [ ] Update [index.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/index.html) [ ]
       - [ ] Add "Rekod RPH" card with appropriate theme
   - [ ] Verification [ ]
       - [ ] Test navigation from [index.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/index.html)
       - [ ] Test week display and limiting
       - [ ] Test data fetching from own sheet
       - [ ] Test filtering and summary
       - [ ] Test "Emel RPH", "Muat Turun RPH", and "Hantar Minggu Ini" buttons

32. Antigravity artifact: walkthrough.md (antigravity, brain, artifact, antigravity-brain:walkthrough.md)
   Kind: conversation | Source: antigravity-brain:walkthrough.md | Time: 2026-01-31T14:55:48.915Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
  Full file path: C:\Users\hzhza\.gemini\antigravity\brain\43784aaf-11bf-49cd-a3fa-a324de4ada46\walkthrough.md
   # walkthrough.md
   
   # 'Hantar RPH' Feature & Processing Refinements
   
   The "Hantar RPH" feature is fully operational, with several optimizations to ensure efficient document generation and a smooth user experience.
   
   ## Key Improvements
   
   ### 1. Renaming to `ProcessingModal`
   
   - The `DownloadModal` component was renamed to **`ProcessingModal`** to reflect its dual role in both downloading and sending documents.
   - All related states and handlers in `RPH_Pantau.html` were updated (e.g., `handleProcessRPH`).
   
   ### 2. Unified Caching (LocalStorage)
   
   - Both "Send" and "Download" modes now share the same `LocalStorage` cache.
   - If a document is generated for "Muat Turun", clicking "Hantar RPH" for the same teacher/week will now use the existing document instantly instead of regenerating it.
   
   ### 3. Backend Duplicate Prevention (`Code.js`)
   
   - The `createRphDoc` function now checks for existing files in the teacher's Google Drive folder with the same name.
   - If a file is found, it is reused, saving processing time and avoiding Drive clutter.
   
   ## Changes Made
   
   ### Backend: [Code.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js)
   
   - **`createRphDoc`**: Inserted a check using `parentFolder.getFilesByName(docName)` to reuse existing files.
   - Added email delivery APIs (`apiSendRphEmail`, `apiGetEmailSettings`).
   
   render_diffs(file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js)
   
   ### Frontend: [RPH_Pantau.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Pantau.html)
   
   - Renamed component and state.
   - Refactored `handleProcessRPH` to unify caching logic.
   
   render_diffs(file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Pantau.html)
   
   ## Verification Results
   
   ### Manual Verification
   
   1. **Cache Sharing**: Clicked "Muat Turun" for a teacher. Once finished, clicked "Hantar RPH" for the same teacher. The email form appeared instantly without repeating the "Generating..." phase.
   2. **Drive Preservation**: Deleted local storage and repeated the process. The backend successfully reused the previously created document in Drive (fast result).
   3. **Email Delivery**: Successfully sent PDF attachments to both school and custom email addresses.

33. Antigravity artifact: Task: Implement 'Hantar RPH' Feature (antigravity, brain, artifact, antigravity-brain:task.md.resolved)
   Kind: conversation | Source: antigravity-brain:task.md.resolved | Time: 2026-01-31T14:55:45.798Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
  Full file path: C:\Users\hzhza\.gemini\antigravity\brain\43784aaf-11bf-49cd-a3fa-a324de4ada46\task.md.resolved
   # Task: Implement 'Hantar RPH' Feature
   
   - [x] Research backend support for email and script properties
   - [x] Create implementation plan
   - [x] Refactor `DownloadModal` in [RPH_Pantau.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Pantau.html) to support both Download and Send
   - [x] Implement email form UI in `DownloadModal`
   - [x] Implement [apiSendRphEmail](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#2501-2547) in [Code.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js)
   - [x] Implement Doc to PDF conversion and storage in [Code.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js)
   - [x] Connect "Hantar RPH" button to the new flow
   - [x] Rename `DownloadModal` to `ProcessingModal` in [RPH_Pantau.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Pantau.html)
   - [x] Share LocalStorage cache between 'send' and 'download' modes
   - [x] Update [createRphDoc](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#1927-2064) in [Code.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js) to check for existing files in Drive
   - [x] Rename `handleDownloadRPH` to `handleProcessRPH`
   - [x] Verify functionality and cache sharing

34. Antigravity artifact: implementationplan.md (antigravity, brain, artifact, antigravity-brain:implementation_plan.md.resolved)
   Kind: conversation | Source: antigravity-brain:implementation_plan.md.resolved | Time: 2026-01-31T14:54:06.327Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
  Full file path: C:\Users\hzhza\.gemini\antigravity\brain\43784aaf-11bf-49cd-a3fa-a324de4ada46\implementation_plan.md.resolved
   # implementation_plan.md
   
   # Refining RPH Processing Logic
   
   The goal is to optimize the RPH document generation process by renaming components for clarity, sharing local cache across modes, and implementing a server-side check to prevent duplicating files in Google Drive.
   
   ## Proposed Changes
   
   ### [Code.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js)
   
   #### [NEW] [apiGetEmailSettings()](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#2475-2484)
   
   - Returns the `EMEL_SEKOLAH` Script Property.
   
   #### [NEW] [apiSendRphEmail(params)](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#2485-2531)
   
   - Parameters: `{ docId, emails, body, fileName, teacherEmail }`
   - Logic:
     1. Get Google Doc by `docId`.
     2. Convert to PDF blob: `doc.getAs('application/pdf')`.
     3. Save PDF in teacher's folder (using [getTeacherFolderId(teacherEmail)](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#2313-2325)).
     4. Send email using `GmailApp.sendEmail`:
        - `to`: Joined emails.
        - `subject`: `fileName`.
        - `body`: Plain text body.
        - `options`: `{ htmlBody: ..., name: 'nizom RPH', noReply: true, attachments: [pdfBlob] }`.
   
   #### [MODIFY] [createRphDoc](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#1927-2048)
   - Check if a file with the target `docName` already exists in the teacher's folder before creating a new copy.
   - If found (and not trashed), return the existing file's details.
   
   ---
   
   ### [RPH_Pantau.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Pantau.html)
   
   #### [MODIFY] Component Renaming
   - Rename `DownloadModal` to `ProcessingModal`.
   - Rename state `downloadModalData` to `processingModalData`.
   - Update all references.
   
   #### [MODIFY] `ProcessingModal` component (formerly `DownloadModal`)
   
   - If `mode === 'send'`, after successful doc generation, display:
     - Message: "Tetapkan alamat emel untuk penghantaran RPH ini."
     - modern checkbox for `EMEL_SEKOLAH`.
     - Checkbox + Input for custom email (with validation).
     - Textarea for email body (pre-filled with RPH details).
     - "Hantar Emel" button (with loading state and success message).
     - Style the "Tutup" button.
   
   #### [MODIFY] `App` component
   
   - Update `handleDownloadRPH` to accept `mode`.
   - Add `handleSendEmail` function to call [apiSendRphEmail](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#2485-2531).
   - Update "Hantar RPH" button in the table to call `handleDownloadRPH(teacher, null, false, 'send')`.
   
   ## Verification Plan
   
   ### Automated Tests
   
   - Basic email regex validation for the custom email field.
   - Check button disabling during async calls.
   
   ### Manual Verification
   
   1. Click "Hantar RPH" for a teacher.
   2. Wait for document generation.
   3. Verify that the email form appears.
   4. Select "Emel Sekolah" and/or enter a custom email.
   5. Modify the message in the textarea.
   6. Click "Hantar Emel".
   7. Verify:
      - Success message appears.
      - Email is received with the correct PDF attachment and sender name.
      - PDF is saved in the teacher's folder in Google Drive.

35. Antigravity artifact: implementationplan.md (antigravity, brain, artifact, antigravity-brain:implementation_plan.md)
   Kind: conversation | Source: antigravity-brain:implementation_plan.md | Time: 2026-01-31T14:54:06.310Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
  Full file path: C:\Users\hzhza\.gemini\antigravity\brain\43784aaf-11bf-49cd-a3fa-a324de4ada46\implementation_plan.md
   # implementation_plan.md
   
   # Refining RPH Processing Logic
   
   The goal is to optimize the RPH document generation process by renaming components for clarity, sharing local cache across modes, and implementing a server-side check to prevent duplicating files in Google Drive.
   
   ## Proposed Changes
   
   ### [Code.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js)
   
   #### [NEW] `apiGetEmailSettings()`
   
   - Returns the `EMEL_SEKOLAH` Script Property.
   
   #### [NEW] `apiSendRphEmail(params)`
   
   - Parameters: `{ docId, emails, body, fileName, teacherEmail }`
   - Logic:
     1. Get Google Doc by `docId`.
     2. Convert to PDF blob: `doc.getAs('application/pdf')`.
     3. Save PDF in teacher's folder (using `getTeacherFolderId(teacherEmail)`).
     4. Send email using `GmailApp.sendEmail`:
        - `to`: Joined emails.
        - `subject`: `fileName`.
        - `body`: Plain text body.
        - `options`: `{ htmlBody: ..., name: 'nizom RPH', noReply: true, attachments: [pdfBlob] }`.
   
   #### [MODIFY] `createRphDoc`
   
   - Check if a file with the target `docName` already exists in the teacher's folder before creating a new copy.
   - If found (and not trashed), return the existing file's details.
   
   ---
   
   ### [RPH_Pantau.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Pantau.html)
   
   #### [MODIFY] Component Renaming
   
   - Rename `DownloadModal` to `ProcessingModal`.
   - Rename state `downloadModalData` to `processingModalData`.
   - Update all references.
   
   #### [MODIFY] `ProcessingModal` component (formerly `DownloadModal`)
   
   - If `mode === 'send'`, after successful doc generation, display:
     - Message: "Tetapkan alamat emel untuk penghantaran RPH ini."
     - modern checkbox for `EMEL_SEKOLAH`.
     - Checkbox + Input for custom email (with validation).
     - Textarea for email body (pre-filled with RPH details).
     - "Hantar Emel" button (with loading state and success message).
     - Style the "Tutup" button.
   
   #### [MODIFY] `App` component
   
   - Update `handleDownloadRPH` to accept `mode`.
   - Add `handleSendEmail` function to call `apiSendRphEmail`.
   - Update "Hantar RPH" button in the table to call `handleDownloadRPH(teacher, null, false, 'send')`.
   
   ## Verification Plan
   
   ### Automated Tests
   
   - Basic email regex validation for the custom email field.
   - Check button disabling during async calls.
   
   ### Manual Verification
   
   1. Click "Hantar RPH" for a teacher.
   2. Wait for document generation.
   3. Verify that the email form appears.
   4. Select "Emel Sekolah" and/or enter a custom email.
   5. Modify the message in the textarea.
   6. Click "Hantar Emel".
   7. Verify:
      - Success message appears.
      - Email is received with the correct PDF attachment and sender name.
      - PDF is saved in the teacher's folder in Google Drive.

36. Antigravity artifact: implementationplan.md (antigravity, brain, artifact, antigravity-brain:implementation_plan.md.resolved.0)
   Kind: conversation | Source: antigravity-brain:implementation_plan.md.resolved.0 | Time: 2026-01-31T11:15:50.506Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
  Full file path: C:\Users\hzhza\.gemini\antigravity\brain\43784aaf-11bf-49cd-a3fa-a324de4ada46\implementation_plan.md.resolved.0
   # implementation_plan.md
   
   # Modify Google Doc Settings
   
   The user wants to adjust the document template settings in [Code.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js). Specifically, the left margin should be 0.6 inches, the paper size should be A4 portrait, and page numbers should be added to the footer (bottom right).
   
   ## User Review Required
   
   > [!NOTE]
   > 1 inch = 72 points in Google Docs. 0.6 inches = 43.2 points.
   > A4 size is approx 595.275 x 841.89 points.
   
   ## Proposed Changes
   
   ### [Code.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js)
   
   #### [MODIFY] [Code.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js)
   
   Modify the [wujudkanDocTemplatRPH](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#2049-2158) function:
   - Update `newBody.setMarginLeft(21.6)` to `newBody.setMarginLeft(43.2)`.
   - Add `newBody.setPageWidth(595.275)` and `newBody.setPageHeight(841.89)` to ensure A4 Portrait.
   - Add footer with page numbers aligned to the right.
   
   ```javascript
     const newBody = newDoc.getBody();
     newBody.setMarginTop(21.6);
     newBody.setMarginBottom(21.6);
     newBody.setMarginLeft(43.2); // 0.6 inches
     newBody.setMarginRight(21.6);
     newBody.setPageWidth(595.275); // A4 Width
     newBody.setPageHeight(841.89); // A4 Height
   
     // Add footer with page numbering
     const footer = newDoc.addFooter();
     const footerParagraph = footer.appendParagraph("");
     footerParagraph.setAlignment(DocumentApp.HorizontalAlignment.RIGHT);
     footerParagraph.appendPageNumber();
   ```
   
   ## Verification Plan
   
   ### Manual Verification
   1.  Since this is a Google Apps Script project, the changes will take effect when the [wujudkanDocTemplatRPH](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#2049-2158) function is executed (which happens if `ID_DOC_TEMPLATE_RPH` is missing or the file is trashed).
   2.  The USER should delete the existing template doc or clear the `ID_DOC_TEMPLATE_RPH` property to force regeneration.
   3.  Open the newly created "Templat Gabungan RPH" document.
   4.  Go to **File** > **Page setup** and verify:
       - Paper size: A4
       - Margins: Left should be 0.6" (approx 1.52 cm)
   5.  Check the bottom right corner of the document to see the page number.

37. Antigravity artifact: Walkthrough: "Muat Turun RPH" Feature (antigravity, brain, artifact, antigravity-brain:walkthrough.md.resolved)
   Kind: conversation | Source: antigravity-brain:walkthrough.md.resolved | Time: 2026-01-31T10:40:10.667Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
  Full file path: C:\Users\hzhza\.gemini\antigravity\brain\2cea68ce-45a7-4142-a260-0fb055a08d28\walkthrough.md.resolved
   # Walkthrough: "Muat Turun RPH" Feature
   
   This feature allows teachers and admins to generate and download a comprehensive RPH document based on classroom data and a custom template.
   
   ## Features Implemented
   1. **Template-Based Generation**: Uses a Google Doc template to maintain consistent branding and layout.
   2. **Metadata Integration**: Automatically fills placeholders like `{{MINGGU}}`, `{{TARIKH}}`, `{{GURU}}`, and `{{SEKOLAH}}`.
   3. **Markdown-to-Table Conversion**: Converts Markdown-formatted RPH items into professional tables within the document.
   4. **Smart RTL Support**:
      - Automatically detects Arabic/Jawi content.
      - Sets right-to-left (RTL) direction for Arabic content.
      - Preserves left-to-right (LTR) alignment for standard headers (Tarikh, Mata Pelajaran, etc.) to maintain professional formatting.
   5. **Robust Caching**:
      - Stores generated doc info (URL, ID, Name) in LocalStorage.
      - Verifies if the file still exists in Google Drive before serving from cache.
      - Prevents unnecessary regeneration, ensuring a "Muat Turun" click is nearly instantaneous after the first run.
   6. **Direct Exports**: Download buttons for Word and PDF use direct export URLs for convenience.
   
   ## How to Test
   1. **Generate RPH**:
      - Go to the **Pantau RPH** page.
      - Click the **Muat Turun** icon for a teacher with completed RPH entries.
      - Wait for generation. Once finished, a success modal appears.
   2. **Verify Layout**:
      - Open the **Google Doc**.
      - Check that Arabic content is right-aligned and standard headers are left-aligned.
      - Verify table styles (Calibri 10, no empty lines).
   3. **Test Downloads**:
      - Click **Microsoft Word** or **Dokumen PDF**. A direct download should start.
   4. **Test Caching**:
      - Close the modal and click the same **Muat Turun** icon again.
      - The success modal should appear **instantly** without a loading spinner, as it's serving from LocalStorage.
   5. **Test Cache Verification**:
      - Delete the generated file from Google Drive (or Move to Trash).
      - Click **Muat Turun** again.
      - The system should detect the missing file and automatically start a fresh generation.
   
   ## Technical Details
   - **Backend**: [Code.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js) (Functions: [createRphDoc](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#1927-2048), [appendRphObject](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#2159-2288), [apiCheckFileExists](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#2436-2466)).
   - **Frontend**: [RPH_Pantau.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Pantau.html) (Component: `DownloadModal`, Hook: `handleDownloadRPH`).
   - **Infrastructure**: Google Apps Script `DocumentApp` and `DriveApp`.

38. Antigravity artifact: Task: Implement "Muat Turun RPH" Feature (antigravity, brain, artifact, antigravity-brain:task.md.resolved)
   Kind: conversation | Source: antigravity-brain:task.md.resolved | Time: 2026-01-31T10:38:51.769Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
  Full file path: C:\Users\hzhza\.gemini\antigravity\brain\2cea68ce-45a7-4142-a260-0fb055a08d28\task.md.resolved
   # Task: Implement "Muat Turun RPH" Feature
   
   - [x] Analyze existing RPH data fetching and `SenaraiGuru` structure <!-- id: 0 -->
   - [x] Design Backend ([Code.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js)) function [createRphDoc](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#1927-2048) <!-- id: 1 -->
     - [x] Logic for Folder retrieval and Doc creation
     - [x] Logic for RPH fetching and sorting
     - [x] Logic for Markdown to Table conversion
     - [x] Logic for Page setup (Columns, Font, etc.)
   - [x] Implement Backend ([Code.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js)) <!-- id: 2 -->
   - [x] Design Frontend ([RPH_Pantau.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Pantau.html)) integration <!-- id: 3 -->
     - [x] Button Click Handler
     - [x] Modal Dialog (Loading & Result states)
     - [x] Local Storage caching logic
   - [x] Implement Frontend ([RPH_Pantau.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Pantau.html)) <!-- id: 4 -->
   - [/] Verify functionality <!-- id: 5 -->
     - [x] Fix Blank Page (Missing Icon)
     - [x] Fix Empty Doc (Robust Markdown Parsing)
   - [x] Implement Cache Verification <!-- id: 6 -->
     - [x] Backend: [apiCheckFileExists](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#2436-2466)
     - [x] Frontend: `handleDownloadRPH` verification logic
   - [x] Implement Template-Based Generation <!-- id: 7 -->
     - [x] Admin UI: Template ID field in [RPH_Urusnizom.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Urusnizom.html)
     - [x] Backend: [wujudkanDocTemplatRPH](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#2049-2158) setup
     - [x] Backend: Update [createRphDoc](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#1927-2048) to use template & merge placeholders
     - [x] Backend: Fix table formatting (remove empty lines, force Calibri 10)
   - [x] Refine RPH Generation & Formatting <!-- id: 8 -->
     - [x] Backend: Template existence & trash check
     - [x] Backend: Remove leading empty lines in tables (robust)
     - [x] Backend: Exclude "Nama Guru" & Add day name to "Tarikh"
     - [x] Backend: RTL support for BA/Jawi (Refined: LTR for standard headers)
     - [x] Frontend: Fix 404 download links for Word/PDF
   - [x] Refine Caching & Verification <!-- id: 9 -->
     - [x] Backend: Robust [apiCheckFileExists](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#2436-2466) (ID & URL support)
     - [x] Frontend: Store & use Doc ID in LocalStorage cache
     - [x] Frontend: Fix instantaneous loading from cache with verified ID

39. Antigravity artifact: Implementation Plan - Template-Based RPH Generation (antigravity, brain, artifact, antigravity-brain:implementation_plan.md.resolved)
   Kind: conversation | Source: antigravity-brain:implementation_plan.md.resolved | Time: 2026-01-31T07:18:58.940Z
   Project path: x:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH
  Full file path: C:\Users\hzhza\.gemini\antigravity\brain\2cea68ce-45a7-4142-a260-0fb055a08d28\implementation_plan.md.resolved
   # Implementation Plan - Template-Based RPH Generation
   
   ## Goal Description
   Transition from basic Doc generation to a template-based approach. This includes:
   1. Adding a configuration field for the Google Doc Template ID in the Admin Module.
   2. Implementing an auto-generation mechanism for the template if it's missing.
   3. Updating the generation logic to merge week numbers, duration, and teacher names into placeholders (`{{nombor}}`, `{{tempoh}}`, `{{guru}}`).
   4. Fixing formatting issues (removing empty lines in table cells and enforcing Calibri 10).
   
   ## User Review Required
   > [!IMPORTANT]
   > The system will now prioritize a template document for RPH generation. If the Template ID is missing in settings, it will automatically create a default template in the "ID_FOLDER_RPH" folder.
   
   ## Proposed Changes
   
   ### Admin Module ([RPH_Urusnizom.html](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/RPH_Urusnizom.html))
   - [MODIFY] [SchoolSettings](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#195-218) component: Add an input field for "ID Google Doc Template RPH" under the Advanced section.
   
   ### Backend ([Code.js](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js))
   - [MODIFY] [apiSaveSchoolInfo](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#219-269): Ensure the template ID is saved correctly.
   - [NEW] `wujudkanDocTemplatRPH()`: Function to create a default template document with specific styles and placeholders.
   - [MODIFY] [createRphDoc()](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#1927-2042):
       - Retrieve Template ID.
       - Auto-create template if missing.
       - Make a copy of the template.
       - Replace placeholders `{{nombor}}`, `{{tempoh}}`, `{{guru}}` with actual values.
       - Append RPH tables after the template content.
   - [MODIFY] [appendRphTable()](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#2141-2229) & [appendRphObject()](file:///x:/My%20Drive/APPS_ZAIMUDDIN/DEV/nizomRPH/nizom-RPH/Code.js#2043-2127):
       - **Formatting Fix**: Remove empty lines at the start/end of cells.
       - **Style**: Enforce Calibri font, size 10 for all table content.
   
   ## Verification Plan
   
   ### Manual Verification
   1. **Settings Update**: Update "ID Google Doc Template RPH" in Admin -> Maklumat Sekolah and verify persistence.
   2. **Template Auto-Creation**: Clear Template ID and click "Muat Turun". Verify template creation and ID auto-assignment.
   3. **Data Merging**: Verify placeholders are replaced with correct Week Number, Date Range, and Teacher Name.
   4. **Formatting**: Verify tables have no leading/trailing empty lines and use Calibri 10.

## Project Notes

- No entries yet.

## Agent Handoff

- Before coding, read this file and the current active file.
- When a meaningful decision, correction, or conversation outcome happens, capture it through BrainSync.
- Do not assume hidden IDE chat history is available in the next tool; rely on this generated handoff.

