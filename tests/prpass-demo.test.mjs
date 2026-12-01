import test from 'node:test'
import assert from 'node:assert/strict'
import { DEMO_CODE, DEMO_PIN, DEMO_CASES, demoLogin, demoLookup } from '../src/pages/prpass-demo.mjs'
test('demo credentials are isolated fixtures',()=>{assert.equal(demoLogin(DEMO_CODE,DEMO_PIN),true);assert.equal(demoLogin('real-commerce',DEMO_PIN),false);assert.equal(demoLogin(DEMO_CODE,'wrong'),false)})
test('all four demo outcomes and normalization',()=>{assert.deepEqual(DEMO_CASES.map(x=>demoLookup(x.document).status),['enabled','disabled','not_found','unavailable']);assert.equal(demoLookup('0.000.000-0').status,'enabled');assert.deepEqual(demoLookup('12345678'),{status:'not_found'})})
test('demo result is fictitious and masked',()=>{let r=demoLookup('00000000');assert.equal(r.document,'****00');assert.match(r.name,/ficticio/);assert.match(r.benefits[0].description,/No es válido/);assert.equal(demoLookup('00000001').name,undefined)})
