import test from 'node:test'
import assert from 'node:assert/strict'
import QR from 'qrcode'
import jsQR from 'jsqr'
import {attendanceQrToken,createAttendanceQrReader} from '../src/lib/prCheckQrReader.js'

const token='00000000-0000-4000-8000-000000000123'
const pixels=await QR.toBuffer('PRCHECK:'+token,{type:'png',width:400,margin:4})
// Generate a synthetic RGBA bitmap without depending on a browser or real credentials.
const {modules}=QR.create('PRCHECK:'+token)
const size=(modules.size+8)*8
const rgba=new Uint8ClampedArray(size*size*4)
for(let y=0;y<size;y++)for(let x=0;x<size;x++){
 const r=(y>>3)-4,c=(x>>3)-4,b=(r>=0&&c>=0&&r<modules.size&&c<modules.size&&modules.get(r,c))?0:255
 rgba.set([b,b,b,255],4*(y*size+x))
}
function reader(detector,opts={}){
 let frames=0
 const read=createAttendanceQrReader({detector,...opts,decode:jsQR,createCanvas:()=>({getContext:()=>({drawImage(){frames++},getImageData(){return {data:rgba,width:size,height:size}}})})})
 return {read,frames:()=>frames}
}
test('accepts printed and digital QR values, rejects unrelated links',()=>{assert.equal(attendanceQrToken(' PRCHECK:'+token),token);assert.equal(attendanceQrToken(token),token);assert.equal(attendanceQrToken('https://example.org/'),null);assert.equal(attendanceQrToken('12345678---------------------------'),null)})
test('valid native result avoids software decoding',async()=>{const x=reader({detect:async()=>[{rawValue:'PRCHECK:'+token}]});assert.equal(await x.read({width:size,height:size}),token);assert.equal(x.frames(),0)})
test('native error falls back to local decoding',async()=>{const x=reader({detect:async()=>{throw Error('detector unavailable')}});assert.equal(await x.read({videoWidth:size,videoHeight:size}),token)})
test('native detector without a valid result falls back',async()=>{const x=reader({detect:async()=>[{rawValue:'not a credential'}]});assert.equal(await x.read({videoWidth:size,videoHeight:size}),token)})
test('photo decoding is local and does not call the camera detector',async()=>{let invoked=false;const x=reader({detect:async()=>{invoked=true}});assert.ok(pixels.length>0);assert.equal(await x.read({naturalWidth:size,naturalHeight:size},true),token);assert.equal(invoked,false)})


test('a stalled Android native detector falls back within a deadline and remains disabled',async()=>{
 let calls=0
 const x=reader({detect:()=>{calls++;return new Promise(()=>{})}},{nativeTimeoutMs:15})
 assert.equal(await x.read({videoWidth:size,videoHeight:size}),token)
 assert.equal(await x.read({videoWidth:size,videoHeight:size}),token)
 assert.equal(calls,1)
})

test('coupon QR remains namespaced through both camera and photo reading',async()=>{
 const code='PRCUPON27:'+token
 assert.equal(attendanceQrToken(code),code)
 assert.equal(attendanceQrToken('prcupon27:'+token.toUpperCase()),code)
 assert.equal(attendanceQrToken('PRCUPON27:invalid'),null)
 const native=reader({detect:async()=>[{rawValue:code}]})
 assert.equal(await native.read({width:size,height:size}),code)
 const grid=QR.create(code).modules, width=(grid.size+8)*8, picture=new Uint8ClampedArray(width*width*4)
 for(let y=0;y<width;y++)for(let x=0;x<width;x++){
  const r=(y>>3)-4,c=(x>>3)-4,b=(r>=0&&c>=0&&r<grid.size&&c<grid.size&&grid.get(r,c))?0:255
  picture.set([b,b,b,255],4*(y*width+x))
 }
 const photo=createAttendanceQrReader({decode:jsQR,createCanvas:()=>({getContext:()=>({drawImage(){},getImageData(){return {data:picture,width,height:width}}})})})
 assert.equal(await photo({naturalWidth:width,naturalHeight:width},true),code)
})
