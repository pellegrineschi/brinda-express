import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'
import { createApp } from '../src/app.js'
import { pool } from '../src/db/pool.js'
import { env } from '../src/config/env.js'
import { createPostmanEnvironment } from '../scripts/lib/postman-fixtures.js'

if (!env.database.name.endsWith('_test') || !/^test_[a-f0-9]{32}$/.test(env.database.schema)) throw new Error('Usá npm run test:postman para aislar los datos')

test('colección Postman completa ejecutada con Newman sobre una base aislada', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'brinda-postman-test-'))
  let server
  try {
    server = await new Promise((resolve,reject) => {
      const listening = createApp().listen(0,'127.0.0.1',()=>resolve(listening))
      listening.once('error',reject)
    })
    const environment = await createPostmanEnvironment()
    environment.values.find(item=>item.key==='base_url').value = `http://127.0.0.1:${server.address().port}/api`
    const environmentFile = join(directory,'environment.json')
    const reportFile = join(directory,'report.json')
    await writeFile(environmentFile,JSON.stringify(environment),{mode:0o600})
    const child = spawn('newman',['run',fileURLToPath(new URL('../../postman/Brinda-Express.postman_collection.json',import.meta.url)),
      '-e',environmentFile,'--reporters','json','--reporter-json-export',reportFile,'--timeout-request','5000'],{stdio:'ignore',timeout:60000})
    const code = await new Promise((resolve,reject) => { child.once('error',reject); child.once('exit',resolve) })
    const report = JSON.parse(await readFile(reportFile,'utf8'))
    // Resumir solo nombres de errores; el informe completo contiene tokens y se elimina.
    const failures = report.run.failures.map(failure=>({request:failure.source?.name,message:failure.error?.message}))
    assert.equal(code,0,JSON.stringify(failures,null,2))
    assert.equal(report.run.stats.requests.total,55)
    assert.equal(report.run.stats.assertions.failed,0)
    console.log(`Postman: ${report.run.stats.requests.total} peticiones, ${report.run.stats.assertions.total} aserciones correctas.`)
  } finally {
    if (server) await new Promise(resolve=>server.close(resolve))
    await pool.end()
    await rm(directory,{recursive:true,force:true})
  }
})
