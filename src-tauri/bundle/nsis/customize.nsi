; ------------------------------------------------------------------
; Lyra — NSIS customization (Tauri v2, auto-included).
; Branding, license page wording, and uninstaller polish.
; ------------------------------------------------------------------

!define PRODUCT_NAME "Lyra"
!define PRODUCT_PUBLISHER "Lyra"
!define PRODUCT_VERSION "0.1.0"
!define PRODUCT_WEB_SITE "https://lyra.app"

; --- Brand the welcome/complete page title text --------------------
!define MUI_WELCOMEPAGE_TITLE "Selamat datang di Lyra"
!define MUI_WELCOMEPAGE_TEXT "Lyra adalah pemutar musik desktop offline-first.$\r$\n$\r$\nSetup akan memasang Lyra ke komputer Anda. Klik "Pasang" untuk melanjutkan."

!define MUI_FINISHPAGE_TITLE "Instalasi selesai"
!define MUI_FINISHPAGE_TEXT "Lyra berhasil dipasang.$\r$\n$\r$\nTerima kasih telah memilih Lyra."

; --- Common branding (used by pages & uninstaller) ------------------
!define MUI_ABORTWARNING_TEXT "Yakin ingin membatalkan instalasi Lyra?"

; --- Uninstaller prompt --------------------------------------------
Function un.onUninstSuccess
  MessageBox MB_ICONINFORMATION|MB_OK "Lyra telah dihapus dari komputer Anda."
FunctionEnd

; --- Apply a consistent window title on installer pages -------------
!define MUI_HEADERTEXT "Lyra — Setup"
