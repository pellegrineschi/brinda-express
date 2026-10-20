import { randomBytes } from 'node:crypto'
import { transaction } from '../../src/db/transaction.js'
import { hashPassword } from '../../src/utils/password.js'
import { env } from '../../src/config/env.js'

export async function createPostmanEnvironment() {
  const run = randomBytes(6).toString('hex')
  const values = [{ key: 'base_url', value: `http://127.0.0.1:${env.port}/api`, enabled: true }]
  await transaction(async client => {
    for (const [prefix, role, birth] of [['admin','administrador','1990-01-01'],['cliente','cliente','1995-01-01'],['otro','cliente','1995-01-01'],['menor','cliente','2015-01-01']]) {
      const email = `${prefix}.${run}@postman.example.test`
      const password = randomBytes(24).toString('base64url')
      await client.query(`INSERT INTO usuarios(id_rol,nombre,apellido,email,password_hash,fecha_nacimiento,telefono)
        VALUES ((SELECT id_rol FROM roles WHERE nombre=$1),$2,'Postman',$3,$4,$5,'1100000000')`,
      [role,prefix,email,await hashPassword(password),birth])
      values.push({ key: `${prefix}_email`, value: email, enabled: true }, { key: `${prefix}_password`, value: password, type: 'secret', enabled: true })
    }
  })
  values.push({ key: 'registro_password', value: randomBytes(24).toString('base64url'), type: 'secret', enabled: true })
  return { name: 'Brinda Express local', values, _postman_variable_scope: 'environment' }
}
