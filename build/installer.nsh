; Controlli dell'installer (incluso automaticamente da electron-builder).
; Gym Schede usa Electron 45 / Node.js 22: funziona solo su Windows 10 e 11 a 64 bit.
!include "WinVer.nsh"
!include "x64.nsh"

!macro customInit
  ${IfNot} ${AtLeastWin10}
    MessageBox MB_OK|MB_ICONSTOP "Gym Schede richiede Windows 10 o Windows 11 (64 bit).$\r$\n$\r$\nQuesto computer ha una versione di Windows più vecchia (es. XP, Vista, 7 o 8): il programma non potrebbe funzionare.$\r$\n$\r$\nPuoi usare Gym Schede da un altro PC più recente."
    Quit
  ${EndIf}
  ${IfNot} ${RunningX64}
    MessageBox MB_OK|MB_ICONSTOP "Gym Schede richiede Windows a 64 bit.$\r$\n$\r$\nQuesto computer ha Windows a 32 bit: il programma non potrebbe funzionare."
    Quit
  ${EndIf}
!macroend
