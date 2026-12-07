; ---------------------------------------------------------------------------
; Ruzivoflow — custom NSIS installer pages
;
; Pulled in by electron-builder through `nsis.include` (see quasar.config.js).
; electron-builder prepends this file to its own installer.nsi, so the macros
; below are picked up by its `!ifmacrodef` hooks:
;
;   customInit               -> .onInit
;   customWelcomePage        -> first wizard page
;   customPageAfterChangeDir -> after "Choose Install Location"
;   customInstall            -> end of the install section
;   customFinishPage         -> last wizard page
;
; See node_modules/app-builder-lib/templates/nsis/ for the hook points.
; ---------------------------------------------------------------------------

!include "LogicLib.nsh"
!include "nsDialogs.nsh"

!define RUZIVOFLOW_DOCS_URL "https://ruzivoflow.com/documentation#getting-started/introduction"

; Installer-only. electron-builder compiles this same script a second time with
; BUILD_UNINSTALLER defined, and that pass inserts none of the macros below
; (installer.nsi only reaches customInit/customInstall in its !else branch).
; Declaring these unconditionally would leave them unset in that pass, and NSIS
; turns "warning 6001: Variable ... never set" into a build failure.
!ifndef BUILD_UNINSTALLER
  ; "1"/"0" — what the user ticked on the shortcuts page. Defaults are applied
  ; in customInit so a silent install (/S), which never shows the page, still
  ; gets the standard shortcuts.
  Var CreateDesktopShortcut
  Var CreateStartMenuShortcut

  Var ShortcutPageDesktopCheckbox
  Var ShortcutPageStartMenuCheckbox
!endif

!macro customInit
  StrCpy $CreateDesktopShortcut "1"
  StrCpy $CreateStartMenuShortcut "1"
!macroend

!macro customWelcomePage
  !define MUI_WELCOMEPAGE_TITLE "Welcome to the Ruzivoflow Setup Wizard"
  !define MUI_WELCOMEPAGE_TEXT "This wizard will install Ruzivoflow on your computer.$\r$\n$\r$\nRuzivoflow is a data-centric workflow platform for building, running and sharing data pipelines.$\r$\n$\r$\nClose any other applications before continuing, then click Next."
  !insertmacro MUI_PAGE_WELCOME
!macroend

; Shortcut choices. Shown after the install-location page so the wizard reads
; Welcome -> Location -> Shortcuts -> Install -> Finish.
!macro customPageAfterChangeDir
  Function ruzivoflowShortcutPageCreate
    ; An auto-update reinstall passes /updated and must not re-prompt.
    ${If} ${isUpdated}
      Abort
    ${EndIf}

    !insertmacro MUI_HEADER_TEXT "Choose Shortcuts" "Select the shortcuts Setup should create for Ruzivoflow."

    nsDialogs::Create 1018
    Pop $0
    ${If} $0 == error
      Abort
    ${EndIf}

    ${NSD_CreateLabel} 0 0 100% 20u "Setup will create the shortcuts below. Clear a box to skip that shortcut."
    Pop $1

    ${NSD_CreateCheckbox} 0 28u 100% 12u "Create a &Desktop shortcut"
    Pop $ShortcutPageDesktopCheckbox
    ${If} $CreateDesktopShortcut == "1"
      ${NSD_Check} $ShortcutPageDesktopCheckbox
    ${EndIf}

    ${NSD_CreateCheckbox} 0 44u 100% 12u "Create a &Start Menu shortcut"
    Pop $ShortcutPageStartMenuCheckbox
    ${If} $CreateStartMenuShortcut == "1"
      ${NSD_Check} $ShortcutPageStartMenuCheckbox
    ${EndIf}

    ; Windows 10/11 blocks programmatic taskbar pinning, so point the user at
    ; the manual route instead of silently dropping the request.
    ${NSD_CreateLabel} 0 68u 100% 34u "Windows does not allow applications to pin themselves to the taskbar. To pin Ruzivoflow, start it once, then right-click its taskbar button and choose $\"Pin to taskbar$\"."
    Pop $1

    nsDialogs::Show
  FunctionEnd

  Function ruzivoflowShortcutPageLeave
    ${NSD_GetState} $ShortcutPageDesktopCheckbox $0
    ${If} $0 == ${BST_CHECKED}
      StrCpy $CreateDesktopShortcut "1"
    ${Else}
      StrCpy $CreateDesktopShortcut "0"
    ${EndIf}

    ${NSD_GetState} $ShortcutPageStartMenuCheckbox $0
    ${If} $0 == ${BST_CHECKED}
      StrCpy $CreateStartMenuShortcut "1"
    ${Else}
      StrCpy $CreateStartMenuShortcut "0"
    ${EndIf}
  FunctionEnd

  Page custom ruzivoflowShortcutPageCreate ruzivoflowShortcutPageLeave
!macroend

; electron-builder always creates both shortcuts (its ${isNoDesktopShortcut}
; check reads the installer command line, not a variable we can set from a
; page), so drop the ones the user declined instead.
!macro customInstall
  ${If} $CreateDesktopShortcut != "1"
    Delete "$newDesktopLink"
    System::Call 'Shell32::SHChangeNotify(i 0x8000000, i 0, i 0, i 0)'
  ${EndIf}

  ${If} $CreateStartMenuShortcut != "1"
    Delete "$newStartMenuLink"
    ; installSection.nsh already pointed $launchLink at the Start Menu link;
    ; send "Launch Ruzivoflow" to the exe now that the link is gone.
    StrCpy $launchLink "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
  ${EndIf}
!macroend

!macro customFinishPage
  ; Same as electron-builder's default StartApp: launch de-elevated, because a
  ; perMachine install runs the wizard as administrator.
  Function StartApp
    ${if} ${isUpdated}
      StrCpy $1 "--updated"
    ${else}
      StrCpy $1 ""
    ${endif}
    ${StdUtils.ExecShellAsUser} $0 "$launchLink" "open" "$1"
  FunctionEnd

  Function OpenDocumentation
    ${StdUtils.ExecShellAsUser} $0 "${RUZIVOFLOW_DOCS_URL}" "open" ""
  FunctionEnd

  !define MUI_FINISHPAGE_TITLE "Ruzivoflow is installed"
  !define MUI_FINISHPAGE_TEXT "Ruzivoflow has been installed on your computer.$\r$\n$\r$\nClick Finish to close this wizard."

  !define MUI_FINISHPAGE_RUN
  !define MUI_FINISHPAGE_RUN_TEXT "Launch Ruzivoflow"
  !define MUI_FINISHPAGE_RUN_FUNCTION "StartApp"

  ; SHOWREADME repurposed as the documentation checkbox — MUI2 only offers
  ; these two slots on the finish page.
  !define MUI_FINISHPAGE_SHOWREADME ""
  !define MUI_FINISHPAGE_SHOWREADME_TEXT "Open the Getting Started documentation"
  !define MUI_FINISHPAGE_SHOWREADME_FUNCTION "OpenDocumentation"
  !define MUI_FINISHPAGE_SHOWREADME_NOTCHECKED

  !insertmacro MUI_PAGE_FINISH
!macroend
