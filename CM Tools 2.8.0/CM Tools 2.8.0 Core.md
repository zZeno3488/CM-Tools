====================================================================
CM TOOLS CORE v2.8.0 - README
====================================================================

CM Tools is a comprehensive auditing productivity extension designed for the global-oss platform (with WhatsApp Web integration). It provides customizable UI overlays, workflow automation, cross-tab UID lookup, and safety lockouts to enhance speed and accuracy during live case auditing.

--------------------------------------------------------------------
INSTALLATION
--------------------------------------------------------------------
1. Download and extract the extension folder to your computer.
2. Open Google Chrome and navigate to: chrome://extensions/
3. Toggle "Developer mode" ON in the top right corner.
4. Click "Load unpacked" and select the extracted extension folder.
5. Pin the extension to your toolbar for easy access to the settings.

--------------------------------------------------------------------
CORE FEATURES
--------------------------------------------------------------------

WORKFLOW & SAFETY LOCKOUTS
- Custom Keyboard Shortcuts (`shortcut_key_ok.js`, `popup.html`, `popup.js`, default OFF): Bind your own keys for Ignore, Punish, Screen Shield, Tiered Punish, OK / Submit, Scroll to Top, and **Scroll Gray Frame End** (`keyScrollGrayEnd`, default `q`, which smoothly scrolls to the bottom of the last `.cv-bigo-figure.gray` tile in the active tab and flashes a brief `#2CBFFF` outline/box-shadow for ~300ms). The Tiered Punishment shortcut remembers your selection and waits for you to press the OK / Submit shortcut to finalize the case.
- Adjustable Button Lockouts (`ig_3sec_block.js`): Prevent accidental rapid submissions. Set a custom lock duration (1–60 seconds) via the popup menu, and toggle lockouts individually for the Ignore, Punish, Tiered, and Shield , Lock Not Meeting Req. (`color_green_dark` / "Not meeting the punish requirements") buttons.
- Red-Line Risk Alert (`redline_alert.js`): Scans the page for "Red-line Risk Warning" text and instantly spawns a massive, pulsing center-screen alert so you never speed past a highly sensitive case.

WHATSAPP UID LOOKUP
- Cross-Tab UID Lookup (`whatsapp_uid.js`, `audit_uid.js`, `background.js`): Toggleable via "WhatsApp UID Lookup" in the popup menu (`popup.html` / `popup.js`, default ON).
- One-Click Lookup from WhatsApp Web: Clicking any 7–12 digit UID link inside WhatsApp Web automatically copies the UID to the clipboard, switches to (or opens) the OSS Audit Record tab, pastes the UID into the UID input field, clicks the "Enquiry" button, and smoothly scrolls down to the results.
- Customizable Return Shortcut: Configure a custom "Return to WhatsApp" shortcut key or key combination (default: `Alt+W`) in `popup.html` / `popup.js` to jump directly back to your WhatsApp Web tab from OSS Audit Record.

MONITORING, ALERTS & AUDIO
- Small Pending Widget (`pending_monitor.js`): Displays a compact floating pending case counter on the screen.
- Huge Center Alert (`pending_monitor.js`): Displays a large, pulsing center-screen alert whenever pending cases are detected.
- Case Arrival Sound & Chime/Volume Config (`pending_monitor.js`, `popup.html`, default OFF): Plays an audio chime when new cases arrive, with selectable Chime Styles (Crisp Chime, Bright Bell, Double Beep, Arcade Coin), a Test button, and an adjustable Volume slider (10%–100%).
- Auto-Mute Video (`auto_mute.js`): Automatically mutes video players on the auditing page to prevent sudden audio distractions.
- Health Reminder (`health_reminder.js`): 45-minute periodic reminder to take a short break, stretch, and rest your eyes.
- Duration Timer (`persistent_timer.js`): Persistent floating timer tracking how long you have been on the current case or session.
- Shift Action Tracker: Tracks your live session action counts directly in the interface.

