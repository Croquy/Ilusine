#!/bin/bash
# Fabrique pc/dist/index.html : un seul fichier, qui marche en double-clic (sans serveur).
cd "$(dirname "$0")"
npx esbuild src/main.js --bundle --minify --format=iife --outfile=dist/jeu.js >/dev/null
python3 - <<'PY'
js=open('dist/jeu.js').read()
html=open('src/index.html').read().replace('<!--JS-->','<script>'+js.replace('</script>','<\\/script>')+'</script>')
open('dist/ilusine-pc.html','w').write(html)
PY
ls -la dist/ilusine-pc.html
