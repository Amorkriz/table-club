import {randomInt,randomBytes,scrypt,timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'
const derive=promisify(scrypt)
export class InputError extends Error {
  constructor(key,status=400){super(key);this.status=status}
}
export function check(ok,key='invalid',status=400){if(!ok)throw new InputError(key,status)}
export const plain=(s,max=12)=>typeof s==='string' && [...s].length<=max && !/[\p{Cc}\p{Cf}\p{Cs}<>]/u.test(s)
export function cleanName(value) {
  check(plain(value) && value.trim().length && /[\p{L}\p{N}]/u.test(value),'name')
  return value.trim().normalize('NFC')
}
export function uuid(id) {
  check(typeof id==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id))
  return id
}
export const validCode=code=>typeof code==='string'&&/^T[A-HJ-NP-Z2-9]{7}$/.test(code)
export const randomCode=()=>'T'+Array.from({length:7},()=> 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[randomInt(32)]).join('')
export async function roomSecret(password){
  if(password==='' || password==null) return null
  check(typeof password==='string' && password.length>=4 && password.length<=48,'password')
  const salt=randomBytes(16).toString('hex')
  return salt+'.'+(await derive(password,salt,32)).toString('hex')
}
export async function unlock(secret,password) {
  if(!secret)return
  check(typeof password==='string' && password.length>=4 && password.length<=48,'locked',403)
  const [salt,key]=secret.split('.')
  check(timingSafeEqual(Buffer.from(key,'hex'),await derive(password,salt,32)),'locked',403)
}
