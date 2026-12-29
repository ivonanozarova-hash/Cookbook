// Run in the development workspace before publishing the preview branch.
import {writeFileSync} from 'node:fs'
const id=process.argv[2]
if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)||/^0{8}-0{4}-0{4}-0{4}-0{12}$/.test(id)){
  throw Error('Vyžaduji ID nově vytvořené D1 cookbook-staging.')
}
writeFileSync('wrangler.legacy-preview.toml',`name = "cookbook"
main = "preview-worker.js"
compatibility_date = "2026-06-01"
[build]
command = "npm run build"
[assets]
directory = "./dist"
binding = "ASSETS"
run_worker_first = true
[previews.vars]
COOKBOOK_ENV = "preview"
[[previews.d1_databases]]
binding = "TEST_DB"
database_name = "cookbook-staging"
database_id = "${id}"
`)
