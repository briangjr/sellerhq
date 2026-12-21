function paintTheme(mode){
 const dark=mode==='dark',button=document.querySelector('#theme')
 document.documentElement.dataset.theme=mode
 document.querySelector('meta[name="theme-color"]').content=dark?'#101010':'#f7f8fa'
 button.title=dark?'Switch to light mode':'Switch to dark mode'
 button.setAttribute('aria-label',button.title)
 button.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+(dark?'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5"/>':'<path d="M20.8 14.2A9 9 0 0 1 9.8 3.2a9 9 0 1 0 11 11Z"/>')+'</svg><span>'+(dark?'Light mode':'Dark mode')+'</span>'
}
function toggleTheme(){
 const next=document.documentElement.dataset.theme==='dark'?'light':'dark'
 paintTheme(next)
 localStorage.sellerTheme=next
}
document.querySelector('#theme').onclick=toggleTheme
paintTheme(document.documentElement.dataset.theme)
window.addEventListener('storage',e=>{if(e.key==='sellerTheme')paintTheme(e.newValue==='light'?'light':'dark')})
