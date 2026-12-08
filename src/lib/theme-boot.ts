export const THEME_KEY = "ayman-theme";

// Runs Before First Paint So A Saved Choice Never Flashes The Other Theme
export const THEME_BOOT_SCRIPT = `try{var t=localStorage.getItem("${THEME_KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;
