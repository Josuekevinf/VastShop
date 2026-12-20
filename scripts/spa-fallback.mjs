// GitHub Pages ne connaît pas les routes de l'application : on sert index.html pour toute adresse inconnue.
import { copyFileSync } from "node:fs";
copyFileSync("dist/index.html", "dist/404.html");
console.log("404.html créé pour GitHub Pages");