VISUAL TOOLS, CUSTOMIZATION & METRICS
- Custom CSS (Stylus) (`style_injector.js`): Apply your own custom CSS styles to the auditing interface via the built-in CSS editor in the popup menu. Includes the Visual Stylus Studio panel featuring a Target Selector dropdown (with Custom Selector support), Quick Presets (Cyber Cyan, Neon Crimson, Stealth Slate, High Contrast), 4 color pickers (Background, Text, Border, Glow), typography and layout sliders (Font Size, Font Weight, Letter Spacing, Border Radius, Border Width, Padding X, Glow Intensity, Opacity), a live TAG PREVIEW badge, and automatic `chrome.storage.local` sync (`stylusStudioSettings` and `customStylusCSS`) with `#cssEditor` and Reset.
- Gray Frame Controls (`style_injector.js`, `popup.html`, `popup.js`): Inline controls located directly below Custom CSS (Stylus) in the popup for setting custom Gray Frame overlay text (defaults to "Monarch"), choosing a hex/color picker value (defaults to `#07688e`), and sampling colors with EyeDropper support.
- Text Highlighter (`text_highlighter.js`, `popup.html`, `popup.js`, default OFF): Highlight matching text on pages in real time (default OFF via `#enableTextHighlighter`). Includes an expandable **TEXT HIGHLIGHTER RULES** panel with `+ Add`, rule enable/disable checkboxes, Duplicate/Delete (three-dot) menu, matching options (Each word, Case Sensitive, Ignore Diacritics, RegExp, Across elements), page filters (Domain is, URL contains, All pages; defaults to `uhgzgnb.com`), text styling (Bold, Italic, Underline), per-rule **Font Size** control (custom `8px`–`48px` or `Auto` to inherit page font size) with live preview and `chrome.storage.local` persistence, background hex/color picker + EyeDropper with automatic contrast text color, a live preview pill, instant `chrome.storage.local` sync, and a debounced `MutationObserver`.
- Rotatable 9-Grid (`grid_tool.js`): Draggable and rotatable 9-grid overlay for inspecting image/video composition.
- Digital Clock & 24-Hour Format (`digital_clock.js`): Floating digital clock overlay with an optional 24-Hour Format toggle.
- Tag Injector & Global OSS Metrics / Watermark (`inject_watermark.js`): Inject custom tags and global-oss metrics/watermark overlays onto the workspace.
- Measurement Tool (Alt+A) (`measurement_tool.js`, `measurement_tool.css`): Interactive image overlay for drawing outer/inner bounding boxes with live area ratio telemetry (Rect mode, hotkey `1`) and the **Rotatable 5-Line Proportional Ruler** (**Line Mode (`2`)**: drag to draw 5 parallel red lines at `0%`, `⅓`, `½`, `⅔`, `100%` with red endpoint dots; unselected `⅓`, `½`, `⅔` yellow badges; selected diagonal resize handles, center move handle, rotate handle + live degree readout, and bottom-left Angle / Width / Height telemetry). Toggle with `Alt+A` or via the popup menu, clear with `Del`, and close with `Esc`.

--------------------------------------------------------------------
TROUBLESHOOTING
--------------------------------------------------------------------
- If a feature or shortcut does not respond after updating settings in the popup menu, refresh the active global-oss or WhatsApp Web tab.
- Ensure the extension is enabled in chrome://extensions/ and reload it if you modify any local files.-oss platform. It provides customizable UI overlays, workflow 
automation, and safety lockouts to enhance speed and accuracy during 
live case auditing.

----------------------------------------------------------------------
INSTALLATION
----------------------------------------------------------------------
1. Download and extract the "CM_Tools" folder to your computer.
2. Open Google Chrome and navigate to: chrome://extensions/
3. Toggle "Developer mode" ON in the top right corner.
4. Click "Load unpacked" and select the extracted CM_Tools folder.
5. Pin the extension to your toolbar for easy access to the settings.

----------------------------------------------------------------------
CORE FEATURES
----------------------------------------------------------------------

WORKFLOW & SAFETY LOCKOUTS
- Custom Keyboard Shortcuts: Bind your own keys for Ignore, Punish, 
  Screen Shield, Tiered Punish, and OK/Submit. The Tiered Punishment 
  shortcut remembers your selection and waits for you to press the 
  OK/Submit shortcut to finalize the case.
