import test from 'node:test'
import assert from 'node:assert/strict'
import preview from './preview-worker.js'
test('preview rejects absent or ambiguous bindings and anonymous clients',async()=>{
  const request=new Request('https://test.example/api')
  const env={COOKBOOK_ENV:'preview',TEST_DB:{},OWNER:'user@example.org',GOOGLE_CLIENT_ID:'123-abc.apps.googleusercontent.com'}
  for(const override of [{TEST_DB:null},{DB:{}},{COOKBOOK_ENV:'production'}]){
    assert.equal((await preview.fetch(request,{...env,...override})).status,503)
  }
  assert.equal((await preview.fetch(request,env)).status,401)
})
