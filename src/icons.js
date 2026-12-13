const paths={
 quality:'M2 4h20v14H2z M8 21h8 M12 18v3 M5 14l4-5 3 3 3-4 4 6z',
 touch:'M10 13V5a1.6 1.6 0 0 1 3.2 0v6-2a1.6 1.6 0 0 1 3.2 0v2a1.5 1.5 0 0 1 3 0v5l-2 5h-8L4 14a1.75 1.75 0 0 1 2.5-2.4L10 15m-3-7a5.2 5.2 0 1 1 9-2',
 keyboard:'M2 5h20v14H2z M5 9h.5M9 9h.5M13 9h.5M17 9h.5M5 12h.5M9 12h.5M13 12h.5M17 12h.5M8 15.5h8',
 audio:'M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
 mute:'M3 9h4l5-4v14l-5-4H3z M16 9l6 6m0-6-6 6',
 expand:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
 shrink:'M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5',
 go:'M3 4h5l6 8-6 8H3l6-8zM12 4h5l6 8-6 8h-5l6-8z',
 suit:'M8 3l2 3h4l2-3 5 2 1 5-3 2-1 7-6 2-6-2-1-7-3-2 1-5z M5 9l7 3 7-3 M8 14l4 2 4-2',
 pad:'M7 6h10c3 0 4 3 5 10 .6 4-2 5-5 1l-1-1H8l-1 1c-3 4-5.6 3-5-1C3 9 4 6 7 6Z M7.5 9v4m-2-2h4m6 1h.1m2-2h.1',
 pin:'M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0Z M14.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z',
 pause:'M7 5h3v14H7zM15 5h3v14h-3z',
 rotate:'M18 6l4 4-4 4m4-4C20 4 2 5 2 12s18 7 20 2',
 back:'M10 5l-7 7 7 7M3 12h18',
 check:'M3 12l6 6L21 6',
 shield:'M12 2L3 5q0 12 9 17 9-5 9-17z',
 heart:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
 target:'M12 2v6m0 8v6M2 12h6m8 0h6m-2 0a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
 nova:'M13 2L4 14h7l-1 8 10-13h-8z',
 break:'M9 3L3 5q0 10 7 16l-1-7 3-2-4-3z M14 3l7 2q0 10-7 16l1-7 2-2-4-3z',
 retry:'M3 4v6h6M3 10a9 9 0 1 1 2 8',
 home:'M2 11L12 3l10 8m-17-2v12h5v-7h4v7h5V9'
}
export function icon(id){
 return '<svg viewBox="0 0 24 24" fill="'+(['go','pause','heart'].includes(id)?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+(id==='go'?0:1.8)+'" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+paths[id]+'"/></svg>'
}
document.querySelectorAll('i[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon))