- Adjustable Button Lockouts: Prevent accidental rapid submissions. Set 
  a custom lock duration (in seconds) via the popup menu, and toggle 
  lockouts individually for the Ignore, Punish, Tiered, and Shield buttons.
- Red-Line Risk Alert: Scans the page for "Red-line Risk Warning" text 
  and instantly spawns a massive, pulsing center-screen alert so you 
  never speed past a highly sensitive case.

PERFORMANCE TRACKING
- Duration Timer & Stats: A fixed summary box in the bottom left tracks 
  your Average Duration (AD) and Hourly Average (Hr).
- Overdue (OD) Rate: Automatically calculates the percentage of cases 
  that take longer than 30 seconds. If your OD rate reaches or exceeds 
  8.00%, the text turns red.
- Shift Action Tracker: Keeps a live running tally of your Ignore, Punish, 
  Shield, and Tiered actions during your session.

UI OVERLAYS & TOOLS
- Rotatable 9-Grid: Press Alt + x to open the measuring grid. Click once 
  to set the top-left vertex, drag your mouse to rotate and size the grid, 
  and click again to lock it in place. Right-click to undo a step.
- Digital Clock: A draggable, resizable digital clock overlay. Drag the 
  bottom right corner to resize the clock frame, and the text will scale 
  automatically. You can toggle between 12-hour and 24-hour formats directly 
  from the popup.
- Tag Injector: Automatically injects a custom identifier (defaults to 
  BD-GX3488) onto gray offline figures. You can change the injected tag 
  text straight from the popup.
- Custom CSS (Stylus): Inject custom styling directly into the auditing 
  page. Click "Edit" in the popup menu to open the code editor box and 
  paste your CSS.
- Gray Frame Controls: Inline controls directly below Custom CSS (Stylus) in the popup let you set custom Gray Frame overlay text (defaults to "Monarch"), pick a hex/color value (defaults to `#07688e`), and use EyeDropper sampling.
- Text Highlighter: Highlight matching text on pages (default OFF via `#enableTextHighlighter`) using the expandable TEXT HIGHLIGHTER RULES panel (+ Add, enable/disable checkboxes, Duplicate/Delete menu, Each word / Case Sensitive / Ignore Diacritics / RegExp / Across elements, Domain is / URL contains / All pages defaulting to uhgzgnb.com, Bold/Italic/Underline, background hex/color picker + EyeDropper with automatic contrast text color, live preview pill, instant chrome.storage.local sync, and debounced MutationObserver).
ALERTS & QUALITY OF LIFE
- Pending Case Monitors: Choose between a small draggable pending widget 
  or a Huge Center Alert. The center alert pulses critically when the 
  queue reaches 10+ cases. It features a built-in sync delay to ignore 
  fake high numbers when waiting for the "Start" button.
- Auto-Mute Video: Automatically mutes all video and audio elements on 
  the page and attempts to click the native platform mute button.
- Health Reminder: Triggers a popup every 45 minutes reminding you to 
  look 20 feet away for 20 seconds and drink water.

----------------------------------------------------------------------
TROUBLESHOOTING & TIPS
----------------------------------------------------------------------
- Features are missing: Many features (like the Grid Tool, Clock, and 
  Custom CSS, Case Arrival Sound, Keyboard Shortcuts, and Text Highlighter) default to OFF upon installation (WhatsApp UID Lookup defaults to ON). Open the popup menu to 
  toggle them on.
- Extension fails on a new Chrome Profile: Go to chrome://extensions/, 
  click "Details" on the CM Tools card, and ensure "Site access" is set 
  to "On all sites". Ensure Developer Mode remains turned ON.
- The "Hard Refresh" Rule: Whenever you change shortcut keys, lock 
  durations, or toggle major features, always click the Reload (refresh) 
  icon in chrome://extensions/ and perform a Hard Refresh (Ctrl + F5) 
  on your live case tab to inject the new settings.
