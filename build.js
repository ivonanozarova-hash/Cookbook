import {mkdirSync,copyFileSync} from 'node:fs'
mkdirSync('dist',{recursive:true})
for(const file of ['inventory.js','pantry.js','index.html','app.js','style.css','icon.svg','manifest.webmanifest','sw.js','doplnit-fotky.html','sync.js','migration.js']){
  copyFileSync(file,'dist/'+file)
}
